import React from 'react';
import { CircleAlert } from 'lucide-react';
import { PROVENANCE } from '../lib/riskScore';
import { useIsMobile } from '../hooks/useIsMobile';

/* The risk band: a gauge plus its five contributing factors, pinned under the
 * company header on every tab.
 *
 * The old app reduced this to a HIGH/MEDIUM/LOW string from three hardcoded
 * checks, buried in a 900px modal. Showing the factors is the point -- a score
 * with no breakdown is not something you can act on.
 *
 * The provenance line is part of the design, not optional chrome. This is a
 * heuristic over public register data, never a credit rating. */

const TONE_COLOUR = { good: 'var(--good)', warn: 'var(--warn)', bad: 'var(--bad)' };

// Circumference of r=42 is 2 * PI * 42 = 263.9.
const CIRCUMFERENCE = 263.9;

const Gauge = ({ total, band }) => (
  <div style={{ position: 'relative', width: 74, height: 74, flexShrink: 0 }}>
    <svg width="74" height="74" viewBox="0 0 100 100" style={{ transform: 'rotate(-90deg)' }}>
      <circle cx="50" cy="50" r="42" fill="none" stroke="#22272f" strokeWidth="10" />
      <circle
        cx="50"
        cy="50"
        r="42"
        fill="none"
        stroke={band.colour}
        strokeWidth="10"
        strokeLinecap="round"
        strokeDasharray={`${(total / 100) * CIRCUMFERENCE} ${CIRCUMFERENCE}`}
      />
    </svg>
    <div
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: 'var(--font-mono)',
        fontSize: 24,
        fontWeight: 700,
      }}
    >
      {total}
    </div>
  </div>
);

const microLabel = {
  fontFamily: 'var(--font-mono)',
  fontSize: 9.5,
  letterSpacing: '0.14em',
  textTransform: 'uppercase',
  color: 'var(--dim)',
};

const Bar = ({ ratio, colour, height = 3, width }) => (
  <div
    style={{
      height,
      width: width ?? '100%',
      background: 'var(--track)',
      borderRadius: 2,
      overflow: 'hidden',
      flexShrink: 0,
    }}
  >
    <div style={{ width: `${Math.round(ratio * 100)}%`, height: '100%', background: colour }} />
  </div>
);

const FactorCell = ({ factor, last }) => {
  const colour = TONE_COLOUR[factor.tone];
  return (
    <div
      style={{
        padding: '14px 15px',
        borderRight: last ? 'none' : '1px solid var(--border)',
        minWidth: 0,
      }}
    >
      <div style={microLabel}>{factor.label}</div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 3, margin: '7px 0 8px' }}>
        <span
          style={{ fontFamily: 'var(--font-mono)', fontSize: 20, fontWeight: 700, color: colour }}
        >
          {factor.points}
        </span>
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--faint)' }}>
          /{factor.max}
        </span>
      </div>
      <Bar ratio={factor.points / factor.max} colour={colour} />
      <div
        style={{
          fontSize: 11.5,
          color: 'var(--muted)',
          marginTop: 9,
          lineHeight: 1.45,
          textWrap: 'pretty',
        }}
      >
        {factor.detail}
      </div>
    </div>
  );
};

const FactorRow = ({ factor }) => {
  const colour = TONE_COLOUR[factor.tone];
  return (
    <div style={{ padding: '7px 0' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ ...microLabel, flex: 1, minWidth: 0 }}>{factor.label}</div>
        <Bar ratio={factor.points / factor.max} colour={colour} width={52} />
        <div
          style={{
            width: 42,
            textAlign: 'right',
            fontFamily: 'var(--font-mono)',
            fontSize: 11.5,
            color: colour,
            flexShrink: 0,
          }}
        >
          {factor.points}
          <span style={{ color: 'var(--faint)' }}>/{factor.max}</span>
        </div>
      </div>
      <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 4, lineHeight: 1.45 }}>
        {factor.detail}
      </div>
    </div>
  );
};

const RiskBand = ({ score }) => {
  const isMobile = useIsMobile();
  if (!score) return null;

  const { total, band, factors } = score;

  return (
    <div style={{ marginTop: 20 }}>
      <div
        style={{
          border: '1px solid var(--border-strong)',
          borderRadius: 8,
          background: 'var(--panel-head)',
          overflow: 'hidden',
          display: 'grid',
          gridTemplateColumns: isMobile ? '1fr' : '230px 1fr',
        }}
      >
        <div
          style={{
            padding: '17px 19px',
            background: 'var(--band)',
            display: 'flex',
            alignItems: 'center',
            gap: 16,
            borderRight: isMobile ? 'none' : '1px solid var(--border)',
            borderBottom: isMobile ? '1px solid var(--border)' : 'none',
          }}
        >
          <Gauge total={total} band={band} />
          <div style={{ minWidth: 0 }}>
            <div style={microLabel}>Risk score</div>
            <div style={{ fontSize: 19, fontWeight: 600, color: band.colour, margin: '4px 0 2px' }}>
              {band.label}
            </div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--dim)' }}>
              {total} / 100
            </div>
          </div>
        </div>

        {isMobile ? (
          <div style={{ padding: '6px 16px 12px' }}>
            {factors.map((factor) => (
              <FactorRow key={factor.key} factor={factor} />
            ))}
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)' }}>
            {factors.map((factor, i) => (
              <FactorCell key={factor.key} factor={factor} last={i === factors.length - 1} />
            ))}
          </div>
        )}
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: 7,
          marginTop: 9,
          fontSize: 11.5,
          color: 'var(--faint)',
          lineHeight: 1.5,
          textWrap: 'pretty',
        }}
      >
        <CircleAlert size={12} style={{ flexShrink: 0, marginTop: 2 }} />
        <span>{PROVENANCE}</span>
      </div>
    </div>
  );
};

export default RiskBand;
