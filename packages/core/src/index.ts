/**
 * Identifies the flight physics. It changes whenever any flight result
 * changes, so the server can reject submissions simulated under different
 * physics and rescore stored entries.
 */
export const SIMULATION_VERSION = 1

export { CALM_CONDITIONS, simulateFlight } from './simulate-flight.js'
export type {
  Conditions,
  Design,
  Flight,
  FlightSample,
  Throw,
  WingPoint,
} from './types.js'
