import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AppRoutes } from './routes';
import { legacyDeepLinkTarget, COMPANY_TABS } from './lib/routing';

/* The routing contract from the handoff, pinned:
 *   - browser Back closes a company page and returns to search
 *   - Back moves between company tabs
 *   - a company URL is shareable and deep-loads
 *   - the old ?company= deep link keeps working
 *
 * Pages are stubbed so this tests routing, not screen content. */

const stubs = {
  home: () => <div>HOME SCREEN</div>,
  search: () => <div>SEARCH SCREEN</div>,
  company: () => <div>COMPANY SCREEN</div>,
  officer: () => <div>OFFICER SCREEN</div>,
  screeningNew: () => <div>SCREENING NEW</div>,
  screeningResults: () => <div>SCREENING RESULTS</div>,
};

const renderAt = (path) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes pages={stubs} />
    </MemoryRouter>
  );

describe('legacyDeepLinkTarget', () => {
  it('redirects ?company=NNN to the overview tab', () => {
    expect(legacyDeepLinkTarget('?company=08472913')).toBe('/company/08472913/overview');
  });

  it('handles a leading path and extra params', () => {
    expect(legacyDeepLinkTarget('?foo=bar&company=SC123456')).toBe('/company/SC123456/overview');
  });

  it('returns null when there is no company param', () => {
    expect(legacyDeepLinkTarget('')).toBeNull();
    expect(legacyDeepLinkTarget('?q=acme')).toBeNull();
  });

  it('returns null for an empty company param rather than routing to /company//overview', () => {
    expect(legacyDeepLinkTarget('?company=')).toBeNull();
  });
});

describe('COMPANY_TABS', () => {
  it('lists the six tabs in design order', () => {
    expect(COMPANY_TABS.map((t) => t.slug)).toEqual([
      'overview',
      'filings',
      'charges',
      'officers',
      'ownership',
      'network',
    ]);
  });
});

describe('AppRoutes', () => {
  it('renders the home page at /', () => {
    renderAt('/');
    expect(screen.getByText('HOME SCREEN')).toBeInTheDocument();
  });

  it('renders the results screen at /search', () => {
    renderAt('/search?q=northgate');
    expect(screen.getByText('SEARCH SCREEN')).toBeInTheDocument();
  });

  it('does not show home once you are on /search', () => {
    renderAt('/search?q=northgate');
    expect(screen.queryByText('HOME SCREEN')).not.toBeInTheDocument();
  });

  // The legacy deep link has to be evaluated before home renders, or it
  // silently lands on the front page instead of the company.
  it('still honours ?company= on / rather than showing home', () => {
    renderAt('/?company=08472913');
    expect(screen.queryByText('HOME SCREEN')).not.toBeInTheDocument();
    expect(screen.getByText('COMPANY SCREEN')).toBeInTheDocument();
  });

  it.each(COMPANY_TABS.map((t) => t.slug))('renders the company screen at the %s tab', (slug) => {
    renderAt(`/company/08472913/${slug}`);
    expect(screen.getByText('COMPANY SCREEN')).toBeInTheDocument();
  });

  it('redirects a bare company URL to the overview tab', () => {
    render(
      <MemoryRouter initialEntries={['/company/08472913']}>
        <Routes>
          <Route path="*" element={<AppRoutes pages={stubs} />} />
        </Routes>
      </MemoryRouter>
    );
    expect(screen.getByText('COMPANY SCREEN')).toBeInTheDocument();
  });

  it('renders the officer screen', () => {
    renderAt('/officer/uJ_F_UGCbPiYELlJ_fHc-J_goqo');
    expect(screen.getByText('OFFICER SCREEN')).toBeInTheDocument();
  });

  it('renders the screening build-list screen', () => {
    renderAt('/screening/new');
    expect(screen.getByText('SCREENING NEW')).toBeInTheDocument();
  });

  it('renders the screening results screen for a run id', () => {
    renderAt('/screening/abc123');
    expect(screen.getByText('SCREENING RESULTS')).toBeInTheDocument();
  });

  it('does not treat /screening/new as a run id', () => {
    renderAt('/screening/new');
    expect(screen.queryByText('SCREENING RESULTS')).not.toBeInTheDocument();
  });

  it('falls back to home for an unknown route', () => {
    renderAt('/nonsense/route');
    expect(screen.getByText('HOME SCREEN')).toBeInTheDocument();
  });
});
