import { accountsDeadline } from './riskScore';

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
    // A legacy filing carries the literal string 'legacy' as its description;
    // the readable text is in description_values.description. Reading
    // filing.description here rendered the word "legacy" as the subtitle.
    title = 'Legacy Document';
    subtitle = values.description || '';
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

/* ---- derived lateness chips -------------------------------------------- */
//
// The design puts a small chip next to a filing title showing how long after
// its deadline (or its underlying event) the filing arrived. These are always
// phrased as deltas -- "+5d vs deadline", never "filed late" -- because they
// are computed by us, not reported by Companies House.

const DAY = 86400000;

const toDate = (value) => {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
};

// Whole days, then years and months once past a year. 1280 -> '3y 6m'.
export const formatDuration = (days) => {
  if (days < 365) return `${days}d`;
  const years = Math.floor(days / 365);
  const months = Math.floor((days - years * 365) / 30);
  return months > 0 ? `${years}y ${months}m` : `${years}y`;
};

// Accounts only, measured against the statutory deadline. Shares
// accountsDeadline with the risk score so the two can never disagree about
// the 9-month rule, the plc 6-month rule, or the first-accounts exception.
export const latenessChip = (filing, profile) => {
  if (filing?.category !== 'accounts') return null;
  const deadline = accountsDeadline(filing, profile);
  const filed = toDate(filing?.date);
  if (!deadline || !filed) return null;

  const days = Math.round((filed.getTime() - deadline.getTime()) / DAY);
  if (days <= 0) return null;

  return { label: `+${formatDuration(days)} vs deadline`, tone: 'warn' };
};

// Officer events, measured against the date the event actually happened.
// Companies House allows 14 days to notify, so anything inside that is not
// worth a chip.
const NOTIFICATION_DAYS = 14;

export const eventDeltaChip = (filing) => {
  const values = filing?.description_values || {};
  const event = toDate(
    values.termination_date || values.resignation_date || values.appointment_date
  );
  const filed = toDate(filing?.date);
  if (!event || !filed) return null;

  const days = Math.round((filed.getTime() - event.getTime()) / DAY);
  if (days <= NOTIFICATION_DAYS) return null;

  return { label: `+${formatDuration(days)} vs event date`, tone: 'warn' };
};
