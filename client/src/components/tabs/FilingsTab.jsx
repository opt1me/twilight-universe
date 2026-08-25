import React, { useEffect, useMemo, useState } from 'react';
import { Filter, FileText, LoaderCircle, Download, Check } from 'lucide-react';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import { Panel, TypeChip, Chip, EmptyState } from '../ui';
import { monoStyle, buttonStyle, linkActionStyle } from '../uiTokens';
import { formatFiling, latenessChip, eventDeltaChip } from '../../lib/formatFiling';
import { fetchDocumentBlob, documentUrlFor } from '../../lib/documents';

/* Filings.
 *
 * Keeps the behaviour the old FilingHistory deliberately had: fetch everything
 * with no category filter and filter client-side. The shared cache depends on
 * holding the full history -- filtering server-side would mean a separate fetch
 * per category and defeat it. */

const CATEGORIES = [
  { value: '', label: 'All', match: () => true },
  { value: 'accounts', label: 'Accounts', match: (f) => f.category === 'accounts' },
  {
    value: 'confirmation-statement',
    label: 'Confirmation',
    match: (f) => f.category === 'confirmation-statement' || f.category === 'annual-return',
  },
  { value: 'officers', label: 'Officers', match: (f) => f.category === 'officers' },
  { value: 'mortgage', label: 'Charges', match: (f) => f.category === 'mortgage' },
];

const PAGE_SIZE = 25;

const formatDate = (value) => {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

const hasDocument = (filing) => Boolean(filing?.links?.document_metadata);

const Checkbox = ({ checked, onChange, size = 16 }) => (
  <button
    onClick={onChange}
    aria-checked={checked}
    role="checkbox"
    style={{
      width: size,
      height: size,
      borderRadius: 4,
      flexShrink: 0,
      cursor: 'pointer',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: checked ? 'var(--accent)' : 'var(--raised)',
      border: `1px solid ${checked ? 'var(--accent)' : 'var(--border-chip)'}`,
      color: checked ? 'var(--accent-ink)' : 'transparent',
      padding: 0,
    }}
  >
    <Check size={size - 5} strokeWidth={3.4} />
  </button>
);

const LoadingState = ({ progress }) => {
  const loaded = progress?.loaded ?? 0;
  const total = progress?.total ?? null;
  const ratio = total ? Math.min(1, loaded / total) : 0;

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
        <LoaderCircle size={14} color="var(--accent)" className="animate-spin" />
        <span style={{ ...monoStyle, fontSize: 11.5, color: 'var(--muted)' }}>
          Fetching filing history — <span style={{ color: 'var(--text)' }}>{loaded}</span>
          {total ? ` of ~${total.toLocaleString('en-GB')}` : ''} loaded
        </span>
      </div>
      <div style={{ height: 3, background: 'var(--raised)', borderRadius: 2, overflow: 'hidden' }}>
        <div style={{ width: `${ratio * 100}%`, height: '100%', background: 'var(--accent)' }} />
      </div>
      <Panel style={{ marginTop: 14 }} bodyStyle={{ padding: 16 }}>
        {[54, 72, 41, 63, 80, 48].map((width, i) => (
          <div
            key={i}
            className="animate-pulse-slow"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 14,
              padding: '10px 0',
              borderBottom: '1px solid var(--hairline)',
            }}
          >
            <div style={{ width: 76, height: 10, background: 'var(--border)', borderRadius: 2 }} />
            <div
              style={{
                width: `${width}%`,
                height: 10,
                background: 'var(--raised)',
                borderRadius: 2,
              }}
            />
            <div
              style={{
                width: 66,
                height: 24,
                marginLeft: 'auto',
                background: 'var(--raised)',
                borderRadius: 4,
              }}
            />
          </div>
        ))}
      </Panel>
    </div>
  );
};

const FilingRow = ({ filing, profile, selected, onToggle, isMobile }) => {
  const [busy, setBusy] = useState(false);
  const info = formatFiling(filing);
  const late =
    filing.category === 'accounts' ? latenessChip(filing, profile) : eventDeltaChip(filing);
  const downloadable = hasDocument(filing);

  const onDownload = async () => {
    setBusy(true);
    try {
      const blob = await fetchDocumentBlob(filing);
      if (blob) saveAs(blob, `${filing.type ?? 'filing'}-${filing.date ?? ''}.pdf`);
    } finally {
      setBusy(false);
    }
  };

  const dateBlock = (
    <>
      <div style={{ ...monoStyle, fontSize: 12.5, color: 'var(--text-2)' }}>
        {formatDate(filing.date)}
      </div>
      <div style={{ fontSize: 11.5, color: 'var(--dim)', marginTop: 2 }}>
        {String(filing.category ?? '').replace(/-/g, ' ')}
      </div>
    </>
  );

  const actionBlock = downloadable ? (
    <button
      onClick={onDownload}
      disabled={busy}
      style={{ ...buttonStyle('ghost', 28), color: 'var(--accent)' }}
    >
      <FileText size={13} />
      {busy ? '…' : 'PDF'}
    </button>
  ) : (
    <span style={{ fontSize: 11.5, color: 'var(--dim)', whiteSpace: 'nowrap' }}>No document</span>
  );

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: isMobile ? '16px 1fr' : '16px 1fr 120px 150px',
        gap: 14,
        alignItems: 'start',
        padding: '14px 16px',
        borderBottom: '1px solid var(--hairline)',
        background: selected ? 'var(--row-selected)' : 'transparent',
      }}
    >
      <div style={{ paddingTop: 2 }}>
        {downloadable ? (
          <Checkbox checked={selected} onChange={onToggle} />
        ) : (
          <div style={{ width: 16 }} />
        )}
      </div>

      <div style={{ minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 14, fontWeight: 500 }}>{info.title}</span>
          {filing.type && <TypeChip>{filing.type}</TypeChip>}
          {late && <Chip tone="warn">{late.label}</Chip>}
        </div>
        {info.subtitle && (
          <div
            style={{
              fontSize: 12.5,
              color: 'var(--muted)',
              lineHeight: 1.45,
              marginTop: 4,
              textWrap: 'pretty',
            }}
          >
            {info.subtitle}
          </div>
        )}
        {isMobile && (
          <div
            style={{
              ...monoStyle,
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              marginTop: 8,
              fontSize: 11,
              color: 'var(--faint)',
            }}
          >
            <span>{formatDate(filing.date)}</span>
            <span>{String(filing.category ?? '').replace(/-/g, ' ')}</span>
            {downloadable ? (
              <button onClick={onDownload} style={{ ...linkActionStyle, fontSize: 11 }}>
                PDF{filing.pages ? ` · ${filing.pages}pp` : ''}
              </button>
            ) : (
              <span>No document</span>
            )}
          </div>
        )}
      </div>

      {!isMobile && <div>{dateBlock}</div>}
      {!isMobile && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 10 }}>
          {filing.pages && (
            <span style={{ ...monoStyle, fontSize: 11, color: 'var(--faint)' }}>
              {filing.pages}pp
            </span>
          )}
          {actionBlock}
        </div>
      )}
    </div>
  );
};

const FilingsTab = ({ data, isMobile }) => {
  const { filings, filingsTotal, filingsProgress, ensureFilings, loading, profile } = data;
  const [category, setCategory] = useState('');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(() => new Set());
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [zipping, setZipping] = useState(false);

  useEffect(() => {
    ensureFilings();
  }, [ensureFilings]);

  // Memoised: `filings ?? []` would be a new array on every render while the
  // history is still loading, invalidating every memo below it.
  const all = useMemo(() => filings ?? [], [filings]);

  const counts = useMemo(() => {
    const out = {};
    for (const c of CATEGORIES) out[c.value] = all.filter(c.match).length;
    return out;
  }, [all]);

  const filtered = useMemo(() => {
    const matcher = CATEGORIES.find((c) => c.value === category) ?? CATEGORIES[0];
    const needle = query.trim().toLowerCase();
    return all.filter((f) => {
      if (!matcher.match(f)) return false;
      if (!needle) return true;
      const info = formatFiling(f);
      return `${info.title} ${info.subtitle} ${f.type ?? ''}`.toLowerCase().includes(needle);
    });
  }, [all, category, query]);

  const withDocuments = useMemo(() => all.filter(hasDocument), [all]);
  const visible = filtered.slice(0, visibleCount);
  const selectedFilings = all.filter((f) => selected.has(f.transaction_id));
  const selectedPages = selectedFilings.reduce((sum, f) => sum + (f.pages ?? 0), 0);

  const toggle = (id) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const downloadZip = async () => {
    if (selectedFilings.length === 0) return;
    setZipping(true);
    try {
      const zip = new JSZip();
      for (const filing of selectedFilings) {
        if (!documentUrlFor(filing)) continue;
        const blob = await fetchDocumentBlob(filing);
        if (blob)
          zip.file(`${filing.type ?? 'filing'}-${filing.date ?? filing.transaction_id}.pdf`, blob);
        // Same self-imposed politeness as the pagination loops.
        await new Promise((r) => setTimeout(r, 200));
      }
      const archive = await zip.generateAsync({ type: 'blob' });
      saveAs(archive, `filings-${profile?.company_number ?? 'export'}.zip`);
    } finally {
      setZipping(false);
    }
  };

  if (loading.filings && all.length === 0) {
    return <LoadingState progress={filingsProgress} />;
  }

  if (all.length === 0) {
    return (
      <Panel>
        <EmptyState>No filing history on record.</EmptyState>
      </Panel>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            height: 36,
            flex: '1 1 220px',
            minWidth: 0,
            padding: '0 12px',
            background: 'var(--panel-head)',
            border: '1px solid var(--border-strong)',
            borderRadius: 6,
          }}
        >
          <Filter size={14} color="var(--dim)" style={{ flexShrink: 0 }} />
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setVisibleCount(PAGE_SIZE);
            }}
            placeholder={`Filter ${all.length.toLocaleString('en-GB')} filings`}
            style={{
              flex: 1,
              minWidth: 0,
              background: 'transparent',
              border: 'none',
              outline: 'none',
              color: 'var(--text)',
              fontFamily: 'var(--font-sans)',
              fontSize: 13,
            }}
          />
        </div>

        <div
          className="no-scrollbar"
          style={{
            display: 'inline-flex',
            gap: 4,
            padding: 4,
            background: 'var(--surface)',
            border: '1px solid var(--border)',
            borderRadius: 8,
            maxWidth: '100%',
          }}
        >
          {CATEGORIES.map((c) => {
            const active = c.value === category;
            return (
              <button
                key={c.value || 'all'}
                onClick={() => {
                  setCategory(c.value);
                  setVisibleCount(PAGE_SIZE);
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '7px 13px',
                  borderRadius: 5,
                  border: 'none',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  fontFamily: 'var(--font-sans)',
                  fontSize: 13,
                  fontWeight: 500,
                  background: active ? 'var(--border-strong)' : 'transparent',
                  color: active ? 'var(--text)' : 'var(--muted)',
                }}
              >
                {c.label}
                <span style={{ ...monoStyle, fontSize: 11, color: 'var(--faint)' }}>
                  {counts[c.value]?.toLocaleString('en-GB')}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {selected.size > 0 && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
            padding: '10px 14px',
            border: '1px solid var(--border-focus)',
            borderRadius: 7,
            background: 'rgba(75, 184, 212, 0.07)',
          }}
        >
          <Checkbox checked onChange={() => setSelected(new Set())} />
          <span style={{ fontSize: 13 }}>
            <span style={{ ...monoStyle, fontWeight: 700 }}>{selected.size}</span> selected
            <span style={{ color: 'var(--muted)' }}> · {selectedPages} pages</span>
          </span>
          <button
            onClick={() => setSelected(new Set(withDocuments.map((f) => f.transaction_id)))}
            style={linkActionStyle}
          >
            Select all {withDocuments.length.toLocaleString('en-GB')} with documents
          </button>
          <button
            onClick={() => setSelected(new Set())}
            style={{
              ...linkActionStyle,
              color: 'var(--muted)',
              marginLeft: 'auto',
            }}
          >
            Clear
          </button>
          <button onClick={downloadZip} disabled={zipping} style={buttonStyle('primary', 30)}>
            <Download size={13} />
            {zipping ? 'Building ZIP…' : 'Download ZIP'}
          </button>
        </div>
      )}

      <Panel>
        {visible.length === 0 ? (
          <EmptyState>No filings match that filter.</EmptyState>
        ) : (
          visible.map((filing, i) => (
            <FilingRow
              key={filing.transaction_id ?? i}
              filing={filing}
              profile={profile}
              isMobile={isMobile}
              selected={selected.has(filing.transaction_id)}
              onToggle={() => toggle(filing.transaction_id)}
            />
          ))
        )}
      </Panel>

      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <span style={{ ...monoStyle, fontSize: 11, color: 'var(--faint)' }}>
          {visible.length.toLocaleString('en-GB')} of {filtered.length.toLocaleString('en-GB')}
          {filingsTotal ? ` · ${filingsTotal.toLocaleString('en-GB')} on record` : ''} · all pages
          cached
        </span>
        {visibleCount < filtered.length && (
          <button
            onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
            style={{ ...linkActionStyle, marginLeft: 'auto' }}
          >
            Load more
          </button>
        )}
      </div>
    </div>
  );
};

export default FilingsTab;
