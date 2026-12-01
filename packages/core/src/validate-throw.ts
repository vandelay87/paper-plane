import type { Throw } from './types.js'

/**
 * Allowed range of each throw value, inclusive, as `[min, max]`. The angle
 * steps by 0.5°, the power by 1% and the release height by 1 cm.
 */
export const THROW_RANGES = {
  angle: [-30, 60],
  power: [0, 100],
  releaseHeight: [50, 220],
} as const satisfies Record<keyof Throw, readonly [number, number]>

/**
 * The release height, in cm, that throws fastest. Lower is a crouch, higher
 * an overhead reach, and both cost speed.
 */
export const SHOULDER_HEIGHT = 140

/** How many steps each throw value has per unit. */
const STEPS_PER_UNIT: Record<keyof Throw, number> = {
  angle: 2,
  power: 1,
  releaseHeight: 1,
}

const isOnSteps = (value: unknown, key: keyof Throw): boolean => {
  if (typeof value !== 'number') return false
  const [min, max] = THROW_RANGES[key]
  return (
    Number.isInteger(value * STEPS_PER_UNIT[key]) &&
    value >= min &&
    value <= max
  )
}

/**
 * Whether an untrusted value is a throw with every value on its steps and in
 * its range, as the game can make one.
 */
export const isValidThrow = (value: unknown): value is Throw => {
  if (typeof value !== 'object' || value === null) return false
  const candidate = value as Record<string, unknown>
  return (
    isOnSteps(candidate.angle, 'angle') &&
    isOnSteps(candidate.power, 'power') &&
    isOnSteps(candidate.releaseHeight, 'releaseHeight')
  )
}
