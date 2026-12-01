import { describe, expect, it } from 'vitest'
import {
  flickPreview,
  flickToThrow,
  type PointerSample,
  type Reach,
} from './flick-throw'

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
  /** How far the pointer moves up the screen during the pull-back, in px. */
  lift?: number
}

/** The hand starts at the shoulder, and a metre is 100 px on screen. */
const shoulder: Reach = { from: 140, pxPerMetre: 100 }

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
  lift = 0,
}: Flick = {}) => {
  const press = { x: 300, y: 400 }
  const duration = windUpMs + flickMs
  const at = (t: number): PointerSample => {
    if (t <= windUpMs) {
      const progress = t / windUpMs
      return {
        x: press.x - windUp * progress,
        y: press.y - lift * progress,
        t,
      }
    }
    const s = (t - windUpMs) / 1000
    return {
      x: press.x - windUp + Math.cos(toRadians(direction)) * speed * s,
      y: press.y - lift - Math.sin(toRadians(direction)) * speed * s,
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
    expect(flickToThrow(sampleAt(60), shoulder)).toEqual({
      angle: 20,
      power: 50,
      releaseHeight: 140,
    })
  })

  it('gives the same throw whatever rate the flick is sampled at', () => {
    const flick = { direction: 33, speed: 1800 }
    const expected = { angle: 33, power: 72, releaseHeight: 140 }

    expect(flickToThrow(sampleAt(60, flick), shoulder)).toEqual(expected)
    expect(flickToThrow(sampleAt(120, flick), shoulder)).toEqual(expected)
    expect(flickToThrow(sampleAt(240, flick), shoulder)).toEqual(expected)
    expect(flickToThrow(sampleAt(1000, flick), shoulder)).toEqual(expected)
    expect(flickToThrow(sampleLikeAMouse(flick), shoulder)).toEqual(expected)
  })

  it('caps power at 100% for any flick at or past 2500 px/s', () => {
    expect(flickToThrow(sampleAt(120, { speed: 2500 }), shoulder)?.power).toBe(
      100
    )
    expect(flickToThrow(sampleAt(120, { speed: 6000 }), shoulder)?.power).toBe(
      100
    )
  })

  it('rounds the angle to 0.5° and the power to 1%', () => {
    expect(
      flickToThrow(sampleAt(120, { direction: 20.3, speed: 1240 }), shoulder)
    ).toEqual({ angle: 20.5, power: 50, releaseHeight: 140 })
  })

  it('clamps a flick steeper than 60° or lower than -30° to the range', () => {
    expect(
      flickToThrow(sampleAt(120, { direction: 75 }), shoulder)?.angle
    ).toBe(60)
    expect(
      flickToThrow(sampleAt(120, { direction: -50 }), shoulder)?.angle
    ).toBe(-30)
  })

  describe('release height', () => {
    it('raises the hand as the pointer moves up during the pull-back', () => {
      // 30 px up at 100 px a metre is 30 cm above the shoulder.
      expect(
        flickToThrow(sampleAt(120, { lift: 30 }), shoulder)?.releaseHeight
      ).toBe(170)
    })

    it('lowers the hand as the pointer moves down during the pull-back', () => {
      expect(
        flickToThrow(sampleAt(120, { lift: -50 }), shoulder)?.releaseHeight
      ).toBe(90)
    })

    it('moves the hand at the on-screen world scale', () => {
      const zoomedOut = { ...shoulder, pxPerMetre: 50 }
      expect(
        flickToThrow(sampleAt(120, { lift: 30 }), zoomedOut)?.releaseHeight
      ).toBe(200)
    })

    it('starts from wherever the hand last let go', () => {
      const crouched = { ...shoulder, from: 60 }
      expect(
        flickToThrow(sampleAt(120, { lift: 25 }), crouched)?.releaseHeight
      ).toBe(85)
    })

    it('keeps the hand within its reach of 50 to 220 cm', () => {
      expect(
        flickToThrow(sampleAt(120, { lift: 500 }), shoulder)?.releaseHeight
      ).toBe(220)
      expect(
        flickToThrow(sampleAt(120, { lift: -500 }), shoulder)?.releaseHeight
      ).toBe(50)
    })

    it('is where the hand was when the flick began, whichever way it flicks', () => {
      const flat = flickToThrow(
        sampleAt(120, { lift: 30, direction: 0 }),
        shoulder
      )
      const steep = flickToThrow(
        sampleAt(120, { lift: 30, direction: 55, speed: 2400 }),
        shoulder
      )
      const down = flickToThrow(
        sampleAt(120, { lift: 30, direction: -25 }),
        shoulder
      )

      expect(flat?.releaseHeight).toBe(170)
      expect(steep?.releaseHeight).toBe(170)
      expect(down?.releaseHeight).toBe(170)
    })

    it('ignores a release reported where the pointer last moved', () => {
      // Browsers usually report the release at the last move's position.
      const flick = sampleAt(120, { lift: 30, direction: 40 })
      const last = flick[flick.length - 1]
      const released = [...flick, { ...last, t: last.t + 4 }]

      expect(flickToThrow(released, shoulder)?.releaseHeight).toBe(170)
    })

    it('shows the hand following the pointer while winding up', () => {
      // Halfway through the pull-back, the pointer is 20 px up.
      const halfway = sampleAt(100, { lift: 40 }).filter((p) => p.t <= 150)

      expect(flickPreview(halfway, shoulder).releaseHeight).toBe(160)
    })
  })

  describe('is not a throw', () => {
    it('when the pull-back stops short of 40 px', () => {
      expect(flickToThrow(sampleAt(120, { windUp: 39 }), shoulder)).toBeNull()
      expect(
        flickToThrow(sampleAt(120, { windUp: 40 }), shoulder)
      ).not.toBeNull()
    })

    it('when it is a tap', () => {
      const tap = [
        { x: 300, y: 400, t: 0 },
        { x: 300, y: 400, t: 90 },
      ]
      expect(flickToThrow(tap, shoulder)).toBeNull()
      expect(flickToThrow([{ x: 300, y: 400, t: 0 }], shoulder)).toBeNull()
    })

    it('when the flick is slower than 250 px/s', () => {
      expect(flickToThrow(sampleAt(120, { speed: 240 }), shoulder)).toBeNull()
      expect(
        flickToThrow(sampleAt(120, { speed: 260 }), shoulder)
      ).not.toBeNull()
    })

    it('when the flick goes backwards', () => {
      expect(
        flickToThrow(sampleAt(120, { direction: 150 }), shoulder)
      ).toBeNull()
      expect(
        flickToThrow(sampleAt(120, { direction: -100 }), shoulder)
      ).toBeNull()
    })

    it('when the pointer stops before it is let go', () => {
      // A flick, then the pointer rests in place (sending no events) for a
      // fifth of a second before release.
      const flick = sampleAt(120)
      const rest = flick[flick.length - 1]
      expect(
        flickToThrow([...flick, { ...rest, t: rest.t + 200 }], shoulder)
      ).toBeNull()
    })
  })
})
