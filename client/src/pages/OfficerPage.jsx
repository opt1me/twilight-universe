import React, { useEffect, useMemo, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Network, ChevronRight, FileText } from 'lucide-react';
import { Panel, StatusChip, Chip, ScoreBar, EmptyState, MetaRow } from '../components/ui';
import { monoStyle, buttonStyle, linkActionStyle, fieldLabelStyle } from '../components/uiTokens';
import { useBreadcrumb, useLastCompany } from '../components/shellContext';
import { useCompanyData } from '../context/companyDataStore';
import { useIsMobile } from '../hooks/useIsMobile';
import { defaultFetcher } from '../context/companyFetcher';
import { calculateRiskScore } from '../lib/riskScore';
import { filingsNamingOfficer } from '../lib/officerNameMatch';
import { isLiveAppointment, isEndedStatus } from '../lib/companyShape';
import { formatFiling } from '../lib/formatFiling';
import { fetchDocumentBlob } from '../lib/documents';
import { saveAs } from 'file-saver';

/* Officer profile: appointments across every company, plus the filings from the
 * originating company's cached history that name this person. */

const SCORE_LIMIT = 6;
const SCORE_DELAY_MS = 150;

const formatDate = (value) => {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

const monthYear = (dob) => {
  if (!dob?.year) return null;
  if (!dob.month) return String(dob.year);
  const name = new Date(2000, dob.month - 1, 1).toLocaleDateString('en-GB', { month: 'short' });
  return `${name} ${dob.year}`;
};

const initialsOf = (name) =>
  String(name ?? '')
    .split(/[\s,]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase() || '—';

const StatCard = ({ label, value, note, colour }) => (
  <div
    style={{
      background: 'var(--surface)',
      border: '1px solid var(--border)',
      borderRadius: 8,
      padding: '13px 15px',
    }}
  >
    <div style={fieldLabelStyle}>{label}</div>
    <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginTop: 6 }}>
      <span style={{ ...monoStyle, fontSize: 21, fontWeight: 700, color: colour ?? 'var(--text)' }}>
        {value}
      </span>
      <span style={{ fontSize: 12, color: 'var(--muted)', minWidth: 0 }}>{note}</span>
    </div>
  </div>
);

const OfficerPage = () => {
  const { officerId } = useParams();
  const isMobile = useIsMobile();
  const originCompany = useLastCompany();
  const companyData = useCompanyData(originCompany);

  const [appointments, setAppointments] = useState(null);
  const [officerName, setOfficerName] = useState('');
  const [details, setDetails] = useState(null);
  const [scores, setScores] = useState({});
  const [sortByRisk, setSortByRisk] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await defaultFetcher.officerAppointments(officerId);
        if (cancelled) return;
        setAppointments(data?.items ?? []);
        setOfficerName(data?.name ?? '');
        setDetails({
          nationality: data?.items?.[0]?.nationality,
          residence: data?.items?.[0]?.country_of_residence,
          occupation: data?.items?.[0]?.occupation,
          dateOfBirth: data?.date_of_birth ?? data?.items?.[0]?.date_of_birth,
        });
      } catch {
        if (!cancelled) setError(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [officerId]);

  useBreadcrumb(
    useMemo(
      () =>
        originCompany
          ? [
              { label: originCompany, to: `/company/${originCompany}/overview` },
              { label: officerName || 'Officer' },
            ]
          : [{ label: 'Search', to: '/' }, { label: officerName || 'Officer' }],
      [originCompany, officerName]
    )
  );

  /* Score the linked companies lazily and sequentially -- four calls each. */
  useEffect(() => {
    if (!appointments || appointments.length === 0) return undefined;
    let cancelled = false;
    (async () => {
      for (const appointment of appointments.slice(0, SCORE_LIMIT)) {
        const number = appointment?.appointed_to?.company_number;
        if (cancelled || !number) continue;
        try {
          const [profile, officers, insolvency, charges] = await Promise.all([
            defaultFetcher.profile(number),
            defaultFetcher.officers(number),
            defaultFetcher.insolvency(number),
            defaultFetcher.charges(number),
          ]);
          if (cancelled) return;
          setScores((prev) => ({
            ...prev,
            [number]: calculateRiskScore({
              profile,
              officers: officers?.items ?? [],
              insolvency,
              charges: charges?.items ?? [],
              profileOverdueOnly: true,
            }),
          }));
        } catch {
          // Leave the row unscored.
        }
        await new Promise((r) => setTimeout(r, SCORE_DELAY_MS));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [appointments]);

  const documents = useMemo(
    () => filingsNamingOfficer(companyData.filings, officerName),
    [companyData.filings, officerName]
  );

  const gutter = isMobile ? 'var(--gutter-mobile)' : 'var(--gutter)';

  if (error) {
    return (
      <div style={{ padding: gutter }}>
        <Panel>
          <EmptyState>Could not load that officer.</EmptyState>
        </Panel>
      </div>
    );
  }

  if (!appointments) {
    return (
      <div style={{ padding: gutter }}>
        <div style={{ ...monoStyle, fontSize: 11.5, color: 'var(--muted)' }}>Loading officer…</div>
      </div>
    );
  }

  // Companies House leaves resigned_on empty on appointments at dissolved
  // companies, so counting by that alone reported a director as "currently
  // active" at companies that no longer exist.
  const live = appointments.filter(isLiveAppointment);
  const endedCompanies = appointments.filter(
    (a) => !a.resigned_on && isEndedStatus(a.appointed_to?.company_status)
  );
  const scored = Object.values(scores);
  const highest = scored.length
    ? scored.reduce((best, s) => (s.total > best.total ? s : best), scored[0])
    : null;
  const highestName = highest
    ? appointments.find((a) => scores[a.appointed_to?.company_number]?.total === highest.total)
        ?.appointed_to?.company_name
    : null;
  const firstYear = appointments
    .map((a) => a.appointed_on)
    .filter(Boolean)
    .sort()[0]
    ?.slice(0, 4);

  const rows = sortByRisk
    ? [...appointments].sort(
        (a, b) =>
          (scores[b.appointed_to?.company_number]?.total ?? -1) -
          (scores[a.appointed_to?.company_number]?.total ?? -1)
      )
    : appointments;

  return (
    <div style={{ padding: gutter, display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' }}>
        <div
          style={{
            width: 52,
            height: 52,
            borderRadius: 10,
            background: 'var(--raised)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            ...monoStyle,
            fontSize: 17,
            fontWeight: 700,
            color: 'var(--muted)',
            flexShrink: 0,
          }}
        >
          {initialsOf(officerName)}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h1
            style={{
              fontSize: isMobile ? 24 : 30,
              fontWeight: 600,
              letterSpacing: '-0.02em',
              lineHeight: 1.15,
              margin: 0,
              textWrap: 'pretty',
            }}
          >
            {officerName || 'Officer'}
          </h1>
          <MetaRow
            isMobile={isMobile}
            style={{ marginTop: 9, fontSize: 13, color: 'var(--muted)' }}
            items={[
              details?.dateOfBirth ? (
                <>
                  Born <span style={monoStyle}>{monthYear(details.dateOfBirth)}</span>
                </>
              ) : null,
              [details?.nationality, details?.residence].filter(Boolean).join(' · ') || null,
              details?.occupation || null,
            ]}
          />
        </div>
        {originCompany && (
          <Link to={`/company/${originCompany}/network`} style={buttonStyle('ghost')}>
            <Network size={14} />
            Network
          </Link>
        )}
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: isMobile ? '1fr 1fr' : 'repeat(4, 1fr)',
          gap: 12,
        }}
      >
        <StatCard
          label="Appointments"
          value={appointments.length}
          note={`across ${new Set(appointments.map((a) => a.appointed_to?.company_number)).size} companies`}
        />
        <StatCard
          label="Currently active"
          value={live.length}
          colour={live.length ? 'var(--good)' : 'var(--muted)'}
          note={
            endedCompanies.length
              ? `${endedCompanies.length} more at dissolved`
              : live.length
                ? 'at live companies'
                : 'none current'
          }
        />
        <StatCard
          label="Highest linked risk"
          value={highest ? highest.total : '—'}
          colour={highest ? highest.band.colour : undefined}
          note={highestName ?? 'scoring…'}
        />
        <StatCard
          label="First appointment"
          value={firstYear ?? '—'}
          note={firstYear ? `${new Date().getFullYear() - Number(firstYear)} years of history` : ''}
        />
      </div>

      <Panel
        label="Appointments"
        action={
          <button onClick={() => setSortByRisk((v) => !v)} style={linkActionStyle}>
            {sortByRisk ? 'Sort by date' : 'Sort by risk'}
          </button>
        }
      >
        {rows.map((appointment, i) => {
          const company = appointment.appointed_to ?? {};
          const number = company.company_number;
          const score = scores[number];
          return (
            <Link
              key={`${number}-${i}`}
              to={number ? `/company/${number}/overview` : '#'}
              style={{
                display: 'grid',
                gridTemplateColumns: isMobile ? '1fr 14px' : '1.6fr 120px 90px 100px 14px',
                gap: 14,
                alignItems: 'center',
                padding: '13px 16px',
                borderBottom: '1px solid var(--hairline)',
                color: 'inherit',
                textDecoration: 'none',
              }}
            >
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 14, fontWeight: 500 }}>
                    {company.company_name ?? 'Company'}
                  </span>
                  {number === originCompany && <Chip tone="accent">Current view</Chip>}
                </div>
                <div style={{ ...monoStyle, fontSize: 12, color: 'var(--muted)', marginTop: 3 }}>
                  {[number, String(appointment.officer_role ?? '').replace(/-/g, ' ')]
                    .filter(Boolean)
                    .join(' · ')}
                </div>
              </div>

              {!isMobile && (
                <div>
                  <div style={{ ...monoStyle, fontSize: 12.5, color: 'var(--text-2)' }}>
                    {formatDate(appointment.appointed_on) ?? '—'}
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--dim)', marginTop: 2 }}>
                    {appointment.resigned_on
                      ? `to ${formatDate(appointment.resigned_on)}`
                      : isEndedStatus(company.company_status)
                        ? 'until dissolution'
                        : 'present'}
                  </div>
                </div>
              )}

              {!isMobile && <StatusChip status={company.company_status ?? 'unknown'} />}

              {!isMobile && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {score ? (
                    <>
                      <ScoreBar score={score.total} colour={score.band.colour} />
                      <span
                        style={{
                          ...monoStyle,
                          fontSize: 13,
                          fontWeight: 700,
                          color: score.band.colour,
                        }}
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
        })}
      </Panel>

      {originCompany && (
        <Panel
          label="Documents naming this officer"
          action={
            <span style={{ fontSize: 12, color: 'var(--dim)' }}>
              Matched by surname and forename
            </span>
          }
        >
          {companyData.filings == null ? (
            <EmptyState>
              Open the company&rsquo;s Filings tab first — this reads its cached history.
            </EmptyState>
          ) : documents.length === 0 ? (
            <EmptyState>No filings in the cached history name this officer.</EmptyState>
          ) : (
            documents.slice(0, 12).map((doc, i) => {
              const info = formatFiling(doc);
              return (
                <div
                  key={doc.transaction_id ?? i}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    flexWrap: 'wrap',
                    padding: '13px 16px',
                    borderBottom: '1px solid var(--hairline)',
                  }}
                >
                  {doc.type && (
                    <span
                      style={{
                        ...monoStyle,
                        fontSize: 9.5,
                        letterSpacing: '0.1em',
                        padding: '2px 6px',
                        borderRadius: 4,
                        background: 'var(--raised)',
                        color: 'var(--muted)',
                      }}
                    >
                      {doc.type}
                    </span>
                  )}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13.5, fontWeight: 500 }}>{info.title}</div>
                    {info.subtitle && (
                      <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>
                        {info.subtitle}
                      </div>
                    )}
                  </div>
                  <span style={{ ...monoStyle, fontSize: 12, color: 'var(--muted)' }}>
                    {formatDate(doc.date)}
                  </span>
                  {doc.links?.document_metadata && (
                    <button
                      onClick={async () => {
                        const blob = await fetchDocumentBlob(doc);
                        if (blob) saveAs(blob, `${doc.type ?? 'filing'}-${doc.date}.pdf`);
                      }}
                      style={{ ...buttonStyle('ghost', 28), color: 'var(--accent)' }}
                    >
                      <FileText size={13} />
                      PDF
                    </button>
                  )}
                </div>
              );
            })
          )}
        </Panel>
      )}
    </div>
  );
};

export default OfficerPage;
