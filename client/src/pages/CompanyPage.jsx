import React, { useMemo, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { ExternalLink, Copy, Check } from 'lucide-react';
import { useCompanyData } from '../context/companyDataStore';
import { useBreadcrumb } from '../components/shellContext';
import { useIsMobile } from '../hooks/useIsMobile';
import { COMPANY_TABS } from '../lib/routing';
import { calculateRiskScore } from '../lib/riskScore';
import RiskBand from '../components/RiskBand';
import { StatusChip, MetaRow } from '../components/ui';
import { buttonStyle, monoStyle } from '../components/uiTokens';
import OverviewTab from '../components/tabs/OverviewTab';
import ExportMenu from '../components/ExportMenu';
import { buildCompanyExport } from '../lib/exportModel';
import ChargesTab from '../components/tabs/ChargesTab';
import FilingsTab from '../components/tabs/FilingsTab';
import OfficersTab from '../components/tabs/OfficersTab';
import OwnershipTab from '../components/tabs/OwnershipTab';
import NetworkTab from '../components/tabs/NetworkTab';
import ErrorBoundary from '../components/ErrorBoundary';

/* The company spine: shared header, risk band and tab rail. The header does not
 * remount between tabs -- the route is /company/:number/:tab on one component,
 * so switching tabs keeps the header, the score and the cache in place. */

const CH_URL = 'https://find-and-update.company-information.service.gov.uk/company';

const formatDate = (value) => {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

const TabRail = ({ number, active, counts }) => (
  <div
    className="no-scrollbar"
    style={{
      display: 'flex',
      gap: 3,
      marginTop: 20,
      borderBottom: '1px solid var(--border)',
    }}
  >
    {COMPANY_TABS.map((tab) => {
      const isActive = tab.slug === active;
      const count = counts[tab.slug];
      return (
        <Link
          key={tab.slug}
          to={`/company/${number}/${tab.slug}`}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 7,
            padding: '9px 14px',
            borderRadius: '6px 6px 0 0',
            marginBottom: -1,
            fontSize: 13.5,
            fontWeight: isActive ? 600 : 400,
            color: isActive ? 'var(--text)' : 'var(--muted)',
            background: isActive ? 'var(--panel-head)' : 'transparent',
            border: isActive ? '1px solid var(--border-strong)' : '1px solid transparent',
            borderBottomColor: isActive ? 'var(--panel-head)' : 'transparent',
            textDecoration: 'none',
            whiteSpace: 'nowrap',
          }}
        >
          {tab.label}
          {count != null && (
            <span style={{ ...monoStyle, fontSize: 11, color: 'var(--faint)' }}>
              {count.toLocaleString('en-GB')}
            </span>
          )}
        </Link>
      );
    })}
  </div>
);

const CompanyPage = () => {
  const { number, tab } = useParams();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const data = useCompanyData(number);
  const [copied, setCopied] = useState(false);

  const { profile, officers, insolvency, charges, officerCounts, loading } = data;
  const name = profile?.company_name || profile?.title || number;

  useBreadcrumb(useMemo(() => [{ label: 'Search', to: '/' }, { label: number }], [number]));

  /* Punctuality falls back to the authoritative overdue flags until filings are
   * loaded -- scoring it from an empty history would invent lateness. */
  const score = useMemo(
    () =>
      profile
        ? calculateRiskScore({
            profile,
            officers,
            insolvency,
            charges,
            accountsFilings: (data.filings || []).filter((f) => f.category === 'accounts'),
            profileOverdueOnly: !data.filings,
          })
        : null,
    [profile, officers, insolvency, charges, data.filings]
  );

  const counts = {
    filings: data.filingsTotal ?? null,
    charges: charges.length || null,
    officers: officerCounts?.total || officers.length || null,
    ownership: data.psc?.total_results ?? null,
  };

  const runExport = async (format) => {
    // Ownership and filing counts are lazy-loaded per tab. Pull them before
    // exporting so the file is complete whichever tabs were opened.
    const [pscData, filingsData] = await Promise.all([data.ensurePsc(), data.ensureFilings()]);
    const model = buildCompanyExport({
      profile,
      score,
      officers,
      charges,
      insolvency,
      psc: pscData ?? data.psc,
      filings: filingsData ?? data.filings,
    });
    if (format === 'xlsx') {
      const { exportCompanyXlsx } = await import('../lib/exportXlsx');
      return exportCompanyXlsx(model);
    }
    const { exportCompanyPdf } = await import('../lib/exportPdf');
    return exportCompanyPdf(model);
  };

  const copyNumber = () => {
    navigator.clipboard?.writeText(number);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading.core && !profile) {
    return (
      <div style={{ padding: isMobile ? 'var(--gutter-mobile)' : 'var(--gutter)' }}>
        <div style={{ ...monoStyle, fontSize: 11.5, color: 'var(--muted)' }}>Loading company…</div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div style={{ padding: isMobile ? 'var(--gutter-mobile)' : 'var(--gutter)' }}>
        <div
          style={{
            padding: '12px 14px',
            borderRadius: 7,
            background: 'var(--bad-tint)',
            border: '1px solid rgba(212, 97, 75, 0.28)',
            fontSize: 13,
            color: 'var(--text-2)',
          }}
        >
          Could not load company {number}.{' '}
          <button
            onClick={() => navigate('/')}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--accent)',
              cursor: 'pointer',
              padding: 0,
              fontSize: 13,
            }}
          >
            Back to search
          </button>
        </div>
      </div>
    );
  }

  const address = profile.registered_office_address || {};

  return (
    <div style={{ padding: isMobile ? 'var(--gutter-mobile)' : 'var(--gutter)' }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <StatusChip status={profile.company_status} />
            <span style={{ ...monoStyle, fontSize: 12, color: 'var(--muted)' }}>{number}</span>
            <button
              onClick={copyNumber}
              title="Copy company number"
              style={{
                background: 'none',
                border: 'none',
                padding: 0,
                cursor: 'pointer',
                color: copied ? 'var(--good)' : 'var(--dim)',
                display: 'inline-flex',
              }}
            >
              {copied ? <Check size={12} /> : <Copy size={12} />}
            </button>
          </div>

          <h1
            style={{
              fontSize: isMobile ? 24 : 30,
              fontWeight: 600,
              letterSpacing: '-0.02em',
              lineHeight: 1.15,
              margin: '10px 0 0',
              textWrap: 'pretty',
            }}
          >
            {name}
          </h1>

          <MetaRow
            isMobile={isMobile}
            style={{ marginTop: 10, fontSize: 13, color: 'var(--muted)' }}
            items={[
              profile.type ? String(profile.type).toUpperCase() : null,
              profile.date_of_creation ? (
                <>
                  Incorporated{' '}
                  <span style={{ ...monoStyle, color: '#c3c8d0' }}>
                    {formatDate(profile.date_of_creation)}
                  </span>
                </>
              ) : null,
              profile.date_of_cessation ? (
                <span style={{ color: 'var(--bad)' }}>
                  Dissolved <span style={monoStyle}>{formatDate(profile.date_of_cessation)}</span>
                </span>
              ) : null,
              address.locality || null,
            ]}
          />
        </div>

        <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
          <ExportMenu compact={isMobile} onExport={runExport} />
          <a
            href={`${CH_URL}/${number}`}
            target="_blank"
            rel="noopener noreferrer"
            style={buttonStyle('ghost')}
            title="View on Companies House"
          >
            <ExternalLink size={14} />
            {!isMobile && 'Companies House'}
          </a>
        </div>
      </div>

      <RiskBand score={score} />

      <TabRail number={number} active={tab} counts={counts} />

      <div style={{ paddingTop: 18 }}>
        <ErrorBoundary key={tab}>
          {tab === 'overview' && <OverviewTab data={data} number={number} isMobile={isMobile} />}
          {tab === 'filings' && <FilingsTab data={data} isMobile={isMobile} />}
          {tab === 'charges' && <ChargesTab data={data} isMobile={isMobile} />}
          {tab === 'officers' && <OfficersTab data={data} number={number} isMobile={isMobile} />}
          {tab === 'ownership' && <OwnershipTab data={data} isMobile={isMobile} />}
          {tab === 'network' && (
            <NetworkTab data={data} number={number} isMobile={isMobile} score={score} />
          )}
        </ErrorBoundary>
      </div>
    </div>
  );
};

export default CompanyPage;
