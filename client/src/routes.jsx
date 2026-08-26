import React from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { legacyDeepLinkTarget } from './lib/routing';
import AppShell from './components/AppShell';
import HomePage from './pages/HomePage';
import SearchPage from './pages/SearchPage';
import CompanyPage from './pages/CompanyPage';
import OfficerPage from './pages/OfficerPage';
import ScreeningNewPage from './pages/ScreeningNewPage';
import ScreeningResultsPage from './pages/ScreeningResultsPage';

/* Real routes, replacing the pushState URL faking in the old App.jsx. That
 * version pushed ?company= but never listened for popstate, so Back did not
 * close the dashboard. */

const LegacyDeepLink = ({ children }) => {
  const location = useLocation();
  const target = legacyDeepLinkTarget(location.search);
  return target ? <Navigate to={target} replace /> : children;
};

/* `pages` is injectable so routing can be tested without pulling in whole
 * screens. Production passes nothing and gets the real ones. */
export const AppRoutes = ({ pages }) => {
  const P = {
    home: HomePage,
    search: SearchPage,
    company: CompanyPage,
    officer: OfficerPage,
    screeningNew: ScreeningNewPage,
    screeningResults: ScreeningResultsPage,
    ...(pages || {}),
  };

  return (
    <Routes>
      <Route element={<AppShell />}>
        {/* The ?company= redirect is evaluated BEFORE home renders -- otherwise
            the old deep link silently lands on the front page. */}
        <Route
          path="/"
          element={
            <LegacyDeepLink>
              <P.home />
            </LegacyDeepLink>
          }
        />
        <Route path="/search" element={<P.search />} />
        <Route path="/company/:number" element={<Navigate to="overview" replace />} />
        <Route path="/company/:number/:tab" element={<P.company />} />
        <Route path="/officer/:officerId" element={<P.officer />} />
        {/* Listed before the :runId route so "new" is never read as a run id. */}
        <Route path="/screening/new" element={<P.screeningNew />} />
        <Route path="/screening/:runId" element={<P.screeningResults />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
};

export default AppRoutes;
