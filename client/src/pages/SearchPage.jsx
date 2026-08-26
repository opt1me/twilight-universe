import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Search, Building2, User, LoaderCircle, Plus } from 'lucide-react';
import { Panel, EmptyState } from '../components/ui';
import { microLabelStyle, monoStyle, linkActionStyle } from '../components/uiTokens';
import { CompanyResultRow, OfficerResultRow } from '../components/ResultRow';
import { useIsMobile } from '../hooks/useIsMobile';
import { useRecentSearches } from '../hooks/useRecentSearches';
import { defaultFetcher } from '../context/companyFetcher';
import { calculateRiskScore } from '../lib/riskScore';

/* Search. Results are a table, not the old 340px card grid.
 *
 * Risk scores cost four calls per row, so they are fetched lazily after first
 * paint, sequentially with a delay, and never block the results appearing. */

const DEBOUNCE_MS = 300;
const SCORE_DELAY_MS = 150;
const SCORE_LIMIT = 5;

const SearchPage = () => {
  const isMobile = useIsMobile();
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const { recent, remember } = useRecentSearches();

  const [params, setParams] = useSearchParams();
  // Seeded from the URL so /search?q=… deep-loads and is shareable, and so the
  // hero search on home carries its term through.
  const [type, setType] = useState(() =>
    params.get('type') === 'officer' ? 'officer' : 'company'
  );
  const [query, setQuery] = useState(() => params.get('q') ?? '');
  const [status, setStatus] = useState('idle');
  const [results, setResults] = useState([]);
  const [total, setTotal] = useState(0);
  const [scores, setScores] = useState({});

  const runId = useRef(0);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Debounced search, matching the 300ms the old app used.
  useEffect(() => {
    const term = query.trim();
    // Clearing happens in onChange, not here: a synchronous setState in an
    // effect body cascades an extra render on every keystroke.
    if (term.length < 3) return undefined;

    const id = ++runId.current;
    const timer = setTimeout(async () => {
      // Marked in flight when the debounce actually fires, not on every
      // keystroke -- that also keeps the spinner from flashing while typing.
      setStatus('searching');
      try {
        const data =
          type === 'company'
            ? await defaultFetcher.search(term, { items_per_page: 20 })
            : await defaultFetcher.searchOfficers(term, { items_per_page: 20 });
        if (runId.current !== id) return;
        setResults(data?.items ?? []);
        setTotal(data?.total_results ?? data?.items?.length ?? 0);
        setStatus('done');
        remember(term, type);
      } catch {
        if (runId.current !== id) return;
        setResults([]);
        setStatus('error');
      }
    }, DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [query, type, remember]);

  /* Lazy scoring. Sequential with a delay rather than Promise.all -- Companies
   * House allows 600 requests per 5 minutes and each score is four calls. */
  useEffect(() => {
    if (type !== 'company' || isMobile || results.length === 0) return undefined;
    const id = runId.current;
    let cancelled = false;

    (async () => {
      for (const company of results.slice(0, SCORE_LIMIT)) {
        if (cancelled || runId.current !== id) return;
        const number = company.company_number;
        if (!number) continue;

        try {
          const [profile, officers, insolvency, charges] = await Promise.all([
            defaultFetcher.profile(number),
            defaultFetcher.officers(number),
            defaultFetcher.insolvency(number),
            defaultFetcher.charges(number),
          ]);
          if (cancelled || runId.current !== id) return;
          const score = calculateRiskScore({
            profile,
            officers: officers?.items ?? [],
            insolvency,
            charges: charges?.items ?? [],
            profileOverdueOnly: true,
          });
          setScores((prev) => ({ ...prev, [number]: score }));
        } catch {
          // A row without a score just shows a dash.
        }
        await new Promise((r) => setTimeout(r, SCORE_DELAY_MS));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [results, type, isMobile]);

  useEffect(() => {
    const term = query.trim();
    const next = term ? { q: term, type } : {};
    const current = { q: params.get('q') ?? '', type: params.get('type') ?? '' };
    if ((next.q ?? '') === current.q && (next.type ?? '') === current.type) return;
    // replace, not push: refining a search should not bury the home page under
    // a history entry per keystroke.
    setParams(next, { replace: true });
  }, [query, type, params, setParams]);

  const onPickRecent = useCallback((entry) => {
    setType(entry.type);
    setQuery(entry.term);
    inputRef.current?.focus();
  }, []);

  const gutter = isMobile ? 'var(--gutter-mobile)' : 'var(--gutter)';

  return (
    <div style={{ padding: gutter, display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div>
        <h1 style={{ fontSize: 22, fontWeight: 600, letterSpacing: '-0.015em', margin: 0 }}>
          Search Companies House
        </h1>
        <p style={{ fontSize: 13.5, color: 'var(--muted)', margin: '7px 0 0' }}>
          Companies and officers, by name or registration number.
        </p>
      </div>

      <div
        style={{
          display: 'inline-flex',
          width: 'fit-content',
          gap: 4,
          padding: 4,
          background: 'var(--surface)',
          border: '1px solid var(--border)',
          borderRadius: 8,
        }}
      >
        {[
          { value: 'company', label: 'Companies', Icon: Building2 },
          { value: 'officer', label: 'Officers', Icon: User },
        ].map(({ value, label, Icon }) => {
          const active = value === type;
          return (
            <button
              key={value}
              onClick={() => setType(value)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                padding: '7px 13px',
                borderRadius: 5,
                border: 'none',
                cursor: 'pointer',
                fontFamily: 'var(--font-sans)',
                fontSize: 13,
                fontWeight: 500,
                background: active ? 'var(--border-strong)' : 'transparent',
                color: active ? 'var(--text)' : 'var(--muted)',
              }}
            >
              <Icon size={14} />
              {label}
            </button>
          );
        })}
      </div>

      <div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            height: 46,
            padding: '0 14px',
            background: 'var(--panel-head)',
            border: '1px solid var(--border-focus)',
            borderRadius: 8,
            boxShadow: '0 0 0 3px rgba(75, 184, 212, 0.09)',
          }}
        >
          <Search size={17} color="var(--accent)" style={{ flexShrink: 0 }} />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              const next = e.target.value;
              setQuery(next);
              if (next.trim().length < 3) {
                setResults([]);
                setTotal(0);
                setStatus('idle');
              }
            }}
            placeholder={type === 'company' ? 'Company name or number' : 'Officer name'}
            style={{
              flex: 1,
              minWidth: 0,
              background: 'transparent',
              border: 'none',
              outline: 'none',
              color: 'var(--text)',
              fontFamily: 'var(--font-sans)',
              fontSize: 15,
            }}
          />
          {status === 'searching' && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 7,
                ...monoStyle,
                fontSize: 10.5,
                color: 'var(--dim)',
                flexShrink: 0,
              }}
            >
              <LoaderCircle size={13} className="animate-spin" />
              {!isMobile && 'searching'}
            </div>
          )}
        </div>

        {status === 'done' && (
          <div style={{ ...monoStyle, fontSize: 10.5, color: 'var(--faint)', marginTop: 8 }}>
            {total.toLocaleString('en-GB')} matches · ranked by name match
          </div>
        )}
        {status === 'error' && (
          <div style={{ fontSize: 12.5, color: 'var(--bad)', marginTop: 8 }}>
            That search failed. Try again.
          </div>
        )}
      </div>

      {results.length > 0 && (
        <Panel
          label="Results"
          action={
            <button onClick={() => navigate('/screening/new')} style={linkActionStyle}>
              <Plus size={12} />
              Add all to a screening list
            </button>
          }
        >
          {results.map((item, i) =>
            type === 'company' ? (
              <CompanyResultRow
                key={item.company_number ?? i}
                company={item}
                score={scores[item.company_number]}
                isMobile={isMobile}
              />
            ) : (
              <OfficerResultRow key={i} officer={item} isMobile={isMobile} />
            )
          )}
          <div style={{ padding: '11px 16px' }}>
            <span style={{ ...monoStyle, fontSize: 11, color: 'var(--faint)' }}>
              Showing {results.length} of {total.toLocaleString('en-GB')}
            </span>
          </div>
        </Panel>
      )}

      {status === 'done' && results.length === 0 && (
        <Panel>
          <EmptyState>Nothing on the register matches “{query.trim()}”.</EmptyState>
        </Panel>
      )}

      {recent.length > 0 && (
        <div>
          <div style={microLabelStyle}>Recent</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
            {recent.map((entry, i) => (
              <button
                key={`${entry.type}-${entry.term}-${i}`}
                onClick={() => onPickRecent(entry)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 7,
                  height: 28,
                  padding: '0 11px',
                  background: 'var(--surface)',
                  border: '1px solid var(--border)',
                  borderRadius: 6,
                  color: 'var(--text-3)',
                  fontFamily: 'var(--font-sans)',
                  fontSize: 12.5,
                  cursor: 'pointer',
                }}
              >
                <span style={{ ...monoStyle, fontSize: 10, color: 'var(--faint)' }}>
                  {entry.type === 'company' ? 'CO' : 'OF'}
                </span>
                {entry.term}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default SearchPage;
