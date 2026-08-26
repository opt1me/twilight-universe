import { isOutstanding, particularsText } from './chargeDocuments';
import { officerStanding, officerCountsLabel, isEndedStatus } from './companyShape';
import { natureOfControl, pscKindLabel, pscMetaLine } from './psc';

/* The single place that decides what leaves the app.
 *
 * Both exports (XLSX data, PDF report) and both scopes (one company, a
 * screening run) read this model, so a field added to a screen only has to be
 * added here once to reach every export. Everything the redesign introduced --
 * the five risk factors, the dissolution date, PSC bands, part-satisfied
 * charges -- is included deliberately; the old CSV had none of it. */

const dash = (value) => (value === 0 ? 0 : (value ?? null));

export const buildCompanyExport = ({
  profile = null,
  score = null,
  officers = [],
  charges = [],
  insolvency = null,
  psc = null,
  filings = null,
} = {}) => {
  const address = profile?.registered_office_address ?? {};
  const accounts = profile?.accounts ?? {};
  const confirmation = profile?.confirmation_statement ?? {};
  const status = profile?.company_status;

  const outstandingCharges = charges.filter(isOutstanding);
  const chargeDates = outstandingCharges
    .map((c) => c.created_on)
    .filter(Boolean)
    .sort();

  const pscItems = psc?.items ?? [];

  return {
    identity: {
      name: profile?.company_name || profile?.title || null,
      number: profile?.company_number ?? null,
      status: status ?? null,
      statusDetail: profile?.company_status_detail ?? null,
      type: profile?.type ?? null,
      incorporated: profile?.date_of_creation ?? null,
      // New: never surfaced before, and the whole point of the fix.
      dissolved: profile?.date_of_cessation ?? null,
      ended: isEndedStatus(status),
      sicCodes: (profile?.sic_codes ?? []).join(', ') || null,
      address: {
        line1: address.address_line_1 ?? null,
        line2: address.address_line_2 ?? null,
        locality: address.locality ?? null,
        region: address.region ?? null,
        postcode: address.postal_code ?? null,
        country: address.country ?? null,
      },
    },

    risk: {
      total: score ? score.total : null,
      band: score ? score.band.label : null,
      colour: score ? score.band.colour : null,
      factors: score
        ? score.factors.map((f) => ({
            key: f.key,
            label: f.label,
            points: f.points,
            max: f.max,
            detail: f.detail,
          }))
        : [],
    },

    accounts: {
      lastMadeUpTo: accounts.last_accounts?.made_up_to ?? null,
      category: accounts.last_accounts?.type ?? null,
      nextDue: accounts.next_due ?? null,
      overdue: Boolean(accounts.overdue || accounts.next_accounts?.overdue),
      confirmationDue: confirmation.next_due ?? null,
      confirmationOverdue: Boolean(confirmation.overdue),
    },

    charges: {
      total: charges.length,
      outstanding: outstandingCharges.length,
      satisfied: charges.length - outstandingCharges.length,
      mostRecentOutstanding: chargeDates.length ? chargeDates[chargeDates.length - 1] : null,
      items: charges.map((c) => ({
        number: dash(c.charge_number),
        status: c.status ?? null,
        holder: c.persons_entitled?.[0]?.name ?? null,
        classification: c.classification?.description ?? null,
        created: c.created_on ?? null,
        delivered: c.delivered_on ?? null,
        satisfiedOn: c.satisfied_on ?? null,
        particulars: particularsText(c),
      })),
    },

    insolvency: {
      cases: insolvency?.cases?.length ?? 0,
      items: (insolvency?.cases ?? []).map((c) => ({
        type: c.type ?? null,
        dates: (c.dates ?? []).map((d) => `${d.type}: ${d.date ?? '—'}`).join('; ') || null,
      })),
    },

    officers: {
      total: officers.length,
      resigned: officers.filter((o) => o.resigned_on).length,
      remaining: officers.filter((o) => !o.resigned_on).length,
      standingLabel: officerCountsLabel(officers, status),
      items: officers.map((o) => ({
        name: o.name ?? null,
        role: o.officer_role ?? null,
        standing: officerStanding(o, status),
        appointed: o.appointed_on ?? null,
        resigned: o.resigned_on ?? null,
        occupation: o.occupation ?? null,
        nationality: o.nationality ?? null,
        residence: o.country_of_residence ?? null,
        // Month and year only -- the API never gives a full date.
        bornYear: o.date_of_birth?.year ?? null,
      })),
    },

    ownership: {
      total: pscItems.length,
      active: psc?.active_count ?? pscItems.filter((p) => !p.ceased_on).length,
      ceased: psc?.ceased_count ?? pscItems.filter((p) => p.ceased_on).length,
      items: pscItems.map((p) => {
        const ceased = Boolean(p.ceased_on || p.ceased);
        return {
          name: p.name ?? null,
          kind: pscKindLabel(p),
          detail: pscMetaLine(p) || null,
          notified: p.notified_on ?? null,
          ceasedOn: p.ceased_on ?? null,
          registrationNumber: p.identification?.registration_number ?? null,
          // Declared bands only. The register does not hold an exact figure and
          // this must never read as though it does.
          natures:
            (p.natures_of_control ?? [])
              .map((n) => {
                const parsed = natureOfControl(n, { ceased });
                return `${parsed.label} ${parsed.band}`;
              })
              .join('; ') || null,
        };
      }),
    },

    filings: {
      total: filings ? filings.length : null,
      withDocuments: filings ? filings.filter((f) => f?.links?.document_metadata).length : null,
    },
  };
};

/* Flat label/value pairs for the summary sheet and the PDF's first block. */
export const summaryRows = (model) => {
  const { identity, risk, accounts, charges, insolvency, officers, ownership, filings } = model;
  return [
    ['Company name', identity.name],
    ['Company number', identity.number],
    ['Status', identity.status],
    ['Status detail', identity.statusDetail],
    ['Type', identity.type],
    ['Incorporated', identity.incorporated],
    ['Dissolved', identity.dissolved],
    ['Registered office', identity.address.line1],
    ['Locality', identity.address.locality],
    ['Postcode', identity.address.postcode],
    ['Country', identity.address.country],
    ['SIC codes', identity.sicCodes],
    ['Risk score', risk.total],
    ['Risk band', risk.band],
    ...risk.factors.map((f) => [`Risk · ${f.label}`, `${f.points}/${f.max} — ${f.detail}`]),
    ['Last accounts made up to', accounts.lastMadeUpTo],
    ['Accounts category', accounts.category],
    ['Accounts next due', accounts.nextDue],
    ['Accounts overdue', accounts.overdue ? 'Yes' : 'No'],
    ['Confirmation statement due', accounts.confirmationDue],
    ['Confirmation statement overdue', accounts.confirmationOverdue ? 'Yes' : 'No'],
    ['Charges on record', charges.total],
    ['Outstanding charges', charges.outstanding],
    ['Most recent outstanding charge', charges.mostRecentOutstanding],
    ['Insolvency cases', insolvency.cases],
    ['Officers on record', officers.total],
    ['Officer standing', officers.standingLabel],
    ['PSCs on record', ownership.total],
    ['PSCs active', ownership.active],
    ['Filings on record', filings.total],
    ['Filings with documents', filings.withDocuments],
  ];
};

/* One row per company for a screening run. Declared as columns so the XLSX
 * header, the PDF table and the row builder cannot drift apart. */
export const SCREENING_COLUMNS = [
  { header: 'Company name', width: 38, get: (m) => m.identity.name },
  { header: 'Number', width: 12, get: (m) => m.identity.number },
  { header: 'Status', width: 14, get: (m) => m.identity.status },
  { header: 'Incorporated', width: 13, get: (m) => m.identity.incorporated },
  { header: 'Dissolved', width: 13, get: (m) => m.identity.dissolved },
  { header: 'Risk score', width: 11, numeric: true, get: (m) => m.risk.total },
  { header: 'Risk band', width: 11, get: (m) => m.risk.band },
  { header: 'Insolvency', width: 11, numeric: true, get: (m) => factorPoints(m, 'insolvency') },
  {
    header: 'Status',
    width: 9,
    numeric: true,
    get: (m) => factorPoints(m, 'status'),
    factor: true,
  },
  { header: 'Secured lending', width: 15, numeric: true, get: (m) => factorPoints(m, 'charges') },
  { header: 'Punctuality', width: 12, numeric: true, get: (m) => factorPoints(m, 'punctuality') },
  { header: 'Turnover', width: 10, numeric: true, get: (m) => factorPoints(m, 'turnover') },
  { header: 'Charges', width: 9, numeric: true, get: (m) => m.charges.total },
  { header: 'Outstanding', width: 12, numeric: true, get: (m) => m.charges.outstanding },
  { header: 'Insolvency cases', width: 16, numeric: true, get: (m) => m.insolvency.cases },
  { header: 'Officers', width: 10, numeric: true, get: (m) => m.officers.total },
  { header: 'Officer standing', width: 30, get: (m) => m.officers.standingLabel },
  { header: 'PSCs', width: 8, numeric: true, get: (m) => m.ownership.total },
  { header: 'PSC names', width: 34, get: (m) => m.ownership.items.map((p) => p.name).join('; ') },
  {
    header: 'PSC control',
    width: 44,
    get: (m) =>
      m.ownership.items
        .map((p) => p.natures)
        .filter(Boolean)
        .join(' | '),
  },
  { header: 'SIC codes', width: 16, get: (m) => m.identity.sicCodes },
  { header: 'Address', width: 34, get: (m) => m.identity.address.line1 },
  { header: 'Locality', width: 16, get: (m) => m.identity.address.locality },
  { header: 'Postcode', width: 11, get: (m) => m.identity.address.postcode },
  { header: 'Country', width: 12, get: (m) => m.identity.address.country },
  {
    header: 'Active officers',
    width: 40,
    get: (m) =>
      m.officers.items
        .filter((o) => o.standing === 'active')
        .map((o) => o.name)
        .join('; '),
  },
];

function factorPoints(model, key) {
  const factor = model.risk.factors.find((f) => f.key === key);
  return factor ? factor.points : null;
}

export const screeningRow = (model) => SCREENING_COLUMNS.map((c) => c.get(model));
