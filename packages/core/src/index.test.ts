import { describe, expect, it } from 'vitest'
import { SIMULATION_VERSION } from '@akli-dev/paper-plane'

describe('@akli-dev/paper-plane', () => {
  it('exposes the simulation version through the package entry', () => {
    expect(SIMULATION_VERSION).toBe(1)
  })
})
