/* Search and profile payloads describe the same company with different field
 * names: search gives `title` and `address_snippet`, a profile gives
 * `company_name` and a registered_office_address object. Everything that
 * renders a company reads it through here. */

export const companyNameOf = (company) => company?.company_name || company?.title || '';

export const companyAddressOf = (company) => {
  if (company?.address_snippet) return company.address_snippet;
  const address = company?.registered_office_address;
  if (!address) return null;
  return (
    [address.address_line_1, address.locality, address.postal_code].filter(Boolean).join(', ') ||
    null
  );
};
