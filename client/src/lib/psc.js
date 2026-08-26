/* Persons with significant control.
 *
 * The register declares control in BANDS, never as an exact figure. The bar is
 * a visual weight for the band; the label is the band itself. Rendering "62%"
 * as though it were measured would invent precision that does not exist.
 *
 * Date of birth is month and year only, as everywhere else in this API. */

const BANDS = [
  { match: /75-to-100-percent/, band: '75–100%', fill: 100, tone: 'bad' },
  { match: /50-to-75-percent/, band: '50–75%', fill: 62, tone: 'warn' },
  { match: /25-to-50-percent/, band: '25–50%', fill: 37, tone: 'good' },
];

const KIND_LABELS = [
  [/ownership-of-shares/, 'Ownership of shares'],
  [/voting-rights/, 'Voting rights'],
  [/right-to-appoint-and-remove-directors/, 'Right to appoint and remove directors'],
  [/right-to-appoint-and-remove-members/, 'Right to appoint and remove members'],
  [/significant-influence-or-control/, 'Significant influence or control'],
];

const humanise = (value) => {
  const words = String(value ?? '')
    .replace(/-/g, ' ')
    .replace(/\s+percent\b/, '')
    .trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : '';
};

export const natureOfControl = (value, { ceased = false } = {}) => {
  const raw = String(value ?? '');

  const labelEntry = KIND_LABELS.find(([pattern]) => pattern.test(raw));
  const label = labelEntry ? labelEntry[1] : humanise(raw);

  // The right to appoint and remove directors is control regardless of shares.
  if (/right-to-appoint-and-remove/.test(raw)) {
    return { label, band: 'Absolute', fill: 100, tone: ceased ? 'neutral' : 'bad' };
  }

  const banded = BANDS.find((b) => b.match.test(raw));
  if (banded) {
    return {
      label,
      band: banded.band,
      fill: banded.fill,
      tone: ceased ? 'neutral' : banded.tone,
    };
  }

  return { label, band: '—', fill: 0, tone: 'neutral' };
};

export const isCorporatePsc = (psc) =>
  /corporate-entity|legal-person/.test(String(psc?.kind ?? ''));

export const pscKindLabel = (psc) => (isCorporatePsc(psc) ? 'Corporate entity' : 'Individual');

const monthYear = (dob) => {
  if (!dob?.year) return null;
  if (!dob.month) return String(dob.year);
  const name = new Date(2000, dob.month - 1, 1).toLocaleDateString('en-GB', { month: 'short' });
  return `${name} ${dob.year}`;
};

export const pscMetaLine = (psc) => {
  if (isCorporatePsc(psc)) {
    const id = psc?.identification ?? {};
    return [
      id.place_registered ? `Registered in ${id.place_registered}` : null,
      id.registration_number,
    ]
      .filter(Boolean)
      .join(' · ');
  }

  const born = monthYear(psc?.date_of_birth);
  return [
    psc?.nationality,
    psc?.country_of_residence ? `resident ${psc.country_of_residence}` : null,
    born ? `born ${born}` : null,
  ]
    .filter(Boolean)
    .join(' · ');
};
