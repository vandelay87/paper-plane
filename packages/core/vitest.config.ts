import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    // Resolve `@akli-dev/paper-plane` to src/ (see package.json exports), so
    // tests never run against a stale dist/.
    conditions: ['paper-plane-source'],
  },
  test: {
    environment: 'node',
  },
})
