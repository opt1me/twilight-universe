import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { Panel, StatusChip, ScoreBar, EmptyState } from '../ui';
import { monoStyle } from '../uiTokens';
import { officerIdOf } from '../../lib/officerId';
import { isLiveAppointment } from '../../lib/companyShape';
import { defaultFetcher } from '../../context/companyFetcher';
import { calculateRiskScore } from '../../lib/riskScore';

/* Every company the subject's officers also hold appointments at.
 *
 * The most expensive screen in the app, so the cost is stated up front and
 * bounded: a capped number of officers, fetched sequentially with a delay, and
 * linked companies scored afterwards rather than before the graph appears.
 *
 * A 2-hop view was designed and deliberately cut -- it multiplies into hundreds
 * of requests. Do not reinstate it without an explicit opt-in and a shown
 * request count. */

const MAX_OFFICERS = 5;
const MAX_SCORED = 6;
const DELAY_MS = 120;

// Fixed radial positions, from the design. No force simulation -- with at most
// five officers the layout is known in advance and a solver would only make it
// move about between renders.
const OFFICER_POS = [
  [26, 26],
  [26, 74],
  [74, 26],
  [74, 74],
  [50, 88],
];
const LINKED_POS = [
  [8, 10],
  [8, 46],
  [8, 86],
  [92, 10],
  [92, 46],
  [92, 86],
];

const initialsOf = (name) =>
  String(name ?? '')
    .split(/[\s,]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase() || '—';

const Node = ({ x, y, size, fill, ring, badge, badgeColour, badgeSize, label }) => (
  <div
    style={{
      position: 'absolute',
      left: `${x}%`,
      top: `${y}%`,
      transform: 'translate(-50%, -50%)',
      width: 130,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: 6,
      pointerEvents: 'none',
    }}
  >
    <div
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        background: fill,
        border: `2px solid ${ring}`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        ...monoStyle,
        fontSize: badgeSize,
        fontWeight: 700,
        color: badgeColour,
        flexShrink: 0,
      }}
    >
      {badge}
    </div>
    <span
      style={{
        fontSize: 10.5,
        color: 'var(--muted)',
        textAlign: 'center',
        lineHeight: 1.3,
        overflow: 'hidden',
        display: '-webkit-box',
        WebkitLineClamp: 2,
        WebkitBoxOrient: 'vertical',
      }}
    >
      {label}
    </span>
  </div>
);

const Graph = ({ subject, officers, linked, scores }) => {
  const edges = [];
  officers.forEach((officer, i) => {
    const pos = OFFICER_POS[i];
    if (!pos) return;
    edges.push({ from: [50, 44], to: pos, stroke: '#2f6b7d', width: 1.4 });
  });
  linked.forEach((company, i) => {
    const pos = LINKED_POS[i];
    if (!pos) return;
    const viaIndex = officers.findIndex((o) => company.via.includes(o.name));
    const from = OFFICER_POS[viaIndex] ?? [50, 44];
    const score = scores[company.number]?.total;
    edges.push({
      from,
      to: pos,
      stroke: score >= 60 ? 'rgba(212,97,75,0.5)' : '#242a32',
      width: 1,
    });
  });

  return (
    <div
      style={{
        position: 'relative',
        height: 420,
        border: '1px solid var(--border)',
        borderRadius: 8,
        background: '#101317',
        backgroundImage: 'radial-gradient(#1a1e24 1px, transparent 1px)',
        backgroundSize: '22px 22px',
        overflow: 'hidden',
      }}
    >
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
      >
        {edges.map((edge, i) => (
          <line
            key={i}
            x1={edge.from[0]}
            y1={edge.from[1]}
            x2={edge.to[0]}
            y2={edge.to[1]}
            stroke={edge.stroke}
            strokeWidth={edge.width}
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>

      <Node
        x={50}
        y={44}
        size={58}
        fill="var(--accent)"
        ring="#7fd0e5"
        badge={subject.score?.total ?? '—'}
        badgeColour="var(--accent-ink)"
        badgeSize={17}
        label={subject.name}
      />

      {officers.slice(0, MAX_OFFICERS).map((officer, i) => (
        <Node
          key={officer.id ?? i}
          x={OFFICER_POS[i][0]}
          y={OFFICER_POS[i][1]}
          size={38}
          fill="var(--raised)"
          ring="var(--muted)"
          badge={initialsOf(officer.name)}
          badgeColour="var(--muted)"
          badgeSize={11}
          label={officer.name}
        />
      ))}

      {linked.slice(0, LINKED_POS.length).map((company, i) => {
        const score = scores[company.number];
        const high = (score?.total ?? 0) >= 60;
        return (
          <Node
            key={company.number ?? i}
            x={LINKED_POS[i][0]}
            y={LINKED_POS[i][1]}
            size={high ? 44 : 34}
            fill="var(--raised)"
            ring={score ? score.band.colour : 'var(--border-chip)'}
            badge={score?.total ?? '—'}
            badgeColour={score ? score.band.colour : 'var(--faintest)'}
            badgeSize={12}
            label={company.name}
          />
        );
      })}
    </div>
  );
};

const Legend = () => (
  <div
    style={{
      display: 'flex',
      flexWrap: 'wrap',
      gap: 18,
      padding: '10px 14px',
      marginTop: 12,
      border: '1px solid var(--border)',
      borderRadius: 7,
      background: 'var(--surface)',
    }}
  >
    {[
      ['This company', 'var(--accent)'],
      ['Officer', 'var(--muted)'],
      ['High risk', 'var(--bad)'],
      ['High-risk path', 'rgba(212,97,75,0.6)'],
    ].map(([label, colour]) => (
      <span
        key={label}
        style={{
          ...monoStyle,
          display: 'inline-flex',
          alignItems: 'center',
          gap: 7,
          fontSize: 10,
          letterSpacing: '0.1em',
          textTransform: 'uppercase',
          color: 'var(--dim)',
        }}
      >
        <span style={{ width: 9, height: 9, borderRadius: '50%', background: colour }} />
        {label}
      </span>
    ))}
  </div>
);

const GroupedList = ({ officers, scores }) => (
  <Panel>
    {officers.map((officer, i) => (
      <div key={officer.id ?? i}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 11,
            padding: '12px 14px',
            background: 'var(--panel-head)',
          }}
        >
          <div
            style={{
              width: 28,
              height: 28,
              borderRadius: '50%',
              background: 'var(--raised)',
              border: '2px solid var(--muted)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              ...monoStyle,
              fontSize: 10,
              fontWeight: 700,
              color: 'var(--muted)',
              flexShrink: 0,
            }}
          >
            {initialsOf(officer.name)}
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 13.5, fontWeight: 500 }}>{officer.name}</div>
            <div
              style={{
                ...monoStyle,
                fontSize: 10.5,
                letterSpacing: '0.1em',
                textTransform: 'uppercase',
                color: 'var(--dim)',
                marginTop: 2,
              }}
            >
              {officer.role} · {officer.companies.length} other{' '}
              {officer.companies.length === 1 ? 'company' : 'companies'}
            </div>
          </div>
        </div>

        {officer.companies.length === 0 ? (
          <div style={{ padding: '11px 14px 11px 26px', fontSize: 12.5, color: 'var(--dim)' }}>
            No other appointments
          </div>
        ) : (
          officer.companies.map((company, j) => {
            const score = scores[company.number];
            return (
              <Link
                key={company.number ?? j}
                to={`/company/${company.number}/overview`}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '11px 14px 11px 26px',
                  borderTop: '1px solid var(--hairline)',
                  color: 'inherit',
                  textDecoration: 'none',
                }}
              >
                <span
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: '50%',
                    background: score ? score.band.colour : 'var(--faintest)',
                    flexShrink: 0,
                  }}
                />
                <span style={{ flex: 1, minWidth: 0, fontSize: 13, color: 'var(--text-2)' }}>
                  {company.name}
                </span>
                <span
                  style={{
                    ...monoStyle,
                    fontSize: 13,
                    fontWeight: 700,
                    color: score ? score.band.colour : 'var(--faintest)',
                  }}
                >
                  {score?.total ?? '—'}
                </span>
                <ChevronRight size={13} color="var(--faintest)" />
              </Link>
            );
          })
        )}
      </div>
    ))}
  </Panel>
);

const NetworkTab = ({ data, number, isMobile, score }) => {
  const { officers, profile } = data;
  const [graph, setGraph] = useState(null);
  const [scores, setScores] = useState({});
  const [requests, setRequests] = useState(0);

  // Only officers currently serving -- a resigned director's other companies
  // are not this company's network.
  const subjects = useMemo(
    () =>
      officers
        .filter((o) => isLiveAppointment({ resigned_on: o.resigned_on, appointed_to: profile }))
        .slice(0, MAX_OFFICERS)
        .map((o) => ({ id: officerIdOf(o), name: o.name, role: o.officer_role })),
    [officers, profile]
  );

  useEffect(() => {
    // The empty case is derived below rather than set here: a synchronous
    // setState in an effect body cascades an extra render.
    if (subjects.length === 0) return undefined;
    let cancelled = false;

    (async () => {
      const built = [];
      let count = 0;
      for (const officer of subjects) {
        if (cancelled) return;
        let companies = [];
        if (officer.id) {
          try {
            const data = await defaultFetcher.officerAppointments(officer.id);
            count += 1;
            companies = (data?.items ?? [])
              .map((a) => ({
                number: a.appointed_to?.company_number,
                name: a.appointed_to?.company_name,
                status: a.appointed_to?.company_status,
              }))
              .filter((c) => c.number && c.number !== number);
          } catch {
            companies = [];
          }
        }
        built.push({ ...officer, companies });
        setRequests(count);
        await new Promise((r) => setTimeout(r, DELAY_MS));
      }
      if (cancelled) return;

      const seen = new Map();
      for (const officer of built) {
        for (const company of officer.companies) {
          const existing = seen.get(company.number);
          if (existing) existing.via.push(officer.name);
          else seen.set(company.number, { ...company, via: [officer.name] });
        }
      }
      setGraph({ officers: built, linked: [...seen.values()] });
    })();

    return () => {
      cancelled = true;
    };
  }, [subjects, number]);

  // Score the linked companies after the graph is on screen, not before.
  useEffect(() => {
    if (!graph || graph.linked.length === 0) return undefined;
    let cancelled = false;
    (async () => {
      for (const company of graph.linked.slice(0, MAX_SCORED)) {
        if (cancelled) return;
        try {
          const [p, o, i, c] = await Promise.all([
            defaultFetcher.profile(company.number),
            defaultFetcher.officers(company.number),
            defaultFetcher.insolvency(company.number),
            defaultFetcher.charges(company.number),
          ]);
          if (cancelled) return;
          setRequests((n) => n + 4);
          setScores((prev) => ({
            ...prev,
            [company.number]: calculateRiskScore({
              profile: p,
              officers: o?.items ?? [],
              insolvency: i,
              charges: c?.items ?? [],
              profileOverdueOnly: true,
            }),
          }));
        } catch {
          // Unscored node keeps a neutral ring.
        }
        await new Promise((r) => setTimeout(r, DELAY_MS));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [graph]);

  if (subjects.length === 0) {
    return (
      <Panel>
        <EmptyState>
          No serving officers to build a network from
          {profile?.date_of_cessation ? ' — this company is dissolved.' : '.'}
        </EmptyState>
      </Panel>
    );
  }

  if (!graph) {
    return (
      <div style={{ ...monoStyle, fontSize: 11.5, color: 'var(--muted)' }}>
        Reading officer appointments…
      </div>
    );
  }

  const linkedSorted = [...graph.linked].sort(
    (a, b) => (scores[b.number]?.total ?? -1) - (scores[a.number]?.total ?? -1)
  );

  /* The graph places nodes at fixed positions -- three down each side -- so the
   * order matters visually. Grouping by the officer they hang off keeps each
   * officer's companies on one side instead of running edges across the canvas.
   * The table below stays sorted by risk, which is what you read it for. */
  const linkedForGraph = [...graph.linked].sort((a, b) => {
    const side = (c) => graph.officers.findIndex((o) => c.via.includes(o.name));
    const byOfficer = side(a) - side(b);
    if (byOfficer !== 0) return byOfficer;
    return (scores[b.number]?.total ?? -1) - (scores[a.number]?.total ?? -1);
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' }}>
        <p
          style={{
            flex: 1,
            minWidth: 0,
            fontSize: 13,
            color: 'var(--muted)',
            maxWidth: 640,
            lineHeight: 1.55,
            margin: 0,
            textWrap: 'pretty',
          }}
        >
          {isMobile
            ? `Every company the ${subjects.length} serving officers of this company also hold appointments at, grouped by officer.`
            : `Every company the ${subjects.length} serving officers of this company also hold appointments at. Ring size is that company's risk score.`}
        </p>
        <span style={{ ...monoStyle, fontSize: 10.5, color: 'var(--faint)', whiteSpace: 'nowrap' }}>
          {subjects.length} officers · {requests} requests
        </span>
      </div>

      {isMobile ? (
        <GroupedList officers={graph.officers} scores={scores} />
      ) : (
        <>
          <Graph
            subject={{ name: profile?.company_name ?? number, score }}
            officers={graph.officers}
            linked={linkedForGraph}
            scores={scores}
          />
          <Legend />
        </>
      )}

      <Panel label={`Linked companies · ${graph.linked.length}`}>
        {linkedSorted.length === 0 ? (
          <EmptyState>These officers hold no other appointments.</EmptyState>
        ) : (
          linkedSorted.map((company, i) => {
            const score = scores[company.number];
            return (
              <Link
                key={company.number ?? i}
                to={`/company/${company.number}/overview`}
                style={{
                  display: 'grid',
                  gridTemplateColumns: isMobile ? '1fr 14px' : '1fr 110px 92px 14px',
                  gap: 14,
                  alignItems: 'center',
                  padding: '12px 16px',
                  borderBottom: '1px solid var(--hairline)',
                  color: 'inherit',
                  textDecoration: 'none',
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 500 }}>{company.name}</div>
                  <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 3 }}>
                    via {company.via.join(', ')}
                  </div>
                </div>
                {!isMobile && <StatusChip status={company.status ?? 'unknown'} />}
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
                      <span style={{ ...monoStyle, fontSize: 11, color: 'var(--faintest)' }}>
                        —
                      </span>
                    )}
                  </div>
                )}
                <ChevronRight size={14} color="var(--faintest)" />
              </Link>
            );
          })
        )}
      </Panel>

      {graph.linked.length > MAX_SCORED && (
        <div style={{ ...monoStyle, fontSize: 11, color: 'var(--faint)' }}>
          Scored the {MAX_SCORED} most connected · {graph.linked.length - MAX_SCORED} more shown
          unscored. A 2-hop view was deliberately not built — it multiplies into hundreds of
          requests.
        </div>
      )}
    </div>
  );
};

export default NetworkTab;
