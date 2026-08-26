import React, { useState } from 'react';
import { BrowserRouter } from 'react-router-dom';
import AppRoutes from './routes';
import LoginGate from './components/LoginGate';
import { isAuthenticated } from './lib/auth';
import { CompanyDataProvider } from './context/CompanyDataProvider';
import { ScreeningProvider } from './context/ScreeningProvider';

/* Router plus the access-code gate, and nothing else.
 *
 * The previous version of this file was 689 lines and held ~17 useState hooks,
 * the search screen, bulk mode, CSV export and the modal stack. All of that now
 * lives in the pages under src/pages. */

const App = () => {
  const [authenticated, setAuthenticated] = useState(isAuthenticated);

  if (!authenticated) {
    return <LoginGate onAuthenticated={() => setAuthenticated(true)} />;
  }

  return (
    <CompanyDataProvider>
      <ScreeningProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </ScreeningProvider>
    </CompanyDataProvider>
  );
};

export default App;
