import React, { useCallback, useMemo, useRef, useState } from 'react';
import { defaultFetcher } from './companyFetcher';
import { CompanyDataContext, emptyEntry } from './companyDataStore';

/* Session-lived company cache, keyed by company number.
 *
 * Replaces the old arrangement where RiskDashboard held allFilings and threaded
 * it to each child as cachedFilings, with every child ALSO carrying its own
 * fallback pagination loop -- so forgetting a prop silently re-fetched every
 * filing. The redesign adds consumers (Network, Ownership's officer
 * cross-link), and with routing the cache should outlive a tab change rather
 * than dying with a modal.
 *
 * Core resources (profile, officers, insolvency, charges) load in parallel on
 * first use. Filings, PSC and officer appointments are lazy -- filings alone can
 * be 84 requests for a large company.
 *
 * In-flight promises are deduplicated, so N consumers asking at once produce one
 * request. That also makes StrictMode's double-invoked effects harmless. */

export const CompanyDataProvider = ({ children, fetcher = defaultFetcher }) => {
  const [entries, setEntries] = useState({});
  const inFlight = useRef(new Map());

  // Read the latest entries inside callbacks without making them depend on it.
  const entriesRef = useRef(entries);
  entriesRef.current = entries;

  const patch = useCallback((number, changes) => {
    setEntries((prev) => {
      const current = prev[number] || emptyEntry();
      const next = typeof changes === 'function' ? changes(current) : { ...current, ...changes };
      return { ...prev, [number]: next };
    });
  }, []);

  /* One promise per (company, resource). Later callers await the same one. */
  const once = useCallback((key, run) => {
    const existing = inFlight.current.get(key);
    if (existing) return existing;
    const promise = run().finally(() => inFlight.current.delete(key));
    inFlight.current.set(key, promise);
    return promise;
  }, []);

  const loadCore = useCallback(
    (number) =>
      once(`${number}:core`, async () => {
        patch(number, (c) => ({ ...c, loading: { ...c.loading, core: true } }));

        const settle = async (name, run) => {
          try {
            return { name, value: await run() };
          } catch (error) {
            return { name, error };
          }
        };

        const results = await Promise.all([
          settle('profile', () => fetcher.profile(number)),
          settle('officers', () => fetcher.officers(number)),
          settle('insolvency', () => fetcher.insolvency(number)),
          settle('charges', () => fetcher.charges(number)),
        ]);

        const byName = Object.fromEntries(results.map((r) => [r.name, r]));
        const errors = {};
        for (const r of results) if (r.error) errors[r.name] = r.error;

        patch(number, (c) => ({
          ...c,
          profile: byName.profile.value ?? null,
          officers: byName.officers.value?.items ?? [],
          officerCounts: byName.officers.value
            ? {
                active: byName.officers.value.active_count ?? 0,
                resigned: byName.officers.value.resigned_count ?? 0,
                total: byName.officers.value.total_results ?? 0,
              }
            : null,
          insolvency: byName.insolvency.value ?? null,
          // 404 on insolvency and charges is "none on record", already
          // normalised by the proxy. Empty is data, not an error.
          charges: byName.charges.value?.items ?? [],
          loading: { ...c.loading, core: false },
          errors,
        }));
      }),
    [fetcher, once, patch]
  );

  const ensureFilings = useCallback(
    (number) =>
      once(`${number}:filings`, async () => {
        const current = entriesRef.current[number];
        if (current?.filings) return current.filings;

        patch(number, (c) => ({
          ...c,
          loading: { ...c.loading, filings: true },
          filingsProgress: { loaded: 0, total: null },
        }));
        try {
          // Reported per page so the loading state can show a live count and a
          // proportion rather than an indefinite spinner.
          const data = await fetcher.filings(number, {
            onPage: ({ loaded, total }) =>
              patch(number, (c) => ({ ...c, filingsProgress: { loaded, total } })),
          });
          const items = data?.items ?? [];
          patch(number, (c) => ({
            ...c,
            filings: items,
            filingsTotal: data?.total_count ?? items.length,
            loading: { ...c.loading, filings: false },
          }));
          return items;
        } catch (error) {
          patch(number, (c) => ({
            ...c,
            loading: { ...c.loading, filings: false },
            errors: { ...c.errors, filings: error },
          }));
          return [];
        }
      }),
    [fetcher, once, patch]
  );

  /* Charge documents only -- 20 filings instead of 8,367 for a large company.
   * The Charges tab must not have to wait for the full history. */
  const ensureMortgageFilings = useCallback(
    (number) =>
      once(`${number}:mortgageFilings`, async () => {
        const current = entriesRef.current[number];
        if (current?.mortgageFilings) return current.mortgageFilings;

        patch(number, (c) => ({ ...c, loading: { ...c.loading, mortgageFilings: true } }));
        try {
          const data = await fetcher.mortgageFilings(number);
          const items = data?.items ?? [];
          patch(number, (c) => ({
            ...c,
            mortgageFilings: items,
            loading: { ...c.loading, mortgageFilings: false },
          }));
          return items;
        } catch (error) {
          patch(number, (c) => ({
            ...c,
            mortgageFilings: [],
            loading: { ...c.loading, mortgageFilings: false },
            errors: { ...c.errors, mortgageFilings: error },
          }));
          return [];
        }
      }),
    [fetcher, once, patch]
  );

  const ensurePsc = useCallback(
    (number) =>
      once(`${number}:psc`, async () => {
        const current = entriesRef.current[number];
        if (current?.psc) return current.psc;

        patch(number, (c) => ({ ...c, loading: { ...c.loading, psc: true } }));
        try {
          const data = await fetcher.psc(number);
          patch(number, (c) => ({ ...c, psc: data, loading: { ...c.loading, psc: false } }));
          return data;
        } catch (error) {
          patch(number, (c) => ({
            ...c,
            loading: { ...c.loading, psc: false },
            errors: { ...c.errors, psc: error },
          }));
          return null;
        }
      }),
    [fetcher, once, patch]
  );

  const value = useMemo(
    () => ({ entries, loadCore, ensureFilings, ensureMortgageFilings, ensurePsc }),
    [entries, loadCore, ensureFilings, ensureMortgageFilings, ensurePsc]
  );

  return <CompanyDataContext.Provider value={value}>{children}</CompanyDataContext.Provider>;
};

export default CompanyDataProvider;
