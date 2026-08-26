/* Officer id extraction, normalised.
 *
 * Companies House exposes an officer's id differently depending on where the
 * officer came from, and the difference is a real trap:
 *
 *   company officer list  links.self = /company/{number}/appointments/{appointmentId}
 *                         links.officer.appointments = /officers/{id}/appointments
 *   officer search result links.self = /officers/{id}/appointments
 *
 * The old `links.self.split('/')[2]` idiom is correct for search results and
 * WRONG for a company officer list, where it returns the company number. The
 * codebase got away with it by using a different expression in each place.
 * Everything should go through here instead.
 */

const idFromOfficersPath = (path) => {
  const match = /^\/officers\/([^/]+)/.exec(String(path ?? ''));
  return match ? match[1] : null;
};

export const officerIdOf = (officer) => {
  const links = officer?.links;
  if (!links) return null;
  return idFromOfficersPath(links.officer?.appointments) || idFromOfficersPath(links.self);
};

export const officerAppointmentsPath = (officer) => {
  const id = officerIdOf(officer);
  return id ? `/api/officer/${id}/appointments` : null;
};

export default officerIdOf;
