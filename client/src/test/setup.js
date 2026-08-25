import '@testing-library/jest-dom/vitest';

/* jsdom does not implement matchMedia, and useIsMobile depends on it for the
 * 768px breakpoint. Default to desktop; a test that needs the mobile layout can
 * override window.matchMedia itself. */
if (typeof window !== 'undefined' && !window.matchMedia) {
  window.matchMedia = (query) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  });
}
