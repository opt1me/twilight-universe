import {
  splitInput,
  normaliseName,
  looksLikeCompanyNumber,
  classifyLine,
  markDuplicates,
  SIMILARITY_THRESHOLD,
  SIMILARITY_FLOOR,
} from './screeningResolve';

const co = (title, company_number, over = {}) => ({
  title,
  company_number,
  company_status: 'active',
  address_snippet: 'Sheffield',
  date_of_creation: '2013-04-04',
  ...over,
});

describe('splitInput', () => {
  it('splits on newlines, commas and tabs', () => {
    expect(splitInput('ACME LTD\nBETA LTD,GAMMA LTD\tDELTA LTD')).toEqual([
      'ACME LTD',
      'BETA LTD',
      'GAMMA LTD',
      'DELTA LTD',
    ]);
  });

  it('trims whitespace and drops empty fragments', () => {
    expect(splitInput('  ACME LTD  ,, \n\n  BETA LTD ')).toEqual(['ACME LTD', 'BETA LTD']);
  });

  it('handles carriage returns from pasted Windows text', () => {
    expect(splitInput('ACME LTD\r\nBETA LTD')).toEqual(['ACME LTD', 'BETA LTD']);
  });

  it('returns an empty array for empty input', () => {
    expect(splitInput('')).toEqual([]);
    expect(splitInput('   \n  ')).toEqual([]);
  });

  it('does not split inside a name that contains no delimiter', () => {
    expect(splitInput('SMITH & SONS (HOLDINGS) LIMITED')).toEqual([
      'SMITH & SONS (HOLDINGS) LIMITED',
    ]);
  });
});

describe('normaliseName', () => {
  it('case-folds', () => {
    expect(normaliseName('Acme Trading')).toBe(normaliseName('ACME TRADING'));
  });

  it('strips punctuation', () => {
    expect(normaliseName('SMITH & SONS (HOLDINGS), LTD.')).toBe(
      normaliseName('SMITH AND SONS HOLDINGS LTD')
    );
  });

  it.each([
    ['ACME LIMITED', 'ACME LTD'],
    ['ACME PUBLIC LIMITED COMPANY', 'ACME PLC'],
    ['ACME COMPANY LIMITED', 'ACME CO LTD'],
  ])('treats %s and %s as the same name', (a, b) => {
    expect(normaliseName(a)).toBe(normaliseName(b));
  });

  it('collapses repeated whitespace', () => {
    expect(normaliseName('ACME    TRADING')).toBe(normaliseName('ACME TRADING'));
  });

  it('does not collapse two genuinely different names', () => {
    expect(normaliseName('ACME TRADING')).not.toBe(normaliseName('ACME HOLDINGS'));
  });
});

describe('looksLikeCompanyNumber', () => {
  it.each(['08472913', '00445790', 'SC123456', 'NI123456', 'OC301234'])('accepts %s', (input) => {
    expect(looksLikeCompanyNumber(input)).toBe(true);
  });

  it.each(['ACME LTD', '1234', 'ACME 08472913', '', 'SMITH & SONS'])('rejects %s', (input) => {
    expect(looksLikeCompanyNumber(input)).toBe(false);
  });

  it('tolerates surrounding whitespace and lower case', () => {
    expect(looksLikeCompanyNumber('  sc123456 ')).toBe(true);
  });
});

describe('classifyLine', () => {
  it('matches an exact normalised name against a single candidate', () => {
    const result = classifyLine('acme trading limited', [co('ACME TRADING LIMITED', '08472913')]);
    expect(result.state).toBe('matched');
    expect(result.matched.company_number).toBe('08472913');
  });

  it('matches when only the suffix differs', () => {
    const result = classifyLine('ACME TRADING LTD', [co('ACME TRADING LIMITED', '08472913')]);
    expect(result.state).toBe('matched');
  });

  it('is ambiguous when two candidates normalise to the same name', () => {
    const result = classifyLine('ACME TRADING', [
      co('ACME TRADING', '08472913'),
      co('ACME TRADING', '09999999'),
    ]);
    expect(result.state).toBe('ambiguous');
    expect(result.alternates).toHaveLength(2);
  });

  it('is ambiguous when the best candidate is close but not exact', () => {
    const result = classifyLine('ACME TRADNG LIMITED', [co('ACME TRADING LIMITED', '08472913')]);
    expect(result.state).toBe('ambiguous');
    expect(result.alternates[0].company_number).toBe('08472913');
  });

  // A typo is the likeliest reason a line fails, and offering the near match is
  // the entire point of the ambiguous state. Companies House search is fuzzy
  // enough to return the real company for "Dyson Limted", so giving up on it
  // throws away a good candidate.
  it('offers a near match for a misspelled suffix rather than giving up', () => {
    const result = classifyLine('DYSON LIMTED', [co('DYSON LIMITED', '02627406')]);
    expect(result.state).toBe('ambiguous');
    expect(result.alternates[0].company_number).toBe('02627406');
  });

  it('still rejects a candidate below the floor', () => {
    const result = classifyLine('ZZZZ QUANTUM WIDGETS', [co('ACME TRADING LIMITED', '08472913')]);
    expect(result.state).toBe('not-found');
  });

  it('is not-found when nothing is close enough', () => {
    const result = classifyLine('ZZZZ QUANTUM WIDGETS', [co('ACME TRADING LIMITED', '08472913')]);
    expect(result.state).toBe('not-found');
    expect(result.matched).toBeNull();
  });

  it('is not-found when there are no candidates at all', () => {
    expect(classifyLine('ACME TRADING LIMITED', []).state).toBe('not-found');
  });

  it('prefers an exact match even when other candidates are present', () => {
    const result = classifyLine('ACME TRADING LIMITED', [
      co('ACME TRADING HOLDINGS LIMITED', '01111111'),
      co('ACME TRADING LIMITED', '08472913'),
      co('ACME TRADERS LIMITED', '02222222'),
    ]);
    expect(result.state).toBe('matched');
    expect(result.matched.company_number).toBe('08472913');
  });

  it('resolves a registration number directly, without name comparison', () => {
    const result = classifyLine('08472913', [co('SOMETHING ELSE ENTIRELY', '08472913')]);
    expect(result.state).toBe('matched');
    expect(result.matched.company_number).toBe('08472913');
    expect(result.reason).toMatch(/registration number/i);
  });

  it('reports a registration number that resolves to nothing as not-found', () => {
    expect(classifyLine('99999999', []).state).toBe('not-found');
  });

  it('carries a reason line on every state', () => {
    const inputs = [
      classifyLine('ACME TRADING LIMITED', [co('ACME TRADING LIMITED', '08472913')]),
      classifyLine('ACME TRADNG LIMITED', [co('ACME TRADING LIMITED', '08472913')]),
      classifyLine('ZZZZ QUANTUM WIDGETS', []),
    ];
    for (const r of inputs) expect(typeof r.reason).toBe('string');
  });

  it('states the threshold it actually used, not the spec placeholder', () => {
    const r = classifyLine('ZZZZ QUANTUM WIDGETS', [co('ACME TRADING LIMITED', '08472913')]);
    expect(r.reason).toContain(String(SIMILARITY_FLOOR));
  });

  it('keeps the floor below the confident threshold', () => {
    expect(SIMILARITY_FLOOR).toBeLessThan(SIMILARITY_THRESHOLD);
  });
});

describe('markDuplicates', () => {
  it('marks the second line resolving to the same company', () => {
    const lines = [
      { input: 'ACME TRADING LIMITED', state: 'matched', matched: co('ACME', '08472913') },
      { input: '08472913', state: 'matched', matched: co('ACME', '08472913') },
    ];
    const out = markDuplicates(lines);
    expect(out[0].state).toBe('matched');
    expect(out[1].state).toBe('duplicate');
    expect(out[1].reason).toMatch(/08472913/);
  });

  it('leaves distinct companies alone', () => {
    const lines = [
      { input: 'A', state: 'matched', matched: co('A', '00000001') },
      { input: 'B', state: 'matched', matched: co('B', '00000002') },
    ];
    expect(markDuplicates(lines).map((l) => l.state)).toEqual(['matched', 'matched']);
  });

  it('ignores unresolved lines', () => {
    const lines = [
      { input: 'A', state: 'not-found', matched: null },
      { input: 'B', state: 'not-found', matched: null },
    ];
    expect(markDuplicates(lines).map((l) => l.state)).toEqual(['not-found', 'not-found']);
  });

  it('marks the third and later duplicates too', () => {
    const m = co('ACME', '08472913');
    const lines = [
      { input: 'a', state: 'matched', matched: m },
      { input: 'b', state: 'matched', matched: m },
      { input: 'c', state: 'matched', matched: m },
    ];
    expect(markDuplicates(lines).map((l) => l.state)).toEqual([
      'matched',
      'duplicate',
      'duplicate',
    ]);
  });
});
