import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mockSystemTheme } from '../tests/setup'
import App from './App'

// Flights play back in real time on a fake clock, as in Throw.test.tsx.
// Pointer events carry their own timestamps, which is what the flick is
// measured from, so each event is stamped with the time it stands for.
const setup = () => {
  const user = userEvent.setup()
  render(<App />)
  const stage = screen.getByRole('application', { name: /throw/i })
  return { user, stage }
}

type Point = { x: number; y: number; t: number }

const pointer = (target: Element, type: string, { x, y, t }: Point) => {
  const event = new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    pointerId: 1,
    pointerType: 'touch',
    isPrimary: true,
    clientX: x,
    clientY: y,
  })
  Object.defineProperty(event, 'timeStamp', { value: t })
  act(() => {
    target.dispatchEvent(event)
  })
}

const toRadians = (degrees: number): number => (degrees * Math.PI) / 180

/**
 * Presses, pulls back 80 px over 300 ms, then flicks at `speed` px/s in
 * `direction` degrees for 100 ms and lets go, reporting moves at 120 Hz.
 * Pass `release: false` to stop mid-flick without letting go.
 */
const flick = (
  stage: Element,
  { direction = 10, speed = 1250, windUp = 80, release = true } = {}
) => {
  const press = { x: 200, y: 300 }
  const at = (t: number): Point =>
    t <= 300
      ? { x: press.x - (windUp * t) / 300, y: press.y, t }
      : {
          x:
            press.x -
            windUp +
            (Math.cos(toRadians(direction)) * speed * (t - 300)) / 1000,
          y:
            press.y -
            (Math.sin(toRadians(direction)) * speed * (t - 300)) / 1000,
          t,
        }
  pointer(stage, 'pointerdown', at(0))
  const end = release ? 400 : 350
  for (let t = 1000 / 120; t < end; t += 1000 / 120) {
    pointer(stage, 'pointermove', at(t))
  }
  if (release) pointer(stage, 'pointerup', at(400))
}

const watchUntilLanded = () => {
  act(() => vi.advanceTimersByTime(15_000))
}

describe('Pointer throw', () => {
  beforeEach(() => {
    mockSystemTheme(false)
    vi.useFakeTimers({
      toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'],
    })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('throws the plane with a pull-back and flick on the throw area', () => {
    const { stage } = setup()

    // A 1250 px/s flick at 10° is a half-power throw at 10°, the same throw
    // as half a second of keyboard wind-up at the default aim.
    flick(stage)
    watchUntilLanded()

    expect(screen.getByRole('status')).toHaveTextContent('Last throw: 33.5 m')
  })

  it('does not throw when the pull-back is too short', () => {
    const { stage } = setup()

    flick(stage, { windUp: 20 })
    watchUntilLanded()

    expect(screen.getByRole('status')).toHaveTextContent(
      'Throw to see how far your plane flies.'
    )
  })

  it('leaves a plane in the air alone when the throw area is tapped', () => {
    const { stage } = setup()

    flick(stage)
    act(() => vi.advanceTimersByTime(1000))
    pointer(stage, 'pointerdown', { x: 200, y: 300, t: 2000 })
    pointer(stage, 'pointerup', { x: 200, y: 300, t: 2080 })
    watchUntilLanded()

    expect(screen.getByRole('status')).toHaveTextContent('Last throw: 33.5 m')
  })

  it('never shows the exact angle or power mid-flick', () => {
    const { stage } = setup()

    flick(stage, { release: false })

    const folds = screen.getByRole('group', { name: 'Folds' }).textContent!
    expect(document.body.textContent!.replace(folds, '')).not.toMatch(
      /°|%|degrees|power:/i
    )
    expect(document.querySelector('[aria-valuenow]')).toBeNull()
  })

  it('still throws with the keyboard after a pointer throw', async () => {
    const { user, stage } = setup()

    // A quarter-power flick, then half a second of Space at the default aim.
    flick(stage, { speed: 625 })
    watchUntilLanded()
    expect(screen.getByRole('status')).toHaveTextContent('Last throw: 24.7 m')

    stage.focus()
    await user.keyboard('[Space>]')
    act(() => vi.advanceTimersByTime(500))
    await user.keyboard('[/Space]')
    watchUntilLanded()

    expect(screen.getByRole('status')).toHaveTextContent('Last throw: 33.5 m')
  })

  it('ignores Space while a pointer gesture is under way', async () => {
    const { user, stage } = setup()
    stage.focus()

    flick(stage, { release: false })
    await user.keyboard('[Space>]')
    act(() => vi.advanceTimersByTime(500))
    await user.keyboard('[/Space]')
    watchUntilLanded()

    expect(screen.getByRole('status')).toHaveTextContent(
      'Throw to see how far your plane flies.'
    )
  })
})
