import { SCREENING_COLUMNS, screeningRow } from './exportModel';

/* The PDF is the formatted report: something you can hand to someone. The XLSX
 * is the data. Both read the same model, so neither can quietly miss a field.
 *
 * jsPDF and autotable are imported dynamically at click time. */

const INK = [17, 20, 24];
const MUTED = [110, 118, 130];
const RULE = [214, 219, 226];
const BAND_RGB = { Low: [87, 185, 138], Moderate: [209, 154, 75], High: [212, 97, 75] };

const MARGIN = 42;

const fmtDate = (value) => {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

const load = async () => {
  const [{ jsPDF }, autoTable] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable').then((m) => m.default ?? m.autoTable),
  ]);
  return { jsPDF, autoTable };
};

const tableTheme = (doc) => ({
  theme: 'plain',
  styles: {
    font: 'helvetica',
    fontSize: 8.5,
    cellPadding: { top: 5, bottom: 5, left: 6, right: 6 },
    textColor: INK,
    lineColor: RULE,
    lineWidth: { bottom: 0.5 },
    overflow: 'linebreak',
  },
  headStyles: {
    fillColor: [244, 246, 249],
    textColor: MUTED,
    fontStyle: 'bold',
    fontSize: 7.5,
    lineWidth: { bottom: 0.8 },
  },
  margin: { left: MARGIN, right: MARGIN },
  didDrawPage: () => footer(doc),
});

const footer = (doc) => {
  const page = doc.internal.getCurrentPageInfo().pageNumber;
  const { width, height } = doc.internal.pageSize;
  doc
    .setFont('helvetica', 'normal')
    .setFontSize(7.5)
    .setTextColor(...MUTED);
  doc.text(
    'Compendium — heuristic scoring from the Companies House public register. Not a credit rating.',
    MARGIN,
    height - 24
  );
  doc.text(String(page), width - MARGIN, height - 24, { align: 'right' });
};

const heading = (doc, model) => {
  const { identity, risk } = model;
  let y = 56;

  doc
    .setFont('helvetica', 'bold')
    .setFontSize(18)
    .setTextColor(...INK);
  doc.text(identity.name ?? 'Company', MARGIN, y);

  y += 16;
  doc
    .setFont('helvetica', 'normal')
    .setFontSize(9.5)
    .setTextColor(...MUTED);
  const meta = [
    identity.number,
    (identity.status ?? '').replace(/-/g, ' ').toUpperCase(),
    identity.incorporated ? `Incorporated ${fmtDate(identity.incorporated)}` : null,
    identity.dissolved ? `Dissolved ${fmtDate(identity.dissolved)}` : null,
  ]
    .filter(Boolean)
    .join('   ·   ');
  doc.text(meta, MARGIN, y);

  // Risk band block
  y += 20;
  if (risk.total != null) {
    const rgb = BAND_RGB[risk.band] ?? MUTED;
    doc.setFillColor(...rgb);
    doc.roundedRect(MARGIN, y, 62, 34, 4, 4, 'F');
    doc.setFont('helvetica', 'bold').setFontSize(19).setTextColor(255, 255, 255);
    doc.text(String(risk.total), MARGIN + 31, y + 23, { align: 'center' });

    doc.setFontSize(11).setTextColor(...INK);
    doc.text(`${risk.band} risk`, MARGIN + 76, y + 15);
    doc
      .setFont('helvetica', 'normal')
      .setFontSize(8.5)
      .setTextColor(...MUTED);
    doc.text(`${risk.total} / 100 — sum of five factors`, MARGIN + 76, y + 28);
    y += 48;
  }
  return y;
};

const section = (doc, title, y) => {
  doc
    .setFont('helvetica', 'bold')
    .setFontSize(10)
    .setTextColor(...INK);
  doc.text(title, MARGIN, y);
  return y + 8;
};

export const buildCompanyPdf = async (model) => {
  const { jsPDF, autoTable } = await load();
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const theme = tableTheme(doc);

  let y = heading(doc, model);

  if (model.risk.factors.length > 0) {
    y = section(doc, 'Risk factors', y);
    autoTable(doc, {
      ...theme,
      startY: y,
      head: [['Factor', 'Score', 'Detail']],
      body: model.risk.factors.map((f) => [f.label, `${f.points} / ${f.max}`, f.detail]),
      columnStyles: { 0: { cellWidth: 96, fontStyle: 'bold' }, 1: { cellWidth: 52 } },
    });
    y = doc.lastAutoTable.finalY + 22;
  }

  y = section(doc, 'Registered particulars', y);
  autoTable(doc, {
    ...theme,
    startY: y,
    head: [['Field', 'Value']],
    body: [
      [
        'Registered office',
        [
          model.identity.address.line1,
          model.identity.address.locality,
          model.identity.address.postcode,
        ]
          .filter(Boolean)
          .join(', ') || '—',
      ],
      ['SIC codes', model.identity.sicCodes ?? '—'],
      ['Type', model.identity.type ?? '—'],
      ['Last accounts made up to', fmtDate(model.accounts.lastMadeUpTo)],
      ['Accounts category', model.accounts.category ?? '—'],
      ['Accounts next due', fmtDate(model.accounts.nextDue)],
      ['Accounts overdue', model.accounts.overdue ? 'Yes' : 'No'],
      ['Confirmation statement due', fmtDate(model.accounts.confirmationDue)],
      ['Dissolved', fmtDate(model.identity.dissolved)],
    ],
    columnStyles: { 0: { cellWidth: 160, fontStyle: 'bold' } },
  });
  y = doc.lastAutoTable.finalY + 22;

  if (model.charges.items.length > 0) {
    y = section(
      doc,
      `Charges — ${model.charges.outstanding} outstanding of ${model.charges.total} on record`,
      y
    );
    autoTable(doc, {
      ...theme,
      startY: y,
      head: [['No.', 'Status', 'Holder', 'Created', 'Particulars']],
      body: model.charges.items.map((c) => [
        c.number ?? '—',
        (c.status ?? '').replace(/-/g, ' '),
        c.holder ?? c.classification ?? '—',
        fmtDate(c.created),
        c.particulars ?? '—',
      ]),
      columnStyles: { 0: { cellWidth: 30 }, 1: { cellWidth: 62 }, 3: { cellWidth: 60 } },
    });
    y = doc.lastAutoTable.finalY + 22;
  }

  if (model.officers.items.length > 0) {
    y = section(doc, `Officers — ${model.officers.standingLabel}`, y);
    autoTable(doc, {
      ...theme,
      startY: y,
      head: [['Name', 'Role', 'Standing', 'Appointed', 'Resigned', 'Born']],
      body: model.officers.items.map((o) => [
        o.name ?? '—',
        (o.role ?? '').replace(/-/g, ' '),
        o.standing,
        fmtDate(o.appointed),
        fmtDate(o.resigned),
        o.bornYear ?? '—',
      ]),
      columnStyles: { 3: { cellWidth: 62 }, 4: { cellWidth: 62 }, 5: { cellWidth: 34 } },
    });
    y = doc.lastAutoTable.finalY + 22;
  }

  if (model.ownership.items.length > 0) {
    section(doc, 'Ownership — persons with significant control', y);
    autoTable(doc, {
      ...theme,
      startY: y + 8,
      head: [['Name', 'Kind', 'Notified', 'Nature of control (declared bands)']],
      body: model.ownership.items.map((p) => [
        p.name ?? '—',
        p.kind,
        fmtDate(p.notified),
        p.natures ?? '—',
      ]),
      columnStyles: { 1: { cellWidth: 74 }, 2: { cellWidth: 62 } },
    });
  }

  footer(doc);
  return doc;
};

export const exportCompanyPdf = async (model) => {
  const doc = await buildCompanyPdf(model);
  doc.save(`${model.identity.number ?? 'company'}-compendium.pdf`);
};

export const buildScreeningPdf = async (models, { runLabel } = {}) => {
  const { jsPDF, autoTable } = await load();
  // Landscape: the screening table is wide.
  const doc = new jsPDF({ unit: 'pt', format: 'a4', orientation: 'landscape' });
  const theme = tableTheme(doc);

  doc
    .setFont('helvetica', 'bold')
    .setFontSize(17)
    .setTextColor(...INK);
  doc.text('Screening results', MARGIN, 50);

  const high = models.filter((m) => m.risk.band === 'High').length;
  const insolvent = models.filter((m) => m.insolvency.cases > 0).length;
  const charged = models.filter((m) => m.charges.outstanding > 0).length;
  const scored = models.map((m) => m.risk.total).filter((n) => n != null);
  const median = scored.length
    ? [...scored].sort((a, b) => a - b)[Math.floor(scored.length / 2)]
    : '—';

  doc
    .setFont('helvetica', 'normal')
    .setFontSize(9.5)
    .setTextColor(...MUTED);
  doc.text(
    `${models.length} companies${runLabel ? ` · ${runLabel}` : ''}   ·   ${high} high risk   ·   ` +
      `${insolvent} with insolvency on record   ·   ${charged} with outstanding charges   ·   median score ${median}`,
    MARGIN,
    68
  );

  // Compact column set: the full field list belongs in the XLSX.
  const wanted = [
    'Company name',
    'Number',
    'Status',
    'Dissolved',
    'Risk score',
    'Risk band',
    'Charges',
    'Outstanding',
    'Insolvency cases',
    'Officers',
    'PSCs',
  ];
  const indices = wanted.map((h) => SCREENING_COLUMNS.findIndex((c) => c.header === h));

  const rows = [...models]
    .sort((a, b) => (b.risk.total ?? -1) - (a.risk.total ?? -1))
    .map((m) => {
      const full = screeningRow(m);
      return indices.map((i) => full[i] ?? '—');
    });

  autoTable(doc, {
    ...theme,
    startY: 84,
    head: [wanted],
    body: rows,
    columnStyles: { 0: { cellWidth: 190, fontStyle: 'bold' } },
    didParseCell: (data) => {
      if (data.section !== 'body') return;
      if (wanted[data.column.index] !== 'Risk band') return;
      const rgb = BAND_RGB[data.cell.raw];
      if (rgb) data.cell.styles.textColor = rgb;
      data.cell.styles.fontStyle = 'bold';
    },
  });

  footer(doc);
  return doc;
};

export const exportScreeningPdf = async (models, { runLabel } = {}) => {
  const doc = await buildScreeningPdf(models, { runLabel });
  // Filename is derived, not the display label -- the label contains spaces.
  doc.save(`screening-${models.length}-companies-compendium.pdf`);
};
