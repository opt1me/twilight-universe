import { parseOfficerName, filingsNamingOfficer, matchPscToOfficer } from './officerNameMatch';

/* Ported from OfficerProfile.jsx. Deliberately conservative: a mandatory
 * surname match plus at least one significant forename. The UI says outright
 * that this is a match, not a guarantee -- the register does not join filings
 * to officer ids, so this is all there is. */

const filing = (officerName) => ({
  description: 'termination-director-company-with-name',
  description_values: officerName ? { officer_name: officerName } : {},
});

describe('parseOfficerName', () => {
  it('splits the "SURNAME, Forenames" form the API uses', () => {
    expect(parseOfficerName('HARGREAVES, Edward John')).toEqual({
      surname: 'hargreaves',
      forenames: ['edward', 'john'],
    });
  });

  it('handles a plain "Forename Surname" form', () => {
    expect(parseOfficerName('Edward Hargreaves')).toEqual({
      surname: 'hargreaves',
      forenames: ['edward'],
    });
  });

  it('handles a single-word name', () => {
    expect(parseOfficerName('Hargreaves')).toEqual({ surname: 'hargreaves', forenames: [] });
  });

  it('returns empty parts for unusable input', () => {
    expect(parseOfficerName('')).toEqual({ surname: '', forenames: [] });
    expect(parseOfficerName(null)).toEqual({ surname: '', forenames: [] });
  });
});

describe('filingsNamingOfficer', () => {
  const name = 'HARGREAVES, Edward John';

  it('matches on surname plus a forename', () => {
    const filings = [filing('Edward John Hargreaves')];
    expect(filingsNamingOfficer(filings, name)).toHaveLength(1);
  });

  it('matches when only one forename is present', () => {
    expect(filingsNamingOfficer([filing('John Hargreaves')], name)).toHaveLength(1);
  });

  it('rejects a different person with the same surname', () => {
    expect(filingsNamingOfficer([filing('Sarah Hargreaves')], name)).toHaveLength(0);
  });

  it('rejects a matching forename with a different surname', () => {
    expect(filingsNamingOfficer([filing('Edward Smith')], name)).toHaveLength(0);
  });

  it('ignores filings with no officer_name', () => {
    expect(filingsNamingOfficer([filing(null), { description: 'accounts' }], name)).toHaveLength(0);
  });

  it('ignores a non-string officer_name rather than throwing', () => {
    const bad = { description_values: { officer_name: 12345 } };
    expect(filingsNamingOfficer([bad], name)).toHaveLength(0);
  });

  it('is case-insensitive', () => {
    expect(filingsNamingOfficer([filing('EDWARD JOHN HARGREAVES')], name)).toHaveLength(1);
  });

  it('ignores single-letter initials when deciding a forename matched', () => {
    // "E" is not significant enough to confirm a match on its own.
    expect(filingsNamingOfficer([filing('E Hargreaves')], 'HARGREAVES, Edward John')).toHaveLength(
      0
    );
  });

  it('matches on surname alone when the officer has no forenames', () => {
    expect(filingsNamingOfficer([filing('Someone Hargreaves')], 'HARGREAVES')).toHaveLength(1);
  });

  it('returns an empty array for empty inputs', () => {
    expect(filingsNamingOfficer([], name)).toEqual([]);
    expect(filingsNamingOfficer(null, name)).toEqual([]);
    expect(filingsNamingOfficer([filing('Edward Hargreaves')], '')).toEqual([]);
  });
});

describe('matchPscToOfficer', () => {
  const officers = [
    { name: 'DYSON, James Sir', officer_role: 'director', appointed_on: '2013-03-14' },
    { name: 'SMITH, Jane', officer_role: 'secretary' },
  ];

  it('matches a PSC written in natural order to an officer written surname-first', () => {
    expect(matchPscToOfficer('Sir James Dyson', officers)?.name).toBe('DYSON, James Sir');
  });

  it('ignores honorifics, which appear in one source and not the other', () => {
    expect(matchPscToOfficer('James Dyson', officers)?.name).toBe('DYSON, James Sir');
  });

  it('does not match on surname alone', () => {
    expect(matchPscToOfficer('Deirdre Dyson', officers)).toBeNull();
  });

  it('does not match on forename alone', () => {
    expect(matchPscToOfficer('James Hargreaves', officers)).toBeNull();
  });

  // Asserting a link the register does not record is worse than showing nothing.
  it('refuses an ambiguous match when two officers share the name', () => {
    const twins = [{ name: 'DYSON, James' }, { name: 'DYSON, James', officer_role: 'secretary' }];
    expect(matchPscToOfficer('James Dyson', twins)).toBeNull();
  });

  it('returns null for a corporate PSC name', () => {
    expect(matchPscToOfficer('Dyson Uk Holdings Limited', officers)).toBeNull();
  });

  it('returns null for empty input', () => {
    expect(matchPscToOfficer('', officers)).toBeNull();
    expect(matchPscToOfficer('James Dyson', [])).toBeNull();
  });
});
