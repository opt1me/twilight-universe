/* Matching filings to an officer by name.
 *
 * Ported from OfficerProfile.jsx, where it was inline. The register does not
 * join filings to officer ids, so a name comparison is all there is -- which is
 * why this is deliberately conservative (mandatory surname, plus at least one
 * significant forename) and why the UI says it is a match, not a guarantee.
 *
 * Single-letter initials do not count as a significant forename: "E Hargreaves"
 * is not enough to confirm Edward rather than Elizabeth. */

export const parseOfficerName = (name) => {
  const safe = String(name ?? '')
    .toLowerCase()
    .trim();
  if (!safe) return { surname: '', forenames: [] };

  if (safe.includes(',')) {
    const [head, ...tail] = safe.split(',');
    const forenames = tail.join(' ').trim().split(/\s+/).filter(Boolean);
    return { surname: head.trim(), forenames };
  }

  const parts = safe.split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return { surname: safe, forenames: [] };
  return { surname: parts[parts.length - 1], forenames: parts.slice(0, -1) };
};

export const filingsNamingOfficer = (filings, officerName) => {
  const list = filings ?? [];
  const { surname, forenames } = parseOfficerName(officerName);
  if (!surname) return [];

  const significant = forenames.filter((f) => f.length > 1);

  return list.filter((filing) => {
    const raw = filing?.description_values?.officer_name;
    if (!raw || typeof raw !== 'string') return false;
    const candidate = raw.toLowerCase();

    // Surname is mandatory.
    if (!candidate.includes(surname)) return false;

    // If we know forenames, at least one substantial part must appear.
    if (significant.length > 0 && !significant.some((f) => candidate.includes(f))) return false;

    return true;
  });
};
