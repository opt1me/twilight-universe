import React, { useEffect, useRef, useState } from 'react';
import { Download, FileSpreadsheet, FileText, LoaderCircle } from 'lucide-react';
import { buttonStyle, monoStyle } from './uiTokens';

/* Two exports, one button.
 *
 *   XLSX — the data. Every field, typed, filterable, a sheet per section.
 *   PDF  — the formatted report. Something you can hand to someone.
 *
 * Both read the same model (lib/exportModel.js), so a field added to a screen
 * reaches both. The renderers are dynamically imported at click time -- exceljs
 * and jsPDF together are well over a megabyte and do not belong in the bundle
 * everyone loads. */

const ExportMenu = ({ onExport, disabled, label = 'Export', compact }) => {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (event) => {
      if (ref.current && !ref.current.contains(event.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const run = async (format) => {
    setBusy(format);
    setError(false);
    setOpen(false);
    try {
      await onExport(format);
    } catch {
      setError(true);
    } finally {
      setBusy(null);
    }
  };

  const items = [
    {
      format: 'xlsx',
      Icon: FileSpreadsheet,
      title: 'Excel workbook',
      note: 'Every field, one sheet per section',
    },
    {
      format: 'pdf',
      Icon: FileText,
      title: 'PDF report',
      note: 'Formatted, with the risk breakdown',
    },
  ];

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button
        onClick={() => setOpen((v) => !v)}
        disabled={disabled || Boolean(busy)}
        style={{ ...buttonStyle('primary'), opacity: disabled ? 0.5 : 1 }}
      >
        {busy ? <LoaderCircle size={14} className="animate-spin" /> : <Download size={14} />}
        {busy ? (busy === 'xlsx' ? 'Building…' : 'Rendering…') : compact ? '' : label}
      </button>

      {error && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            right: 0,
            zIndex: 30,
            whiteSpace: 'nowrap',
            padding: '7px 10px',
            borderRadius: 6,
            background: 'var(--bad-tint)',
            border: '1px solid rgba(212, 97, 75, 0.28)',
            color: 'var(--text-2)',
            fontSize: 12,
          }}
        >
          Export failed. Try again.
        </div>
      )}

      {open && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            right: 0,
            zIndex: 30,
            width: 258,
            padding: 5,
            background: 'var(--surface)',
            border: '1px solid var(--border-strong)',
            borderRadius: 8,
            boxShadow: '0 12px 28px rgba(0, 0, 0, 0.45)',
          }}
        >
          {items.map(({ format, Icon, title, note }) => (
            <button
              key={format}
              onClick={() => run(format)}
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 10,
                width: '100%',
                padding: '9px 10px',
                background: 'transparent',
                border: 'none',
                borderRadius: 6,
                cursor: 'pointer',
                textAlign: 'left',
                color: 'var(--text)',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--panel-head)')}
              onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
            >
              <Icon size={15} color="var(--accent)" style={{ flexShrink: 0, marginTop: 1 }} />
              <span style={{ minWidth: 0 }}>
                <span style={{ display: 'block', fontSize: 13, fontWeight: 500 }}>{title}</span>
                <span
                  style={{ display: 'block', fontSize: 11.5, color: 'var(--muted)', marginTop: 2 }}
                >
                  {note}
                </span>
              </span>
              <span
                style={{
                  ...monoStyle,
                  marginLeft: 'auto',
                  fontSize: 9.5,
                  letterSpacing: '0.1em',
                  color: 'var(--faint)',
                  flexShrink: 0,
                }}
              >
                {format.toUpperCase()}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default ExportMenu;
