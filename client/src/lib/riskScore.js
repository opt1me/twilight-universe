/* Risk scoring, per design_handoff_compendium_redesign/RISK-MODEL.md.
 *
 * A heuristic derived from public register data. It is NOT a credit rating and
 * must never be presented as one -- the provenance line under the risk band is
 * part of the design, not optional chrome.
 *
 * One pure function, so search rows, the company band, the screening table and
 * the network nodes all score identically. `now` is injected so the relative
 * windows (6 years, 12 months, 5 years) are testable.
 *
 * Deviation from the spec, deliberate: the worked example totals 28 here, not
 * the 32 printed in the mockups. The spec's own factor table scores 2
 * outstanding charges at 14, and its +2 recency bonus needs a charge created
 * within 12 months -- the example's most recent is ~34 months before the
 * design's stated "today". The tables are normative. See REDESIGN-PLAN.md.
 */

export const PROVENANCE =
  'Heuristic, not a credit rating. Status, insolvency and charges are read from the register; ' +
  'punctuality is derived by comparing filing dates against statutory deadlines, with the ' +
  '21-month rule applied to first accounts.';

const BANDS = [
  { max: 24, label: 'Low', colour: '#57b98a' },
  { max: 59, label: 'Moderate', colour: '#d19a4b' },
  { max: 100, label: 'High', colour: '#d4614b' },
];

export const bandForScore = (total) => BANDS.find((b) => total <= b.max) || BANDS[BANDS.length - 1];

/* Each factor is coloured by its own fill ratio, using the same three
 * thresholds as the band total. */
export const toneForRatio = (ratio) => {
  if (ratio < 0.25) return 'good';
  if (ratio < 0.6) return 'warn';
  return 'bad';
};

const parseDate = (value) => {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
};

const addMonths = (date, months) => {
  const d = new Date(date.getTime());
  const targetMonth = d.getMonth() + months;
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(targetMonth);
  // Clamp to the last day of the target month (31 Jan + 1 month -> 28/29 Feb).
  const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, lastDay));
  return d;
};

const daysBetween = (from, to) => Math.round((to.getTime() - from.getTime()) / 86400000);

const monthsBetween = (from, to) =>
  (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth());

const formatMonthYear = (date) =>
  date.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });

/* ---- factor 1: company status, max 30 ---------------------------------- */

const STATUS_SEVERE = new Set([
  'voluntary-arrangement',
  'administration',
  'insolvency-proceedings',
  'receivership',
  'liquidation',
  'dissolved',
  'closed',
  'converted-closed',
]);

const statusFactor = (profile) => {
  const status = profile?.company_status;
  const detail = profile?.company_status_detail;
  const ceased = parseDate(profile?.date_of_cessation);

  if (status === 'active') {
    if (detail && /strike-off|gazette/i.test(detail)) {
      return {
        points: 22,
        detail: `Active — ${String(detail).replace(/-/g, ' ')}`,
      };
    }
    return { points: 0, detail: 'Active, no strike-off action' };
  }

  if (STATUS_SEVERE.has(status)) {
    const label = String(status).replace(/-/g, ' ');
    return {
      points: 30,
      detail: ceased
        ? `Company is ${label} — since ${formatMonthYear(ceased)}`
        : `Company is ${label}`,
    };
  }

  return {
    points: 12,
    detail: status ? `Status "${String(status).replace(/-/g, ' ')}"` : 'Status unknown',
  };
};

/* ---- factor 2: insolvency history, max 25 ------------------------------ */

const insolvencyFactor = (insolvency, now) => {
  const cases = insolvency?.cases || [];
  if (cases.length === 0) return { points: 0, detail: 'No cases on record' };

  const describe = (n) => `${n} case${n === 1 ? '' : 's'} on record`;

  // A case with no dated entry at all has not concluded.
  const ongoing = cases.some((c) => !(c.dates || []).some((d) => parseDate(d.date)));
  if (ongoing) return { points: 25, detail: `${describe(cases.length)} — ongoing` };

  const sixYearsAgo = addMonths(now, -72);
  const dates = cases.flatMap((c) => (c.dates || []).map((d) => parseDate(d.date)).filter(Boolean));
  const mostRecent = dates.sort((a, b) => b - a)[0];

  if (mostRecent && mostRecent >= sixYearsAgo) {
    return {
      points: 22,
      detail: `${describe(cases.length)}, most recent ${formatMonthYear(mostRecent)}`,
    };
  }
  return {
    points: 14,
    detail: `${describe(cases.length)}, none in the last 6 years`,
  };
};

/* ---- factor 3: secured lending, max 20 --------------------------------- */

/* The spec says "status does not contain 'satisfied'", but `part-satisfied`
 * contains that substring while still being partly outstanding, and API-AUDIT
 * itself lists part-satisfied alongside outstanding. Anything that is not
 * exactly satisfied or fully-satisfied counts -- which also errs toward
 * "riskier" for any status we have not seen. */
export const countOutstanding = (charges = []) =>
  charges.filter((c) => !/^(fully-)?satisfied$/.test(String(c?.status ?? ''))).length;

const CHARGE_POINTS = [0, 8, 14, 18, 20];

const chargesFactor = (charges, now) => {
  const list = charges || [];
  const outstanding = list.filter((c) => !/^(fully-)?satisfied$/.test(String(c?.status ?? '')));
  const count = outstanding.length;
  if (count === 0) return { points: 0, detail: 'No outstanding charges on record' };

  let points = CHARGE_POINTS[Math.min(count, 4)];

  const created = outstanding.map((c) => parseDate(c.created_on)).filter(Boolean);
  const mostRecent = created.sort((a, b) => b - a)[0];
  // Recent security is the more meaningful signal.
  if (mostRecent && mostRecent >= addMonths(now, -12)) points += 2;

  const suffix = mostRecent ? `, most recent ${formatMonthYear(mostRecent)}` : '';
  return {
    points: Math.min(points, 20),
    detail: `${count} outstanding charge${count === 1 ? '' : 's'} on record${suffix}`,
  };
};

/* ---- factor 4: filing punctuality, max 15 ------------------------------ */

const isPublic = (profile) => /^plc$/i.test(String(profile?.type ?? ''));

/* Subsequent accounts: made_up_date + 9 months (6 for a plc).
 * First accounts: 21 months from incorporation (18 for a plc), OR 3 months from
 * the accounting reference date, whichever is LONGER. Skipping this reports
 * almost every company with a short first period as wildly late. */
export const accountsDeadline = (filing, profile) => {
  const madeUpTo = parseDate(filing?.description_values?.made_up_date);
  if (!madeUpTo) return null;

  const incorporated = parseDate(profile?.date_of_creation);
  const firstAccountsWindow = isPublic(profile) ? 18 : 21;
  const isFirst = incorporated && monthsBetween(incorporated, madeUpTo) <= firstAccountsWindow;

  if (isFirst) {
    const fromIncorporation = addMonths(incorporated, firstAccountsWindow);
    const fromArd = addMonths(madeUpTo, 3);
    return fromIncorporation > fromArd ? fromIncorporation : fromArd;
  }

  return addMonths(madeUpTo, isPublic(profile) ? 6 : 9);
};

const latenessPoints = (days) => {
  if (days <= 0) return 0;
  if (days <= 30) return 8;
  if (days <= 90) return 11;
  return 14;
};

const punctualityFactor = (profile, accountsFilings, profileOverdueOnly) => {
  const accountsOverdue = Boolean(
    profile?.accounts?.overdue || profile?.accounts?.next_accounts?.overdue
  );
  if (accountsOverdue) return { points: 15, detail: 'Accounts are overdue now' };

  if (profile?.confirmation_statement?.overdue) {
    return { points: 11, detail: 'Confirmation statement is overdue now' };
  }

  if (profileOverdueOnly) return { points: 0, detail: 'Not overdue now' };

  // Derived: the worst of the last three accounting periods.
  const filings = (accountsFilings || [])
    .filter((f) => f.category === 'accounts' && f?.description_values?.made_up_date)
    .sort((a, b) =>
      String(b.description_values.made_up_date).localeCompare(
        String(a.description_values.made_up_date)
      )
    )
    .slice(0, 3);

  if (filings.length === 0) {
    return { points: 0, detail: 'Not overdue now. No accounts filings to compare' };
  }

  let worstDays = 0;
  let worstFiling = null;
  for (const filing of filings) {
    const deadline = accountsDeadline(filing, profile);
    const filed = parseDate(filing.date);
    if (!deadline || !filed) continue;
    const days = daysBetween(deadline, filed);
    if (days > worstDays) {
      worstDays = days;
      worstFiling = filing;
    }
  }

  if (worstDays <= 0) {
    return { points: 0, detail: 'Not overdue now. Recent accounts filed on time' };
  }

  const year = String(worstFiling.description_values.made_up_date).slice(0, 4);
  const window = isPublic(profile) ? '6-month' : '9-month';
  return {
    points: latenessPoints(worstDays),
    detail: `Not overdue now. ${year} accounts filed ${worstDays} day${
      worstDays === 1 ? '' : 's'
    } past the ${window} deadline`,
  };
};

/* ---- factor 5: officer turnover, max 10 -------------------------------- */

const turnoverFactor = (officers, now) => {
  const list = officers || [];
  const total = list.length;
  if (total === 0) return { points: 0, detail: 'No officers on record' };

  const fiveYearsAgo = addMonths(now, -60);
  const resignedRecently = list.filter((o) => {
    const d = parseDate(o.resigned_on);
    return d && d >= fiveYearsAgo;
  }).length;

  const detail = `${resignedRecently} of ${total} officer${
    total === 1 ? '' : 's'
  } resigned in the last 5 years`;

  if (resignedRecently === 0) return { points: 0, detail };

  const directors = list.filter((o) => /director/i.test(String(o.officer_role ?? '')));
  const allDirectorsGone = directors.length > 0 && directors.every((o) => Boolean(o.resigned_on));
  if (allDirectorsGone) {
    return { points: 10, detail: 'All directors resigned and not replaced' };
  }

  const ratio = resignedRecently / total;
  if (ratio < 0.25) return { points: 4, detail };
  if (ratio <= 0.5) return { points: 6, detail };
  return { points: 9, detail };
};

/* ---- assembly ---------------------------------------------------------- */

/* Display order is worst-case-first, NOT descending by weight. Keep it. */
const build = (key, label, max, { points, detail }) => ({
  key,
  label,
  max,
  points: Math.min(points, max),
  detail,
  tone: toneForRatio(Math.min(points, max) / max),
});

export const calculateRiskScore = ({
  profile = null,
  officers = [],
  insolvency = null,
  charges = [],
  accountsFilings = [],
  // Set when filing history has not been fetched: punctuality falls back to the
  // authoritative overdue flags alone rather than guessing from nothing.
  profileOverdueOnly = false,
  now = new Date(),
} = {}) => {
  const factors = [
    build('insolvency', 'Insolvency', 25, insolvencyFactor(insolvency, now)),
    build('status', 'Status', 30, statusFactor(profile)),
    build('charges', 'Secured lending', 20, chargesFactor(charges, now)),
    build(
      'punctuality',
      'Punctuality',
      15,
      punctualityFactor(profile, accountsFilings, profileOverdueOnly)
    ),
    build('turnover', 'Turnover', 10, turnoverFactor(officers, now)),
  ];

  const total = factors.reduce((sum, f) => sum + f.points, 0);

  return { total, band: bandForScore(total), factors };
};

export default calculateRiskScore;
