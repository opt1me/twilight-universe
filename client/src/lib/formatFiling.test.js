import {
  formatFiling,
  formatFilingLine,
  formatDuration,
  latenessChip,
  eventDeltaChip,
} from './formatFiling';

const filing = (description, description_values = {}) => ({ description, description_values });

describe('formatFiling', () => {
  describe('accounts sub-types', () => {
    // Regression: these were all dead branches. `title` was reassigned to
    // 'Accounts' and then tested with .includes(), which could never match, so
    // every accounts filing rendered with an empty subtitle.
    it.each([
      ['accounts-with-accounts-type-micro-entity', 'Micro-entity'],
      ['accounts-with-accounts-type-small', 'Small Company'],
      ['accounts-with-accounts-type-full', 'Full Accounts'],
      ['accounts-with-accounts-type-dormant', 'Dormant'],
      ['accounts-with-accounts-type-group', 'Group'],
      ['accounts-with-accounts-type-audit-exemption-subsidiary', 'Audit Exemption'],
    ])('%s -> %s', (description, expected) => {
      const result = formatFiling(filing(description));
      expect(result.title).toBe('Accounts');
      expect(result.subtitle).toBe(expected);
    });

    it('appends the made-up date to the sub-type', () => {
      const result = formatFiling(
        filing('accounts-with-accounts-type-small', { made_up_date: '2023-12-31' })
      );
      expect(result.subtitle).toBe('Small Company made up to 2023-12-31');
    });
  });

  describe('officer role detection', () => {
    // Regression: same reassignment bug. Every appointment and termination
    // reported the generic 'Officer' regardless of the actual role.
    it.each([
      ['appoint-person-director-company-with-name', 'Director'],
      ['appoint-person-secretary-company-with-name', 'Secretary'],
      ['appoint-person-member-company-with-name', 'Member'],
    ])('%s -> %s', (description, role) => {
      const result = formatFiling(filing(description, { officer_name: 'Jane Doe' }));
      expect(result.title).toBe('Appointment');
      expect(result.subtitle).toBe(`Appointment of Jane Doe as a ${role}`);
    });

    it('detects the role on terminations too', () => {
      const result = formatFiling(
        filing('termination-person-director-company', { officer_name: 'Jane Doe' })
      );
      expect(result.title).toBe('Termination');
      expect(result.subtitle).toBe('Termination of appointment of Jane Doe as a Director');
    });

    it('falls back to Officer when no role is in the description', () => {
      const result = formatFiling(filing('appoint-person-company', { officer_name: 'Jane Doe' }));
      expect(result.subtitle).toBe('Appointment of Jane Doe as a Officer');
    });

    it('appends the appointment date when present', () => {
      const result = formatFiling(
        filing('appoint-person-director-company', {
          officer_name: 'Jane Doe',
          appointment_date: '2020-01-15',
        })
      );
      expect(result.subtitle).toBe('Appointment of Jane Doe as a Director on 2020-01-15');
    });
  });

  describe('charges', () => {
    it.each([
      ['mortgage-charge-registration', 'Charge Registered'],
      ['mortgage-charge-satisfaction', 'Charge Satisfied'],
      ['mortgage-charge-other', 'Charge'],
    ])('%s -> %s', (description, expected) => {
      expect(formatFiling(filing(description)).title).toBe(expected);
    });

    it('includes the charge code and creation date', () => {
      const result = formatFiling(
        filing('mortgage-charge-registration', {
          charge_number: '7',
          creation_date: '2019-03-01',
        })
      );
      expect(result.subtitle).toBe('Charge code 7 created on 2019-03-01');
    });
  });

  describe('other categories', () => {
    it('maps confirmation statements and annual returns to one label', () => {
      expect(formatFiling(filing('confirmation-statement-with-updates')).title).toBe(
        'Confirmation Statement'
      );
      expect(formatFiling(filing('annual-return-company-with-made-up-date')).title).toBe(
        'Confirmation Statement'
      );
    });

    it('handles incorporation', () => {
      const result = formatFiling(filing('incorporation-company'));
      expect(result).toMatchObject({ title: 'Incorporation', subtitle: 'Company incorporated' });
    });

    it('handles a capital statement with currency', () => {
      const result = formatFiling(
        filing('capital-allotment-shares', {
          date: '2021-06-01',
          capital_figure: '1000',
          capital_currency: 'GBP',
        })
      );
      expect(result.subtitle).toBe('Statement of capital on 2021-06-01 (GBP1000)');
    });

    it('titlecases an unrecognised kebab-case description', () => {
      expect(formatFiling(filing('some-unknown-filing-type')).title).toBe(
        'Some Unknown Filing Type'
      );
    });

    it('defaults to Document when description is missing', () => {
      expect(formatFiling({}).title).toBe('Document');
    });
  });

  describe('tags', () => {
    it('adds a period tag when the made-up date is not already in the subtitle', () => {
      const result = formatFiling(
        filing('confirmation-statement-with-updates', { made_up_date: '2023-01-01' })
      );
      // Subtitle reads "Made up to 2023-01-01", so the date is already shown.
      expect(result.tags).toHaveLength(0);
    });

    it('adds a period tag when the subtitle omits the date', () => {
      const result = formatFiling(filing('address-change', { made_up_date: '2023-01-01' }));
      expect(result.tags).toEqual([{ label: 'Period: 2023-01-01', color: 'blue' }]);
    });
  });
});

describe('formatFilingLine', () => {
  it('joins title and subtitle', () => {
    expect(formatFilingLine(filing('incorporation-company'))).toBe(
      'Incorporation - Company incorporated'
    );
  });

  it('returns the title alone when there is no subtitle', () => {
    expect(formatFilingLine(filing('some-unknown-filing-type'))).toBe('Some Unknown Filing Type');
  });

  it('returns Document rather than throwing on malformed input', () => {
    expect(formatFilingLine({ description: 123 })).toBe('Document');
    expect(formatFilingLine(null)).toBe('Document');
  });
});

describe('legacy filings', () => {
  // Live data: a pre-2013 mortgage filing comes back as
  //   description: 'legacy'
  //   description_values: { description: 'Declaration of satisfaction ... /charge no 7' }
  // The readable text is in description_values, not description. Reading
  // filing.description produced the literal string 'legacy' as the subtitle.
  const legacy = {
    description: 'legacy',
    description_values: {
      description:
        'Declaration of satisfaction in full or in part of a mortgage or charge /full /charge no 7',
    },
  };

  it('uses the description_values text as the subtitle', () => {
    expect(formatFiling(legacy).subtitle).toBe(
      'Declaration of satisfaction in full or in part of a mortgage or charge /full /charge no 7'
    );
  });

  it('does not render the literal word legacy as the subtitle', () => {
    expect(formatFiling(legacy).subtitle).not.toBe('legacy');
  });

  it('falls back cleanly when a legacy filing carries no description_values', () => {
    const bare = { description: 'legacy', description_values: {} };
    expect(formatFiling(bare).title).toBe('Legacy Document');
    expect(formatFiling(bare).subtitle).toBe('');
  });
});

describe('formatDuration', () => {
  it.each([
    [1, '1d'],
    [5, '5d'],
    [45, '45d'],
    [364, '364d'],
    [365, '1y'],
    [400, '1y 1m'],
    [1280, '3y 6m'],
  ])('renders %i days as %s', (days, expected) => {
    expect(formatDuration(days)).toBe(expected);
  });
});

describe('latenessChip', () => {
  const accounts = (madeUpDate, filedOn) => ({
    category: 'accounts',
    date: filedOn,
    description: 'accounts-with-accounts-type-small',
    description_values: { made_up_date: madeUpDate },
  });
  const ltd = { type: 'ltd', date_of_creation: '2005-01-01' };

  it('phrases lateness as a delta, never as "filed late"', () => {
    const chip = latenessChip(accounts('2024-03-31', '2025-01-05'), ltd);
    expect(chip.label).toBe('+5d vs deadline');
    expect(chip.label).not.toMatch(/late/i);
  });

  it('returns null for a filing delivered on time', () => {
    expect(latenessChip(accounts('2024-03-31', '2024-12-20'), ltd)).toBeNull();
  });

  it('returns null for a non-accounts filing', () => {
    expect(latenessChip({ category: 'officers', date: '2024-01-01' }, ltd)).toBeNull();
  });

  it('returns null when there is no made_up_date to measure against', () => {
    expect(latenessChip({ category: 'accounts', date: '2024-01-01' }, ltd)).toBeNull();
  });

  it('respects the first-accounts exception', () => {
    const young = { type: 'ltd', date_of_creation: '2013-04-04' };
    expect(latenessChip(accounts('2013-06-30', '2014-09-01'), young)).toBeNull();
  });
});

describe('eventDeltaChip', () => {
  it('measures a termination filing against its event date', () => {
    const chip = eventDeltaChip({
      category: 'officers',
      date: '2024-01-15',
      description: 'termination-director-company-with-name',
      description_values: { termination_date: '2020-07-15' },
    });
    expect(chip.label).toBe('+3y 6m vs event date');
  });

  it('reads resignation_date as well as termination_date', () => {
    const chip = eventDeltaChip({
      category: 'officers',
      date: '2024-01-15',
      description: 'resignation-director',
      description_values: { resignation_date: '2023-12-15' },
    });
    expect(chip.label).toBe('+31d vs event date');
  });

  it('returns null when the filing followed the event promptly', () => {
    const chip = eventDeltaChip({
      category: 'officers',
      date: '2024-01-15',
      description: 'termination-director',
      description_values: { termination_date: '2024-01-10' },
    });
    expect(chip).toBeNull();
  });

  it('returns null when there is no event date', () => {
    expect(eventDeltaChip({ category: 'officers', date: '2024-01-15' })).toBeNull();
  });
});
