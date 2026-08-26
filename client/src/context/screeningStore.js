import { createContext, useContext } from 'react';

/* Screening runs, session-lived and keyed by id.
 *
 * A run is not persisted: it is a snapshot of the register at the moment it
 * ran, and re-running is one click. Opening a run URL in a fresh session says
 * so rather than pretending to restore it. */

export const ScreeningContext = createContext(null);

export const useScreening = () => {
  const ctx = useContext(ScreeningContext);
  if (!ctx) throw new Error('useScreening must be used inside a ScreeningProvider');
  return ctx;
};

export const emptyRun = () => ({
  id: null,
  startedAt: null,
  finishedAt: null,
  requested: [],
  models: [],
  progress: { done: 0, total: 0, requests: 0 },
  status: 'idle',
});
