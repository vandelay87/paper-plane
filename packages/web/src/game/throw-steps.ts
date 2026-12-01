import {
  SHOULDER_HEIGHT,
  THROW_RANGES,
  type Throw,
} from '@akli-dev/paper-plane'

// A Throw's ranges and steps, shared by every way of throwing.

export const [MIN_ANGLE, MAX_ANGLE] = THROW_RANGES.angle
export const [LOWEST_RELEASE, HIGHEST_RELEASE] = THROW_RANGES.releaseHeight

/** Where the hand holds the plane before the first throw: the shoulder. */
export const DEFAULT_RELEASE_HEIGHT = SHOULDER_HEIGHT

export const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value))

/** Rounds an angle to a Throw's 0.5° steps and clamps it to its range. */
export const toThrowAngle = (angle: number): number =>
  clamp(Math.round(angle * 2) / 2, MIN_ANGLE, MAX_ANGLE)

/** Rounds a release height to whole centimetres and clamps it to the reach. */
export const toReleaseHeight = (height: number): number =>
  clamp(Math.round(height), LOWEST_RELEASE, HIGHEST_RELEASE)

/** Rounds an aim, power and release height to a Throw's steps and ranges. */
export const toThrow = (
  angle: number,
  power: number,
  releaseHeight: number
): Throw => ({
  angle: toThrowAngle(angle),
  power: clamp(Math.round(power), 0, 100),
  releaseHeight: toReleaseHeight(releaseHeight),
})
