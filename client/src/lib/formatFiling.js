// Turns a raw Companies House filing-history item into display text.
//
// The API returns machine descriptions like `accounts-with-accounts-type-micro-entity`
// or `appoint-person-director-company-with-name-date`. These map them to something
// readable.
//
// IMPORTANT: `raw` is the original description and `title` is the display label.
// Every sub-type check must test `raw`. Testing `title` after it has been
// reassigned is a bug that silently produces dead branches -- that is exactly
// what went wrong with the accounts sub-types and the appointment/termination
// role detection before this was extracted.
//
// Shared by FilingHistory and OfficerProfile so the two can't drift apart again.

export const formatFiling = (filing) => {
  const raw = filing.description || 'Document';
  let title = raw;
  let subtitle = '';
  const tags = [];
  const values = filing.description_values || {};

  const roleFrom = (source) =>
    source.includes('director')
      ? 'Director'
      : source.includes('secretary')
        ? 'Secretary'
        : source.includes('member')
          ? 'Member'
          : 'Officer';

  if (raw.includes('accounts')) {
    title = 'Accounts';
    if (raw.includes('micro-entity')) subtitle = 'Micro-entity';
    else if (raw.includes('small')) subtitle = 'Small Company';
    else if (raw.includes('full')) subtitle = 'Full Accounts';
    else if (raw.includes('dormant')) subtitle = 'Dormant';
    else if (raw.includes('group')) subtitle = 'Group';
    else if (raw.includes('audit')) subtitle = 'Audit Exemption';

    if (values.made_up_date) {
      subtitle += ` made up to ${values.made_up_date}`;
    }
  } else if (raw.includes('confirmation-statement') || raw.includes('annual-return')) {
    title = 'Confirmation Statement';
    if (values.made_up_date) {
      subtitle = `Made up to ${values.made_up_date}`;
    }
  } else if (raw.includes('incorporation')) {
    title = 'Incorporation';
    subtitle = 'Company incorporated';
  } else if (raw.includes('appoint-') || raw.includes('appointment-')) {
    title = 'Appointment';
    const person = values.officer_name || 'Officer';
    const date = values.appointment_date;
    subtitle = `Appointment of ${person} as a ${roleFrom(raw)}`;
    if (date) subtitle += ` on ${date}`;
  } else if (raw.includes('termination-') || raw.includes('resignation-')) {
    title = 'Termination';
    const person = values.officer_name || 'Officer';
    const date = values.termination_date || values.resignation_date;
    subtitle = `Termination of appointment of ${person} as a ${roleFrom(raw)}`;
    if (date) subtitle += ` on ${date}`;
  } else if (raw.includes('change-person') || raw.includes('change-details')) {
    title = 'Change of Details';
    const person = values.officer_name || 'Officer';
    subtitle = `Update for ${person}`;
  } else if (raw.includes('address')) {
    title = 'Address Change';
    if (values.new_date) subtitle = `Changed on ${values.new_date}`;
  } else if (raw.includes('capital')) {
    title = 'Capital';
    if (values.date) subtitle = `Statement of capital on ${values.date}`;
    if (values.capital_figure) subtitle += ` (${values.capital_currency}${values.capital_figure})`;
  } else if (raw.includes('charge')) {
    if (raw.includes('registration')) title = 'Charge Registered';
    else if (raw.includes('satisfaction')) title = 'Charge Satisfied';
    else title = 'Charge';

    if (values.charge_number) subtitle = `Charge code ${values.charge_number}`;
    if (values.creation_date) subtitle += ` created on ${values.creation_date}`;
  } else if (raw === 'legacy') {
    title = 'Legacy Document';
    subtitle = filing.description;
  } else {
    // Fallback: clean up the kebab-case machine name.
    title = title.replace(/-/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase());
    if (values.officer_name) subtitle = values.officer_name;
  }

  if (values.made_up_date && !subtitle.includes(values.made_up_date)) {
    tags.push({ label: `Period: ${values.made_up_date}`, color: 'blue' });
  }

  return { title, subtitle, tags };
};

// Single-line variant used where there's no room for a title/subtitle pair.
// Defensive because it renders untrusted API text directly.
export const formatFilingLine = (filing) => {
  try {
    const { title, subtitle } = formatFiling(filing);
    return subtitle ? `${title} - ${subtitle}` : title;
  } catch {
    return 'Document';
  }
};
