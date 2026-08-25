import React from 'react';
import { TONE, statusTone, microLabelStyle } from './uiTokens';

/* Shared primitives for the redesign. All styling stays inline style={{}} on
 * design tokens -- no Tailwind, no CSS modules, no styled-components. These
 * exist so the same chip, panel and bar are not re-typed in eleven screens. */

export const Chip = ({ tone = 'neutral', children, style }) => {
  const t = TONE[tone] ?? TONE.neutral;
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        height: 22,
        padding: '0 9px',
        borderRadius: 5,
        background: t.tint,
        border: `1px solid ${t.border}`,
        color: t.fg,
        fontFamily: 'var(--font-mono)',
        fontSize: 10,
        letterSpacing: '0.1em',
        textTransform: 'uppercase',
        whiteSpace: 'nowrap',
        ...style,
      }}
    >
      {children}
    </span>
  );
};

export const StatusChip = ({ status, style }) => (
  <Chip tone={statusTone(status)} style={style}>
    {String(status ?? 'unknown').replace(/-/g, ' ')}
  </Chip>
);

/* A neutral chip for document types (AA, CS01, MR01, ...). */
export const TypeChip = ({ children }) => (
  <span
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      padding: '2px 6px',
      borderRadius: 4,
      background: 'var(--raised)',
      color: 'var(--muted)',
      fontFamily: 'var(--font-mono)',
      fontSize: 9.5,
      letterSpacing: '0.1em',
      whiteSpace: 'nowrap',
    }}
  >
    {children}
  </span>
);

export const Panel = ({ label, action, children, style, bodyStyle }) => (
  <section
    style={{
      background: 'var(--surface)',
      border: '1px solid var(--border)',
      borderRadius: 8,
      overflow: 'hidden',
      ...style,
    }}
  >
    {(label || action) && (
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          padding: '12px 16px',
          background: 'var(--panel-head)',
        }}
      >
        <span style={{ ...microLabelStyle, flex: 1, minWidth: 0 }}>{label}</span>
        {action}
      </header>
    )}
    <div style={bodyStyle}>{children}</div>
  </section>
);

export const ScoreBar = ({ score, colour, width = 40 }) => (
  <div
    style={{
      width,
      height: 4,
      background: 'var(--track)',
      borderRadius: 2,
      overflow: 'hidden',
      flexShrink: 0,
    }}
  >
    <div
      style={{
        width: `${Math.max(0, Math.min(100, score))}%`,
        height: '100%',
        background: colour,
      }}
    />
  </div>
);

/* Metadata rows use dot separators on desktop. On mobile the dots are REMOVED
 * and the row becomes a column -- wrapping them leaves orphaned dots at line
 * ends. */
export const MetaRow = ({ items, isMobile, style }) => {
  const visible = items.filter(Boolean);
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: isMobile ? 'column' : 'row',
        alignItems: isMobile ? 'flex-start' : 'center',
        gap: isMobile ? 3 : 12,
        minWidth: 0,
        ...style,
      }}
    >
      {visible.map((item, i) => (
        <React.Fragment key={i}>
          {!isMobile && i > 0 && (
            <span
              style={{
                width: 3,
                height: 3,
                borderRadius: '50%',
                background: 'var(--faintest)',
                flexShrink: 0,
              }}
            />
          )}
          <span style={{ minWidth: 0 }}>{item}</span>
        </React.Fragment>
      ))}
    </div>
  );
};

export const EmptyState = ({ children }) => (
  <div style={{ padding: '28px 16px', textAlign: 'center', fontSize: 13, color: 'var(--muted)' }}>
    {children}
  </div>
);
