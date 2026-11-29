import type { Throw } from '@akli-dev/paper-plane'

const MIN_ANGLE = -30
const MAX_ANGLE = 60

/** Where the aim starts: a gentle upward throw. */
export const DEFAULT_ANGLE = 10

/** Degrees the aim moves per arrow key press. */
const AIM_STEP = 1

/**
 * Milliseconds for the power meter to fill and empty again. The meter keeps
 * rising and falling while Space is held, so releasing at the right moment
 * takes judgement, as the flick does.
 */
const POWER_CYCLE_MS = 2000

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value))

/** The aim after moving it by a number of arrow key presses. */
export const aimBy = (angle: number, presses: number): number =>
  clamp(angle + presses * AIM_STEP, MIN_ANGLE, MAX_ANGLE)

/** Meter level, 0 to 100, after Space has been held for `heldMs`. */
export const powerAfter = (heldMs: number): number => {
  const phase = (Math.max(0, heldMs) % POWER_CYCLE_MS) / (POWER_CYCLE_MS / 2)
  return (phase <= 1 ? phase : 2 - phase) * 100
}

/** Rounds an aim and power to a Throw's steps and ranges. */
export const toThrow = (angle: number, power: number): Throw => ({
  angle: clamp(Math.round(angle * 2) / 2, MIN_ANGLE, MAX_ANGLE),
  power: clamp(Math.round(power), 0, 100),
})
