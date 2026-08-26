/* Design-token values shared by the UI primitives. Kept out of ui.jsx so that
 * file exports only components and react-refresh can hot-reload them. */

/* Status -> colour, used consistently in every table, chip and node. */
export const statusTone = (status) => {
  const value = String(status ?? '').toLowerCase();
  if (value === 'active') return 'good';
  if (value.includes('liquidation')) return 'bad';
  if (value === 'dissolved' || value.includes('closed')) return 'neutral';
  return 'warn';
};

export const TONE = {
  good: { fg: 'var(--good)', tint: 'var(--good-tint)', border: 'rgba(87, 185, 138, 0.28)' },
  warn: { fg: 'var(--warn)', tint: 'var(--warn-tint)', border: 'rgba(209, 154, 75, 0.28)' },
  bad: { fg: 'var(--bad)', tint: 'var(--bad-tint)', border: 'rgba(212, 97, 75, 0.28)' },
  neutral: {
    fg: 'var(--neutral)',
    tint: 'var(--neutral-tint)',
    border: 'rgba(139, 146, 158, 0.28)',
  },
  accent: { fg: 'var(--accent)', tint: 'var(--accent-tint)', border: 'rgba(75, 184, 212, 0.28)' },
};

export const microLabelStyle = {
  fontFamily: 'var(--font-mono)',
  fontSize: 9.5,
  letterSpacing: '0.14em',
  textTransform: 'uppercase',
  color: 'var(--muted)',
};

export const fieldLabelStyle = {
  fontFamily: 'var(--font-mono)',
  fontSize: 9,
  letterSpacing: '0.12em',
  textTransform: 'uppercase',
  color: 'var(--faint)',
};

export const monoStyle = { fontFamily: 'var(--font-mono)' };

export const buttonStyle = (variant = 'ghost', height = 32) => {
  const base = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    height,
    padding: '0 12px',
    borderRadius: 6,
    fontFamily: 'var(--font-sans)',
    fontSize: 13,
    fontWeight: variant === 'primary' ? 600 : 400,
    cursor: 'pointer',
    textDecoration: 'none',
    whiteSpace: 'nowrap',
  };
  if (variant === 'primary') {
    return { ...base, background: 'var(--accent)', color: 'var(--accent-ink)', border: 'none' };
  }
  return {
    ...base,
    background: 'var(--panel-head)',
    color: 'var(--text-3)',
    border: '1px solid var(--border-strong)',
  };
};

export const linkActionStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 5,
  background: 'none',
  border: 'none',
  padding: 0,
  color: 'var(--accent)',
  fontFamily: 'var(--font-sans)',
  fontSize: 12.5,
  cursor: 'pointer',
  textDecoration: 'none',
};
