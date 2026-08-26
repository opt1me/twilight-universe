import React, { useEffect, useMemo, useState } from 'react';
import { FileText, Download, Check, LoaderCircle } from 'lucide-react';
import { Panel, TypeChip, EmptyState } from './ui';
import { monoStyle, buttonStyle, linkActionStyle } from './uiTokens';
import { defaultFetcher } from '../context/companyFetcher';
import { filingsNamingOfficer } from '../lib/officerNameMatch';
import { formatFiling } from '../lib/formatFiling';
import { downloadDocumentsZip, downloadDocument, documentFileName } from '../lib/documents';

/* Documents naming this officer, across every company they are appointed to.
 *
 * Searching only the company you arrived from misses most of a director's
 * paper trail, so this sweeps their whole appointment list. It is affordable
 * because officer paperwork all sits in the `officers` filing category: one or
 * two pages per company rather than the entire history (Tesco has 192 officer
 * filings against 8,367 filings overall).
 *
 * The match is by name -- the register does not join filings to officer ids --
 * so the panel says so rather than implying certainty. */

const MAX_COMPANIES = 12;
const BETWEEN_COMPANIES_MS = 150;

const formatDate = (value) => {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

const Checkbox = ({ checked, onChange }) => (
  <button
    onClick={onChange}
    role="checkbox"
    aria-checked={checked}
    style={{
      width: 16,
      height: 16,
      borderRadius: 4,
      flexShrink: 0,
      cursor: 'pointer',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 0,
      background: checked ? 'var(--accent)' : 'var(--raised)',
      border: `1px solid ${checked ? 'var(--accent)' : 'var(--border-chip)'}`,
      color: checked ? 'var(--accent-ink)' : 'transparent',
    }}
  >
    <Check size={11} strokeWidth={3.4} />
  </button>
);

const OfficerDocuments = ({ officerName, appointments, isMobile }) => {
  const [docs, setDocs] = useState(null);
  const [progress, setProgress] = useState({ done: 0, total: 0, requests: 0 });
  const [selected, setSelected] = useState(() => new Set());
  const [zip, setZip] = useState(null);
  const [busyId, setBusyId] = useState(null);

  // One entry per distinct company this officer is appointed to.
  const companies = useMemo(() => {
    const seen = new Map();
    for (const a of appointments ?? []) {
      const number = a.appointed_to?.company_number;
      if (number && !seen.has(number)) {
        seen.set(number, { number, name: a.appointed_to?.company_name ?? number });
      }
    }
    return [...seen.values()].slice(0, MAX_COMPANIES);
  }, [appointments]);

  useEffect(() => {
    if (!officerName || companies.length === 0) {
      setDocs([]);
      return undefined;
    }
    let cancelled = false;

    (async () => {
      const found = [];
      let requests = 0;

      for (const [i, company] of companies.entries()) {
        if (cancelled) return;
        try {
          const data = await defaultFetcher.officerFilings(company.number);
          requests += Math.max(1, Math.ceil((data?.total_count ?? 0) / 100));
          const matches = filingsNamingOfficer(data?.items ?? [], officerName).map((f) => ({
            ...f,
            company,
          }));
          found.push(...matches);
        } catch {
          // A company whose history will not load contributes nothing.
        }
        if (cancelled) return;
        setProgress({ done: i + 1, total: companies.length, requests });
        setDocs([...found]);
        await new Promise((r) => setTimeout(r, BETWEEN_COMPANIES_MS));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [officerName, companies]);

  const downloadable = (docs ?? []).filter((d) => d.links?.document_metadata);
  const chosen = downloadable.filter((d) => selected.has(d.transaction_id));

  const toggle = (id) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const runZip = async () => {
    if (chosen.length === 0) return;
    setZip({ done: 0, total: chosen.length });
    try {
      await downloadDocumentsZip(
        chosen,
        `${String(officerName)
          .replace(/[^A-Za-z0-9]+/g, '-')
          .toLowerCase()}-documents.zip`,
        {
          // Prefixed by company: two companies can easily file the same form
          // type on the same day, and one entry would overwrite the other.
          prefixOf: (f) => f.company?.number,
          onProgress: (p) => setZip(p),
        }
      );
    } finally {
      setZip(null);
    }
  };

  const searching = docs !== null && progress.done < companies.length;

  return (
    <Panel
      label="Documents naming this officer"
      action={
        <span style={{ ...monoStyle, fontSize: 10.5, color: 'var(--faint)', whiteSpace: 'nowrap' }}>
          {searching ? (
            <>
              <LoaderCircle
                size={11}
                className="animate-spin"
                style={{ verticalAlign: -1, marginRight: 6 }}
              />
              {progress.done} of {companies.length} companies · {progress.requests} requests
            </>
          ) : (
            `${companies.length} companies searched · ${progress.requests} requests · matched by name`
          )}
        </span>
      }
    >
      {docs === null ? (
        <EmptyState>Reading officer filings…</EmptyState>
      ) : downloadable.length === 0 && !searching ? (
        <EmptyState>No filings across these companies name this officer.</EmptyState>
      ) : (
        <>
          {chosen.length > 0 && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                flexWrap: 'wrap',
                padding: '10px 16px',
                borderBottom: '1px solid var(--hairline)',
                background: 'rgba(75, 184, 212, 0.07)',
              }}
            >
              <Checkbox checked onChange={() => setSelected(new Set())} />
              <span style={{ fontSize: 13 }}>
                <span style={{ ...monoStyle, fontWeight: 700 }}>{chosen.length}</span> selected
              </span>
              <button
                onClick={() => setSelected(new Set(downloadable.map((d) => d.transaction_id)))}
                style={linkActionStyle}
              >
                Select all {downloadable.length}
              </button>
              <button
                onClick={() => setSelected(new Set())}
                style={{ ...linkActionStyle, color: 'var(--muted)', marginLeft: 'auto' }}
              >
                Clear
              </button>
              <button onClick={runZip} disabled={Boolean(zip)} style={buttonStyle('primary', 30)}>
                <Download size={13} />
                {zip ? `Building ${zip.done}/${zip.total}…` : 'Download ZIP'}
              </button>
            </div>
          )}

          {(docs ?? []).map((doc, i) => {
            const info = formatFiling(doc);
            const id = doc.transaction_id ?? `${i}`;
            const has = Boolean(doc.links?.document_metadata);
            return (
              <div
                key={`${doc.company?.number}-${id}`}
                style={{
                  display: 'grid',
                  gridTemplateColumns: isMobile ? '16px 1fr' : '16px 1fr 150px 110px',
                  gap: 12,
                  alignItems: 'center',
                  padding: '12px 16px',
                  borderBottom: '1px solid var(--hairline)',
                  background: selected.has(id) ? 'var(--row-selected)' : 'transparent',
                }}
              >
                {has ? (
                  <Checkbox checked={selected.has(id)} onChange={() => toggle(id)} />
                ) : (
                  <span />
                )}

                <div style={{ minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    {doc.type && <TypeChip>{doc.type}</TypeChip>}
                    <span style={{ fontSize: 13.5, fontWeight: 500 }}>{info.title}</span>
                  </div>
                  {info.subtitle && (
                    <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 3 }}>
                      {info.subtitle}
                    </div>
                  )}
                  {/* Which company this came from -- the whole point of the sweep. */}
                  <div style={{ ...monoStyle, fontSize: 11, color: 'var(--dim)', marginTop: 4 }}>
                    {doc.company?.name}
                    {isMobile && doc.date ? ` · ${formatDate(doc.date)}` : ''}
                  </div>
                </div>

                {!isMobile && (
                  <span style={{ ...monoStyle, fontSize: 12, color: 'var(--muted)' }}>
                    {formatDate(doc.date)}
                  </span>
                )}

                {!isMobile &&
                  (has ? (
                    <button
                      onClick={async () => {
                        setBusyId(id);
                        try {
                          await downloadDocument(
                            doc,
                            documentFileName(doc, { prefix: doc.company?.number })
                          );
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      style={{ ...buttonStyle('ghost', 28), color: 'var(--accent)' }}
                    >
                      <FileText size={13} />
                      {busyId === id ? '…' : 'PDF'}
                    </button>
                  ) : (
                    <span style={{ fontSize: 11.5, color: 'var(--dim)' }}>No document</span>
                  ))}
              </div>
            );
          })}
        </>
      )}

      {(appointments?.length ?? 0) > MAX_COMPANIES && (
        <div style={{ ...monoStyle, padding: '10px 16px', fontSize: 11, color: 'var(--faint)' }}>
          Searched the first {MAX_COMPANIES} of {appointments.length} appointments.
        </div>
      )}
    </Panel>
  );
};

export default OfficerDocuments;
