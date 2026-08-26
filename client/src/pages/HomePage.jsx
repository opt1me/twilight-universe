import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Building2,
  User,
  Gauge,
  List,
  Download,
  FileText,
  PieChart,
  Network,
} from 'lucide-react';
import { monoStyle, microLabelStyle, fieldLabelStyle } from '../components/uiTokens';
import { useIsMobile } from '../hooks/useIsMobile';
import { useRecentSearches } from '../hooks/useRecentSearches';

/* The front door.
 *
 * Makes no API calls. Its job is to put the search where you land and to remind
 * you, three weeks later, that this tool can hand you a ZIP of every filing.
 *
 * Every claim below describes behaviour that actually ships. The handoff's copy
 * was written before the exports and the charge matching were finished and had
 * drifted -- it promised CSV export, charge-code document matching, and a PSC
 * officer cross-link. Two of those were wrong and one was unbuilt. The copy now
 * matches the code; the cross-link was built. If a feature is ever cut, cut its
 * card too -- overstating the tool at the front door is worse than no front
 * door. */

const CAPABILITIES = [
  {
    icon: Gauge,
    title: 'Risk scoring',
    them: 'Facts spread across five tabs. Status here, charges there, insolvency somewhere else. No verdict, and no view of how they combine.',
    us: 'One 0–100 score from five weighted factors — status, insolvency, secured lending, filing punctuality, officer turnover — each shown with the points it contributed and the sentence explaining why.',
  },
  {
    icon: List,
    title: 'Bulk screening',
    them: 'One company per search. No lists, no export, no way to compare a portfolio.',
    us: 'Paste a list of names or numbers in any format. Every line is resolved against the register — with the ambiguous ones handed back to you to pick from — then scored, ranked, and exported.',
  },
  {
    icon: Download,
    title: 'Bulk document download',
    them: 'One PDF, one click, one at a time. A company with two decades of filings is an afternoon.',
    us: 'Filter the whole filing history, select what you need, and take every PDF as a single ZIP — from a company’s filings or from an officer’s documents across every company they sit on.',
  },
  {
    icon: FileText,
    title: 'Document matching',
    them: 'Filings for a company, appointments for a person — but never which documents actually name that person. Charges are listed without the form that registered them.',
    us: 'Every filing naming an officer, matched by surname and forename across all their companies. Every charge linked to its registration document by transaction id, so the join is exact rather than guessed from dates.',
  },
  {
    icon: PieChart,
    title: 'Ownership in bands',
    them: 'Natures of control as raw hyphenated strings: ownership-of-shares-50-to-75-percent.',
    us: 'Declared control read as bands you can scan, with corporate PSCs identified by shape and individuals cross-linked to their officer record where the names confidently match.',
  },
  {
    icon: Network,
    title: 'Officer networks',
    them: 'Click a director, then each of their companies, one at a time, keeping track on paper.',
    us: 'Every company your subject’s serving officers also sit on, in one view, each one risk-scored so the exposure is obvious.',
  },
];

/* Two exports, both real: XLSX for the data, PDF for the report. Stated here
 * because "exported" alone is what the handoff said and it is vaguer than what
 * was built. */
const EXPORT_NOTE = 'Exports as a formatted Excel workbook or a PDF report.';

const HomePage = () => {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const inputRef = useRef(null);
  const { recent } = useRecentSearches();

  const [query, setQuery] = useState('');
  const [searchType, setSearchType] = useState('company');

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const submit = (event) => {
    event?.preventDefault();
    const term = query.trim();
    if (!term) return;
    navigate(`/search?q=${encodeURIComponent(term)}&type=${searchType}`);
  };

  const gutter = isMobile ? 'var(--gutter-mobile)' : 'var(--gutter)';

  return (
    <div style={{ padding: `0 ${gutter}` }}>
      <section
        style={{
          maxWidth: 760,
          margin: '0 auto',
          padding: isMobile ? '28px 0 8px' : '44px 0 12px',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
            marginBottom: 22,
          }}
        >
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: 8,
              background: 'var(--accent)',
              color: 'var(--accent-ink)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              ...monoStyle,
              fontSize: 18,
              fontWeight: 700,
              flexShrink: 0,
            }}
          >
            C
          </div>
          <span style={{ fontSize: 27, fontWeight: 600, letterSpacing: '-0.02em' }}>
            Compendium
          </span>
          {/* Dropped on mobile: it orphans on the wrap. */}
          {!isMobile && (
            <span style={{ width: 1, height: 18, background: 'var(--border-strong)' }} />
          )}
          <span
            style={{
              ...monoStyle,
              fontSize: 9.5,
              letterSpacing: '0.16em',
              textTransform: 'uppercase',
              color: 'var(--dim)',
              width: isMobile ? '100%' : 'auto',
            }}
          >
            UK company register
          </span>
        </div>

        <h1
          style={{
            fontSize: isMobile ? 27 : 38,
            fontWeight: 600,
            lineHeight: 1.1,
            letterSpacing: '-0.025em',
            margin: '0 0 12px',
          }}
        >
          Read the register properly.
        </h1>

        <p
          style={{
            fontSize: 15,
            lineHeight: 1.6,
            color: 'var(--muted)',
            maxWidth: 580,
            margin: '0 0 26px',
            textWrap: 'pretty',
          }}
        >
          Search any UK company or officer. Everything the official service holds — scored,
          cross-linked, and downloadable in bulk.
        </p>

        <div
          style={{
            display: 'inline-flex',
            width: 'fit-content',
            gap: 4,
            padding: 4,
            marginBottom: 12,
            background: 'var(--surface)',
            border: '1px solid var(--border)',
            borderRadius: 8,
          }}
        >
          {[
            { value: 'company', label: 'Companies', Icon: Building2 },
            { value: 'officer', label: 'Officers', Icon: User },
          ].map(({ value, label, Icon }) => {
            const active = value === searchType;
            return (
              <button
                key={value}
                onClick={() => setSearchType(value)}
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

        <form
          onSubmit={submit}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            height: 52,
            padding: '0 16px',
            background: 'var(--panel-head)',
            border: '1px solid var(--border-focus)',
            borderRadius: 8,
            boxShadow: '0 0 0 3px rgba(75, 184, 212, 0.09)',
          }}
        >
          <Search size={18} color="var(--accent)" style={{ flexShrink: 0 }} />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              searchType === 'company' ? 'Company name or registration number' : 'Officer name'
            }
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
        </form>

        {/* Hidden entirely when there is no history -- never a label with
            nothing after it. */}
        {recent.length > 0 && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 10,
              marginTop: 16,
            }}
          >
            <span style={{ ...fieldLabelStyle, letterSpacing: '0.14em', fontSize: 9.5 }}>
              Recent
            </span>
            {recent.slice(0, 6).map((entry, i) => (
              <button
                key={`${entry.type}-${entry.term}-${i}`}
                onClick={() =>
                  navigate(`/search?q=${encodeURIComponent(entry.term)}&type=${entry.type}`)
                }
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 7,
                  height: 27,
                  padding: '0 10px',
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
        )}
      </section>

      <section
        style={{
          maxWidth: 1180,
          margin: '0 auto',
          paddingTop: 40,
          borderTop: '1px solid var(--border)',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'baseline',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12,
            marginBottom: 18,
          }}
        >
          <h2 style={{ fontSize: 17, fontWeight: 600, margin: 0 }}>
            What this does that the official service doesn’t
          </h2>
          <span
            style={{
              ...monoStyle,
              fontSize: 10.5,
              letterSpacing: '0.06em',
              color: 'var(--faint)',
            }}
          >
            Same data. Same API. Different questions answerable.
          </span>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: isMobile ? '1fr' : 'repeat(auto-fill, minmax(330px, 1fr))',
            gap: 14,
          }}
        >
          {CAPABILITIES.map(({ icon: Icon, title, them, us }, i) => (
            <article
              key={title}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 14,
                background: 'var(--surface)',
                border: '1px solid var(--border)',
                borderRadius: 8,
                padding: '18px 20px 16px',
                minWidth: 0,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
                <div
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 7,
                    background: 'var(--accent-tint)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <Icon size={15} color="var(--accent)" />
                </div>
                <h3 style={{ fontSize: 15, fontWeight: 600, margin: 0 }}>{title}</h3>
                <span style={{ ...monoStyle, marginLeft: 'auto', fontSize: 11, color: '#3a414b' }}>
                  {String(i + 1).padStart(2, '0')}
                </span>
              </div>

              <div>
                <div style={{ ...fieldLabelStyle, marginBottom: 5 }}>Companies House</div>
                <p
                  style={{
                    fontSize: 12.5,
                    lineHeight: 1.55,
                    color: 'var(--dim)',
                    margin: 0,
                    textWrap: 'pretty',
                  }}
                >
                  {them}
                </p>
              </div>

              {/* Bottom-aligned so the capability line sits level across cards of
                  unequal height. The asymmetry with the block above is the point:
                  dimmer for the limitation, brighter for what we do. */}
              <div
                style={{
                  marginTop: 'auto',
                  paddingTop: 13,
                  borderTop: '1px solid var(--hairline)',
                }}
              >
                <div style={{ ...fieldLabelStyle, color: 'var(--accent)', marginBottom: 5 }}>
                  Compendium
                </div>
                <p
                  style={{
                    fontSize: 13,
                    lineHeight: 1.55,
                    color: 'var(--text-2)',
                    margin: 0,
                    textWrap: 'pretty',
                  }}
                >
                  {us}
                </p>
              </div>
            </article>
          ))}
        </div>

        <div style={{ ...microLabelStyle, marginTop: 16, color: 'var(--faint)' }}>
          {EXPORT_NOTE}
        </div>

        <footer
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
            marginTop: 26,
            paddingTop: 18,
            borderTop: '1px solid var(--border)',
            paddingBottom: 32,
          }}
        >
          <p
            style={{
              fontSize: 12,
              lineHeight: 1.55,
              color: 'var(--dim)',
              margin: 0,
              textWrap: 'pretty',
            }}
          >
            Data from the Companies House Public Data API under the Open Government Licence.
            Compendium is not affiliated with or endorsed by Companies House.
          </p>
          <p
            style={{
              fontSize: 12,
              lineHeight: 1.55,
              color: 'var(--faint)',
              margin: 0,
              textWrap: 'pretty',
            }}
          >
            The register records what companies have filed, not verified fact. Risk scores are
            heuristics from that filed data and are not credit ratings.
          </p>
        </footer>
      </section>
    </div>
  );
};

export default HomePage;
