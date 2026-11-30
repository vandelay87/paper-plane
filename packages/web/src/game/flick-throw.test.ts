import { describe, expect, it } from 'vitest'
import { flickToThrow, type PointerSample } from './flick-throw'

const toRadians = (degrees: number): number => (degrees * Math.PI) / 180

type Flick = {
  /** How far the pointer is pulled back to the left of the press, in px. */
  windUp?: number
  /** How long the pull-back takes, in ms. */
  windUpMs?: number
  /** Flick direction, degrees above horizontal (screen up is positive). */
  direction?: number
  /** Flick speed in px/s. */
  speed?: number
  /** How long the flick lasts before release, in ms. */
  flickMs?: number
}

/**
 * One physical gesture as a continuous path: press, pull back to the left at
 * a steady speed, then flick at a steady velocity until release. Sampling it
 * at different rates stands in for different screens and mice.
 */
const gesture = ({
  windUp = 80,
  windUpMs = 300,
  direction = 20,
  speed = 1250,
  flickMs = 100,
}: Flick = {}) => {
  const press = { x: 300, y: 400 }
  const duration = windUpMs + flickMs
  const at = (t: number): PointerSample => {
    if (t <= windUpMs) {
      return { x: press.x - (windUp * t) / windUpMs, y: press.y, t }
    }
    const s = (t - windUpMs) / 1000
    return {
      x: press.x - windUp + Math.cos(toRadians(direction)) * speed * s,
      y: press.y - Math.sin(toRadians(direction)) * speed * s,
      t,
    }
  }
  return { at, duration }
}

/** Samples a gesture at a steady rate, always including the release. */
const sampleAt = (hz: number, flick?: Flick): PointerSample[] => {
  const { at, duration } = gesture(flick)
  const step = 1000 / hz
  const samples: PointerSample[] = []
  for (let t = 0; t < duration; t += step) samples.push(at(t))
  samples.push(at(duration))
  return samples
}

/**
 * Samples a gesture the way a mouse reports it: about 125 Hz with uneven gaps
 * between events. The jitter is a fixed pattern so the test is repeatable.
 */
const sampleLikeAMouse = (flick?: Flick): PointerSample[] => {
  const { at, duration } = gesture(flick)
  const gaps = [7, 9, 8, 6, 10, 8]
  const samples: PointerSample[] = []
  for (let t = 0, i = 0; t < duration; t += gaps[i++ % gaps.length]) {
    samples.push(at(t))
  }
  samples.push(at(duration))
  return samples
}

describe('flickToThrow', () => {
  it('turns flick direction into angle and flick speed into power', () => {
    expect(flickToThrow(sampleAt(60))).toEqual({ angle: 20, power: 50 })
  })

  it('gives the same throw whatever rate the flick is sampled at', () => {
    const flick = { direction: 33, speed: 1800 }
    const expected = { angle: 33, power: 72 }

    expect(flickToThrow(sampleAt(60, flick))).toEqual(expected)
    expect(flickToThrow(sampleAt(120, flick))).toEqual(expected)
    expect(flickToThrow(sampleAt(240, flick))).toEqual(expected)
    expect(flickToThrow(sampleAt(1000, flick))).toEqual(expected)
    expect(flickToThrow(sampleLikeAMouse(flick))).toEqual(expected)
  })

  it('caps power at 100% for any flick at or past 2500 px/s', () => {
    expect(flickToThrow(sampleAt(120, { speed: 2500 }))?.power).toBe(100)
    expect(flickToThrow(sampleAt(120, { speed: 6000 }))?.power).toBe(100)
  })

  it('rounds the angle to 0.5° and the power to 1%', () => {
    expect(
      flickToThrow(sampleAt(120, { direction: 20.3, speed: 1240 }))
    ).toEqual({ angle: 20.5, power: 50 })
  })

  it('clamps a flick steeper than 60° or lower than -30° to the range', () => {
    expect(flickToThrow(sampleAt(120, { direction: 75 }))?.angle).toBe(60)
    expect(flickToThrow(sampleAt(120, { direction: -50 }))?.angle).toBe(-30)
  })

  describe('is not a throw', () => {
    it('when the pull-back stops short of 40 px', () => {
      expect(flickToThrow(sampleAt(120, { windUp: 39 }))).toBeNull()
      expect(flickToThrow(sampleAt(120, { windUp: 40 }))).not.toBeNull()
    })

    it('when it is a tap', () => {
      const tap = [
        { x: 300, y: 400, t: 0 },
        { x: 300, y: 400, t: 90 },
      ]
      expect(flickToThrow(tap)).toBeNull()
      expect(flickToThrow([{ x: 300, y: 400, t: 0 }])).toBeNull()
    })

    it('when the flick is slower than 250 px/s', () => {
      expect(flickToThrow(sampleAt(120, { speed: 240 }))).toBeNull()
      expect(flickToThrow(sampleAt(120, { speed: 260 }))).not.toBeNull()
    })

    it('when the flick goes backwards', () => {
      expect(flickToThrow(sampleAt(120, { direction: 150 }))).toBeNull()
      expect(flickToThrow(sampleAt(120, { direction: -100 }))).toBeNull()
    })

    it('when the pointer stops before it is let go', () => {
      // A flick, then the pointer rests in place (sending no events) for a
      // fifth of a second before release.
      const flick = sampleAt(120)
      const rest = flick[flick.length - 1]
      expect(flickToThrow([...flick, { ...rest, t: rest.t + 200 }])).toBeNull()
    })
  })
})
