import axios from 'axios';

/* The real network layer behind CompanyDataProvider. Injected, so the provider's
 * caching behaviour can be tested without mocking axios.
 *
 * Companies House allows 600 requests per 5 minutes. The delays between
 * paginated pages are self-imposed and deliberate -- 200ms between filing pages,
 * 100ms elsewhere, matching what the current components do. Keep them, and
 * extend the pattern to any new fan-out. items_per_page is capped at 100
 * server-side because that is the API maximum. */

export const PAGE_DELAY_FILINGS = 200;
export const PAGE_DELAY_OTHER = 100;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const get = async (url, params) => (await axios.get(url, { params })).data;

/* Walks every page of a paginated endpoint, sleeping between requests. */
const paginate = async (
  url,
  { delay = PAGE_DELAY_OTHER, pageSize = 100, params = {}, onPage } = {}
) => {
  const first = await get(url, { ...params, items_per_page: pageSize, start_index: 0 });
  const total = first?.total_count ?? first?.total_results ?? first?.items?.length ?? 0;
  const items = [...(first?.items ?? [])];
  onPage?.({ loaded: items.length, total });

  for (let start = pageSize; start < total; start += pageSize) {
    await sleep(delay);
    const page = await get(url, { ...params, items_per_page: pageSize, start_index: start });
    const pageItems = page?.items ?? [];
    if (pageItems.length === 0) break;
    items.push(...pageItems);
    onPage?.({ loaded: items.length, total });
  }

  // Keep the first page's envelope: active_count / resigned_count / ceased_count
  // live there and are lost if only items are returned.
  return { ...first, items, total_count: total, total_results: total };
};

export const defaultFetcher = {
  profile: (number) => get(`/api/company/${number}`),

  officers: (number) => paginate(`/api/company/${number}/officers`),

  insolvency: (number) => get(`/api/company/${number}/insolvency`),

  charges: (number) => get(`/api/company/${number}/charges`),

  /* Deliberately fetches everything with no category filter and lets the client
   * filter. The shared cache depends on holding the full history -- filtering
   * server-side would mean a separate fetch per category and defeat it. */
  filings: (number, { onPage } = {}) =>
    paginate(`/api/company/${number}/filing-history`, { delay: PAGE_DELAY_FILINGS, onPage }),

  /* Charge documents only. 20 filings instead of 8,367 for a large company --
   * the Charges tab must not depend on the full history being loaded. */
  mortgageFilings: (number) =>
    paginate(`/api/company/${number}/filing-history`, {
      delay: PAGE_DELAY_FILINGS,
      params: { category: 'mortgage' },
    }),

  /* Officer-related filings only. Appointments, terminations and changes of
   * details all sit in the `officers` category, so searching a director's
   * documents across their companies costs a page or two each rather than the
   * whole history. */
  officerFilings: (number) =>
    paginate(`/api/company/${number}/filing-history`, {
      delay: PAGE_DELAY_FILINGS,
      params: { category: 'officers' },
    }),

  psc: (number) => get(`/api/company/${number}/psc`),

  officerAppointments: (officerId) => paginate(`/api/officer/${officerId}/appointments`),

  search: (q, params = {}) => get('/api/search', { q, ...params }),

  searchOfficers: (q, params = {}) => get('/api/search/officers', { q, ...params }),
};

export default defaultFetcher;
