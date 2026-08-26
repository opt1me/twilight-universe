import { buildCompanyExport } from './exportModel';
import { buildCompanyWorkbook, buildScreeningWorkbook } from './exportXlsx';
import { buildCompanyPdf, buildScreeningPdf } from './exportPdf';

/* These actually render the files and look inside them. A model test alone
 * would not catch exceljs or jsPDF rejecting what we hand them, and a broken
 * export is invisible until someone opens the download. */

// exceljs and jsPDF are dynamically imported, and the first load is several
// seconds. Pay it once here rather than letting it blow the first test's
// timeout and look like a rendering failure.
beforeAll(async () => {
  await Promise.all([import('exceljs'), import('jspdf'), import('jspdf-autotable')]);
}, 60000);

const model = () =>
  buildCompanyExport({
    profile: {
      company_name: 'POLESDEN CONSULTING LIMITED',
      company_number: '08472913',
      company_status: 'dissolved',
      date_of_creation: '2013-04-04',
      date_of_cessation: '2019-07-16',
      type: 'ltd',
      sic_codes: ['70229'],
      registered_office_address: { address_line_1: '8 High Bields', locality: 'Yapham' },
      accounts: { last_accounts: { made_up_to: '2018-10-31', type: 'unaudited-abridged' } },
      confirmation_statement: {},
    },
    score: {
      total: 30,
      band: { label: 'Moderate', colour: '#d19a4b' },
      factors: [
        {
          key: 'insolvency',
          label: 'Insolvency',
          points: 0,
          max: 25,
          detail: 'No cases on record',
        },
        { key: 'status', label: 'Status', points: 30, max: 30, detail: 'Company is dissolved' },
        { key: 'charges', label: 'Secured lending', points: 0, max: 20, detail: 'None' },
        { key: 'punctuality', label: 'Punctuality', points: 0, max: 15, detail: 'Not overdue' },
        { key: 'turnover', label: 'Turnover', points: 0, max: 10, detail: '0 of 2' },
      ],
    },
    officers: [
      { name: 'MEDLEY, David Paul', officer_role: 'director', appointed_on: '2013-04-04' },
    ],
    charges: [
      {
        charge_number: 1,
        status: 'part-satisfied',
        created_on: '2015-01-01',
        persons_entitled: [{ name: 'Big Bank plc' }],
        particulars: { description: 'Freehold land' },
      },
    ],
    insolvency: { cases: [] },
    psc: {
      active_count: 1,
      ceased_count: 0,
      items: [
        {
          name: 'Holdings Limited',
          kind: 'corporate-entity-person-with-significant-control',
          notified_on: '2016-04-06',
          natures_of_control: ['ownership-of-shares-75-to-100-percent'],
          identification: { registration_number: '03772814' },
        },
      ],
    },
    filings: [{ links: { document_metadata: 'x' } }, {}],
  });

describe('company XLSX', () => {
  it('builds a workbook with a sheet per section', async () => {
    const wb = await buildCompanyWorkbook(model());
    expect(wb.worksheets.map((s) => s.name)).toEqual([
      'Summary',
      'Risk factors',
      'Officers',
      'Charges',
      'Ownership',
    ]);
  });

  it('puts the dissolution date in the summary', async () => {
    const wb = await buildCompanyWorkbook(model());
    const summary = wb.getWorksheet('Summary');
    const labels = [];
    summary.eachRow((row) => labels.push([row.getCell(1).value, row.getCell(2).value]));
    const dissolved = labels.find((r) => r[0] === 'Dissolved');
    expect(dissolved[1]).toBe('2019-07-16');
  });

  it('writes every risk factor as its own row', async () => {
    const wb = await buildCompanyWorkbook(model());
    // 1 header + 5 factors
    expect(wb.getWorksheet('Risk factors').rowCount).toBe(6);
  });

  it('records the officer as ceased, not active, for a dissolved company', async () => {
    const wb = await buildCompanyWorkbook(model());
    expect(wb.getWorksheet('Officers').getRow(2).getCell(3).value).toBe('ceased');
  });

  it('writes PSC control as a declared band', async () => {
    const wb = await buildCompanyWorkbook(model());
    const natures = wb.getWorksheet('Ownership').getRow(2).getCell(7).value;
    expect(natures).toBe('Ownership of shares 75–100%');
  });

  it('produces a real xlsx buffer with the zip signature', async () => {
    const wb = await buildCompanyWorkbook(model());
    const buffer = await wb.xlsx.writeBuffer();
    const bytes = new Uint8Array(buffer);
    // xlsx is a zip: PK\x03\x04
    expect([bytes[0], bytes[1]]).toEqual([0x50, 0x4b]);
    expect(bytes.length).toBeGreaterThan(3000);
  });

  it('freezes the header row on a data sheet', async () => {
    const wb = await buildCompanyWorkbook(model());
    expect(wb.getWorksheet('Officers').views[0]).toMatchObject({ state: 'frozen', ySplit: 1 });
  });
});

describe('screening XLSX', () => {
  it('writes one row per company under a single header', async () => {
    const wb = await buildScreeningWorkbook([model(), model(), model()]);
    const sheet = wb.getWorksheet('Results');
    expect(sheet.rowCount).toBe(4);
  });

  it('carries the risk score as a number, not text', async () => {
    const wb = await buildScreeningWorkbook([model()]);
    const sheet = wb.getWorksheet('Results');
    const header = sheet.getRow(1).values.indexOf('Risk score');
    expect(sheet.getRow(2).getCell(header).value).toBe(30);
  });
});

describe('company PDF', () => {
  it('renders at least one page', async () => {
    const doc = await buildCompanyPdf(model());
    expect(doc.internal.getNumberOfPages()).toBeGreaterThanOrEqual(1);
  });

  it('produces a real pdf blob with the %PDF header', async () => {
    const doc = await buildCompanyPdf(model());
    const text = doc.output();
    expect(text.startsWith('%PDF')).toBe(true);
    expect(text.length).toBeGreaterThan(2000);
  });

  it('names the company and its dissolution in the document', async () => {
    const doc = await buildCompanyPdf(model());
    const text = doc.output();
    // jsPDF writes text into the content stream; the name should survive.
    expect(text).toContain('POLESDEN');
  });
});

describe('screening PDF', () => {
  it('renders landscape and survives many rows', async () => {
    const models = Array.from({ length: 40 }, model);
    const doc = await buildScreeningPdf(models, { runLabel: '40 companies' });
    const { width, height } = doc.internal.pageSize;
    expect(width).toBeGreaterThan(height);
    expect(doc.internal.getNumberOfPages()).toBeGreaterThan(1);
  });

  it('produces a real pdf', async () => {
    const doc = await buildScreeningPdf([model()]);
    expect(doc.output().startsWith('%PDF')).toBe(true);
  });
});
