/**
 * Identifies the flight physics. It changes whenever any flight result
 * changes, so the server can reject submissions simulated under different
 * physics and rescore stored entries.
 */
export const SIMULATION_VERSION = 2;

export { CALM_CONDITIONS, simulateFlight } from "./simulate-flight.js";
export { deriveSilhouette } from "./silhouette.js";
export type { Silhouette } from "./silhouette.js";
export { FOLD_RANGES, paperUsage, validateDesign } from "./validate-design.js";
export type {
  DesignProblem,
  DesignValidation,
  PaperUsage,
  UntrustedDesign,
} from "./validate-design.js";
export { isValidThrow, SHOULDER_HEIGHT, THROW_RANGES } from "./validate-throw.js";
export type { Conditions, Design, Flight, FlightSample, Throw, WingPoint } from "./types.js";
