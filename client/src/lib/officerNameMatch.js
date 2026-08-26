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

/* Matching a PSC to an officer of the same company.
 *
 * The register does NOT join these -- a PSC entry and an officer entry are
 * separate records with no shared id -- so this is a name comparison and is
 * deliberately strict: the surname must match and at least one significant
 * forename must match. Anything less would assert a relationship the register
 * does not record.
 *
 * The two sources also disagree on format: officers come back as
 * "DYSON, James Sir" and PSCs as "Sir James Dyson", so both go through
 * parseOfficerName, which handles either. Honorifics are dropped -- they appear
 * in one source and not the other. */

const HONORIFICS = new Set([
  'mr',
  'mrs',
  'ms',
  'miss',
  'dr',
  'sir',
  'dame',
  'lord',
  'lady',
  'prof',
  'professor',
  'rev',
  'hon',
]);

const significantForenames = (parts) =>
  parts.filter((p) => p.length > 1 && !HONORIFICS.has(p.replace(/\./g, '')));

export const matchPscToOfficer = (pscName, officers = []) => {
  const psc = parseOfficerName(pscName);
  if (!psc.surname) return null;
  const pscForenames = significantForenames(psc.forenames);

  const hits = officers.filter((officer) => {
    const candidate = parseOfficerName(officer?.name);
    if (!candidate.surname || candidate.surname !== psc.surname) return false;
    const theirs = significantForenames(candidate.forenames);
    if (pscForenames.length === 0 || theirs.length === 0) return false;
    return pscForenames.some((f) => theirs.includes(f));
  });

  // Two officers sharing a surname and forename is not a confident match.
  return hits.length === 1 ? hits[0] : null;
};
