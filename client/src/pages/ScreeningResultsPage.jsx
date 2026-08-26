import React, { useMemo, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ChevronRight,
  RotateCw,
  LoaderCircle,
  CircleCheckBig,
  ArrowDown,
  ArrowUp,
} from 'lucide-react';
import { Panel, StatusChip, ScoreBar, EmptyState } from '../components/ui';
import { fieldLabelStyle, monoStyle, buttonStyle } from '../components/uiTokens';
import ExportMenu from '../components/ExportMenu';
import { useBreadcrumb } from '../components/shellContext';
import { useScreening } from '../context/screeningStore';
import { useIsMobile } from '../hooks/useIsMobile';

/* Screening results. Rows fill in as each company completes -- the run is
 * sequential, so there is always something to look at while it finishes. */

const COLUMNS = [
  { key: 'name', label: 'Company', width: '1.9fr', get: (m) => m.identity.name },
  { key: 'status', label: 'Status', width: '100px' },
  {
    key: 'charges',
    label: 'Charges',
    width: '62px',
    numeric: true,
    get: (m) => m.charges.outstanding,
  },
  {
    key: 'insolvency',
    label: 'Insolv.',
    width: '56px',
    numeric: true,
    get: (m) => m.insolvency.cases,
  },
  {
    key: 'officers',
    label: 'Officers',
    width: '66px',
    numeric: true,
    get: (m) => m.officers.total,
  },
  { key: 'risk', label: 'Risk', width: '130px', numeric: true, get: (m) => m.risk.total ?? -1 },
];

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
      <span style={{ fontSize: 12, color: 'var(--muted)' }}>{note}</span>
    </div>
  </div>
);

const ScreeningResultsPage = () => {
  const { runId } = useParams();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const { runs } = useScreening();
  const run = runs[runId];

  const [sort, setSort] = useState({ key: 'risk', dir: 'desc' });

  useBreadcrumb(
    useMemo(
      () => [
        { label: 'Bulk', to: '/screening/new' },
        { label: run ? `${run.progress.total} companies` : 'Run' },
      ],
      [run]
    )
  );

  // Memoised: `run?.models ?? []` is a fresh array whenever the run is absent,
  // which would invalidate the sort on every render.
  const models = useMemo(() => run?.models ?? [], [run]);

  const sorted = useMemo(() => {
    const column = COLUMNS.find((c) => c.key === sort.key);
    const get = column?.get ?? ((m) => m.identity.name ?? '');
    return [...models].sort((a, b) => {
      const av = get(a);
      const bv = get(b);
      const cmp =
        typeof av === 'number' && typeof bv === 'number'
          ? av - bv
          : String(av).localeCompare(String(bv));
      return sort.dir === 'desc' ? -cmp : cmp;
    });
  }, [models, sort]);

  const gutter = isMobile ? 'var(--gutter-mobile)' : 'var(--gutter)';

  if (!run) {
    return (
      <div style={{ padding: gutter }}>
        <Panel>
          <EmptyState>
            That run is not in this session. A screening run is a snapshot, not a saved record —{' '}
            <Link to="/screening/new" style={{ color: 'var(--accent)' }}>
              start a new one
            </Link>
            .
          </EmptyState>
        </Panel>
      </div>
    );
  }

  const high = models.filter((m) => m.risk.band === 'High').length;
  const insolvent = models.filter((m) => m.insolvency.cases > 0).length;
  const outstanding = models.reduce((sum, m) => sum + m.charges.outstanding, 0);
  const withCharges = models.filter((m) => m.charges.outstanding > 0).length;
  const scores = models.map((m) => m.risk.total).filter((n) => n != null);
  const median = scores.length
    ? [...scores].sort((a, b) => a - b)[Math.floor(scores.length / 2)]
    : '—';

  const runExport = async (format) => {
    const label = `${models.length}-companies`;
    if (format === 'xlsx') {
      const { exportScreeningXlsx } = await import('../lib/exportXlsx');
      return exportScreeningXlsx(models, { runLabel: label });
    }
    const { exportScreeningPdf } = await import('../lib/exportPdf');
    return exportScreeningPdf(models, { runLabel: `${models.length} companies` });
  };

  const gridColumns = isMobile ? '1fr 80px 13px' : `${COLUMNS.map((c) => c.width).join(' ')} 13px`;

  const toggleSort = (key) =>
    setSort((prev) => ({ key, dir: prev.key === key && prev.dir === 'desc' ? 'asc' : 'desc' }));

  return (
    <div style={{ padding: gutter, display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h1 style={{ fontSize: 22, fontWeight: 600, letterSpacing: '-0.015em', margin: 0 }}>
            Screening results
          </h1>
          <div style={{ ...monoStyle, fontSize: 11.5, color: 'var(--muted)', marginTop: 7 }}>
            {run.progress.total} companies
            {run.startedAt
              ? ` · run ${new Date(run.startedAt).toLocaleString('en-GB', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}`
              : ''}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={() => navigate('/screening/new')} style={buttonStyle('ghost')}>
            <RotateCw size={14} />
            {!isMobile && 'New run'}
          </button>
          <ExportMenu
            onExport={runExport}
            disabled={models.length === 0}
            compact={isMobile}
            label="Export"
          />
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: isMobile ? '1fr 1fr' : 'repeat(4, 1fr)',
          gap: 12,
        }}
      >
        <StatCard label="High risk" value={high} colour="var(--bad)" note="score 60+" />
        <StatCard
          label="Insolvency on record"
          value={insolvent}
          colour={insolvent ? 'var(--bad)' : undefined}
          note="companies"
        />
        <StatCard
          label="Outstanding charges"
          value={outstanding}
          colour={outstanding ? 'var(--warn)' : undefined}
          note={`across ${withCharges} companies`}
        />
        <StatCard label="Median score" value={median} note="of those scored" />
      </div>

      <Panel>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: gridColumns,
            gap: 14,
            padding: '11px 16px',
            background: 'var(--panel-head)',
          }}
        >
          {(isMobile ? [COLUMNS[0], COLUMNS[5]] : COLUMNS).map((column) => (
            <button
              key={column.key}
              onClick={() => toggleSort(column.key)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 4,
                justifyContent: column.numeric ? 'flex-end' : 'flex-start',
                background: 'none',
                border: 'none',
                padding: 0,
                cursor: 'pointer',
                ...monoStyle,
                fontSize: 9.5,
                letterSpacing: '0.14em',
                textTransform: 'uppercase',
                color: sort.key === column.key ? 'var(--text-3)' : 'var(--dim)',
              }}
            >
              {column.label}
              {sort.key === column.key &&
                (sort.dir === 'desc' ? <ArrowDown size={10} /> : <ArrowUp size={10} />)}
            </button>
          ))}
          <span />
        </div>

        {sorted.length === 0 ? (
          <EmptyState>Fetching the first company…</EmptyState>
        ) : (
          sorted.map((model, i) => (
            <Link
              key={model.identity.number ?? i}
              to={model.identity.number ? `/company/${model.identity.number}/overview` : '#'}
              style={{
                display: 'grid',
                gridTemplateColumns: gridColumns,
                gap: 14,
                alignItems: 'center',
                padding: '12px 16px',
                borderBottom: '1px solid var(--hairline)',
                color: 'inherit',
                textDecoration: 'none',
              }}
            >
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 13.5, fontWeight: 500 }}>{model.identity.name ?? '—'}</div>
                <div style={{ ...monoStyle, fontSize: 11.5, color: 'var(--muted)', marginTop: 3 }}>
                  {model.identity.number}
                  {model.failed ? ' · could not be fetched' : ''}
                </div>
              </div>

              {!isMobile && <StatusChip status={model.identity.status ?? 'unknown'} />}

              {!isMobile && (
                <span
                  style={{
                    ...monoStyle,
                    textAlign: 'right',
                    fontSize: 12.5,
                    color:
                      model.charges.outstanding > 2
                        ? 'var(--bad)'
                        : model.charges.outstanding > 0
                          ? 'var(--warn)'
                          : 'var(--muted)',
                  }}
                >
                  {model.charges.outstanding}
                </span>
              )}

              {!isMobile && (
                <span
                  style={{
                    ...monoStyle,
                    textAlign: 'right',
                    fontSize: 12.5,
                    color: model.insolvency.cases ? 'var(--bad)' : 'var(--muted)',
                  }}
                >
                  {model.insolvency.cases}
                </span>
              )}

              {!isMobile && (
                <span
                  style={{
                    ...monoStyle,
                    textAlign: 'right',
                    fontSize: 12.5,
                    color: 'var(--muted)',
                  }}
                >
                  {model.officers.total}
                </span>
              )}

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  justifyContent: 'flex-end',
                }}
              >
                {model.risk.total != null ? (
                  <>
                    <ScoreBar
                      score={model.risk.total}
                      colour={model.risk.colour}
                      width={isMobile ? 32 : 70}
                    />
                    <span
                      style={{
                        ...monoStyle,
                        width: 20,
                        textAlign: 'right',
                        fontSize: 13,
                        fontWeight: 700,
                        color: model.risk.colour,
                      }}
                    >
                      {model.risk.total}
                    </span>
                  </>
                ) : (
                  <span style={{ ...monoStyle, fontSize: 11, color: 'var(--faintest)' }}>—</span>
                )}
              </div>

              <ChevronRight size={13} color="var(--faintest)" />
            </Link>
          ))
        )}
      </Panel>

      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <span style={{ ...monoStyle, fontSize: 11, color: 'var(--faint)' }}>
          {sorted.length} of {run.progress.total} shown
        </span>
        <span
          style={{
            ...monoStyle,
            marginLeft: 'auto',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 7,
            fontSize: 11,
            color: 'var(--faint)',
          }}
        >
          {run.status === 'running' ? (
            <>
              <LoaderCircle size={12} className="animate-spin" color="var(--accent)" />
              {run.progress.done} of {run.progress.total} fetched · {run.progress.requests} requests
            </>
          ) : (
            <>
              <CircleCheckBig size={12} color="var(--good)" />
              {run.progress.done} of {run.progress.total} fetched · {run.progress.requests} requests
            </>
          )}
        </span>
      </div>
    </div>
  );
};

export default ScreeningResultsPage;
