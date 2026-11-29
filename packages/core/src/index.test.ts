import { describe, expect, it } from 'vitest'
import * as core from '@akli-dev/paper-plane'

describe('@akli-dev/paper-plane', () => {
  it('exposes the simulation version through the package entry', () => {
    expect(core.SIMULATION_VERSION).toBe(1)
  })

  it('exports the simulation, validation and silhouette but none of their geometry or aerodynamics helpers', () => {
    expect(Object.keys(core).sort()).toEqual([
      'CALM_CONDITIONS',
      'SIMULATION_VERSION',
      'deriveSilhouette',
      'paperUsage',
      'simulateFlight',
      'validateDesign',
    ])
  })

  it('ships calm conditions with no wind', () => {
    expect(core.CALM_CONDITIONS.wind).toBe(0)
  })
})
