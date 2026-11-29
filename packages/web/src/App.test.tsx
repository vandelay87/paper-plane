import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { expectNoA11yViolations } from '../tests/setup'
import App from './App'

const mockSystemTheme = (prefersDark: boolean) => {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: prefersDark,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }))
}

describe('App shell', () => {
  beforeEach(() => {
    mockSystemTheme(false)
  })

  it('shows the game title and a game area', () => {
    render(<App />)

    expect(
      screen.getByRole('heading', { level: 1, name: 'Paper Plane' })
    ).toBeInTheDocument()
    expect(screen.getByRole('main')).toBeInTheDocument()
  })

  it('switches between light and dark themes', async () => {
    const user = userEvent.setup()
    render(<App />)
    const html = document.documentElement

    expect(html).toHaveAttribute('data-theme', 'light')

    await user.click(screen.getByRole('button', { name: /dark/i }))
    expect(html).toHaveAttribute('data-theme', 'dark')

    await user.click(screen.getByRole('button', { name: /light/i }))
    expect(html).toHaveAttribute('data-theme', 'light')
  })

  it('follows the system dark theme when no theme is saved', () => {
    mockSystemTheme(true)
    render(<App />)

    expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
  })

  it('has no detectable accessibility violations', async () => {
    const { container } = render(<App />)

    await expectNoA11yViolations(container)
  })
})
