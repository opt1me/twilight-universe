import { useEffect, useState } from 'react';

/* Single breakpoint, 768px, matching the app's existing one.
 *
 * The design is viewport-dependent well beyond what media queries can reach --
 * the Network tab renders a radial graph on desktop and a grouped list on
 * mobile, tables drop middle columns, and dot separators are *removed* rather
 * than wrapped. All styling here is inline style={{}} objects, so the layout
 * decision has to be a JS value, not a CSS rule. */
export const MOBILE_BREAKPOINT = 768;

const query = `(max-width: ${MOBILE_BREAKPOINT - 1}px)`;

export const useIsMobile = () => {
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(query).matches
  );

  useEffect(() => {
    const mql = window.matchMedia(query);
    const onChange = (event) => setIsMobile(event.matches);
    mql.addEventListener('change', onChange);
    // No resync call here: the initial state already read matchMedia, and the
    // query is a module constant so it cannot change under us. Calling setState
    // in the effect body would just cascade a second render on every mount.
    return () => mql.removeEventListener('change', onChange);
  }, []);

  return isMobile;
};

export default useIsMobile;
