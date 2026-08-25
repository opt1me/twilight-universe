/* Context object, empty-entry shape and the consumer hook. Separated from the
 * provider component so CompanyDataProvider.jsx exports only a component. */

import { createContext, useCallback, useContext, useEffect } from 'react';

export const CompanyDataContext = createContext(null);

export const emptyEntry = () => ({
  profile: null,
  officers: [],
  officerCounts: null,
  insolvency: null,
  charges: [],
  filings: null,
  mortgageFilings: null,
  psc: null,
  loading: { core: true, filings: false, mortgageFilings: false, psc: false },
  errors: {},
});

export const useCompanyData = (number) => {
  const ctx = useContext(CompanyDataContext);
  if (!ctx) throw new Error('useCompanyData must be used inside a CompanyDataProvider');

  const { entries, loadCore, ensureFilings, ensureMortgageFilings, ensurePsc } = ctx;
  const entry = entries[number] || emptyEntry();
  const loaded = Boolean(entries[number]);

  useEffect(() => {
    if (!number || loaded) return;
    loadCore(number);
  }, [number, loaded, loadCore]);

  return {
    ...entry,
    ensureFilings: useCallback(() => ensureFilings(number), [ensureFilings, number]),
    ensureMortgageFilings: useCallback(
      () => ensureMortgageFilings(number),
      [ensureMortgageFilings, number]
    ),
    ensurePsc: useCallback(() => ensurePsc(number), [ensurePsc, number]),
  };
};
