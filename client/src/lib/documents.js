import axios from 'axios';
import { saveAs } from 'file-saver';

/* Document downloads go through the proxy's separate document-api instance,
 * which streams the PDF back. The client only ever holds the document id. */

export const documentIdFrom = (metadataUrl) => {
  if (!metadataUrl) return null;
  const id = String(metadataUrl).split('/').filter(Boolean).pop();
  return id || null;
};

export const documentUrlFor = (filing) => {
  const id = documentIdFrom(filing?.links?.document_metadata);
  return id ? `/api/document/${id}/content` : null;
};

export const fetchDocumentBlob = async (filing) => {
  const url = documentUrlFor(filing);
  if (!url) return null;
  const response = await axios.get(url, { responseType: 'blob' });
  return response.data;
};

export const downloadDocument = async (filing, fileName) => {
  const blob = await fetchDocumentBlob(filing);
  if (!blob) return false;
  saveAs(blob, fileName || 'document.pdf');
  return true;
};

/* Bulk download.
 *
 * Shared by the Filings tab and the officer profile so the naming, the polite
 * delay and the skip-what-has-no-document rule live in one place. `fetchBlob`
 * is injectable so the zip can be built and inspected in a test without a
 * network.
 *
 * Sequential with a delay, same as every other fan-out here: a burst of PDF
 * requests is the easiest way to hit the rate limit. */

export const DOCUMENT_DELAY_MS = 200;

export const documentFileName = (filing, { prefix } = {}) => {
  const parts = [prefix, filing?.type ?? 'filing', filing?.date ?? filing?.transaction_id]
    .filter(Boolean)
    .map((p) => String(p).replace(/[/:*?"<>|\\]+/g, '-'));
  return `${parts.join('-')}.pdf`;
};

export const zipDocuments = async (
  filings,
  { fetchBlob = fetchDocumentBlob, onProgress, prefixOf, delayMs = DOCUMENT_DELAY_MS } = {}
) => {
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  const withDocs = (filings ?? []).filter((f) => f?.links?.document_metadata);

  let done = 0;
  let added = 0;
  for (const filing of withDocs) {
    try {
      const blob = await fetchBlob(filing);
      if (blob) {
        zip.file(documentFileName(filing, { prefix: prefixOf?.(filing) }), blob);
        added += 1;
      }
    } catch {
      // A document that will not come down is skipped rather than failing the
      // whole archive.
    }
    done += 1;
    onProgress?.({ done, total: withDocs.length, added });
    if (done < withDocs.length) await new Promise((r) => setTimeout(r, delayMs));
  }

  return { blob: await zip.generateAsync({ type: 'blob' }), added, total: withDocs.length };
};

export const downloadDocumentsZip = async (filings, fileName, options = {}) => {
  const { blob, added } = await zipDocuments(filings, options);
  if (added === 0) return 0;
  saveAs(blob, fileName || 'documents.zip');
  return added;
};
