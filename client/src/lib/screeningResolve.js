/* Screening list resolution.
 *
 * The current app's bulk mode split input on /[\n,]+/ and turned every fragment
 * straight into a chip with no verification -- you found out what it had guessed
 * only after the run. This resolves every line to a real company first, and says
 * which lines it could not resolve rather than guessing.
 *
 * Pure. The page supplies candidates from /api/search (or /api/company/{n} for a
 * registration number); everything here is comparison and classification, so it
 * is testable without a network.
 *
 * States: matched | duplicate | ambiguous | not-found
 */

/* Two numbers, not one. The spec's "edit distance 3" copy was explicitly
 * illustrative; these are what is actually used, and the reason lines quote
 * them.
 *
 * THRESHOLD is "close enough to be confident about". FLOOR is "close enough to
 * be worth showing you". A typo is the likeliest reason a line fails, and
 * Companies House search is fuzzy enough to return the real company for
 * "Dyson Limted" -- discarding that candidate because normalisation turns
 * LIMITED into LTD but leaves LIMTED alone would throw away a good answer.
 * Below the floor nothing is offered, because a guess is worse than a gap. */
export const SIMILARITY_THRESHOLD = 0.82;
export const SIMILARITY_FLOOR = 0.6;

export const splitInput = (raw) =>
  String(raw ?? '')
    .split(/[\n\r,\t]+/)
    .map((s) => s.trim())
    .filter(Boolean);

const SUFFIXES = [
  ['public limited company', 'plc'],
  ['limited', 'ltd'],
  ['company', 'co'],
  ['incorporated', 'inc'],
];

export const normaliseName = (name) => {
  let out = String(name ?? '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  for (const [long, short] of SUFFIXES) {
    out = out.replace(new RegExp(`\\b${long}\\b`, 'g'), short);
  }

  return out.replace(/\s+/g, ' ').trim();
};

/* Companies House numbers are 8 characters: 8 digits, or a 2-letter prefix
 * (SC, NI, OC, ...) followed by 6 digits. */
export const looksLikeCompanyNumber = (input) =>
  /^[A-Z0-9]{6,8}$/.test(
    String(input ?? '')
      .trim()
      .toUpperCase()
  ) && /\d/.test(String(input ?? ''));

const levenshtein = (a, b) => {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const row = [i];
    for (let j = 1; j <= b.length; j += 1) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = row;
  }
  return prev[b.length];
};

export const similarity = (a, b) => {
  const longest = Math.max(a.length, b.length);
  if (longest === 0) return 1;
  return 1 - levenshtein(a, b) / longest;
};

const nameOf = (candidate) => candidate?.company_name || candidate?.title || '';

const describe = (candidate) => {
  const parts = [
    candidate.company_number,
    candidate.address_snippet || candidate.registered_office_address?.locality,
    candidate.date_of_creation ? `inc. ${String(candidate.date_of_creation).slice(0, 4)}` : null,
  ].filter(Boolean);
  return parts.join(' · ');
};

export const classifyLine = (input, candidates = []) => {
  const line = String(input ?? '').trim();
  const list = candidates || [];

  if (looksLikeCompanyNumber(line)) {
    const wanted = line.toUpperCase();
    const hit = list.find((c) => String(c.company_number).toUpperCase() === wanted);
    if (hit) {
      return {
        state: 'matched',
        matched: hit,
        alternates: [],
        reason: `${describe(hit)} · matched by registration number`,
      };
    }
    return {
      state: 'not-found',
      matched: null,
      alternates: [],
      reason: `No company on the register with number ${wanted}`,
    };
  }

  if (list.length === 0) {
    return {
      state: 'not-found',
      matched: null,
      alternates: [],
      reason: `No search results — nothing above ${SIMILARITY_FLOOR} similarity`,
    };
  }

  const target = normaliseName(line);
  const scored = list
    .map((c) => ({ candidate: c, score: similarity(target, normaliseName(nameOf(c))) }))
    .sort((a, b) => b.score - a.score);

  const exact = scored.filter((s) => s.score === 1);
  if (exact.length === 1) {
    return {
      state: 'matched',
      matched: exact[0].candidate,
      alternates: [],
      reason: `${describe(exact[0].candidate)} · exact name match`,
    };
  }

  if (exact.length > 1) {
    return {
      state: 'ambiguous',
      matched: null,
      alternates: exact.map((s) => s.candidate),
      reason: `${exact.length} companies share this name — pick one`,
    };
  }

  const close = scored.filter((s) => s.score >= SIMILARITY_FLOOR);
  if (close.length > 0) {
    const confident = close[0].score >= SIMILARITY_THRESHOLD;
    return {
      state: 'ambiguous',
      matched: null,
      alternates: close.map((s) => s.candidate),
      reason: confident
        ? 'No exact match — closest are shown below'
        : 'No close match — possible spelling difference, shown below',
    };
  }

  return {
    state: 'not-found',
    matched: null,
    alternates: [],
    reason: `Nothing above ${SIMILARITY_FLOOR} similarity — check the spelling`,
  };
};

/* Two lines resolving to the same company_number: the second becomes a
 * duplicate. Runs after classification, over the whole list. */
export const markDuplicates = (lines = []) => {
  const seen = new Set();
  return lines.map((line) => {
    const number = line?.matched?.company_number;
    if (!number) return line;
    if (seen.has(number)) {
      return {
        ...line,
        state: 'duplicate',
        reason: `${number} · already on this list`,
      };
    }
    seen.add(number);
    return line;
  });
};
