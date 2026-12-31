import "@testing-library/jest-dom/vitest";
import { act, cleanup, screen } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { afterEach, expect, vi } from "vitest";
import { configureAxe } from "vitest-axe";
import * as matchers from "vitest-axe/matchers";

expect.extend(matchers);

// jsdom has no ResizeObserver; @akli-dev/ui's Header measures itself with one.
window.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

// jsdom has no canvas; without this stub every getContext call logs a
// "not implemented" error. The renderer copes with having no context.
HTMLCanvasElement.prototype.getContext = () => null;

// jsdom has no pointer capture; the throw area captures its gesture.
HTMLElement.prototype.setPointerCapture = () => {};
HTMLElement.prototype.releasePointerCapture = () => {};

afterEach(() => {
  cleanup();
  localStorage.clear();
  window.history.replaceState(null, "", "/");
  document.documentElement.removeAttribute("data-theme");
});

// axe cannot evaluate colour contrast under jsdom (there is no layout), so
// the rule is disabled rather than left to produce meaningless results.
const axe = configureAxe({ rules: { "color-contrast": { enabled: false } } });

// jsdom has no matchMedia; ThemeToggle reads `prefers-color-scheme` from it.
export const mockSystemTheme = (prefersDark: boolean): void => {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: prefersDark,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
};

export const expectNoA11yViolations = async (container: Element): Promise<void> => {
  expect(await axe(container)).toHaveNoViolations();
};

/** Runs the fake clock on by `ms`, and lets React draw what that changes. */
export const advanceTime = (ms: number): void => {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
};

/**
 * Throws with `ms` of wind-up on the keyboard, and watches until the plane
 * lands. Throws play back in real time; see Throw.test.tsx for the fake
 * clock this needs. At the default aim, a quarter second flies the default
 * plane 28.1 m and half a second flies it 40.0 m.
 */
export const throwFor = async (user: UserEvent, ms: number): Promise<void> => {
  screen.getByRole("application", { name: /throw/i }).focus();
  await user.keyboard("[Space>]");
  advanceTime(ms);
  await user.keyboard("[/Space]");
  advanceTime(15_000);
};

/** The URL a mocked `fetch` was asked for. */
export const requestedUrl = (input: Parameters<typeof fetch>[0]): URL =>
  new URL(input instanceof Request ? input.url : input);

/** Opens the game at a path, as following a link from elsewhere would. */
export const openAt = (path: string): void => {
  window.history.replaceState(null, "", path);
};
