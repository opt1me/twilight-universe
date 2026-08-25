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
