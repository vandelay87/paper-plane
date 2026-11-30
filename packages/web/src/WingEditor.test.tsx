import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { expectNoA11yViolations, mockSystemTheme, openAt } from '../tests/setup'
import App from './App'

const setup = () => {
  const user = userEvent.setup()
  openAt('/hangar')
  render(<App />)
  return { user }
}

const wingPoint = (n: number) =>
  screen.getByRole('button', { name: new RegExp(`^wing point ${n}\\b`, 'i') })

const flyIt = () => screen.getByRole('button', { name: 'Fly it' })

// Takes the design to the Fly page and throws it. Throws play back in real
// time; see Throw.test.tsx for this fake clock.
const flyAtHalfPower = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(flyIt())
  screen.getByRole('application', { name: /throw/i }).focus()
  await user.keyboard('[Space>]')
  act(() => vi.advanceTimersByTime(500))
  await user.keyboard('[/Space]')
  act(() => vi.advanceTimersByTime(15_000))
}

// The tests start from the default plane's half-wing: the leading edge from
// (0, 40) at the root to (95, 110) at the tip, and the trailing edge from
// (95, 170) back to (0, 190).
describe('Wing outline editor', () => {
  beforeEach(() => {
    mockSystemTheme(false)
    vi.useFakeTimers({
      toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'],
    })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('names each control point with its position on the sheet', () => {
    setup()

    expect(wingPoint(1)).toHaveAccessibleName(
      'Wing point 1: 0 mm out, 40 mm back'
    )
    expect(wingPoint(4)).toHaveAccessibleName(
      'Wing point 4: 0 mm out, 190 mm back'
    )
  })

  it('moves a focused point 1 mm per arrow press and 10 mm with Shift', async () => {
    const { user } = setup()
    wingPoint(2).focus()

    await user.keyboard('{ArrowLeft}{ArrowLeft}{ArrowDown}')
    expect(wingPoint(2)).toHaveAccessibleName(
      'Wing point 2: 93 mm out, 111 mm back'
    )

    await user.keyboard('{Shift>}{ArrowUp}{ArrowLeft}{/Shift}')
    expect(wingPoint(2)).toHaveAccessibleName(
      'Wing point 2: 83 mm out, 101 mm back'
    )
  })

  it('reaches every control point with Tab', async () => {
    const { user } = setup()
    wingPoint(1).focus()

    await user.tab()
    expect(wingPoint(2)).toHaveFocus()
    await user.tab()
    expect(wingPoint(3)).toHaveFocus()
    await user.tab()
    expect(wingPoint(4)).toHaveFocus()
  })

  it('shows how much of the A4 sheet is left, updating as the wing changes', async () => {
    const { user } = setup()

    // Two 9975 mm² half-wings and three 3000 mm² nose folds, from 62370 mm².
    expect(screen.getByText(/paper left/i)).toHaveTextContent(
      'Paper left: 334.2 of 623.7 cm²'
    )

    // Stretching the tip out 10 mm makes each half-wing 11025 mm².
    wingPoint(2).focus()
    await user.keyboard('{Shift>}{ArrowRight}{/Shift}')
    wingPoint(3).focus()
    await user.keyboard('{Shift>}{ArrowRight}{/Shift}')

    expect(screen.getByText(/paper left/i)).toHaveTextContent(
      'Paper left: 313.2 of 623.7 cm²'
    )
  })

  it('prevents moves that would need more paper than the sheet holds', async () => {
    const { user } = setup()

    // Spread the wing over the whole half sheet, bar the trailing tip.
    wingPoint(1).focus()
    await user.keyboard('{Shift>}{ArrowUp>4/}{/Shift}')
    wingPoint(4).focus()
    await user.keyboard('{Shift>}{ArrowDown>11/}{/Shift}')
    wingPoint(2).focus()
    await user.keyboard('{Shift>}{ArrowRight}{ArrowUp>11/}{/Shift}')
    wingPoint(3).focus()
    await user.keyboard('{Shift>}{ArrowRight}{ArrowDown>13/}{/Shift}')

    // 10 mm steps stop at 210 mm: 220 mm would be over budget.
    expect(wingPoint(3)).toHaveAccessibleName(
      'Wing point 3: 105 mm out, 210 mm back'
    )
    expect(screen.getByRole('alert')).toHaveTextContent(/not enough paper/i)

    // 1 mm steps get as far as 211 mm, which leaves 30 mm².
    await user.keyboard('{ArrowDown>5/}')
    expect(wingPoint(3)).toHaveAccessibleName(
      'Wing point 3: 105 mm out, 211 mm back'
    )
    expect(screen.getByText(/paper left/i)).toHaveTextContent(
      'Paper left: 0.3 of 623.7 cm²'
    )
  })

  it('explains why a self-intersecting wing cannot fly and holds it back', async () => {
    const { user } = setup()

    // Dragging the leading tip behind the trailing tip crosses the outline.
    wingPoint(2).focus()
    await user.keyboard('{Shift>}{ArrowDown>9/}{/Shift}')

    expect(screen.getByRole('alert')).toHaveTextContent(
      'The wing outline crosses over itself.'
    )
    expect(flyIt()).toBeDisabled()
    expect(flyIt()).toHaveAccessibleDescription(
      'The wing outline crosses over itself.'
    )
  })

  it('explains that a wing detached from the body cannot fly', async () => {
    const { user } = setup()

    wingPoint(1).focus()
    await user.keyboard('{ArrowRight}')

    expect(screen.getByRole('alert')).toHaveTextContent(
      'The wing must join the body along the centre line.'
    )
    expect(flyIt()).toBeDisabled()

    // Fixing the design clears the reason and lets it fly again.
    wingPoint(1).focus()
    await user.keyboard('{ArrowLeft}')
    expect(screen.getByRole('alert')).toBeEmptyDOMElement()
    expect(flyIt()).toBeEnabled()
    await flyAtHalfPower(user)
    expect(screen.getByRole('status')).toHaveTextContent('Last throw: 33.5 m')
  })

  it('throws the edited design', async () => {
    const { user } = setup()

    // A wider wing flies differently from the default plane's 33.5 m.
    wingPoint(2).focus()
    await user.keyboard('{Shift>}{ArrowRight}{/Shift}')
    wingPoint(3).focus()
    await user.keyboard('{Shift>}{ArrowRight}{/Shift}')
    await flyAtHalfPower(user)

    expect(screen.getByRole('status')).toHaveTextContent(/last throw/i)
    expect(screen.getByRole('status')).not.toHaveTextContent('33.5 m')
  })

  it('drags a point, snapping it to whole millimetres', () => {
    setup()
    // jsdom has no layout: lay every element out as the 210 × 297 mm sheet
    // at one pixel per millimetre, so the body's centre line is at x = 105.
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(
      DOMRect.fromRect({ x: 0, y: 0, width: 210, height: 297 })
    )
    const point = wingPoint(3)

    fireEvent.pointerDown(point, { pointerId: 1, clientX: 200, clientY: 170 })
    fireEvent.pointerMove(point, {
      pointerId: 1,
      clientX: 185.4,
      clientY: 180.6,
    })
    fireEvent.pointerUp(point, { pointerId: 1 })
    // Moving without a pressed pointer does nothing.
    fireEvent.pointerMove(point, { pointerId: 1, clientX: 150, clientY: 150 })

    expect(wingPoint(3)).toHaveAccessibleName(
      'Wing point 3: 80 mm out, 181 mm back'
    )
  })

  it('has no detectable accessibility violations while showing a problem', async () => {
    const { user } = setup()

    wingPoint(1).focus()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByRole('alert')).not.toBeEmptyDOMElement()

    await expectNoA11yViolations(document.body)
  })

  it('keeps points on the half sheet', async () => {
    const { user } = setup()
    wingPoint(1).focus()

    await user.keyboard('{ArrowLeft}{Shift>}{ArrowUp>5/}{/Shift}')
    expect(wingPoint(1)).toHaveAccessibleName(
      'Wing point 1: 0 mm out, 0 mm back'
    )
  })
})
