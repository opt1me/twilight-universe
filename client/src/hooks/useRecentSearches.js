import { useCallback, useState } from 'react';

/* Recent searches, backed by localStorage. No API involved. */

const KEY = 'compendium_recent_searches';
const LIMIT = 8;

const read = () => {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const useRecentSearches = () => {
  const [recent, setRecent] = useState(read);

  const remember = useCallback((query, type) => {
    const term = String(query ?? '').trim();
    if (!term) return;
    setRecent((prev) => {
      const next = [
        { term, type },
        ...prev.filter((r) => r.term !== term || r.type !== type),
      ].slice(0, LIMIT);
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        // Private windows can refuse storage; the list still works in memory.
      }
      return next;
    });
  }, []);

  const clear = useCallback(() => {
    setRecent([]);
    try {
      localStorage.removeItem(KEY);
    } catch {
      // Nothing to do.
    }
  }, []);

  return { recent, remember, clear };
};

export default useRecentSearches;
