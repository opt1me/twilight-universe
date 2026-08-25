import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { StatusChip, ScoreBar } from './ui';
import { monoStyle } from './uiTokens';
import { officerIdOf } from '../lib/officerId';
import { companyNameOf, companyAddressOf } from '../lib/companyShape';

/* Replaces CompanyCard and DirectorCard. The 340px card grid is retired --
 * cards cost too much vertical space for a due-diligence read, so results are a
 * table.
 *
 * Search and profile payloads have different shapes: search gives `title` and
 * `address_snippet`, a profile gives `company_name` and a
 * registered_office_address object. Both are handled here, which is what
 * CompanyCard.test.jsx pinned down before this replaced it. */

const formatDate = (value) => {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

const rowStyle = (isMobile, columns) => ({
  display: 'grid',
  gridTemplateColumns: isMobile ? '1fr 14px' : columns,
  gap: 14,
  alignItems: 'center',
  padding: '14px 16px',
  borderBottom: '1px solid var(--hairline)',
  color: 'inherit',
  textDecoration: 'none',
});

export const CompanyResultRow = ({ company, score, isMobile }) => {
  const number = company.company_number;
  const address = companyAddressOf(company);

  return (
    <Link to={`/company/${number}/overview`} style={rowStyle(isMobile, '1fr 96px 92px 14px')}>
      <div style={{ minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 9, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 14, fontWeight: 500 }}>{companyNameOf(company)}</span>
          {company.company_status && <StatusChip status={company.company_status} />}
        </div>
        <div
          style={{
            ...monoStyle,
            fontSize: 12,
            color: 'var(--muted)',
            marginTop: 4,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {[number, address].filter(Boolean).join(' · ')}
        </div>
      </div>

      {!isMobile && (
        <span style={{ ...monoStyle, fontSize: 12.5, color: 'var(--muted)' }}>
          {formatDate(company.date_of_creation) ?? '—'}
        </span>
      )}

      {/* Scores are hidden on mobile -- four calls per row is not worth it on a
          phone. */}
      {!isMobile && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {score ? (
            <>
              <ScoreBar score={score.total} colour={score.band.colour} />
              <span
                style={{ ...monoStyle, fontSize: 13, fontWeight: 700, color: score.band.colour }}
              >
                {score.total}
              </span>
            </>
          ) : (
            <span style={{ ...monoStyle, fontSize: 11, color: 'var(--faintest)' }}>—</span>
          )}
        </div>
      )}

      <ChevronRight size={14} color="var(--faintest)" />
    </Link>
  );
};

export const OfficerResultRow = ({ officer, isMobile }) => {
  const id = officerIdOf(officer);
  const name = officer.title || officer.name || 'Officer';
  const body = (
    <>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 14, fontWeight: 500 }}>{name}</div>
        <div
          style={{
            ...monoStyle,
            fontSize: 12,
            color: 'var(--muted)',
            marginTop: 4,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {[officer.address_snippet, officer.description].filter(Boolean).join(' · ')}
        </div>
      </div>

      {!isMobile && (
        <span style={{ ...monoStyle, fontSize: 12.5, color: 'var(--muted)' }}>
          {officer.appointment_count != null ? `${officer.appointment_count} appts` : '—'}
        </span>
      )}
      {!isMobile && <span />}

      <ChevronRight size={14} color="var(--faintest)" />
    </>
  );

  return id ? (
    <Link to={`/officer/${id}`} style={rowStyle(isMobile, '1fr 96px 92px 14px')}>
      {body}
    </Link>
  ) : (
    <div style={rowStyle(isMobile, '1fr 96px 92px 14px')}>{body}</div>
  );
};

export default CompanyResultRow;
