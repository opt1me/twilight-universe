import { buildCompanyExport, summaryRows, screeningRow, SCREENING_COLUMNS } from './exportModel';

/* The export model is the single place that decides what leaves the app. Every
 * screen's data has to reach it -- the risk factors, the dissolution date, PSC
 * bands and part-satisfied charges are all new since the old CSV, and all of
 * them are easy to silently drop. */

const profile = (over = {}) => ({
  company_name: 'POLESDEN CONSULTING LIMITED',
  company_number: '08472913',
  company_status: 'dissolved',
  date_of_creation: '2013-04-04',
  date_of_cessation: '2019-07-16',
  type: 'ltd',
  sic_codes: ['70229'],
  registered_office_address: {
    address_line_1: '8 High Bields',
    locality: 'Yapham',
    region: 'York',
    postal_code: 'YO42 1PL',
    country: 'England',
  },
  accounts: {
    overdue: false,
    next_due: null,
    last_accounts: { made_up_to: '2018-10-31', type: 'unaudited-abridged' },
  },
  confirmation_statement: { overdue: false, next_due: null },
  ...over,
});

const score = {
  total: 30,
  band: { label: 'Moderate', colour: '#d19a4b' },
  factors: [
    { key: 'insolvency', label: 'Insolvency', points: 0, max: 25, detail: 'No cases on record' },
    { key: 'status', label: 'Status', points: 30, max: 30, detail: 'Company is dissolved' },
    { key: 'charges', label: 'Secured lending', points: 0, max: 20, detail: 'None' },
    { key: 'punctuality', label: 'Punctuality', points: 0, max: 15, detail: 'Not overdue now' },
    { key: 'turnover', label: 'Turnover', points: 0, max: 10, detail: '0 of 2' },
  ],
};

const base = (over = {}) => ({
  profile: profile(),
  score,
  officers: [
    { name: 'MEDLEY, David Paul', officer_role: 'director', appointed_on: '2013-04-04' },
    { name: 'MEDLEY, Jenny', officer_role: 'director', appointed_on: '2013-04-04' },
  ],
  charges: [],
  insolvency: { cases: [] },
  psc: null,
  filings: null,
  ...over,
});

describe('buildCompanyExport — identity', () => {
  it('carries the dissolution date', () => {
    expect(buildCompanyExport(base()).identity.dissolved).toBe('2019-07-16');
  });

  it('leaves the dissolution date empty for a live company', () => {
    const model = buildCompanyExport(
      base({ profile: profile({ company_status: 'active', date_of_cessation: undefined }) })
    );
    expect(model.identity.dissolved).toBeNull();
  });

  it('breaks the address into its parts', () => {
    const { address } = buildCompanyExport(base()).identity;
    expect(address.line1).toBe('8 High Bields');
    expect(address.locality).toBe('Yapham');
    expect(address.postcode).toBe('YO42 1PL');
  });

  it('joins SIC codes', () => {
    expect(buildCompanyExport(base()).identity.sicCodes).toBe('70229');
  });
});

describe('buildCompanyExport — risk', () => {
  it('carries the total and band', () => {
    const { risk } = buildCompanyExport(base());
    expect(risk.total).toBe(30);
    expect(risk.band).toBe('Moderate');
  });

  it('carries every factor with points, max and detail', () => {
    const { risk } = buildCompanyExport(base());
    expect(risk.factors).toHaveLength(5);
    expect(risk.factors[1]).toMatchObject({ label: 'Status', points: 30, max: 30 });
    expect(risk.factors[1].detail).toBe('Company is dissolved');
  });

  it('survives an unscored company', () => {
    const model = buildCompanyExport(base({ score: null }));
    expect(model.risk.total).toBeNull();
    expect(model.risk.factors).toEqual([]);
  });
});

describe('buildCompanyExport — charges', () => {
  it('counts part-satisfied as outstanding', () => {
    const charges = [
      { status: 'outstanding', created_on: '2020-01-01', charge_number: 1 },
      { status: 'part-satisfied', created_on: '2019-01-01', charge_number: 2 },
      { status: 'fully-satisfied', created_on: '2018-01-01', charge_number: 3 },
    ];
    const { charges: out } = buildCompanyExport(base({ charges }));
    expect(out.total).toBe(3);
    expect(out.outstanding).toBe(2);
    expect(out.satisfied).toBe(1);
  });

  it('lists each charge with its holder and particulars', () => {
    const charges = [
      {
        status: 'outstanding',
        charge_number: 9,
        created_on: '2009-11-04',
        classification: { description: 'Account security agreement' },
        persons_entitled: [{ name: 'Big Bank plc' }],
        particulars: { description: 'Freehold land' },
      },
    ];
    const item = buildCompanyExport(base({ charges })).charges.items[0];
    expect(item.holder).toBe('Big Bank plc');
    expect(item.particulars).toBe('Freehold land');
    expect(item.classification).toBe('Account security agreement');
  });
});

describe('buildCompanyExport — officers', () => {
  it('does not describe officers of a dissolved company as active', () => {
    const { officers } = buildCompanyExport(base());
    expect(officers.standingLabel).toMatch(/dissolution/);
    expect(officers.standingLabel).not.toMatch(/active/i);
    expect(officers.items[0].standing).toBe('ceased');
  });

  it('describes officers of a live company as active', () => {
    const model = buildCompanyExport(
      base({ profile: profile({ company_status: 'active', date_of_cessation: undefined }) })
    );
    expect(model.officers.items[0].standing).toBe('active');
  });
});

describe('buildCompanyExport — ownership', () => {
  const psc = {
    active_count: 1,
    ceased_count: 0,
    items: [
      {
        name: 'Holdings Limited',
        kind: 'corporate-entity-person-with-significant-control',
        notified_on: '2016-04-06',
        natures_of_control: [
          'ownership-of-shares-75-to-100-percent',
          'right-to-appoint-and-remove-directors',
        ],
        identification: { registration_number: '03772814', place_registered: 'Companies House' },
      },
    ],
  };

  it('renders natures of control as declared bands, never exact percentages', () => {
    const item = buildCompanyExport(base({ psc })).ownership.items[0];
    expect(item.natures).toBe(
      'Ownership of shares 75–100%; Right to appoint and remove directors Absolute'
    );
    expect(item.natures).not.toMatch(/\b62%|\b37%/);
  });

  it('carries the kind and registration number', () => {
    const item = buildCompanyExport(base({ psc })).ownership.items[0];
    expect(item.kind).toBe('Corporate entity');
    expect(item.registrationNumber).toBe('03772814');
  });

  it('reports no PSC data as an empty section rather than throwing', () => {
    const { ownership } = buildCompanyExport(base());
    expect(ownership.total).toBe(0);
    expect(ownership.items).toEqual([]);
  });
});

describe('summaryRows', () => {
  it('is a flat label/value list including the new fields', () => {
    const rows = summaryRows(buildCompanyExport(base()));
    const labels = rows.map((r) => r[0]);
    expect(labels).toContain('Dissolved');
    expect(labels).toContain('Risk score');
    expect(labels).toContain('Risk band');
    expect(labels).toContain('Outstanding charges');
  });

  it('renders the dissolution date as a value, not a blank', () => {
    const rows = summaryRows(buildCompanyExport(base()));
    const dissolved = rows.find((r) => r[0] === 'Dissolved');
    expect(dissolved[1]).toBe('2019-07-16');
  });
});

describe('screeningRow', () => {
  it('produces one value per declared column', () => {
    const row = screeningRow(buildCompanyExport(base()));
    expect(row).toHaveLength(SCREENING_COLUMNS.length);
  });

  it('includes each risk factor as its own column', () => {
    expect(SCREENING_COLUMNS).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ header: 'Insolvency' }),
        expect.objectContaining({ header: 'Status' }),
        expect.objectContaining({ header: 'Secured lending' }),
        expect.objectContaining({ header: 'Punctuality' }),
        expect.objectContaining({ header: 'Turnover' }),
      ])
    );
  });

  it('puts the risk score and dissolution date in the row', () => {
    const row = screeningRow(buildCompanyExport(base()));
    const index = (header) => SCREENING_COLUMNS.findIndex((c) => c.header === header);
    expect(row[index('Risk score')]).toBe(30);
    expect(row[index('Dissolved')]).toBe('2019-07-16');
    expect(row[index('Company name')]).toBe('POLESDEN CONSULTING LIMITED');
  });
});
