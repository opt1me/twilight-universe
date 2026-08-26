import { officerIdOf, officerAppointmentsPath } from './officerId';

/* Both shapes are copied from live API responses (company 00445790).
 *
 * The trap this module exists to close: on a COMPANY officer list, `links.self`
 * is /company/{number}/appointments/{appointmentId}, so the old
 * `links.self.split('/')[2]` idiom yields the COMPANY NUMBER, not an officer id.
 * That idiom is only correct for officer SEARCH results, where `self` is
 * /officers/{id}/appointments. Prefer links.officer.appointments; fall back to
 * links.self only when it really is an /officers/ path. */

const fromCompanyOfficerList = {
  name: 'BLOGGS, Joseph',
  officer_role: 'director',
  links: {
    self: '/company/00445790/appointments/lnfNdAqKHBZCL2akA7SXLkkA8KI',
    officer: { appointments: '/officers/uJ_F_UGCbPiYELlJ_fHc-J_goqo/appointments' },
  },
};

const fromOfficerSearch = {
  title: 'SMITH, John',
  appointment_count: 3,
  links: { self: '/officers/XR-3FAMZFTo1jT9bydQh4WWKKvI/appointments' },
};

describe('officerIdOf', () => {
  it('reads the id from a company officer list entry', () => {
    expect(officerIdOf(fromCompanyOfficerList)).toBe('uJ_F_UGCbPiYELlJ_fHc-J_goqo');
  });

  it('reads the id from an officer search result', () => {
    expect(officerIdOf(fromOfficerSearch)).toBe('XR-3FAMZFTo1jT9bydQh4WWKKvI');
  });

  it('never returns the company number from a company appointment path', () => {
    // The whole point. The old idiom returned '00445790' here.
    expect(officerIdOf(fromCompanyOfficerList)).not.toBe('00445790');
  });

  it('ignores a self path that is not an /officers/ path', () => {
    const officer = { links: { self: '/company/00445790/appointments/abc' } };
    expect(officerIdOf(officer)).toBeNull();
  });

  it('prefers links.officer.appointments when both are present', () => {
    const officer = {
      links: {
        self: '/officers/WRONG_ID/appointments',
        officer: { appointments: '/officers/RIGHT_ID/appointments' },
      },
    };
    expect(officerIdOf(officer)).toBe('RIGHT_ID');
  });

  it.each([[null], [undefined], [{}], [{ links: {} }], [{ links: { officer: {} } }]])(
    'returns null for %o',
    (input) => {
      expect(officerIdOf(input)).toBeNull();
    }
  );
});

describe('officerAppointmentsPath', () => {
  it('builds the proxy path for an officer', () => {
    expect(officerAppointmentsPath(fromCompanyOfficerList)).toBe(
      '/api/officer/uJ_F_UGCbPiYELlJ_fHc-J_goqo/appointments'
    );
  });

  it('returns null when there is no id to build from', () => {
    expect(officerAppointmentsPath({})).toBeNull();
  });
});
