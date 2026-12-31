import * as core from "@akli-dev/paper-plane";
import { describe, expect, it } from "vitest";

describe("@akli-dev/paper-plane", () => {
  it("exposes the simulation version through the package entry", () => {
    expect(core.SIMULATION_VERSION).toBe(2);
  });

  it("exports the simulation, validation, fold and throw ranges and silhouette but none of their geometry or aerodynamics helpers", () => {
    expect(Object.keys(core).sort()).toEqual([
      "CALM_CONDITIONS",
      "FOLD_RANGES",
      "SHOULDER_HEIGHT",
      "SIMULATION_VERSION",
      "THROW_RANGES",
      "deriveSilhouette",
      "isValidThrow",
      "paperUsage",
      "simulateFlight",
      "validateDesign",
    ]);
  });

  it("publishes the whole-number range of each fold setting", () => {
    expect(core.FOLD_RANGES).toEqual({
      noseFolds: [0, 4],
      elevatorBend: [-10, 10],
      wingtipFold: [0, 20],
    });
  });

  it("ships calm conditions with no wind", () => {
    expect(core.CALM_CONDITIONS.wind).toBe(0);
  });
});
