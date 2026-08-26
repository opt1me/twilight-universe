import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { Panel, Chip, EmptyState } from '../ui';
import { microLabelStyle, monoStyle, TONE } from '../uiTokens';
import { natureOfControl, isCorporatePsc, pscKindLabel, pscMetaLine } from '../../lib/psc';
import { matchPscToOfficer } from '../../lib/officerNameMatch';
import { officerIdOf } from '../../lib/officerId';

/* Ownership, built on /api/company/:n/psc -- proxied since the beginning and
 * never called by the old client.
 *
 * PSC data quality is uneven: plenty of companies have a PSC notified years ago
 * and never updated, and cessations are not always filed promptly. That is why
 * notified_on is shown as prominently as the name -- this must not read as
 * current verified truth. */

const formatDate = (value) => {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

const initialsOf = (name) =>
  String(name ?? '')
    .split(/[\s,]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase() || '—';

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

const IdField = ({ label, value }) => (
  <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, padding: '7px 0' }}>
    <span style={{ ...microLabelStyle, flex: 1, minWidth: 0 }}>{label}</span>
    <span style={{ ...monoStyle, fontSize: 12, color: 'var(--text-2)', textAlign: 'right' }}>
      {value ?? '—'}
    </span>
  </div>
);

const PscPanel = ({ psc, officers, isMobile }) => {
  const ceased = Boolean(psc.ceased_on || psc.ceased);
  const corporate = isCorporatePsc(psc);
  const natures = psc.natures_of_control ?? [];
  const matchedOfficer = corporate ? null : matchPscToOfficer(psc.name, officers);

  return (
    <Panel style={{ marginBottom: 12 }}>
      <header
        style={{
          display: 'flex',
          alignItems: isMobile ? 'flex-start' : 'center',
          gap: 12,
          flexWrap: 'wrap',
          padding: '14px 16px',
          background: 'var(--panel-head)',
        }}
      >
        <div
          style={{
            width: 34,
            height: 34,
            // The shape carries the kind: round for people, rounded-square for
            // corporate entities.
            borderRadius: corporate ? 7 : '50%',
            background: 'var(--raised)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            ...monoStyle,
            fontSize: 12,
            fontWeight: 700,
            color: 'var(--muted)',
            flexShrink: 0,
          }}
        >
          {initialsOf(psc.name)}
        </div>

        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 9, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 15, fontWeight: 600 }}>{psc.name ?? 'Unnamed'}</span>
            <Chip tone="neutral">{pscKindLabel(psc)}</Chip>
            <Chip tone={ceased ? 'neutral' : 'good'}>{ceased ? 'Ceased' : 'Active'}</Chip>
          </div>
          <div style={{ fontSize: 12.5, color: 'var(--muted)', marginTop: 4 }}>
            {pscMetaLine(psc) || '—'}
          </div>
        </div>

        {/* On mobile this takes its own line -- inline it collides with the
            chips and forces the name to wrap. */}
        <div
          style={{
            ...monoStyle,
            fontSize: 11,
            color: 'var(--dim)',
            width: isMobile ? '100%' : 'auto',
            textAlign: isMobile ? 'left' : 'right',
            flexShrink: 0,
          }}
        >
          {[
            psc.notified_on ? `Notified ${formatDate(psc.notified_on)}` : null,
            psc.ceased_on ? `ceased ${formatDate(psc.ceased_on)}` : null,
          ]
            .filter(Boolean)
            .join(' · ')}
        </div>
      </header>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: isMobile ? '1fr' : '1fr 320px',
          gap: isMobile ? 16 : 24,
          padding: '12px 16px 14px',
        }}
      >
        <div style={{ minWidth: 0 }}>
          <div style={microLabelStyle}>Nature of control</div>
          <div style={{ marginTop: 8 }}>
            {natures.length === 0 ? (
              <span style={{ fontSize: 13, color: 'var(--muted)' }}>None recorded.</span>
            ) : (
              natures.map((nature) => {
                const n = natureOfControl(nature, { ceased });
                const colour = TONE[n.tone]?.fg ?? 'var(--neutral)';
                return (
                  <div
                    key={nature}
                    style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '6px 0' }}
                  >
                    <span style={{ fontSize: 13, color: 'var(--text-2)', flex: 1, minWidth: 0 }}>
                      {n.label}
                    </span>
                    <div
                      style={{
                        width: 74,
                        height: 5,
                        background: 'var(--track)',
                        borderRadius: 2,
                        overflow: 'hidden',
                        flexShrink: 0,
                      }}
                    >
                      <div style={{ width: `${n.fill}%`, height: '100%', background: colour }} />
                    </div>
                    <span
                      style={{
                        ...monoStyle,
                        width: 62,
                        textAlign: 'right',
                        fontSize: 11.5,
                        fontWeight: 500,
                        color: colour,
                        flexShrink: 0,
                      }}
                    >
                      {n.band}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div style={{ minWidth: 0 }}>
          {corporate ? (
            <>
              <div style={microLabelStyle}>Identification</div>
              <div style={{ marginTop: 4 }}>
                <IdField label="Legal form" value={psc.identification?.legal_form} />
                <IdField label="Governing law" value={psc.identification?.legal_authority} />
                <IdField label="Place registered" value={psc.identification?.place_registered} />
                <IdField
                  label="Registration number"
                  value={psc.identification?.registration_number}
                />
              </div>
            </>
          ) : (
            <>
              {/* The register does not join PSCs to officers, so this is a
                  strict name match and says so. Shown only when exactly one
                  officer matches on surname AND a forename. */}
              {matchedOfficer ? (
                <>
                  <div style={microLabelStyle}>Also an officer</div>
                  <Link
                    to={
                      officerIdOf(matchedOfficer) ? `/officer/${officerIdOf(matchedOfficer)}` : '#'
                    }
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      marginTop: 8,
                      padding: '9px 11px',
                      background: 'var(--band)',
                      border: '1px solid var(--border)',
                      borderRadius: 7,
                      color: 'inherit',
                      textDecoration: 'none',
                    }}
                  >
                    <div
                      style={{
                        width: 24,
                        height: 24,
                        borderRadius: '50%',
                        background: 'var(--raised)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        ...monoStyle,
                        fontSize: 9.5,
                        fontWeight: 700,
                        color: 'var(--muted)',
                        flexShrink: 0,
                      }}
                    >
                      {initialsOf(matchedOfficer.name)}
                    </div>
                    <span style={{ flex: 1, minWidth: 0, fontSize: 12.5 }}>
                      {String(matchedOfficer.officer_role ?? 'Officer').replace(/-/g, ' ')}
                      {matchedOfficer.appointed_on
                        ? ` since ${formatDate(matchedOfficer.appointed_on)}`
                        : ''}
                    </span>
                    <ChevronRight size={13} color="var(--faintest)" />
                  </Link>
                  <div style={{ fontSize: 11, color: 'var(--faint)', marginTop: 6 }}>
                    Matched by name — the register does not link the two records.
                  </div>
                </>
              ) : (
                <>
                  <div style={microLabelStyle}>Address</div>
                  <div
                    style={{
                      fontSize: 12.5,
                      color: 'var(--text-3)',
                      lineHeight: 1.55,
                      marginTop: 8,
                      textWrap: 'pretty',
                    }}
                  >
                    {[
                      psc.address?.premises,
                      psc.address?.address_line_1,
                      psc.address?.locality,
                      psc.address?.postal_code,
                    ]
                      .filter(Boolean)
                      .join(', ') || '—'}
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </Panel>
  );
};

const OwnershipTab = ({ data, isMobile }) => {
  const { psc, ensurePsc, loading, officers } = data;
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    ensurePsc();
  }, [ensurePsc]);

  if (loading.psc && !psc) {
    return <div style={{ ...monoStyle, fontSize: 11.5, color: 'var(--muted)' }}>Loading PSC…</div>;
  }

  const items = psc?.items ?? [];
  const activeCount = psc?.active_count ?? items.filter((p) => !p.ceased_on).length;
  const ceasedCount = psc?.ceased_count ?? items.filter((p) => p.ceased_on).length;

  const visible = items.filter((p) => {
    const ceased = Boolean(p.ceased_on || p.ceased);
    if (filter === 'active') return !ceased;
    if (filter === 'ceased') return ceased;
    return true;
  });

  return (
    <div>
      <p
        style={{
          fontSize: 13,
          color: 'var(--muted)',
          maxWidth: 620,
          lineHeight: 1.55,
          margin: '0 0 16px',
          textWrap: 'pretty',
        }}
      >
        Persons with significant control — who actually owns and controls the company, as notified
        to the register. Percentages are declared in bands, not exact figures.
      </p>

      {items.length === 0 ? (
        <Panel>
          <EmptyState>
            No persons with significant control on record. Some companies file a statement instead
            of naming a PSC.
          </EmptyState>
        </Panel>
      ) : (
        <>
          <div style={{ marginBottom: 14 }}>
            <Segmented
              value={filter}
              onChange={setFilter}
              options={[
                { value: 'all', label: 'All', count: items.length },
                { value: 'active', label: 'Active', count: activeCount },
                { value: 'ceased', label: 'Ceased', count: ceasedCount },
              ]}
            />
          </div>

          {visible.map((entry, i) => (
            <PscPanel key={entry.etag ?? i} psc={entry} officers={officers} isMobile={isMobile} />
          ))}
        </>
      )}
    </div>
  );
};

export default OwnershipTab;
