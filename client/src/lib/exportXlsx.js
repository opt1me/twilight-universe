import { saveAs } from 'file-saver';
import { summaryRows, SCREENING_COLUMNS, screeningRow } from './exportModel';

/* XLSX is the data export: every field, typed, filterable, nothing summarised
 * away. The PDF is the formatted report -- see exportPdf.js.
 *
 * exceljs is ~1MB, so it is imported dynamically at click time rather than
 * shipped in the main bundle. */

const HEADER_FILL = 'FF14171C';
const HEADER_FONT = 'FFE8EAED';
const BAND_FILL = { Low: 'FFE6F4EC', Moderate: 'FFFBF0DF', High: 'FFF8E3DF' };
const BAND_FONT = { Low: 'FF2F6B4F', Moderate: 'FF7A5620', High: 'FF7C3527' };

const styleHeader = (row) => {
  row.font = { bold: true, color: { argb: HEADER_FONT }, size: 11 };
  row.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: HEADER_FILL } };
  row.alignment = { vertical: 'middle' };
  row.height = 20;
};

const addTable = (sheet, columns, rows) => {
  sheet.columns = columns.map((c) => ({ header: c.header, key: c.header, width: c.width ?? 18 }));
  styleHeader(sheet.getRow(1));
  rows.forEach((r) => sheet.addRow(r));
  sheet.views = [{ state: 'frozen', ySplit: 1 }];
  if (rows.length > 0) {
    sheet.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: 1, column: columns.length },
    };
  }
};

/* Label/value sheet, used for the single-company summary. */
const addPairs = (sheet, rows) => {
  sheet.columns = [
    { header: 'Field', key: 'field', width: 34 },
    { header: 'Value', key: 'value', width: 62 },
  ];
  styleHeader(sheet.getRow(1));
  rows.forEach(([label, value]) => {
    const row = sheet.addRow([label, value ?? '—']);
    row.getCell(1).font = { bold: true, size: 10 };
    row.getCell(2).alignment = { wrapText: true, vertical: 'top' };
  });
  sheet.views = [{ state: 'frozen', ySplit: 1 }];
};

const paintBand = (sheet, columnIndex) => {
  sheet.eachRow((row, i) => {
    if (i === 1) return;
    const band = row.getCell(columnIndex).value;
    const fill = BAND_FILL[band];
    if (!fill) return;
    for (const cell of [row.getCell(columnIndex - 1), row.getCell(columnIndex)]) {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: fill } };
      cell.font = { bold: true, color: { argb: BAND_FONT[band] } };
    }
  });
};

const withMeta = (workbook, subject) => {
  workbook.creator = 'Compendium';
  workbook.created = new Date();
  workbook.title = subject;
};

const save = async (workbook, filename) => {
  const buffer = await workbook.xlsx.writeBuffer();
  saveAs(
    new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    filename
  );
};

/* One company, one workbook, a sheet per section.
 * Building is separate from saving so the workbook can be asserted on. */
export const buildCompanyWorkbook = async (model) => {
  const { default: ExcelJS } = await import('exceljs');
  const workbook = new ExcelJS.Workbook();
  withMeta(workbook, `${model.identity.name} — Compendium export`);

  addPairs(workbook.addWorksheet('Summary'), summaryRows(model));

  addTable(
    workbook.addWorksheet('Risk factors'),
    [
      { header: 'Factor', width: 20 },
      { header: 'Points', width: 10 },
      { header: 'Max', width: 8 },
      { header: 'Detail', width: 70 },
    ],
    model.risk.factors.map((f) => [f.label, f.points, f.max, f.detail])
  );

  addTable(
    workbook.addWorksheet('Officers'),
    [
      { header: 'Name', width: 32 },
      { header: 'Role', width: 18 },
      { header: 'Standing', width: 12 },
      { header: 'Appointed', width: 13 },
      { header: 'Resigned', width: 13 },
      { header: 'Occupation', width: 22 },
      { header: 'Nationality', width: 16 },
      { header: 'Residence', width: 16 },
      { header: 'Born', width: 8 },
    ],
    model.officers.items.map((o) => [
      o.name,
      o.role,
      o.standing,
      o.appointed,
      o.resigned,
      o.occupation,
      o.nationality,
      o.residence,
      o.bornYear,
    ])
  );

  addTable(
    workbook.addWorksheet('Charges'),
    [
      { header: 'Charge no.', width: 11 },
      { header: 'Status', width: 16 },
      { header: 'Holder', width: 40 },
      { header: 'Classification', width: 28 },
      { header: 'Created', width: 13 },
      { header: 'Delivered', width: 13 },
      { header: 'Satisfied', width: 13 },
      { header: 'Particulars', width: 70 },
    ],
    model.charges.items.map((c) => [
      c.number,
      c.status,
      c.holder,
      c.classification,
      c.created,
      c.delivered,
      c.satisfiedOn,
      c.particulars,
    ])
  );

  addTable(
    workbook.addWorksheet('Ownership'),
    [
      { header: 'Name', width: 34 },
      { header: 'Kind', width: 16 },
      { header: 'Detail', width: 40 },
      { header: 'Notified', width: 13 },
      { header: 'Ceased', width: 13 },
      { header: 'Registration no.', width: 16 },
      { header: 'Nature of control (declared bands)', width: 56 },
    ],
    model.ownership.items.map((p) => [
      p.name,
      p.kind,
      p.detail,
      p.notified,
      p.ceasedOn,
      p.registrationNumber,
      p.natures,
    ])
  );

  return workbook;
};

export const exportCompanyXlsx = async (model) => {
  const workbook = await buildCompanyWorkbook(model);
  await save(workbook, `${model.identity.number ?? 'company'}-compendium.xlsx`);
};

/* A screening run: one wide row per company. */
export const buildScreeningWorkbook = async (models) => {
  const { default: ExcelJS } = await import('exceljs');
  const workbook = new ExcelJS.Workbook();
  withMeta(workbook, `Screening — ${models.length} companies`);

  const sheet = workbook.addWorksheet('Results');
  addTable(sheet, SCREENING_COLUMNS, models.map(screeningRow));

  const bandIndex = SCREENING_COLUMNS.findIndex((c) => c.header === 'Risk band') + 1;
  paintBand(sheet, bandIndex);

  return workbook;
};

export const exportScreeningXlsx = async (models, { runLabel } = {}) => {
  const workbook = await buildScreeningWorkbook(models);
  await save(workbook, `screening-${runLabel ?? models.length}-compendium.xlsx`);
};
