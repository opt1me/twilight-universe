/* Route shapes shared between the router and the pages. */

export const COMPANY_TABS = [
  { slug: 'overview', label: 'Overview' },
  { slug: 'filings', label: 'Filings' },
  { slug: 'charges', label: 'Charges' },
  { slug: 'officers', label: 'Officers' },
  { slug: 'ownership', label: 'Ownership' },
  { slug: 'network', label: 'Network' },
];

/* The old deep link has to keep working: /?company=08472913 becomes
 * /company/08472913/overview. */
export const legacyDeepLinkTarget = (search) => {
  const number = new URLSearchParams(search || '').get('company');
  return number ? `/company/${number}/overview` : null;
};

export const companyPath = (number, tab = 'overview') => `/company/${number}/${tab}`;
export const officerPath = (id) => `/officer/${id}`;
