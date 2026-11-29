import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mockSystemTheme } from '../tests/setup'
import App from './App'

// Flights play back in real time, so these tests drive a fake clock: holding
// Space for a number of milliseconds sets the power, and advancing the clock
// plays the flight through to touchdown. Only the clocks the game reads are
// faked; Testing Library still needs a real setTimeout to settle.
const setup = () => {
  const user = userEvent.setup()
  render(<App />)
  const game = screen.getByRole('application', { name: /throw/i })
  return { user, game }
}

const holdSpace = async (
  user: ReturnType<typeof userEvent.setup>,
  ms: number
) => {
  await user.keyboard('[Space>]')
  act(() => vi.advanceTimersByTime(ms))
  await user.keyboard('[/Space]')
}

const watchUntilLanded = () => {
  act(() => vi.advanceTimersByTime(15_000))
}

describe('Keyboard throw', () => {
  beforeEach(() => {
    mockSystemTheme(false)
    vi.useFakeTimers({
      toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'],
    })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('throws the default plane and shows the distance once it lands', async () => {
    const { user, game } = setup()
    game.focus()

    // Half a second of wind-up is half power, at the default 10° aim.
    await holdSpace(user, 500)

    expect(screen.queryByText(/last throw/i)).not.toBeInTheDocument()

    watchUntilLanded()

    expect(screen.getByRole('status')).toHaveTextContent('Last throw: 33.5 m')
  })

  it('aims lower with the arrow keys', async () => {
    const { user, game } = setup()
    game.focus()

    // Five presses down from 10° is a 5° throw.
    await user.keyboard('{ArrowDown>5/}')
    await holdSpace(user, 500)
    watchUntilLanded()

    expect(screen.getByRole('status')).toHaveTextContent('Last throw: 34.3 m')
  })

  it('aims higher with the arrow keys', async () => {
    const { user, game } = setup()
    game.focus()

    // Five presses up from 10° is a 15° throw.
    await user.keyboard('{ArrowUp>5/}')
    await holdSpace(user, 500)
    watchUntilLanded()

    expect(screen.getByRole('status')).toHaveTextContent('Last throw: 32.5 m')
  })

  it('winds the power meter up and back down while Space is held', async () => {
    const { user, game } = setup()
    game.focus()

    // A quarter second is a quarter power.
    await holdSpace(user, 250)
    watchUntilLanded()
    expect(screen.getByRole('status')).toHaveTextContent('Last throw: 24.7 m')

    // Past full power the meter falls again: 1.5 s is back to half power.
    await holdSpace(user, 1500)
    watchUntilLanded()
    expect(screen.getByRole('status')).toHaveTextContent('Last throw: 33.5 m')
  })

  it('lets the player throw again before the last plane lands', async () => {
    const { user, game } = setup()
    game.focus()

    await holdSpace(user, 250)
    act(() => vi.advanceTimersByTime(1000))
    await holdSpace(user, 500)
    watchUntilLanded()

    expect(screen.getByRole('status')).toHaveTextContent('Last throw: 33.5 m')
  })

  it('never shows the exact angle or power', async () => {
    const { user, game } = setup()
    game.focus()

    await user.keyboard('{ArrowUp>3/}[Space>]')
    act(() => vi.advanceTimersByTime(400))

    // The design's own settings, such as the elevator bend, are shown in
    // degrees; only the throw's numbers are hidden.
    const folds = screen.getByRole('group', { name: 'Folds' }).textContent!
    expect(document.body.textContent!.replace(folds, '')).not.toMatch(
      /°|%|degrees|power:/i
    )
    expect(document.querySelector('[aria-valuenow]')).toBeNull()

    await user.keyboard('[/Space]')
  })
})
