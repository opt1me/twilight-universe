import {
  transactionIdsFor,
  findChargeDocument,
  isOutstanding,
  chargeFilterCounts,
  particularsText,
} from './chargeDocuments';

/* Fixtures copied from live company 00445790.
 *
 * The handoff proposed matching charges[].charge_code against
 * description_values.charge_number on mortgage filings. Neither field exists:
 * charges carry `charge_number` (an integer) and mortgage filings carry no
 * charge_number at all -- older ones only have free text in
 * description_values.description.
 *
 * charge.transactions[].links.filing already holds the exact filing-history
 * transaction id, so the document link is an ID join, not a heuristic. That
 * also replaces the current date matching, which silently finds nothing when
 * created_on and the filing date disagree. */

const charge = (over = {}) => ({
  charge_number: 9,
  status: 'outstanding',
  created_on: '2009-11-04',
  delivered_on: '2009-11-06',
  classification: { type: 'charge-description', description: 'Account security agreement' },
  particulars: { type: 'short-particulars', description: 'Right title benefit and interest…' },
  persons_entitled: [{ name: 'Tesco Trustee Company of Ireland Limited' }],
  transactions: [
    {
      filing_type: 'create-charge-pre-april-2013',
      delivered_on: '2009-11-06',
      links: { filing: '/company/00445790/filing-history/MzAwMjU2MDE2MWFkaXF6a2N4' },
    },
  ],
  links: { self: '/company/00445790/charges/5QU1lSudRI2jTIfUv_AOVxfLxVE' },
  ...over,
});

const mortgageFiling = (over = {}) => ({
  transaction_id: 'MzAwMjU2MDE2MWFkaXF6a2N4',
  category: 'mortgage',
  type: 'MG01',
  date: '2009-11-06',
  pages: 8,
  links: { document_metadata: 'https://frontend-doc-api/document/abc' },
  ...over,
});

describe('transactionIdsFor', () => {
  it('extracts the transaction id from a filing link', () => {
    expect(transactionIdsFor(charge())).toEqual(['MzAwMjU2MDE2MWFkaXF6a2N4']);
  });

  it('extracts every transaction, newest charges having several', () => {
    const c = charge({
      transactions: [
        { links: { filing: '/company/00445790/filing-history/AAA' } },
        { links: { filing: '/company/00445790/filing-history/BBB' } },
      ],
    });
    expect(transactionIdsFor(c)).toEqual(['AAA', 'BBB']);
  });

  it('returns an empty array when there are no transactions', () => {
    expect(transactionIdsFor(charge({ transactions: undefined }))).toEqual([]);
    expect(transactionIdsFor({})).toEqual([]);
  });

  it('skips transactions with no filing link', () => {
    const c = charge({ transactions: [{ filing_type: 'x' }, { links: {} }] });
    expect(transactionIdsFor(c)).toEqual([]);
  });
});

describe('findChargeDocument', () => {
  it('joins a charge to its filing by transaction id', () => {
    const found = findChargeDocument(charge(), [mortgageFiling()]);
    expect(found.type).toBe('MG01');
    expect(found.pages).toBe(8);
  });

  it('does not depend on the dates agreeing', () => {
    // The old date-matching found nothing here. The id join does not care.
    const found = findChargeDocument(charge({ created_on: '1999-01-01' }), [
      mortgageFiling({ date: '2009-11-06' }),
    ]);
    expect(found).toBeTruthy();
  });

  it('returns null when no filing matches', () => {
    expect(findChargeDocument(charge(), [mortgageFiling({ transaction_id: 'OTHER' })])).toBeNull();
  });

  it('returns null when the matched filing has no downloadable document', () => {
    expect(findChargeDocument(charge(), [mortgageFiling({ links: {} })])).toBeNull();
  });

  it('prefers the creation filing over a later satisfaction filing', () => {
    const c = charge({
      transactions: [
        { filing_type: 'satisfaction', links: { filing: '/c/n/filing-history/SAT' } },
        { filing_type: 'create-charge', links: { filing: '/c/n/filing-history/CREATE' } },
      ],
    });
    const filings = [
      mortgageFiling({ transaction_id: 'SAT', type: 'MG02', date: '2012-01-01' }),
      mortgageFiling({ transaction_id: 'CREATE', type: 'MG01', date: '2009-11-06' }),
    ];
    expect(findChargeDocument(c, filings).type).toBe('MG01');
  });

  it('tolerates an empty filings list', () => {
    expect(findChargeDocument(charge(), [])).toBeNull();
    expect(findChargeDocument(charge(), undefined)).toBeNull();
  });
});

describe('isOutstanding', () => {
  it('counts outstanding', () => {
    expect(isOutstanding({ status: 'outstanding' })).toBe(true);
  });

  it('does not count fully-satisfied or satisfied', () => {
    expect(isOutstanding({ status: 'fully-satisfied' })).toBe(false);
    expect(isOutstanding({ status: 'satisfied' })).toBe(false);
  });

  it('counts part-satisfied, which the spec rule would have missed', () => {
    // "status does not contain 'satisfied'" buckets this as satisfied, but a
    // part-satisfied charge is still partly outstanding.
    expect(isOutstanding({ status: 'part-satisfied' })).toBe(true);
  });
});

describe('chargeFilterCounts', () => {
  it('counts all, outstanding and satisfied', () => {
    const charges = [
      { status: 'outstanding' },
      { status: 'outstanding' },
      { status: 'part-satisfied' },
      { status: 'fully-satisfied' },
      { status: 'satisfied' },
    ];
    expect(chargeFilterCounts(charges)).toEqual({ all: 5, outstanding: 3, satisfied: 2 });
  });

  it('handles an empty list', () => {
    expect(chargeFilterCounts([])).toEqual({ all: 0, outstanding: 0, satisfied: 0 });
  });
});

describe('particularsText', () => {
  it('reads the object form', () => {
    expect(
      particularsText({ particulars: { type: 'short-particulars', description: 'Land' } })
    ).toBe('Land');
  });

  it('reads the string form', () => {
    expect(particularsText({ particulars: 'Freehold land' })).toBe('Freehold land');
  });

  it('returns null when absent', () => {
    expect(particularsText({})).toBeNull();
  });
});
