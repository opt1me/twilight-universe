import {
  companyNameOf,
  companyAddressOf,
  isEndedStatus,
  isLiveAppointment,
  officerStanding,
  officerCountsLabel,
} from './companyShape';

describe('companyNameOf / companyAddressOf', () => {
  it('reads both payload shapes', () => {
    expect(companyNameOf({ title: 'A LTD' })).toBe('A LTD');
    expect(companyNameOf({ company_name: 'B LTD' })).toBe('B LTD');
    expect(companyAddressOf({ address_snippet: 'London' })).toBe('London');
  });
});

describe('isEndedStatus', () => {
  it.each(['dissolved', 'closed', 'converted-closed', 'removed'])('treats %s as ended', (s) => {
    expect(isEndedStatus(s)).toBe(true);
  });

  it.each(['active', 'liquidation', 'administration', 'receivership'])(
    'does not treat %s as ended',
    (s) => {
      expect(isEndedStatus(s)).toBe(false);
    }
  );

  it('is case-insensitive and tolerates nothing', () => {
    expect(isEndedStatus('DISSOLVED')).toBe(true);
    expect(isEndedStatus(undefined)).toBe(false);
  });
});

describe('isLiveAppointment', () => {
  const appt = (over = {}) => ({
    appointed_to: { company_status: 'active' },
    ...over,
  });

  it('counts an unresigned appointment at an active company', () => {
    expect(isLiveAppointment(appt())).toBe(true);
  });

  it('does not count a resigned appointment', () => {
    expect(isLiveAppointment(appt({ resigned_on: '2020-01-01' }))).toBe(false);
  });

  // The bug this exists for: Companies House leaves resigned_on empty on
  // appointments at dissolved companies, so counting by resigned_on alone
  // reported a director as "currently active" at two dead companies.
  it('does not count an unresigned appointment at a dissolved company', () => {
    expect(isLiveAppointment(appt({ appointed_to: { company_status: 'dissolved' } }))).toBe(false);
  });

  it('still counts an appointment at a company in liquidation', () => {
    // In liquidation is not the same as gone -- the appointment is still live.
    expect(isLiveAppointment(appt({ appointed_to: { company_status: 'liquidation' } }))).toBe(true);
  });

  it('tolerates a missing appointed_to', () => {
    expect(isLiveAppointment({})).toBe(true);
    expect(isLiveAppointment({ resigned_on: '2020-01-01' })).toBe(false);
  });
});

describe('officerStanding', () => {
  it('is resigned when the officer resigned', () => {
    expect(officerStanding({ resigned_on: '2020-01-01' }, 'active')).toBe('resigned');
  });

  it('is active at a live company', () => {
    expect(officerStanding({}, 'active')).toBe('active');
  });

  // The bug: officers of a dissolved company keep an empty resigned_on, so a
  // naive chip read ACTIVE for people who stopped serving when it died.
  it('is ceased, not active, at a dissolved company', () => {
    expect(officerStanding({}, 'dissolved')).toBe('ceased');
  });

  it('still reports resigned even at a dissolved company', () => {
    expect(officerStanding({ resigned_on: '2015-01-01' }, 'dissolved')).toBe('resigned');
  });
});

describe('officerCountsLabel', () => {
  it('counts active and resigned at a live company', () => {
    const officers = [{}, {}, { resigned_on: '2020-01-01' }];
    expect(officerCountsLabel(officers, 'active')).toBe('2 active, 1 resigned');
  });

  it('does not claim anyone is active at a dissolved company', () => {
    const officers = [{}, {}, { resigned_on: '2015-01-01' }];
    const label = officerCountsLabel(officers, 'dissolved');
    expect(label).toBe('2 at dissolution, 1 resigned earlier');
    expect(label).not.toMatch(/active/);
  });
});
