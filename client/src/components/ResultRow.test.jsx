import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { CompanyResultRow, OfficerResultRow } from './ResultRow';
import { companyNameOf, companyAddressOf } from '../lib/companyShape';

/* Replaces CompanyCard.test.jsx. The card grid is retired, but the thing that
 * test pinned still matters and is easy to regress: the Search API and the
 * Profile API return the same company under different field names, and the row
 * has to read both shapes. */

const searchShape = {
  title: 'ACME TRADING LTD',
  company_number: '01234567',
  company_status: 'active',
  date_of_creation: '2001-05-14',
  address_snippet: '1 High Street, London, N1 1AA',
};

const profileShape = {
  company_name: 'ACME TRADING LTD',
  company_number: '01234567',
  company_status: 'active',
  date_of_creation: '2001-05-14',
  registered_office_address: {
    address_line_1: '1 High Street',
    locality: 'London',
    postal_code: 'N1 1AA',
  },
};

const renderRow = (ui) => render(<MemoryRouter>{ui}</MemoryRouter>);

describe('companyNameOf', () => {
  it('reads the Search API shape (title)', () => {
    expect(companyNameOf(searchShape)).toBe('ACME TRADING LTD');
  });

  it('reads the Profile API shape (company_name)', () => {
    expect(companyNameOf(profileShape)).toBe('ACME TRADING LTD');
  });

  it('prefers company_name when both are present', () => {
    expect(companyNameOf({ company_name: 'PROFILE', title: 'SEARCH' })).toBe('PROFILE');
  });

  it('returns an empty string rather than undefined', () => {
    expect(companyNameOf({})).toBe('');
    expect(companyNameOf(null)).toBe('');
  });
});

describe('companyAddressOf', () => {
  it('uses address_snippet for search results', () => {
    expect(companyAddressOf(searchShape)).toBe('1 High Street, London, N1 1AA');
  });

  it('assembles the address object for profiles', () => {
    expect(companyAddressOf(profileShape)).toBe('1 High Street, London, N1 1AA');
  });

  it('returns null when neither shape carries an address', () => {
    expect(companyAddressOf({ company_number: '999' })).toBeNull();
  });

  it('returns null rather than an empty string for an empty address object', () => {
    expect(companyAddressOf({ registered_office_address: {} })).toBeNull();
  });
});

describe('CompanyResultRow', () => {
  it('renders a company from the search shape', () => {
    renderRow(<CompanyResultRow company={searchShape} isMobile={false} />);
    expect(screen.getByText('ACME TRADING LTD')).toBeInTheDocument();
    expect(screen.getByText(/01234567/)).toBeInTheDocument();
  });

  it('renders a company from the profile shape', () => {
    renderRow(<CompanyResultRow company={profileShape} isMobile={false} />);
    expect(screen.getByText('ACME TRADING LTD')).toBeInTheDocument();
  });

  it('links to the company overview tab', () => {
    renderRow(<CompanyResultRow company={searchShape} isMobile={false} />);
    expect(screen.getByRole('link')).toHaveAttribute('href', '/company/01234567/overview');
  });

  it('shows the score when one has been fetched', () => {
    const score = { total: 68, band: { label: 'High', colour: '#d4614b' } };
    renderRow(<CompanyResultRow company={searchShape} score={score} isMobile={false} />);
    expect(screen.getByText('68')).toBeInTheDocument();
  });

  it('shows a dash while the score is still unknown', () => {
    renderRow(<CompanyResultRow company={searchShape} isMobile={false} />);
    expect(screen.getByText('—')).toBeInTheDocument();
  });

  it('hides the score column on mobile, where the fan-out is not worth it', () => {
    const score = { total: 68, band: { label: 'High', colour: '#d4614b' } };
    renderRow(<CompanyResultRow company={searchShape} score={score} isMobile />);
    expect(screen.queryByText('68')).not.toBeInTheDocument();
  });
});

describe('OfficerResultRow', () => {
  const officer = {
    title: 'SMITH, John',
    appointment_count: 3,
    address_snippet: 'London',
    links: { self: '/officers/XR-3FAMZFTo1jT9bydQh4WWKKvI/appointments' },
  };

  it('renders the officer name', () => {
    renderRow(<OfficerResultRow officer={officer} isMobile={false} />);
    expect(screen.getByText('SMITH, John')).toBeInTheDocument();
  });

  it('links to the officer profile using the id from links.self', () => {
    renderRow(<OfficerResultRow officer={officer} isMobile={false} />);
    expect(screen.getByRole('link')).toHaveAttribute(
      'href',
      '/officer/XR-3FAMZFTo1jT9bydQh4WWKKvI'
    );
  });

  it('renders without a link when there is no usable officer id', () => {
    renderRow(<OfficerResultRow officer={{ title: 'NO LINKS' }} isMobile={false} />);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByText('NO LINKS')).toBeInTheDocument();
  });
});
