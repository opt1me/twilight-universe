import { natureOfControl, pscKindLabel, isCorporatePsc, pscMetaLine } from './psc';

/* Percentages are declared in BANDS on the register, never as exact figures.
 * Rendering "62%" as though it were measured would be inventing precision the
 * register does not hold -- the bar is a visual weight, the label is the band. */

describe('natureOfControl', () => {
  it.each([
    ['ownership-of-shares-25-to-50-percent', '25–50%', 37, 'good'],
    ['ownership-of-shares-50-to-75-percent', '50–75%', 62, 'warn'],
    ['ownership-of-shares-75-to-100-percent', '75–100%', 100, 'bad'],
    ['voting-rights-25-to-50-percent', '25–50%', 37, 'good'],
    ['voting-rights-75-to-100-percent', '75–100%', 100, 'bad'],
  ])('maps %s to the %s band', (value, band, fill, tone) => {
    const result = natureOfControl(value);
    expect(result.band).toBe(band);
    expect(result.fill).toBe(fill);
    expect(result.tone).toBe(tone);
  });

  it('treats the right to appoint and remove directors as absolute', () => {
    const result = natureOfControl('right-to-appoint-and-remove-directors');
    expect(result.band).toBe('Absolute');
    expect(result.fill).toBe(100);
    expect(result.tone).toBe('bad');
  });

  it('gives a readable label for the kind of control', () => {
    expect(natureOfControl('ownership-of-shares-25-to-50-percent').label).toMatch(/shares/i);
    expect(natureOfControl('voting-rights-50-to-75-percent').label).toMatch(/voting/i);
    expect(natureOfControl('right-to-appoint-and-remove-directors').label).toMatch(/directors/i);
  });

  it('never invents a percentage the register does not hold', () => {
    // The band label must not read as an exact figure.
    for (const v of [
      'ownership-of-shares-25-to-50-percent',
      'ownership-of-shares-50-to-75-percent',
    ]) {
      expect(natureOfControl(v).band).toMatch(/–/);
    }
  });

  it('falls back readably for an unrecognised nature', () => {
    const result = natureOfControl('some-new-nature-of-control');
    expect(result.label).toBe('Some new nature of control');
    expect(result.band).toBe('—');
    expect(result.fill).toBe(0);
  });

  it('forces every band to neutral for a ceased PSC', () => {
    const result = natureOfControl('ownership-of-shares-75-to-100-percent', { ceased: true });
    expect(result.tone).toBe('neutral');
    expect(result.band).toBe('75–100%');
  });

  it('handles empty input', () => {
    expect(natureOfControl('').band).toBe('—');
    expect(natureOfControl(null).fill).toBe(0);
  });
});

describe('isCorporatePsc / pscKindLabel', () => {
  it('recognises a corporate entity', () => {
    const psc = { kind: 'corporate-entity-person-with-significant-control' };
    expect(isCorporatePsc(psc)).toBe(true);
    expect(pscKindLabel(psc)).toBe('Corporate entity');
  });

  it('recognises an individual', () => {
    const psc = { kind: 'individual-person-with-significant-control' };
    expect(isCorporatePsc(psc)).toBe(false);
    expect(pscKindLabel(psc)).toBe('Individual');
  });

  it('treats a legal person as corporate for shape purposes', () => {
    expect(isCorporatePsc({ kind: 'legal-person-person-with-significant-control' })).toBe(true);
  });
});

describe('pscMetaLine', () => {
  it('describes an individual by nationality, residence and birth month', () => {
    const psc = {
      kind: 'individual-person-with-significant-control',
      nationality: 'British',
      country_of_residence: 'England',
      date_of_birth: { month: 8, year: 1974 },
    };
    expect(pscMetaLine(psc)).toBe('British · resident England · born Aug 1974');
  });

  it('describes a corporate entity by where it is registered', () => {
    const psc = {
      kind: 'corporate-entity-person-with-significant-control',
      identification: {
        place_registered: 'England and Wales',
        registration_number: '07741205',
      },
    };
    expect(pscMetaLine(psc)).toBe('Registered in England and Wales · 07741205');
  });

  it('omits parts that are missing rather than printing undefined', () => {
    expect(pscMetaLine({ kind: 'individual-person-with-significant-control' })).toBe('');
    expect(
      pscMetaLine({ kind: 'individual-person-with-significant-control', nationality: 'British' })
    ).toBe('British');
  });

  it('never implies a full date of birth', () => {
    const psc = {
      kind: 'individual-person-with-significant-control',
      date_of_birth: { month: 8, year: 1974 },
    };
    expect(pscMetaLine(psc)).not.toMatch(/\d{1,2}\s+Aug/);
  });
});
