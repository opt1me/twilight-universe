import { render, screen, waitFor, act } from '@testing-library/react';
import { CompanyDataProvider } from './CompanyDataProvider';
import { useCompanyData } from './companyDataStore';

/* The cache the handoff warns about.
 *
 * Today RiskDashboard holds allFilings and threads it to FilingHistory,
 * ChargesList and OfficerProfile as cachedFilings -- and each child ALSO has its
 * own fallback pagination loop. Miss a prop and you silently re-fetch every
 * filing (13 requests for the example company). The redesign adds consumers, so
 * the cache is lifted here and keyed by company number.
 *
 * A fake fetcher is injected rather than mocking axios: these tests assert how
 * many times each resource was actually requested, which is the whole point. */

const makeFetcher = () => {
  const calls = [];
  const fetcher = {
    calls,
    countOf: (kind) => calls.filter((c) => c === kind).length,
    profile: async (n) => {
      calls.push('profile');
      return { company_name: 'ACME TRADING LIMITED', company_number: n, company_status: 'active' };
    },
    officers: async () => {
      calls.push('officers');
      return { items: [{ name: 'BLOGGS, Joseph', officer_role: 'director' }], active_count: 1 };
    },
    insolvency: async () => {
      calls.push('insolvency');
      return { cases: [] };
    },
    charges: async () => {
      calls.push('charges');
      return { items: [] };
    },
    filings: async () => {
      calls.push('filings');
      return { items: [{ category: 'accounts', date: '2024-12-20' }], total_count: 1 };
    },
    psc: async () => {
      calls.push('psc');
      return { items: [], active_count: 0, ceased_count: 0 };
    },
  };
  return fetcher;
};

const Probe = ({ number, onRender }) => {
  const data = useCompanyData(number);
  onRender?.(data);
  return (
    <div>
      <span data-testid="name">{data.profile?.company_name ?? 'no-profile'}</span>
      <span data-testid="loading">{String(data.loading.core)}</span>
      <span data-testid="filings">{data.filings ? data.filings.length : 'none'}</span>
    </div>
  );
};

const renderWith = (fetcher, ui) =>
  render(<CompanyDataProvider fetcher={fetcher}>{ui}</CompanyDataProvider>);

describe('CompanyDataProvider', () => {
  it('fetches the four core resources in parallel on mount', async () => {
    const fetcher = makeFetcher();
    renderWith(fetcher, <Probe number="08472913" />);

    await waitFor(() => expect(screen.getByTestId('name')).toHaveTextContent('ACME TRADING'));
    expect(fetcher.calls.sort()).toEqual(['charges', 'insolvency', 'officers', 'profile']);
  });

  it('does not fetch filings as part of the core load', async () => {
    const fetcher = makeFetcher();
    renderWith(fetcher, <Probe number="08472913" />);
    await waitFor(() => expect(screen.getByTestId('loading')).toHaveTextContent('false'));
    expect(fetcher.countOf('filings')).toBe(0);
  });

  it('serves a second consumer of the same company from cache', async () => {
    const fetcher = makeFetcher();
    renderWith(
      fetcher,
      <>
        <Probe number="08472913" />
        <Probe number="08472913" />
      </>
    );
    await waitFor(() => expect(fetcher.countOf('profile')).toBe(1));
    expect(fetcher.countOf('officers')).toBe(1);
    expect(fetcher.countOf('charges')).toBe(1);
  });

  it('fetches filings once however many consumers ask', async () => {
    const fetcher = makeFetcher();
    let api;
    renderWith(fetcher, <Probe number="08472913" onRender={(d) => (api = d)} />);
    await waitFor(() => expect(screen.getByTestId('loading')).toHaveTextContent('false'));

    await act(async () => {
      await Promise.all([api.ensureFilings(), api.ensureFilings(), api.ensureFilings()]);
    });

    expect(fetcher.countOf('filings')).toBe(1);
    expect(screen.getByTestId('filings')).toHaveTextContent('1');
  });

  it('does not re-fetch filings on a later call once cached', async () => {
    const fetcher = makeFetcher();
    let api;
    renderWith(fetcher, <Probe number="08472913" onRender={(d) => (api = d)} />);
    await waitFor(() => expect(screen.getByTestId('loading')).toHaveTextContent('false'));

    await act(async () => {
      await api.ensureFilings();
    });
    await act(async () => {
      await api.ensureFilings();
    });

    expect(fetcher.countOf('filings')).toBe(1);
  });

  it('keys the cache by company number', async () => {
    const fetcher = makeFetcher();
    renderWith(
      fetcher,
      <>
        <Probe number="08472913" />
        <Probe number="00445790" />
      </>
    );
    await waitFor(() => expect(fetcher.countOf('profile')).toBe(2));
  });

  it('lazily loads PSC only when asked', async () => {
    const fetcher = makeFetcher();
    let api;
    renderWith(fetcher, <Probe number="08472913" onRender={(d) => (api = d)} />);
    await waitFor(() => expect(screen.getByTestId('loading')).toHaveTextContent('false'));
    expect(fetcher.countOf('psc')).toBe(0);

    await act(async () => {
      await api.ensurePsc();
    });
    expect(fetcher.countOf('psc')).toBe(1);
  });

  it('surfaces a core fetch failure without throwing', async () => {
    const fetcher = makeFetcher();
    fetcher.profile = async () => {
      throw new Error('upstream 500');
    };
    let api;
    renderWith(fetcher, <Probe number="08472913" onRender={(d) => (api = d)} />);
    await waitFor(() => expect(screen.getByTestId('loading')).toHaveTextContent('false'));
    expect(api.errors.profile).toBeTruthy();
    expect(screen.getByTestId('name')).toHaveTextContent('no-profile');
  });

  it('treats an empty charges list as data, not an error', async () => {
    const fetcher = makeFetcher();
    let api;
    renderWith(fetcher, <Probe number="08472913" onRender={(d) => (api = d)} />);
    await waitFor(() => expect(screen.getByTestId('loading')).toHaveTextContent('false'));
    expect(api.charges).toEqual([]);
    expect(api.errors.charges).toBeFalsy();
  });
});
