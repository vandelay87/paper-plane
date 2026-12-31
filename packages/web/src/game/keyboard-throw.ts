import { clamp, MAX_ANGLE, MIN_ANGLE, toReleaseHeight } from "./throw-steps";

/** Where the aim starts: a gentle upward throw. */
export const DEFAULT_ANGLE = 10;

/** Degrees the aim moves per arrow key press. */
const AIM_STEP = 1;

/** Centimetres the hand moves per W or S key press. */
const HEIGHT_STEP = 10;

/**
 * Milliseconds for the power meter to fill and empty again. The meter keeps
 * rising and falling while Space is held, so releasing at the right moment
 * takes judgement, as the flick does.
 */
const POWER_CYCLE_MS = 2000;

/** The aim after moving it by a number of arrow key presses. */
export const aimBy = (angle: number, presses: number): number =>
  clamp(angle + presses * AIM_STEP, MIN_ANGLE, MAX_ANGLE);

/** The hand's height after raising it by a number of W key presses. */
export const raiseBy = (height: number, presses: number): number =>
  toReleaseHeight(height + presses * HEIGHT_STEP);

/** Meter level, 0 to 100, after Space has been held for `heldMs`. */
export const powerAfter = (heldMs: number): number => {
  const phase = (Math.max(0, heldMs) % POWER_CYCLE_MS) / (POWER_CYCLE_MS / 2);
  return (phase <= 1 ? phase : 2 - phase) * 100;
};
