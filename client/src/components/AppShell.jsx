import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Outlet, useLocation, useNavigate, Link } from 'react-router-dom';
import { Search, List, FileText, Lock, ChevronRight } from 'lucide-react';
import { useIsMobile } from '../hooks/useIsMobile';
import { ShellContext } from './shellContext';

/* Persistent shell: icon rail + top bar on desktop, top bar + bottom tab bar on
 * mobile. Present on every screen except the login gate.
 *
 * Pages set their own breadcrumb through useBreadcrumb() rather than the shell
 * trying to derive names it does not have -- only the company page knows the
 * company's name, only the officer page knows the officer's. */

const LAST_COMPANY_KEY = 'compendium_last_company';

const readLastCompany = () => {
  try {
    return localStorage.getItem(LAST_COMPANY_KEY);
  } catch {
    return null;
  }
};

const NavItem = ({ icon: IconCmp, label, to, active, mobile }) => {
  const base = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    textDecoration: 'none',
    cursor: 'pointer',
  };

  if (mobile) {
    return (
      <Link
        to={to}
        aria-label={label}
        style={{
          ...base,
          flex: 1,
          flexDirection: 'column',
          gap: 5,
          color: active ? 'var(--accent)' : 'var(--dim)',
        }}
      >
        <IconCmp size={19} />
        <span
          style={{
            fontFamily: 'var(--font-mono)',
            fontSize: 9,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
          }}
        >
          {label}
        </span>
      </Link>
    );
  }

  return (
    <Link
      to={to}
      aria-label={label}
      title={label}
      style={{
        ...base,
        width: 36,
        height: 36,
        borderRadius: 8,
        background: active ? 'var(--raised)' : 'transparent',
        color: active ? 'var(--accent)' : 'var(--dim)',
      }}
    >
      <IconCmp size={17} />
    </Link>
  );
};

const Wordmark = ({ size }) => (
  <Link
    to="/"
    aria-label="Compendium home"
    title="Home"
    style={{
      textDecoration: 'none',
      cursor: 'pointer',
      width: size,
      height: size,
      borderRadius: size >= 30 ? 7 : 6,
      background: 'var(--accent)',
      color: 'var(--accent-ink)',
      fontFamily: 'var(--font-mono)',
      fontSize: size >= 30 ? 15 : 13,
      fontWeight: 700,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    }}
  >
    C
  </Link>
);

const Breadcrumb = ({ segments }) => {
  if (!segments || segments.length === 0) return null;
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        minWidth: 0,
        fontFamily: 'var(--font-mono)',
        fontSize: 11,
        letterSpacing: '0.05em',
        color: 'var(--dim)',
        overflow: 'hidden',
      }}
    >
      {segments.map((segment, i) => {
        const last = i === segments.length - 1;
        const text = (
          <span
            style={{
              color: last ? 'var(--text)' : 'inherit',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {String(segment.label).toUpperCase()}
          </span>
        );
        return (
          <React.Fragment key={`${segment.label}-${i}`}>
            {i > 0 && <ChevronRight size={11} style={{ flexShrink: 0 }} />}
            {segment.to && !last ? (
              <Link
                to={segment.to}
                style={{ color: 'inherit', textDecoration: 'none', minWidth: 0 }}
              >
                {text}
              </Link>
            ) : (
              text
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
};

const AppShell = () => {
  const isMobile = useIsMobile();
  const location = useLocation();
  const navigate = useNavigate();
  const searchRef = useRef(null);
  const [breadcrumb, setBreadcrumb] = useState(null);

  const path = location.pathname;
  const onHome = path === '/';
  // The Search rail item covers the home page and the results page.
  const onSearchScreen = path === '/' || path === '/search';
  const onCompany = path.startsWith('/company/') || path.startsWith('/officer/');
  const onScreening = path.startsWith('/screening');

  // Read during render, persist in the effect. Deriving it here rather than
  // holding it in state avoids a setState-in-effect cascade on every navigation.
  const companyInPath = /^\/company\/([^/]+)/.exec(path)?.[1] ?? null;
  const lastCompany = companyInPath ?? readLastCompany();

  useEffect(() => {
    if (!companyInPath) return;
    try {
      localStorage.setItem(LAST_COMPANY_KEY, companyInPath);
    } catch {
      // Storage refused; the path still drives the rail for this session.
    }
  }, [companyInPath]);

  // Cmd/Ctrl-K, and bare "/" when not already typing, focus the top-bar search.
  useEffect(() => {
    const onKeyDown = (event) => {
      const typing = /^(INPUT|TEXTAREA)$/.test(event.target?.tagName ?? '');
      const isShortcut =
        (event.key === 'k' && (event.metaKey || event.ctrlKey)) || event.key === '/';
      if (!isShortcut || (event.key === '/' && typing)) return;
      event.preventDefault();
      if (onHome) searchRef.current?.focus();
      else navigate('/');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navigate, onHome]);

  const context = useMemo(() => ({ setBreadcrumb, lastCompany }), [lastCompany]);

  const navItems = [
    { icon: Search, label: 'Search', to: '/', active: onSearchScreen },
    { icon: List, label: 'Bulk', to: '/screening/new', active: onScreening },
    {
      icon: FileText,
      label: 'Company',
      to: lastCompany ? `/company/${lastCompany}/overview` : '/',
      active: onCompany,
    },
  ];

  return (
    <ShellContext.Provider value={context}>
      <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--canvas)' }}>
        {!isMobile && (
          <nav
            style={{
              width: 'var(--rail-w)',
              flexShrink: 0,
              background: 'var(--bar)',
              borderRight: '1px solid var(--border)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              padding: '14px 0',
              gap: 6,
              position: 'sticky',
              top: 0,
              height: '100vh',
            }}
          >
            <div style={{ marginBottom: 12 }}>
              <Wordmark size={30} />
            </div>
            {navItems.map((item) => (
              <NavItem key={item.label} {...item} />
            ))}
            <Lock size={16} color="var(--dim)" style={{ marginTop: 'auto' }} />
          </nav>
        )}

        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
          <header
            style={{
              height: 'var(--topbar-h)',
              flexShrink: 0,
              background: 'var(--bar)',
              borderBottom: '1px solid var(--border)',
              display: 'flex',
              alignItems: 'center',
              gap: 14,
              padding: isMobile ? '0 var(--gutter-mobile)' : '0 var(--gutter)',
              position: 'sticky',
              top: 0,
              zIndex: 10,
            }}
          >
            {isMobile && <Wordmark size={26} />}
            {!onSearchScreen && <Breadcrumb segments={breadcrumb} />}

            {/* Hidden on mobile: at 390px this collides with the breadcrumb and
                squeezes it to nothing, and it duplicates the bottom tab bar's
                Search item, which is one tap away. */}
            {!isMobile && !onHome && (
              <div
                onClick={() => navigate('/')}
                style={{
                  marginLeft: 'auto',
                  flex: '0 1 400px',
                  minWidth: 0,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  height: 32,
                  padding: '0 10px',
                  background: 'var(--panel-head)',
                  border: '1px solid var(--border-strong)',
                  borderRadius: 6,
                  cursor: 'pointer',
                }}
              >
                <Search size={14} color="var(--dim)" style={{ flexShrink: 0 }} />
                <input
                  ref={searchRef}
                  readOnly
                  placeholder="Search"
                  style={{
                    flex: 1,
                    minWidth: 0,
                    background: 'transparent',
                    border: 'none',
                    outline: 'none',
                    color: 'var(--text)',
                    fontFamily: 'var(--font-sans)',
                    fontSize: 13,
                    cursor: 'pointer',
                  }}
                />
                {!isMobile && !onHome && (
                  <span
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: 10,
                      color: 'var(--faint)',
                      border: '1px solid var(--border-chip)',
                      borderRadius: 4,
                      padding: '1px 5px',
                      flexShrink: 0,
                    }}
                  >
                    ⌘K
                  </span>
                )}
              </div>
            )}
          </header>

          <main style={{ flex: 1, minWidth: 0 }}>
            <Outlet />
          </main>

          {isMobile && (
            <nav
              style={{
                display: 'flex',
                background: 'var(--bar)',
                borderTop: '1px solid var(--border)',
                padding: '11px 0 13px',
                position: 'sticky',
                bottom: 0,
                zIndex: 10,
              }}
            >
              {navItems.map((item) => (
                <NavItem key={item.label} {...item} mobile />
              ))}
            </nav>
          )}
        </div>
      </div>
    </ShellContext.Provider>
  );
};

export default AppShell;
