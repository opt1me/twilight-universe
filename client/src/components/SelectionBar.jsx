import React from 'react';
import { Download, Check, CircleCheckBig } from 'lucide-react';
import { monoStyle, buttonStyle, linkActionStyle } from './uiTokens';

/* The bulk-download affordance, shared by the Filings tab and the officer
 * profile.
 *
 * It is always visible when there is anything downloadable, because the earlier
 * version only appeared once you had already selected something -- which meant
 * bulk download advertised itself exclusively to people who had already found
 * it. The resting state says what selecting does and offers select-all up
 * front; the active state takes over once something is ticked.
 *
 * Keeping the bar mounted in both states also stops the list jumping when you
 * tick the first checkbox. */

const Box = ({ checked, onClick, label }) => (
  <button
    onClick={onClick}
    role="checkbox"
    aria-checked={checked}
    aria-label={label}
    style={{
      width: 16,
      height: 16,
      borderRadius: 4,
      flexShrink: 0,
      cursor: onClick ? 'pointer' : 'default',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 0,
      background: checked ? 'var(--accent)' : 'var(--raised)',
      border: `1px solid ${checked ? 'var(--accent)' : 'var(--border-chip)'}`,
      color: checked ? 'var(--accent-ink)' : 'transparent',
    }}
  >
    <Check size={11} strokeWidth={3.4} />
  </button>
);

const SelectionBar = ({
  selectedCount = 0,
  selectableCount = 0,
  pageCount = null,
  noun = 'documents',
  onSelectAll,
  onClear,
  onDownload,
  progress = null,
}) => {
  if (selectableCount === 0) return null;

  const active = selectedCount > 0;
  const zipping = Boolean(progress);

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        flexWrap: 'wrap',
        padding: '10px 14px',
        // Fixed height in both states: the active bar carries a 30px button and
        // would otherwise grow and shove the list down as you tick the first box.
        minHeight: 50,
        borderRadius: 7,
        border: `1px solid ${active ? 'var(--border-focus)' : 'var(--border)'}`,
        background: active ? 'rgba(75, 184, 212, 0.07)' : 'var(--surface)',
      }}
    >
      {active ? (
        <Box checked onClick={onClear} label="Clear selection" />
      ) : (
        <CircleCheckBig size={15} color="var(--dim)" style={{ flexShrink: 0 }} />
      )}

      {active ? (
        <span style={{ fontSize: 13 }}>
          <span style={{ ...monoStyle, fontWeight: 700 }}>{selectedCount}</span> selected
          {pageCount != null && (
            <span style={{ color: 'var(--muted)' }}>
              {' '}
              · {pageCount.toLocaleString('en-GB')} {pageCount === 1 ? 'page' : 'pages'}
            </span>
          )}
        </span>
      ) : (
        <span style={{ fontSize: 12.5, color: 'var(--muted)' }}>
          Select {noun} to download them together as a ZIP
        </span>
      )}

      {selectedCount < selectableCount && (
        <button onClick={onSelectAll} style={linkActionStyle}>
          Select all {selectableCount.toLocaleString('en-GB')}
          {active ? '' : ' with documents'}
        </button>
      )}

      {active && (
        <>
          <button
            onClick={onClear}
            style={{ ...linkActionStyle, color: 'var(--muted)', marginLeft: 'auto' }}
          >
            Clear
          </button>
          <button onClick={onDownload} disabled={zipping} style={buttonStyle('primary', 30)}>
            <Download size={13} />
            {zipping ? `Building ${progress.done}/${progress.total}…` : 'Download ZIP'}
          </button>
        </>
      )}
    </div>
  );
};

export default SelectionBar;
