import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { expectNoA11yViolations, mockSystemTheme, openAt } from '../tests/setup'
import App from './App'

const wingPoint = (n: number) =>
  screen.getByRole('button', { name: new RegExp(`^wing point ${n}\\b`, 'i') })

const throwArea = () => screen.queryByRole('application', { name: /throw/i })

// The right half of the silhouette; the left half mirrors it.
const silhouette = () =>
  screen.getAllByTestId('silhouette')[0]!.getAttribute('points')

// Throws play back in real time; see Throw.test.tsx for this fake clock.
// Half a second of wind-up at the default aim flies the default plane 40.0 m.
const throwAtHalfPower = async (user: ReturnType<typeof userEvent.setup>) => {
  throwArea()!.focus()
  await user.keyboard('[Space>]')
  act(() => vi.advanceTimersByTime(500))
  await user.keyboard('[/Space]')
  act(() => vi.advanceTimersByTime(15_000))
}

// Pushes the default wing's tip 10 mm further out.
const widenWing = async (user: ReturnType<typeof userEvent.setup>) => {
  wingPoint(2).focus()
  await user.keyboard('{Shift>}{ArrowRight}{/Shift}')
  wingPoint(3).focus()
  await user.keyboard('{Shift>}{ArrowRight}{/Shift}')
}

describe('Fly page', () => {
  beforeEach(() => {
    mockSystemTheme(false)
    vi.useFakeTimers({
      toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'],
    })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  describe('plane card', () => {
    // The silhouette measures the wing a sixth, half and five sixths of the
    // way out and snaps to a 10 mm grid: the default wing's leading edge is
    // 50, 80 and 100 mm back there and its trailing edge 190, 180 and 170.
    it('shows the silhouette of the default plane', () => {
      render(<App />)

      expect(
        screen.getByRole('img', { name: /your plane/i })
      ).toBeInTheDocument()
      expect(silhouette()).toBe('0,50 50,80 100,100 100,170 50,180 0,190')
    })

    // On a phone the page is one column in this order: the game first.
    it('comes after the throw area', () => {
      render(<App />)

      const card = screen.getByRole('complementary', { name: /your plane/i })
      expect(
        throwArea()!.compareDocumentPosition(card) &
          Node.DOCUMENT_POSITION_FOLLOWING
      ).toBeTruthy()
    })

    it('shows the design from the Hangar, and links there to edit it', async () => {
      const user = userEvent.setup()
      render(<App />)

      await user.click(screen.getByRole('link', { name: 'Edit plane' }))
      expect(
        screen.getByRole('heading', { level: 1, name: 'Hangar' })
      ).toHaveFocus()
      await widenWing(user)
      await user.click(screen.getByRole('button', { name: 'Fly it' }))

      expect(
        screen.getByRole('heading', { level: 1, name: 'Fly' })
      ).toHaveFocus()
      expect(silhouette()).toBe('0,50 50,80 110,100 110,170 50,180 0,190')
    })
  })

  it('throws the design edited in the Hangar, even after a reload', async () => {
    const user = userEvent.setup()
    openAt('/hangar')
    render(<App />)
    await widenWing(user)

    cleanup()
    openAt('/')
    render(<App />)
    await throwAtHalfPower(user)

    expect(screen.getByRole('status')).toHaveTextContent(/last throw/i)
    expect(screen.getByRole('status')).not.toHaveTextContent('40.0 m')
  })

  it('offers to tweak the plane once a throw has landed', async () => {
    const user = userEvent.setup()
    render(<App />)
    expect(
      screen.queryByRole('link', { name: /tweak your plane/i })
    ).not.toBeInTheDocument()

    await throwAtHalfPower(user)
    await user.click(screen.getByRole('link', { name: /tweak your plane/i }))

    expect(
      screen.getByRole('heading', { level: 1, name: 'Hangar' })
    ).toBeInTheDocument()
  })

  it('keeps a best thrown just before leaving the page mid-flight', async () => {
    const user = userEvent.setup()
    render(<App />)

    throwArea()!.focus()
    await user.keyboard('[Space>]')
    act(() => vi.advanceTimersByTime(500))
    await user.keyboard('[/Space]')
    act(() => vi.advanceTimersByTime(1000))
    await user.click(screen.getByRole('link', { name: 'Hangar' }))
    await user.click(screen.getByRole('link', { name: 'Fly' }))

    expect(screen.getByText(/personal best/i)).toHaveTextContent(
      'Personal best: 40.0 m'
    )
  })

  describe('with an invalid saved design', () => {
    // A wing whose root has come away from the centre line.
    const detached = {
      wing: [
        { x: 5, y: 40 },
        { x: 95, y: 110 },
        { x: 95, y: 170 },
        { x: 0, y: 190 },
      ],
      noseFolds: 3,
      elevatorBend: 6,
      wingtipFold: 0,
    }

    beforeEach(() => {
      localStorage.setItem('paper-plane:design', JSON.stringify(detached))
    })

    it('explains why it cannot be thrown instead of offering the throw', () => {
      render(<App />)

      expect(throwArea()).not.toBeInTheDocument()
      expect(
        screen.getByText('The wing must join the body along the centre line.')
      ).toBeInTheDocument()
    })

    it('still shows the personal best', async () => {
      const user = userEvent.setup()
      localStorage.removeItem('paper-plane:design')
      render(<App />)
      await throwAtHalfPower(user)
      cleanup()
      localStorage.setItem('paper-plane:design', JSON.stringify(detached))

      render(<App />)

      expect(screen.getByText(/personal best/i)).toHaveTextContent(
        'Personal best: 40.0 m'
      )
    })

    it('links to the Hangar to fix it', async () => {
      const user = userEvent.setup()
      render(<App />)

      await user.click(
        screen.getByRole('link', { name: /fix it in the hangar/i })
      )
      expect(screen.getByRole('button', { name: 'Fly it' })).toBeDisabled()

      wingPoint(1).focus()
      await user.keyboard('{Shift>}{ArrowLeft}{/Shift}')
      await user.click(screen.getByRole('button', { name: 'Fly it' }))

      expect(throwArea()).toBeInTheDocument()
    })

    it('has no detectable accessibility violations', async () => {
      const { container } = render(<App />)

      await expectNoA11yViolations(container)
    })
  })

  it('has no detectable accessibility violations after a throw', async () => {
    const user = userEvent.setup()
    const { container } = render(<App />)
    await throwAtHalfPower(user)

    await expectNoA11yViolations(container)
  })
})
