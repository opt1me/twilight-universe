import { createContext, useContext, useEffect } from 'react';

/* Shell context lives in its own module so AppShell.jsx exports only
 * components -- react-refresh needs that to hot-reload the shell. */

export const ShellContext = createContext({ setBreadcrumb: () => {}, lastCompany: null });

/* Registers a breadcrumb for as long as the calling page is mounted.
 * `segments` is [{ label, to }], last segment rendered in --text. */
export const useBreadcrumb = (segments) => {
  const { setBreadcrumb } = useContext(ShellContext);
  const key = JSON.stringify(segments ?? null);
  useEffect(() => {
    setBreadcrumb(segments ?? null);
    return () => setBreadcrumb(null);
    // Compared by value: a page rebuilding the same array each render must not
    // re-register on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, setBreadcrumb]);
};

/* The company rail item points at whatever company was last opened. */
export const useLastCompany = () => useContext(ShellContext).lastCompany;
