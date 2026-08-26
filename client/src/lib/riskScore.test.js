import { calculateRiskScore, bandForScore, toneForRatio, countOutstanding } from './riskScore';

// Every table in design_handoff_compendium_redesign/RISK-MODEL.md is pinned here.
// `now` is injected everywhere so the relative-window rules (6 years, 12 months,
// 5 years) are deterministic. NOW is the design's own stated "today".
const NOW = new Date('2026-08-25T00:00:00Z');

const profile = (over = {}) => ({
  company_status: 'active',
  type: 'ltd',
  date_of_creation: '2013-04-04',
  accounts: { overdue: false },
  confirmation_statement: { overdue: false },
  ...over,
});

const score = (over = {}) =>
  calculateRiskScore({
    profile: profile(),
    officers: [],
    insolvency: { cases: [] },
    charges: [],
    accountsFilings: [],
    now: NOW,
    ...over,
  });

const factor = (result, key) => result.factors.find((f) => f.key === key);

describe('bandForScore', () => {
  it.each([
    [0, 'Low'],
    [24, 'Low'],
    [25, 'Moderate'],
    [59, 'Moderate'],
    [60, 'High'],
    [100, 'High'],
  ])('scores %i as %s', (total, label) => {
    expect(bandForScore(total).label).toBe(label);
  });

  it('carries the band colour', () => {
    expect(bandForScore(10).colour).toBe('#57b98a');
    expect(bandForScore(40).colour).toBe('#d19a4b');
    expect(bandForScore(80).colour).toBe('#d4614b');
  });
});

describe('toneForRatio', () => {
  it.each([
    [0, 'good'],
    [0.24, 'good'],
    [0.25, 'warn'],
    [0.59, 'warn'],
    [0.6, 'bad'],
    [1, 'bad'],
  ])('maps fill %f to %s', (ratio, tone) => {
    expect(toneForRatio(ratio)).toBe(tone);
  });
});

describe('countOutstanding', () => {
  // The spec says "status does not contain 'satisfied'", but part-satisfied
  // contains that substring while still being partly outstanding -- and
  // API-AUDIT itself lists it alongside outstanding. Anything that is not
  // exactly satisfied or fully-satisfied counts, which also errs toward
  // "riskier" for statuses we have not seen.
  it('counts outstanding charges', () => {
    expect(countOutstanding([{ status: 'outstanding' }, { status: 'outstanding' }])).toBe(2);
  });

  it('does not count fully-satisfied or satisfied', () => {
    expect(countOutstanding([{ status: 'fully-satisfied' }, { status: 'satisfied' }])).toBe(0);
  });

  it('counts part-satisfied as outstanding', () => {
    expect(countOutstanding([{ status: 'part-satisfied' }])).toBe(1);
  });

  it('counts an unrecognised status as outstanding', () => {
    expect(countOutstanding([{ status: 'some-new-status' }])).toBe(1);
  });

  it('tolerates a missing status', () => {
    expect(countOutstanding([{}])).toBe(1);
  });
});

describe('factor: company status (max 30)', () => {
  it('scores an active company with no status detail at 0', () => {
    const f = factor(score(), 'status');
    expect(f.points).toBe(0);
    expect(f.max).toBe(30);
    expect(f.detail).toBe('Active, no strike-off action');
  });

  it('scores active-with-strike-off-action at 22', () => {
    const f = factor(
      score({
        profile: profile({
          company_status: 'active',
          company_status_detail: 'active-proposal-to-strike-off',
        }),
      }),
      'status'
    );
    expect(f.points).toBe(22);
  });

  it.each([
    'voluntary-arrangement',
    'administration',
    'insolvency-proceedings',
    'receivership',
    'liquidation',
    'dissolved',
    'closed',
    'converted-closed',
  ])('scores %s at 30', (status) => {
    expect(factor(score({ profile: profile({ company_status: status }) }), 'status').points).toBe(
      30
    );
  });

  it('scores an unknown status at 12', () => {
    expect(
      factor(score({ profile: profile({ company_status: 'registered' }) }), 'status').points
    ).toBe(12);
  });
});

describe('factor: insolvency history (max 25)', () => {
  it('scores no cases at 0', () => {
    const f = factor(score(), 'insolvency');
    expect(f.points).toBe(0);
    expect(f.max).toBe(25);
    expect(f.detail).toBe('No cases on record');
  });

  it('scores an ongoing case (no end date) at 25', () => {
    const cases = [{ type: 'creditors-voluntary-liquidation', dates: [{ type: 'wound-up-on' }] }];
    expect(factor(score({ insolvency: { cases } }), 'insolvency').points).toBe(25);
  });

  it('scores a case within the last 6 years at 22', () => {
    const cases = [
      {
        type: 'creditors-voluntary-liquidation',
        dates: [{ type: 'wound-up-on', date: '2021-02-04' }],
      },
    ];
    expect(factor(score({ insolvency: { cases } }), 'insolvency').points).toBe(22);
  });

  it('scores a case older than 6 years at 14', () => {
    const cases = [
      {
        type: 'administration',
        dates: [{ type: 'administration-started-on', date: '2015-01-01' }],
      },
    ];
    expect(factor(score({ insolvency: { cases } }), 'insolvency').points).toBe(14);
  });
});

describe('factor: secured lending (max 20)', () => {
  const charges = (n, createdOn = '2023-10-12') =>
    Array.from({ length: n }, () => ({ status: 'outstanding', created_on: createdOn }));

  it.each([
    [0, 0],
    [1, 8],
    [2, 14],
    [3, 18],
    [4, 20],
    [7, 20],
  ])('scores %i outstanding charges at %i', (count, points) => {
    expect(factor(score({ charges: charges(count) }), 'charges').points).toBe(points);
  });

  it('adds 2 when an outstanding charge was created in the last 12 months', () => {
    expect(factor(score({ charges: charges(2, '2026-03-01') }), 'charges').points).toBe(16);
  });

  it('does not add 2 for a charge older than 12 months', () => {
    expect(factor(score({ charges: charges(2, '2023-10-12') }), 'charges').points).toBe(14);
  });

  it('caps the recency bonus at the factor maximum', () => {
    expect(factor(score({ charges: charges(5, '2026-03-01') }), 'charges').points).toBe(20);
  });

  it('ignores satisfied charges when counting', () => {
    const mixed = [
      { status: 'outstanding', created_on: '2023-10-12' },
      { status: 'fully-satisfied', created_on: '2023-10-12' },
      { status: 'fully-satisfied', created_on: '2023-10-12' },
    ];
    expect(factor(score({ charges: mixed }), 'charges').points).toBe(8);
  });
});

describe('factor: filing punctuality (max 15)', () => {
  it('scores overdue accounts at 15, ahead of everything derived', () => {
    const f = factor(score({ profile: profile({ accounts: { overdue: true } }) }), 'punctuality');
    expect(f.points).toBe(15);
    expect(f.max).toBe(15);
  });

  it('reads overdue from next_accounts too', () => {
    const p = profile({ accounts: { overdue: false, next_accounts: { overdue: true } } });
    expect(factor(score({ profile: p }), 'punctuality').points).toBe(15);
  });

  it('scores an overdue confirmation statement at 11', () => {
    const p = profile({ confirmation_statement: { overdue: true } });
    expect(factor(score({ profile: p }), 'punctuality').points).toBe(11);
  });

  it('scores 0 when nothing is overdue and no accounts have been filed', () => {
    expect(factor(score(), 'punctuality').points).toBe(0);
  });

  // Derived lateness. Private company: made_up_date + 9 months.
  const accountsFiling = (madeUpDate, filedOn) => ({
    category: 'accounts',
    date: filedOn,
    description_values: { made_up_date: madeUpDate },
  });

  it('scores an on-time filing at 0', () => {
    const filings = [accountsFiling('2024-03-31', '2024-12-20')];
    expect(factor(score({ accountsFilings: filings }), 'punctuality').points).toBe(0);
  });

  it('scores 1-30 days late at 8', () => {
    const filings = [accountsFiling('2024-03-31', '2025-01-05')];
    expect(factor(score({ accountsFilings: filings }), 'punctuality').points).toBe(8);
  });

  it('scores 31-90 days late at 11', () => {
    const filings = [accountsFiling('2024-03-31', '2025-02-15')];
    expect(factor(score({ accountsFilings: filings }), 'punctuality').points).toBe(11);
  });

  it('scores more than 90 days late at 14', () => {
    const filings = [accountsFiling('2024-03-31', '2025-06-30')];
    expect(factor(score({ accountsFilings: filings }), 'punctuality').points).toBe(14);
  });

  it('takes the worst of the last three accounts filings', () => {
    const filings = [
      accountsFiling('2024-03-31', '2024-12-20'), // on time
      accountsFiling('2023-03-31', '2024-01-05'), // ~5 days late -> 8
      accountsFiling('2022-03-31', '2022-12-01'), // on time
    ];
    expect(factor(score({ accountsFilings: filings }), 'punctuality').points).toBe(8);
  });

  it('ignores accounts filings beyond the last three', () => {
    // Ordered by accounting period, not filing date -- the 2021 period was filed
    // very late but is the fourth period back, so it drops out.
    const filings = [
      accountsFiling('2024-03-31', '2024-12-20'),
      accountsFiling('2023-03-31', '2023-12-20'),
      accountsFiling('2022-03-31', '2022-12-20'),
      accountsFiling('2021-03-31', '2023-06-30'),
    ];
    expect(factor(score({ accountsFilings: filings }), 'punctuality').points).toBe(0);
  });

  it('gives a public company 6 months, not 9', () => {
    // Filed 2024-11-30 for a 2024-03-31 year end: 8 months. Fine for ltd, late for plc.
    const filings = [accountsFiling('2024-03-31', '2024-11-30')];
    const ltd = score({ accountsFilings: filings });
    const plc = score({ profile: profile({ type: 'plc' }), accountsFilings: filings });
    expect(factor(ltd, 'punctuality').points).toBe(0);
    expect(factor(plc, 'punctuality').points).toBe(11);
  });

  // The first-accounts exception. It bites when the first accounting period is
  // SHORT: a flat made_up_date + 9 months lands long before the statutory
  // 21-months-from-incorporation deadline, and reports the company as wildly
  // late when it filed comfortably on time.
  it('applies the 21-month rule to first accounts', () => {
    // Incorporated 2013-04-04, first period ends 2013-06-30, filed 2014-09-01.
    // Flat 9-month rule: due 2014-03-31 -> 154 days late -> would score 14.
    // Statutory: max(2013-04-04 + 21m, 2013-06-30 + 3m) = 2015-01-04 -> early.
    const p = profile({ date_of_creation: '2013-04-04' });
    const filings = [accountsFiling('2013-06-30', '2014-09-01')];
    expect(factor(score({ profile: p, accountsFilings: filings }), 'punctuality').points).toBe(0);
  });

  it('still catches first accounts filed past the 21-month deadline', () => {
    const p = profile({ date_of_creation: '2013-04-04' });
    // Deadline 2015-01-04, filed 2015-06-01 -> 148 days late.
    const filings = [accountsFiling('2013-06-30', '2015-06-01')];
    expect(factor(score({ profile: p, accountsFilings: filings }), 'punctuality').points).toBe(14);
  });

  it('uses 18 months for a first-accounts public company', () => {
    const p = profile({ type: 'plc', date_of_creation: '2013-04-04' });
    // max(2013-04-04 + 18m, 2013-06-30 + 3m) = 2014-10-04. Filed 2014-12-01 -> 58 days.
    const filings = [accountsFiling('2013-06-30', '2014-12-01')];
    expect(factor(score({ profile: p, accountsFilings: filings }), 'punctuality').points).toBe(11);
  });

  it('takes the longer of the 21-month and ARD+3 deadlines', () => {
    // Long first period: 2013-04-04 + 21m = 2015-01-04, but the period runs to
    // 2014-12-31 so ARD + 3m = 2015-03-31 is later and wins.
    const p = profile({ date_of_creation: '2013-04-04' });
    const filings = [accountsFiling('2014-12-31', '2015-03-20')];
    expect(factor(score({ profile: p, accountsFilings: filings }), 'punctuality').points).toBe(0);
  });
});

describe('factor: officer turnover (max 10)', () => {
  const officers = (total, resignedRecently, resignedOn = '2023-06-01') =>
    Array.from({ length: total }, (_, i) => ({
      name: `OFFICER ${i}`,
      officer_role: 'director',
      ...(i < resignedRecently ? { resigned_on: resignedOn } : {}),
    }));

  it('scores no resignations at 0', () => {
    const f = factor(score({ officers: officers(5, 0) }), 'turnover');
    expect(f.points).toBe(0);
    expect(f.max).toBe(10);
  });

  it('scores under 25% at 4', () => {
    expect(factor(score({ officers: officers(10, 2) }), 'turnover').points).toBe(4);
  });

  it('scores 25-50% at 6', () => {
    expect(factor(score({ officers: officers(5, 2) }), 'turnover').points).toBe(6);
  });

  it('scores over 50% at 9', () => {
    expect(factor(score({ officers: officers(5, 4) }), 'turnover').points).toBe(9);
  });

  it('scores all directors resigned and not replaced at 10', () => {
    expect(factor(score({ officers: officers(3, 3) }), 'turnover').points).toBe(10);
  });

  it('ignores resignations older than 5 years', () => {
    expect(factor(score({ officers: officers(5, 2, '2018-01-01') }), 'turnover').points).toBe(0);
  });

  it('scores 0 when there are no officers at all', () => {
    expect(factor(score({ officers: [] }), 'turnover').points).toBe(0);
  });
});

describe('the worked example', () => {
  // RISK-MODEL.md's example, with the arithmetic corrected. The spec shows
  // 18/20 for secured lending and a total of 32, but its own table scores
  // 2 outstanding charges at 14, and the +2 recency bonus needs a charge
  // created within 12 months -- Oct 2023 is ~34 months before the design's
  // stated "today" of 25 Aug 2026. The tables are normative, so 28.
  const example = () =>
    calculateRiskScore({
      profile: profile({ company_status: 'active', date_of_creation: '2013-04-04' }),
      officers: [
        { name: 'A', officer_role: 'director', resigned_on: '2023-06-01' },
        { name: 'B', officer_role: 'director', resigned_on: '2022-09-14' },
        { name: 'C', officer_role: 'director' },
        { name: 'D', officer_role: 'director' },
        { name: 'E', officer_role: 'secretary' },
      ],
      insolvency: { cases: [] },
      charges: [
        { status: 'outstanding', created_on: '2023-10-12' },
        { status: 'outstanding', created_on: '2019-05-02' },
        { status: 'fully-satisfied', created_on: '2015-01-01' },
      ],
      accountsFilings: [
        {
          category: 'accounts',
          date: '2025-01-05',
          description_values: { made_up_date: '2024-03-31' },
        },
      ],
      now: NOW,
    });

  it('totals 28, not the 32 printed in the mockups', () => {
    expect(example().total).toBe(28);
  });

  it('lands in the Moderate band either way', () => {
    expect(example().band.label).toBe('Moderate');
  });

  it('breaks down per the corrected factor table', () => {
    const points = Object.fromEntries(example().factors.map((f) => [f.key, f.points]));
    expect(points).toEqual({
      insolvency: 0,
      status: 0,
      charges: 14,
      punctuality: 8,
      turnover: 6,
    });
  });

  it('orders factors worst-case-first, not by descending weight', () => {
    expect(example().factors.map((f) => f.key)).toEqual([
      'insolvency',
      'status',
      'charges',
      'punctuality',
      'turnover',
    ]);
  });

  it('gives every factor a max and a tone', () => {
    for (const f of example().factors) {
      expect(f.max).toBeGreaterThan(0);
      expect(['good', 'warn', 'bad']).toContain(f.tone);
    }
  });
});

describe('robustness', () => {
  it('survives a completely empty input', () => {
    const r = calculateRiskScore({ now: NOW });
    expect(r.total).toBeGreaterThanOrEqual(0);
    expect(r.total).toBeLessThanOrEqual(100);
    expect(r.factors).toHaveLength(5);
  });

  it('never exceeds 100', () => {
    const r = calculateRiskScore({
      profile: profile({ company_status: 'liquidation', accounts: { overdue: true } }),
      officers: [{ name: 'A', officer_role: 'director', resigned_on: '2025-01-01' }],
      insolvency: { cases: [{ type: 'liquidation', dates: [{ type: 'wound-up-on' }] }] },
      charges: Array.from({ length: 9 }, () => ({
        status: 'outstanding',
        created_on: '2026-06-01',
      })),
      accountsFilings: [],
      now: NOW,
    });
    expect(r.total).toBe(100);
    expect(r.band.label).toBe('High');
  });
});
