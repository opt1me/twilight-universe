import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { List, Plus, X, ArrowRight, LoaderCircle, Search } from 'lucide-react';
import { Panel, StatusChip, Chip } from '../components/ui';
import { microLabelStyle, monoStyle, buttonStyle, linkActionStyle } from '../components/uiTokens';
import { useBreadcrumb } from '../components/shellContext';
import { useScreening } from '../context/screeningStore';
import { useIsMobile } from '../hooks/useIsMobile';
import { defaultFetcher } from '../context/companyFetcher';
import {
  splitInput,
  classifyLine,
  markDuplicates,
  looksLikeCompanyNumber,
} from '../lib/screeningResolve';

/* Build a screening list.
 *
 * The old bulk mode split on /[\n,]+/ and turned every fragment straight into a
 * chip with no verification -- you found out what it had guessed only after the
 * run. Every line here is resolved against the register first, and the ones it
 * cannot resolve are shown as unresolved rather than quietly guessed. */

const RESOLVE_DELAY_MS = 120;

const STATE_TONE = { matched: 'good', duplicate: 'neutral', ambiguous: 'warn', 'not-found': 'bad' };
const STATE_LABEL = {
  matched: 'Matched',
  duplicate: 'Duplicate',
  ambiguous: 'Ambiguous',
  'not-found': 'Not found',
};
const ROW_BG = { ambiguous: 'var(--row-ambiguous)', 'not-found': 'var(--row-unresolved)' };

const ScreeningNewPage = () => {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const { startRun } = useScreening();

  const [raw, setRaw] = useState('');
  const [lines, setLines] = useState([]);
  const [resolving, setResolving] = useState(false);
  const [typeahead, setTypeahead] = useState({ query: '', results: [], busy: false });
  const runId = useRef(0);

  useBreadcrumb([{ label: 'Bulk', to: '/screening/new' }, { label: 'New list' }]);

  const resolve = useCallback(async (inputs) => {
    const id = ++runId.current;
    setResolving(true);
    const out = [];

    for (const input of inputs) {
      if (runId.current !== id) return;
      let candidates = [];
      try {
        if (looksLikeCompanyNumber(input)) {
          // Rule 1: a registration number resolves directly.
          const profile = await defaultFetcher.profile(input.trim().toUpperCase());
          candidates = profile ? [profile] : [];
        } else {
          // 50, not 10: page size costs no extra requests, and Companies
          // House ranks a misspelling poorly -- "Dyson Limted" puts the real
          // DYSON LIMITED at position 24. A narrow window throws it away.
          const data = await defaultFetcher.search(input, { items_per_page: 50 });
          candidates = data?.items ?? [];
        }
      } catch {
        candidates = [];
      }

      out.push({ input, ...classifyLine(input, candidates) });
      setLines(markDuplicates([...out]));
      await new Promise((r) => setTimeout(r, RESOLVE_DELAY_MS));
    }

    if (runId.current === id) setResolving(false);
  }, []);

  const onPaste = (value) => {
    setRaw(value);
    const inputs = splitInput(value);
    if (inputs.length === 0) {
      setLines([]);
      return;
    }
    resolve(inputs);
  };

  // Typeahead for adding one company at a time.
  useEffect(() => {
    const term = typeahead.query.trim();
    // Clearing happens inside the timer, not in the effect body: a synchronous
    // setState there cascades a render on every keystroke.
    const timer = setTimeout(async () => {
      if (term.length < 3) {
        setTypeahead((t) => (t.results.length ? { ...t, results: [] } : t));
        return;
      }
      setTypeahead((t) => ({ ...t, busy: true }));
      try {
        const data = await defaultFetcher.search(term, { items_per_page: 6 });
        setTypeahead((t) => ({ ...t, results: data?.items ?? [], busy: false }));
      } catch {
        setTypeahead((t) => ({ ...t, results: [], busy: false }));
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [typeahead.query]);

  const addCompany = (company) => {
    setLines((prev) =>
      markDuplicates([
        ...prev,
        {
          input: company.title || company.company_name,
          state: 'matched',
          matched: company,
          alternates: [],
          reason: `${company.company_number} · added from search`,
        },
      ])
    );
    setTypeahead({ query: '', results: [], busy: false });
  };

  const pickAlternate = (index, company) => {
    setLines((prev) =>
      markDuplicates(
        prev.map((line, i) =>
          i === index
            ? {
                ...line,
                state: 'matched',
                matched: company,
                alternates: [],
                reason: `${company.company_number} · chosen from ${line.alternates.length} matches`,
              }
            : line
        )
      )
    );
  };

  const removeLine = (index) =>
    setLines((prev) => markDuplicates(prev.filter((_, i) => i !== index)));

  const counts = lines.reduce((acc, l) => ({ ...acc, [l.state]: (acc[l.state] ?? 0) + 1 }), {});
  const ready = lines.filter((l) => l.state === 'matched');

  const run = () => {
    const id = startRun(
      ready.map((l) => ({
        company_number: l.matched.company_number,
        company_name: l.matched.company_name || l.matched.title,
      })),
      { startedAt: new Date().toISOString() }
    );
    navigate(`/screening/${id}`);
  };

  const gutter = isMobile ? 'var(--gutter-mobile)' : 'var(--gutter)';

  return (
    <div style={{ padding: gutter, display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div>
        <h1 style={{ fontSize: 22, fontWeight: 600, letterSpacing: '-0.015em', margin: 0 }}>
          New screening list
        </h1>
        <p style={{ fontSize: 13.5, color: 'var(--muted)', margin: '7px 0 0' }}>
          Paste, drop or search. Every line is resolved to a real company before anything runs.
        </p>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr',
          gap: 14,
          alignItems: 'start',
        }}
      >
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={async (e) => {
            e.preventDefault();
            const file = e.dataTransfer.files?.[0];
            if (file) onPaste(await file.text());
          }}
          style={{
            border: '1px dashed var(--border-focus)',
            borderRadius: 8,
            background: 'rgba(75, 184, 212, 0.04)',
            padding: '18px 18px 14px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <List size={15} color="var(--accent)" />
            <span style={{ ...microLabelStyle, color: 'var(--accent)' }}>Paste a list</span>
          </div>
          <textarea
            value={raw}
            onChange={(e) => onPaste(e.target.value)}
            placeholder={'ACME TRADING LIMITED\n08472913\nSmith & Sons Ltd'}
            style={{
              width: '100%',
              minHeight: 108,
              resize: 'vertical',
              background: 'transparent',
              border: 'none',
              outline: 'none',
              color: 'var(--text-3)',
              ...monoStyle,
              fontSize: 12.5,
              lineHeight: 1.85,
            }}
          />
          <div
            style={{
              borderTop: '1px solid var(--border)',
              marginTop: 10,
              paddingTop: 10,
              fontSize: 12,
              color: 'var(--dim)',
            }}
          >
            Names, numbers, commas, tabs or newlines — all fine. Or drop a CSV.
          </div>
        </div>

        <Panel style={{ padding: 18 }}>
          <div style={{ ...microLabelStyle, marginBottom: 12 }}>Or add one at a time</div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              height: 36,
              padding: '0 12px',
              background: 'var(--panel-head)',
              border: '1px solid var(--border-strong)',
              borderRadius: 6,
            }}
          >
            <Search size={14} color="var(--dim)" />
            <input
              value={typeahead.query}
              onChange={(e) => setTypeahead((t) => ({ ...t, query: e.target.value }))}
              placeholder="Company name or number"
              style={{
                flex: 1,
                minWidth: 0,
                background: 'transparent',
                border: 'none',
                outline: 'none',
                color: 'var(--text)',
                fontFamily: 'var(--font-sans)',
                fontSize: 13,
              }}
            />
            {typeahead.busy && (
              <LoaderCircle size={13} className="animate-spin" color="var(--dim)" />
            )}
          </div>

          {typeahead.results.length > 0 && (
            <div
              style={{
                marginTop: 10,
                background: 'var(--band)',
                border: '1px solid var(--border-strong)',
                borderRadius: 6,
                overflow: 'hidden',
              }}
            >
              {typeahead.results.map((company, i) => (
                <button
                  key={company.company_number ?? i}
                  onClick={() => addCompany(company)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    width: '100%',
                    padding: '10px 12px',
                    background: i === 0 ? 'var(--row-selected)' : 'transparent',
                    border: 'none',
                    borderTop: i > 0 ? '1px solid var(--hairline)' : 'none',
                    cursor: 'pointer',
                    textAlign: 'left',
                    color: 'var(--text)',
                  }}
                >
                  <Plus size={15} color="var(--accent)" style={{ flexShrink: 0 }} />
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: 'block', fontSize: 13, fontWeight: 500 }}>
                      {company.title}
                    </span>
                    <span
                      style={{
                        ...monoStyle,
                        display: 'block',
                        fontSize: 11,
                        color: 'var(--muted)',
                      }}
                    >
                      {[company.company_number, company.address_snippet]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </span>
                  <StatusChip status={company.company_status} />
                </button>
              ))}
            </div>
          )}
        </Panel>
      </div>

      {lines.length > 0 && (
        <Panel
          label={`${lines.length} line${lines.length === 1 ? '' : 's'}`}
          action={
            <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
              {[
                ['matched', 'var(--good)'],
                ['ambiguous', 'var(--warn)'],
                ['not-found', 'var(--bad)'],
              ].map(([state, colour]) => (
                <span
                  key={state}
                  style={{
                    ...monoStyle,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    fontSize: 11,
                    color: 'var(--muted)',
                  }}
                >
                  <span style={{ width: 7, height: 7, borderRadius: '50%', background: colour }} />
                  {counts[state] ?? 0} {STATE_LABEL[state].toLowerCase()}
                </span>
              ))}
              {resolving && (
                <LoaderCircle size={13} className="animate-spin" color="var(--accent)" />
              )}
            </div>
          }
        >
          {lines.map((line, index) => (
            <div key={`${line.input}-${index}`} style={{ background: ROW_BG[line.state] }}>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: isMobile ? '1fr 1.4fr 13px' : '190px 13px 1fr 110px 13px',
                  gap: 14,
                  alignItems: 'center',
                  padding: '13px 16px',
                  borderBottom: '1px solid var(--hairline)',
                }}
              >
                <span
                  style={{
                    ...monoStyle,
                    fontSize: 12.5,
                    color: 'var(--dim)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {line.input}
                </span>

                {!isMobile && <ArrowRight size={13} color="#3a414b" />}

                <div style={{ minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 13.5, fontWeight: 500 }}>
                      {line.matched
                        ? line.matched.company_name || line.matched.title
                        : STATE_LABEL[line.state]}
                    </span>
                    <Chip tone={STATE_TONE[line.state]}>{STATE_LABEL[line.state]}</Chip>
                  </div>
                  <div
                    style={{ ...monoStyle, fontSize: 11.5, color: 'var(--muted)', marginTop: 3 }}
                  >
                    {line.reason}
                  </div>
                </div>

                {!isMobile && <span />}

                <button
                  onClick={() => removeLine(index)}
                  title="Remove"
                  style={{
                    background: 'none',
                    border: 'none',
                    padding: 0,
                    cursor: 'pointer',
                    color: 'var(--faintest)',
                  }}
                >
                  <X size={13} />
                </button>
              </div>

              {line.state === 'ambiguous' && line.alternates.length > 0 && (
                <div
                  style={{
                    margin: '0 16px 13px',
                    background: 'var(--band)',
                    border: '1px solid var(--border-strong)',
                    borderRadius: 6,
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      ...microLabelStyle,
                      color: 'var(--warn)',
                      padding: '9px 12px',
                    }}
                  >
                    Pick the right one
                  </div>
                  {line.alternates.map((alt, j) => (
                    <button
                      key={alt.company_number ?? j}
                      onClick={() => pickAlternate(index, alt)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        width: '100%',
                        padding: '10px 12px',
                        background: 'transparent',
                        border: 'none',
                        borderTop: '1px solid var(--hairline)',
                        cursor: 'pointer',
                        textAlign: 'left',
                        color: 'var(--text)',
                      }}
                    >
                      <span
                        style={{
                          width: 14,
                          height: 14,
                          borderRadius: '50%',
                          border: '1px solid #3a414b',
                          flexShrink: 0,
                        }}
                      />
                      <span style={{ flex: 1, minWidth: 0, fontSize: 13 }}>
                        {alt.title || alt.company_name}
                        <span
                          style={{
                            ...monoStyle,
                            display: 'block',
                            fontSize: 11,
                            color: 'var(--muted)',
                            marginTop: 2,
                          }}
                        >
                          {[
                            alt.company_number,
                            alt.address_snippet,
                            alt.date_of_creation
                              ? `inc. ${String(alt.date_of_creation).slice(0, 4)}`
                              : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      </span>
                      <StatusChip status={alt.company_status} />
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </Panel>
      )}

      {lines.length > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 12.5, color: 'var(--muted)' }}>
            Unresolved lines are skipped, not guessed.
          </span>
          <span style={{ ...monoStyle, marginLeft: 'auto', fontSize: 11, color: 'var(--faint)' }}>
            {ready.length} ready · ~{ready.length * 5} requests
          </span>
          <button
            onClick={run}
            disabled={ready.length === 0 || resolving}
            style={{
              ...buttonStyle('primary', 34),
              opacity: ready.length === 0 || resolving ? 0.5 : 1,
            }}
          >
            Screen {ready.length} {ready.length === 1 ? 'company' : 'companies'}
            <ArrowRight size={14} />
          </button>
        </div>
      )}

      {lines.length === 0 && !resolving && (
        <div style={{ fontSize: 12.5, color: 'var(--dim)' }}>
          Nothing to screen yet — paste a list or search above.{' '}
          <button
            onClick={() => onPaste('Tesco plc\n08472913\nDyson Limited')}
            style={linkActionStyle}
          >
            Try an example
          </button>
        </div>
      )}
    </div>
  );
};

export default ScreeningNewPage;
