import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";

// Only one page shows at a time, so its heading's id is unique.
export const HEADING_ID = "page-heading";

/**
 * Moves focus to the page heading whenever the location changes, by link
 * or by back and forward, so screen readers announce the new page. The
 * first page loaded leaves focus to the browser. Used once, above the
 * pages, since a page cannot tell a fresh load from a return to it.
 */
export const useFocusHeadingOnNavigation = (): void => {
  const { key } = useLocation();
  const shownKey = useRef(key);

  useEffect(() => {
    if (key === shownKey.current) return;
    shownKey.current = key;
    document.getElementById(HEADING_ID)?.focus();
  }, [key]);
};
