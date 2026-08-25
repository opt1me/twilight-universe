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

/* A company that is dissolved or closed is not trading, whatever an officer's
 * appointment record says. Companies House leaves resigned_on empty on
 * appointments at dissolved companies -- nobody resigns, the company simply
 * ceases -- so counting "active appointments" by resigned_on alone overstates
 * how many places a person is actually serving. */
const ENDED_STATUSES = new Set(['dissolved', 'closed', 'converted-closed', 'removed']);

export const isEndedStatus = (status) => ENDED_STATUSES.has(String(status ?? '').toLowerCase());

/* An appointment is live only if the person has not resigned AND the company
 * is still going. */
export const isLiveAppointment = (appointment) =>
  !appointment?.resigned_on && !isEndedStatus(appointment?.appointed_to?.company_status);

/* What to show on an officer's status chip.
 *
 * Officers of a dissolved company keep an empty resigned_on -- nobody resigns,
 * the company ceases -- so a naive chip reads "ACTIVE" for people who stopped
 * serving when the company died. */
export const officerStanding = (officer, companyStatus) => {
  if (officer?.resigned_on) return 'resigned';
  if (isEndedStatus(companyStatus)) return 'ceased';
  return 'active';
};

/* "3 active, 2 resigned" is wrong for a dissolved company. */
export const officerCountsLabel = (officers = [], companyStatus) => {
  const resigned = officers.filter((o) => o.resigned_on).length;
  const remaining = officers.length - resigned;
  if (isEndedStatus(companyStatus)) {
    return `${remaining} at dissolution, ${resigned} resigned earlier`;
  }
  return `${remaining} active, ${resigned} resigned`;
};
