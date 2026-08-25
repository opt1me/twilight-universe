/* Linking a charge to its PDF.
 *
 * The current app matches by date and silently finds nothing when created_on
 * and the filing date disagree. The handoff proposed matching
 * charges[].charge_code against description_values.charge_number instead --
 * but neither field exists. Live data (company 00445790) shows charges carry
 * `charge_number` as an integer, and mortgage filings carry no charge_number at
 * all; older ones only have free text in description_values.description.
 *
 * charge.transactions[].links.filing already contains the exact filing-history
 * transaction id. That makes this an ID join rather than a heuristic. */

const CREATION_FILING_TYPES = /create|register/i;

export const transactionIdsFor = (charge) =>
  (charge?.transactions ?? [])
    .map((t) => {
      const link = t?.links?.filing;
      if (!link) return null;
      const id = String(link).split('/').pop();
      return id || null;
    })
    .filter(Boolean);

/* Prefers the filing that created the charge over a later satisfaction filing --
 * "MR01 · 8pp" in the design means the instrument, not the discharge. */
export const findChargeDocument = (charge, filings) => {
  const list = filings ?? [];
  if (list.length === 0) return null;

  const transactions = charge?.transactions ?? [];
  const byId = new Map(list.map((f) => [f.transaction_id, f]));

  const matches = transactions
    .map((t) => {
      const link = t?.links?.filing;
      if (!link) return null;
      const filing = byId.get(String(link).split('/').pop());
      if (!filing?.links?.document_metadata) return null;
      return { filing, creation: CREATION_FILING_TYPES.test(String(t.filing_type ?? '')) };
    })
    .filter(Boolean);

  if (matches.length === 0) return null;
  return (matches.find((m) => m.creation) ?? matches[0]).filing;
};

/* Anything that is not exactly satisfied or fully-satisfied. part-satisfied is
 * still partly outstanding, and an unrecognised status errs toward riskier. */
export const isOutstanding = (charge) => !/^(fully-)?satisfied$/.test(String(charge?.status ?? ''));

export const chargeFilterCounts = (charges = []) => {
  const outstanding = charges.filter(isOutstanding).length;
  return { all: charges.length, outstanding, satisfied: charges.length - outstanding };
};

/* `particulars` comes back as either a string or a {type, description} object. */
export const particularsText = (charge) => {
  const value = charge?.particulars;
  if (!value) return null;
  if (typeof value === 'string') return value;
  return value.description ?? null;
};
