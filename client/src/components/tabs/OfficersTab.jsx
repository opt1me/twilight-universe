import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Network } from 'lucide-react';
import { Panel, StatusChip, EmptyState } from '../ui';
import { fieldLabelStyle, monoStyle, linkActionStyle } from '../uiTokens';
import { officerIdOf } from '../../lib/officerId';
import { officerStanding, isEndedStatus } from '../../lib/companyShape';

const formatDate = (value) => {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

/* The API gives month and year, never a full date of birth. Any UI implying a
 * full date is wrong, so this shows the year alone. */
const birthYear = (officer) => officer?.date_of_birth?.year ?? null;

const initialsOf = (name) =>
  String(name ?? '')
    .split(/[\s,]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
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

const Field = ({ label, value, mono }) => (
  <div style={{ minWidth: 0 }}>
    <div style={fieldLabelStyle}>{label}</div>
    <div
      style={{
        fontSize: 12.5,
        color: 'var(--text-2)',
        marginTop: 3,
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        ...(mono ? monoStyle : {}),
      }}
    >
      {value ?? '—'}
    </div>
  </div>
);

const OfficerCard = ({ officer, companyStatus }) => {
  const id = officerIdOf(officer);
  const divider = { borderTop: '1px solid var(--hairline)', paddingTop: 12, marginTop: 12 };

  return (
    <div
      style={{
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        borderRadius: 8,
        padding: '15px 16px',
        // Grid items default to min-width:auto, so this card would refuse to
        // shrink below the widest nowrap name and push the page sideways at
        // 390px. Long names ellipsis instead.
        minWidth: 0,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
        <div
          style={{
            width: 34,
            height: 34,
            borderRadius: 7,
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
          {initialsOf(officer.name)}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            style={{
              fontSize: 14.5,
              fontWeight: 600,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {officer.name}
          </div>
          <div style={{ fontSize: 12.5, color: 'var(--muted)', marginTop: 2 }}>
            {String(officer.officer_role ?? '').replace(/-/g, ' ') || '—'}
          </div>
        </div>
        <StatusChip status={officerStanding(officer, companyStatus)} />
      </div>

      <div
        style={{ ...divider, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, rowGap: 12 }}
      >
        <Field label="Appointed" value={formatDate(officer.appointed_on)} mono />
        <Field label="Resigned" value={formatDate(officer.resigned_on)} mono />
        <Field label="Occupation" value={officer.occupation} />
        <Field label="Born" value={birthYear(officer)} mono />
      </div>

      <div style={{ ...divider, display: 'flex', alignItems: 'center', gap: 12 }}>
        <span style={{ fontSize: 12.5, color: 'var(--muted)', flex: 1, minWidth: 0 }}>
          {[officer.nationality, officer.country_of_residence].filter(Boolean).join(' · ') || '—'}
        </span>
        {id && (
          <Link to={`/officer/${id}`} style={linkActionStyle}>
            Profile
            <ChevronRight size={13} />
          </Link>
        )}
      </div>
    </div>
  );
};

const OfficersTab = ({ data, number, isMobile }) => {
  const { officers, officerCounts, profile } = data;
  const companyStatus = profile?.company_status;
  const ended = isEndedStatus(companyStatus);
  const [filter, setFilter] = useState('all');

  const active = officers.filter((o) => !o.resigned_on);
  const resigned = officers.filter((o) => o.resigned_on);
  const visible = filter === 'active' ? active : filter === 'resigned' ? resigned : officers;

  if (officers.length === 0) {
    return (
      <Panel>
        <EmptyState>No officers on record for this company.</EmptyState>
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
            { value: 'all', label: 'All', count: officerCounts?.total ?? officers.length },
            {
              value: 'active',
              label: ended ? 'At dissolution' : 'Active',
              count: officerCounts?.active ?? active.length,
            },
            {
              value: 'resigned',
              label: 'Resigned',
              count: officerCounts?.resigned ?? resigned.length,
            },
          ]}
        />
        <Link to={`/company/${number}/network`} style={{ ...linkActionStyle, marginLeft: 'auto' }}>
          <Network size={13} />
          See these officers as a network
        </Link>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: isMobile ? '1fr' : 'repeat(auto-fill, minmax(330px, 1fr))',
          gap: 12,
        }}
      >
        {visible.map((officer, i) => (
          <OfficerCard
            key={officerIdOf(officer) ?? `${officer.name}-${i}`}
            officer={officer}
            companyStatus={companyStatus}
          />
        ))}
      </div>
    </div>
  );
};

export default OfficersTab;
