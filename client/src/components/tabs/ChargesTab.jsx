import React, { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { Panel, StatusChip, EmptyState, Chip } from '../ui';
import { microLabelStyle, monoStyle, buttonStyle } from '../uiTokens';
import {
  findChargeDocument,
  isOutstanding,
  chargeFilterCounts,
  particularsText,
} from '../../lib/chargeDocuments';
import { downloadDocument } from '../../lib/documents';

const formatDate = (value) => {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

const Segmented = ({ options, value, onChange }) => (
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
    {options.map((option) => {
      const active = option.value === value;
      return (
        <button
          key={option.value}
          onClick={() => onChange(option.value)}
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
          {option.label}
          <span style={{ ...monoStyle, fontSize: 11, color: 'var(--faint)' }}>{option.count}</span>
        </button>
      );
    })}
  </div>
);

const Field = ({ label, value }) => (
  <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, padding: '7px 0' }}>
    <span style={{ ...microLabelStyle, flex: 1, minWidth: 0 }}>{label}</span>
    <span style={{ ...monoStyle, fontSize: 12.5, color: 'var(--text-2)' }}>{value ?? '—'}</span>
  </div>
);

const ChargePanel = ({ charge, document, isMobile }) => {
  const [busy, setBusy] = useState(false);
  const holder =
    charge.persons_entitled?.[0]?.name || charge.classification?.description || 'Registered charge';
  const particulars = particularsText(charge);
  const outstanding = isOutstanding(charge);

  const onDownload = async () => {
    if (!document) return;
    setBusy(true);
    try {
      await downloadDocument(document, `charge-${charge.charge_number ?? 'document'}.pdf`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel style={{ marginBottom: 12 }}>
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          flexWrap: 'wrap',
          padding: '14px 16px',
          background: 'var(--panel-head)',
        }}
      >
        <span style={{ fontSize: 15, fontWeight: 600, flex: 1, minWidth: 0 }}>{holder}</span>
        <StatusChip status={charge.status} />
        {document ? (
          <button onClick={onDownload} disabled={busy} style={buttonStyle('ghost', 30)}>
            <Download size={13} />
            {busy ? 'Fetching…' : `${document.type ?? 'DOC'} · ${document.pages ?? '?'}pp`}
          </button>
        ) : (
          <Chip tone="neutral">No document</Chip>
        )}
      </header>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: isMobile ? '1fr' : '300px 1fr',
          gap: isMobile ? 0 : 24,
          padding: '10px 16px 14px',
        }}
      >
        <div>
          <Field label="Charge code" value={charge.charge_number} />
          <Field label="Created" value={formatDate(charge.created_on)} />
          <Field label="Delivered" value={formatDate(charge.delivered_on)} />
          <Field
            label={outstanding ? 'Outstanding since' : 'Satisfied'}
            value={formatDate(outstanding ? charge.created_on : charge.satisfied_on)}
          />
        </div>
        <div style={{ minWidth: 0, paddingTop: isMobile ? 10 : 7 }}>
          <div style={microLabelStyle}>Particulars</div>
          <p
            style={{
              fontSize: 13,
              color: 'var(--text-3)',
              lineHeight: 1.55,
              margin: '8px 0 0',
              textWrap: 'pretty',
            }}
          >
            {particulars ?? 'No particulars recorded.'}
          </p>
        </div>
      </div>
    </Panel>
  );
};

const ChargesTab = ({ data, isMobile }) => {
  const { charges, mortgageFilings, ensureMortgageFilings, loading } = data;
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    if (charges.length > 0) ensureMortgageFilings();
  }, [charges.length, ensureMortgageFilings]);

  const counts = chargeFilterCounts(charges);
  const visible = charges.filter((c) => {
    if (filter === 'outstanding') return isOutstanding(c);
    if (filter === 'satisfied') return !isOutstanding(c);
    return true;
  });

  if (charges.length === 0) {
    return (
      <Panel>
        <EmptyState>No charges on record for this company.</EmptyState>
      </Panel>
    );
  }

  return (
    <div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 14,
          flexWrap: 'wrap',
          marginBottom: 14,
        }}
      >
        <Segmented
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: 'All', count: counts.all },
            { value: 'outstanding', label: 'Outstanding', count: counts.outstanding },
            { value: 'satisfied', label: 'Satisfied', count: counts.satisfied },
          ]}
        />
        <span
          style={{
            ...monoStyle,
            marginLeft: 'auto',
            fontSize: 11,
            color: 'var(--faint)',
            whiteSpace: 'nowrap',
          }}
        >
          {loading.mortgageFilings
            ? 'Matching documents…'
            : 'Documents matched by transaction id, not date'}
        </span>
      </div>

      {visible.map((charge, i) => (
        <ChargePanel
          key={charge.charge_number ?? i}
          charge={charge}
          document={findChargeDocument(charge, mortgageFilings)}
          isMobile={isMobile}
        />
      ))}

      <div style={{ ...monoStyle, fontSize: 11, color: 'var(--faint)', marginTop: 4 }}>
        The register holds outstanding and part-satisfied charges, plus satisfied charges since 1
        January 1987 — counts are &ldquo;on record&rdquo;, never &ldquo;ever&rdquo;.
      </div>
    </div>
  );
};

export default ChargesTab;
