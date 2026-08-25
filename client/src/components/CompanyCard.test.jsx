import { render, screen } from '@testing-library/react';
import CompanyCard from './CompanyCard';

// The Search API and the Profile API return the same company under different
// field names. CompanyCard has to read both shapes; these tests pin that down.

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
  },
};

describe('CompanyCard', () => {
  it('renders the name from the Search API shape (title)', () => {
    render(<CompanyCard company={searchShape} onClick={() => {}} />);
    expect(screen.getByText('ACME TRADING LTD')).toBeInTheDocument();
    expect(screen.getByText('#01234567')).toBeInTheDocument();
  });

  it('renders the name from the Profile API shape (company_name)', () => {
    render(<CompanyCard company={profileShape} onClick={() => {}} />);
    expect(screen.getByText('ACME TRADING LTD')).toBeInTheDocument();
  });

  it('uses address_snippet for search results and locality for profiles', () => {
    const { unmount } = render(<CompanyCard company={searchShape} onClick={() => {}} />);
    expect(screen.getByText('1 High Street, London, N1 1AA')).toBeInTheDocument();
    unmount();

    render(<CompanyCard company={profileShape} onClick={() => {}} />);
    expect(screen.getByText('London')).toBeInTheDocument();
  });

  it('falls back when no address is present on either shape', () => {
    render(<CompanyCard company={{ company_number: '999' }} onClick={() => {}} />);
    expect(screen.getByText('Address not available')).toBeInTheDocument();
  });

  it('links out to the Companies House record', () => {
    render(<CompanyCard company={searchShape} onClick={() => {}} />);
    expect(screen.getByTitle('View on Companies House')).toHaveAttribute(
      'href',
      'https://find-and-update.company-information.service.gov.uk/company/01234567'
    );
  });
});
