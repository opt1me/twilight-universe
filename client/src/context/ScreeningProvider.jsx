import React, { useCallback, useMemo, useRef, useState } from 'react';
import { ScreeningContext } from './screeningStore';
import { defaultFetcher } from './companyFetcher';
import { calculateRiskScore } from '../lib/riskScore';
import { buildCompanyExport } from '../lib/exportModel';

/* Runs a screening list and holds the results for the session.
 *
 * Sequential with a delay between companies, never Promise.all across the whole
 * list: Companies House allows 600 requests per 5 minutes and each company here
 * costs five (profile, officers, insolvency, charges, PSC). Twenty companies is
 * a hundred requests, which is fine paced out and is not fine in a burst. */

const PER_COMPANY_REQUESTS = 5;
const BETWEEN_COMPANIES_MS = 120;

let runCounter = 0;

export const ScreeningProvider = ({ children, fetcher = defaultFetcher }) => {
  const [runs, setRuns] = useState({});
  const cancelled = useRef(new Set());

  const patchRun = useCallback((id, changes) => {
    setRuns((prev) => {
      const current = prev[id];
      if (!current) return prev;
      const next = typeof changes === 'function' ? changes(current) : { ...current, ...changes };
      return { ...prev, [id]: next };
    });
  }, []);

  /* `companies` is [{ company_number, company_name }] already resolved by the
   * build-list screen -- nothing is guessed here. */
  const startRun = useCallback(
    (companies, { startedAt } = {}) => {
      runCounter += 1;
      const id = `r${runCounter}`;
      const requested = companies.filter((c) => c?.company_number);

      setRuns((prev) => ({
        ...prev,
        [id]: {
          id,
          startedAt: startedAt ?? null,
          finishedAt: null,
          requested,
          models: [],
          progress: {
            done: 0,
            total: requested.length,
            requests: 0,
          },
          status: 'running',
        },
      }));

      (async () => {
        for (const company of requested) {
          if (cancelled.current.has(id)) return;
          const number = company.company_number;

          let model;
          try {
            const [profile, officers, insolvency, charges, psc] = await Promise.all([
              fetcher.profile(number),
              fetcher.officers(number),
              fetcher.insolvency(number),
              fetcher.charges(number),
              fetcher.psc(number),
            ]);
            const score = calculateRiskScore({
              profile,
              officers: officers?.items ?? [],
              insolvency,
              charges: charges?.items ?? [],
              // Filing history is not pulled per company here -- that would be
              // dozens of requests each. Punctuality falls back to the
              // authoritative overdue flags.
              profileOverdueOnly: true,
            });
            model = buildCompanyExport({
              profile,
              score,
              officers: officers?.items ?? [],
              charges: charges?.items ?? [],
              insolvency,
              psc,
            });
          } catch {
            // A company that fails still occupies a row, marked as failed,
            // rather than vanishing from the run.
            model = {
              ...buildCompanyExport({}),
              failed: true,
              identity: {
                ...buildCompanyExport({}).identity,
                name: company.company_name ?? number,
                number,
              },
            };
          }

          patchRun(id, (run) => ({
            ...run,
            models: [...run.models, model],
            progress: {
              ...run.progress,
              done: run.progress.done + 1,
              requests: run.progress.requests + PER_COMPANY_REQUESTS,
            },
          }));

          await new Promise((r) => setTimeout(r, BETWEEN_COMPANIES_MS));
        }

        patchRun(id, (run) => ({ ...run, status: 'done' }));
      })();

      return id;
    },
    [fetcher, patchRun]
  );

  const cancelRun = useCallback(
    (id) => {
      cancelled.current.add(id);
      patchRun(id, { status: 'cancelled' });
    },
    [patchRun]
  );

  const value = useMemo(() => ({ runs, startRun, cancelRun }), [runs, startRun, cancelRun]);

  return <ScreeningContext.Provider value={value}>{children}</ScreeningContext.Provider>;
};

export default ScreeningProvider;
