import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { Panel, StatusChip, EmptyState } from '../ui';
import { linkActionStyle, monoStyle } from '../uiTokens';
import { officerIdOf } from '../../lib/officerId';
import { officerStanding, officerCountsLabel, isEndedStatus } from '../../lib/companyShape';

const formatDate = (value) => {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

const Row = ({ label, value, mono }) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'flex-start',
      gap: 16,
      padding: '10px 0',
      borderBottom: '1px solid var(--hairline)',
      fontSize: 13,
    }}
  >
    <span style={{ color: 'var(--muted)', flexShrink: 0 }}>{label}</span>
    <span
      style={{
        marginLeft: 'auto',
        textAlign: 'right',
        color: 'var(--text-2)',
        minWidth: 0,
        ...(mono ? monoStyle : {}),
      }}
    >
      {value ?? '—'}
    </span>
  </div>
);

const addressLine = (address = {}) =>
  [
    address.address_line_1,
    address.address_line_2,
    address.locality,
    address.region,
    address.postal_code,
  ]
    .filter(Boolean)
    .join(', ') || null;

const Avatar = ({ name, size = 28 }) => {
  const initials = String(name ?? '')
    .split(/[\s,]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: 7,
        background: 'var(--raised)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: 'var(--font-mono)',
        fontSize: size >= 34 ? 12 : 11,
        fontWeight: 700,
        color: 'var(--muted)',
        flexShrink: 0,
      }}
    >
      {initials || '—'}
    </div>
  );
};

const OverviewTab = ({ data, number, isMobile }) => {
  const { profile, charges, officers } = data;
  const accounts = profile?.accounts || {};
  const confirmation = profile?.confirmation_statement || {};

  const outstanding = charges.filter((c) => !/^(fully-)?satisfied$/.test(String(c?.status ?? '')));
  const companyStatus = profile?.company_status;
  // Officers of a dissolved company keep an empty resigned_on, so "still there"
  // is not the same as "active".
  const remainingOfficers = officers.filter((o) => !o.resigned_on);

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr',
        gap: 18,
        alignItems: 'start',
      }}
    >
      <Panel label="Registered particulars" bodyStyle={{ padding: '2px 16px 6px' }}>
        <Row label="Registered office" value={addressLine(profile?.registered_office_address)} />
        <Row
          label="SIC codes"
          value={profile?.sic_codes?.length ? profile.sic_codes.join(', ') : null}
          mono
        />
        <Row
          label="Last accounts made up to"
          value={formatDate(accounts.last_accounts?.made_up_to)}
          mono
        />
        <Row label="Accounts next due" value={formatDate(accounts.next_due)} mono />
        <Row label="Confirmation statement due" value={formatDate(confirmation.next_due)} mono />
        <Row
          label="Accounts category"
          value={accounts.last_accounts?.type ? String(accounts.last_accounts.type) : null}
        />
        {profile?.date_of_cessation && (
          <Row label="Dissolved" value={formatDate(profile.date_of_cessation)} mono />
        )}
      </Panel>

      <Panel
        label={`Charges · ${outstanding.length} outstanding`}
        action={
          <Link to={`/company/${number}/charges`} style={linkActionStyle}>
            View all
          </Link>
        }
        bodyStyle={{ padding: '2px 16px 6px' }}
      >
        {charges.length === 0 ? (
          <EmptyState>No charges on record.</EmptyState>
        ) : (
          charges.slice(0, 5).map((charge, i) => (
            <div
              key={charge.charge_number ?? i}
              style={{ padding: '11px 0', borderBottom: '1px solid var(--hairline)' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: 13.5, fontWeight: 500, flex: 1, minWidth: 0 }}>
                  {charge.persons_entitled?.[0]?.name ||
                    charge.classification?.description ||
                    'Registered charge'}
                </span>
                <StatusChip status={charge.status} />
              </div>
              <div style={{ ...monoStyle, fontSize: 12, color: 'var(--muted)', marginTop: 5 }}>
                {[formatDate(charge.created_on), charge.classification?.description]
                  .filter(Boolean)
                  .join(' · ')}
              </div>
            </div>
          ))
        )}
      </Panel>

      <Panel
        label={`Officers · ${officerCountsLabel(officers, companyStatus)}`}
        action={
          <Link to={`/company/${number}/officers`} style={linkActionStyle}>
            View all
          </Link>
        }
        style={isMobile ? undefined : { gridColumn: 'span 2' }}
        bodyStyle={{ padding: '2px 16px 6px' }}
      >
        {remainingOfficers.length === 0 ? (
          <EmptyState>
            {isEndedStatus(companyStatus)
              ? 'No officers were in post at dissolution.'
              : 'No active officers on record.'}
          </EmptyState>
        ) : (
          remainingOfficers.slice(0, 6).map((officer, i) => {
            const id = officerIdOf(officer);
            const inner = (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: isMobile ? '1fr 14px' : '1.4fr 1fr 1fr 90px 14px',
                  gap: 14,
                  alignItems: 'center',
                  padding: '11px 0',
                  borderBottom: '1px solid var(--hairline)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                  <Avatar name={officer.name} />
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: 13.5,
                        fontWeight: 500,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {officer.name}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>
                      {[
                        officer.officer_role
                          ? String(officer.officer_role).replace(/-/g, ' ')
                          : null,
                        officer.appointed_on ? `from ${formatDate(officer.appointed_on)}` : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </div>
                  </div>
                </div>

                {!isMobile && (
                  <>
                    <span style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                      {officer.occupation || '—'}
                    </span>
                    <span style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                      {officer.nationality || '—'}
                    </span>
                    <StatusChip status={officerStanding(officer, companyStatus)} />
                  </>
                )}

                <ChevronRight size={14} color="var(--faintest)" />
              </div>
            );

            return id ? (
              <Link
                key={id}
                to={`/officer/${id}`}
                style={{ display: 'block', color: 'inherit', textDecoration: 'none' }}
              >
                {inner}
              </Link>
            ) : (
              <div key={`${officer.name}-${i}`}>{inner}</div>
            );
          })
        )}
      </Panel>
    </div>
  );
};

export default OverviewTab;
