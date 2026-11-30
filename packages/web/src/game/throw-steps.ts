import type { Throw } from '@akli-dev/paper-plane'

// A Throw's ranges and steps, shared by every way of throwing.

export const MIN_ANGLE = -30
export const MAX_ANGLE = 60

export const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value))

/** Rounds an angle to a Throw's 0.5° steps and clamps it to its range. */
export const toThrowAngle = (angle: number): number =>
  clamp(Math.round(angle * 2) / 2, MIN_ANGLE, MAX_ANGLE)

/** Rounds an aim and power to a Throw's steps and ranges. */
export const toThrow = (angle: number, power: number): Throw => ({
  angle: toThrowAngle(angle),
  power: clamp(Math.round(power), 0, 100),
})
