import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, expect } from 'vitest'
import { configureAxe } from 'vitest-axe'
import * as matchers from 'vitest-axe/matchers'

expect.extend(matchers)

// jsdom has no ResizeObserver; @akli-dev/ui's Header measures itself with one.
window.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
}

afterEach(() => {
  cleanup()
  localStorage.clear()
  document.documentElement.removeAttribute('data-theme')
})

// axe cannot evaluate colour contrast under jsdom (there is no layout), so
// the rule is disabled rather than left to produce meaningless results.
const axe = configureAxe({ rules: { 'color-contrast': { enabled: false } } })

export const expectNoA11yViolations = async (
  container: Element
): Promise<void> => {
  expect(await axe(container)).toHaveNoViolations()
}
