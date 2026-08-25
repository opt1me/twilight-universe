/* The access-code gate is cosmetic and intentionally so: the code ships in the
 * public bundle and the /api/* routes have no auth. A known, accepted trade-off
 * for a personal tool -- do not "fix" it, and do not add auth to /api/*
 * unprompted. */

export const APP_PASSWORD = 'JustForYou';

const STORAGE_KEY = 'app_authenticated';

export const isAuthenticated = () => {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
};

export const rememberAuthentication = () => {
  try {
    localStorage.setItem(STORAGE_KEY, 'true');
  } catch {
    // A private window can refuse storage; the gate still opens for this session.
  }
};
