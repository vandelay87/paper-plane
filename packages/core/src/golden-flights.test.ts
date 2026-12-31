import {
  CALM_CONDITIONS,
  SIMULATION_VERSION,
  simulateFlight,
  type Conditions,
  type Design,
  type Flight,
  type Throw,
} from "@akli-dev/paper-plane";
import { describe, expect, it } from "vitest";

import recorded from "./golden-flights.json" with { type: "json" };

// Golden flights pin the physics. Every flight below is recorded, exactly,
// in golden-flights.json under the simulation version it was recorded with.
// If the physics change, the flights change, and this test fails until
// SIMULATION_VERSION is bumped and the goldens are regenerated with
// `pnpm goldens`. See "Retuning the physics" in the README.

type GoldenInput = {
  name: string;
  design: Design;
  throw: Throw;
  conditions: Conditions;
};

type GoldenFlight = GoldenInput & Flight;

type Goldens = {
  simulationVersion: number;
  flights: GoldenFlight[];
};

const sweptWing: Design["wing"] = [
  { x: 0, y: 40 },
  { x: 95, y: 110 },
  { x: 95, y: 170 },
  { x: 0, y: 190 },
];

const rectangle = (halfSpan: number, chord: number): Design["wing"] => [
  { x: 0, y: 40 },
  { x: halfSpan, y: 40 },
  { x: halfSpan, y: 40 + chord },
  { x: 0, y: 40 + chord },
];

const dart: Design["wing"] = [
  { x: 0, y: 10 },
  { x: 60, y: 200 },
  { x: 60, y: 240 },
  { x: 0, y: 240 },
];

const delta: Design["wing"] = [
  { x: 0, y: 30 },
  { x: 105, y: 220 },
  { x: 0, y: 220 },
];

const forwardSwept: Design["wing"] = [
  { x: 0, y: 120 },
  { x: 90, y: 70 },
  { x: 90, y: 120 },
  { x: 0, y: 190 },
];

const notched: Design["wing"] = [
  { x: 0, y: 50 },
  { x: 100, y: 90 },
  { x: 100, y: 150 },
  { x: 50, y: 130 },
  { x: 30, y: 180 },
  { x: 0, y: 180 },
];

const golden = (
  name: string,
  wing: Design["wing"],
  folds: Omit<Design, "wing">,
  thrown: Throw,
): GoldenInput => ({
  name,
  design: { wing, ...folds },
  throw: thrown,
  conditions: CALM_CONDITIONS,
});

const inputs: GoldenInput[] = [
  golden(
    "default swept wing, gentle throw",
    sweptWing,
    { noseFolds: 3, elevatorBend: 6, wingtipFold: 0 },
    { angle: 5, power: 50, releaseHeight: 140 },
  ),
  golden(
    "nose-heavy dive",
    sweptWing,
    { noseFolds: 4, elevatorBend: 0, wingtipFold: 0 },
    { angle: 5, power: 50, releaseHeight: 140 },
  ),
  golden(
    "tail-heavy loop",
    sweptWing,
    { noseFolds: 0, elevatorBend: 6, wingtipFold: 0 },
    { angle: 5, power: 50, releaseHeight: 140 },
  ),
  golden(
    "long thin rectangle, small wingtip fold",
    rectangle(100, 60),
    { noseFolds: 2, elevatorBend: 7, wingtipFold: 4 },
    { angle: 5, power: 70, releaseHeight: 140 },
  ),
  golden(
    "light rectangle stalled by a full-power throw",
    rectangle(100, 60),
    { noseFolds: 2, elevatorBend: 7, wingtipFold: 0 },
    { angle: 5, power: 100, releaseHeight: 140 },
  ),
  golden(
    "short wide rectangle, down-elevator",
    rectangle(60, 100),
    { noseFolds: 1, elevatorBend: -4, wingtipFold: 0 },
    { angle: 10, power: 60, releaseHeight: 140 },
  ),
  golden(
    "dart thrown hard and steep",
    dart,
    { noseFolds: 4, elevatorBend: 9, wingtipFold: 10 },
    { angle: 30.5, power: 100, releaseHeight: 140 },
  ),
  golden(
    "delta with full wingtip folds",
    delta,
    { noseFolds: 2, elevatorBend: 3, wingtipFold: 20 },
    { angle: 0, power: 40, releaseHeight: 140 },
  ),
  golden(
    "forward-swept wing, full down-elevator",
    forwardSwept,
    { noseFolds: 1, elevatorBend: -10, wingtipFold: 2 },
    { angle: 15, power: 55, releaseHeight: 140 },
  ),
  golden(
    "notched wing, full up-elevator",
    notched,
    { noseFolds: 3, elevatorBend: 10, wingtipFold: 6 },
    { angle: 2.5, power: 65, releaseHeight: 140 },
  ),
  golden(
    "thrown downwards",
    sweptWing,
    { noseFolds: 3, elevatorBend: 6, wingtipFold: 0 },
    { angle: -30, power: 80, releaseHeight: 140 },
  ),
  golden(
    "dropped with no power",
    sweptWing,
    { noseFolds: 3, elevatorBend: 6, wingtipFold: 0 },
    { angle: 60, power: 0, releaseHeight: 140 },
  ),
  golden(
    "default swept wing released from a crouch",
    sweptWing,
    { noseFolds: 3, elevatorBend: 6, wingtipFold: 0 },
    { angle: 5, power: 50, releaseHeight: 50 },
  ),
  golden(
    "default swept wing released overhead",
    sweptWing,
    { noseFolds: 3, elevatorBend: 6, wingtipFold: 0 },
    { angle: 5, power: 50, releaseHeight: 220 },
  ),
];

const flyGoldens = (): Goldens => ({
  simulationVersion: SIMULATION_VERSION,
  flights: inputs.map((input) => ({
    ...input,
    ...simulateFlight(input.design, input.throw, input.conditions),
  })),
});

/**
 * The fixture's text: one flight sample per line, so a retune reads as a
 * reviewable diff. JSON round-trips every finite double exactly.
 */
const serialize = (goldens: Goldens): string => {
  const flights = goldens.flights.map((flight) => {
    const { path, ...rest } = flight;
    const head = JSON.stringify(rest, null, 2).slice(0, -2);
    const samples = path.map((s) => `    ${JSON.stringify(s)}`).join(",\n");
    return `${head},\n  "path": [\n${samples}\n  ]\n}`.replace(/^/gm, "    ");
  });
  return `{\n  "simulationVersion": ${goldens.simulationVersion},\n  "flights": [\n${flights.join(",\n")}\n  ]\n}\n`;
};

/** What a golden flight was flown from, as comparable text. */
const inputOf = ({ design, throw: thrown, conditions }: GoldenInput): string =>
  JSON.stringify({ design, throw: thrown, conditions });

/** As stored in JSON, which drops what it cannot hold, such as -0. */
const outputOf = ({ distance, path }: Flight): string => JSON.stringify({ distance, path });

/**
 * The flights that came out differently from their recording under the same
 * simulation version and the same input. A new or edited input is not a
 * physics change, so it is not compared.
 */
const driftedFlights = (stored: Goldens, current: Goldens): string[] => {
  if (stored.simulationVersion !== current.simulationVersion) return [];
  return current.flights.flatMap((flight) => {
    const before = stored.flights.find((f) => f.name === flight.name);
    if (!before || inputOf(before) !== inputOf(flight)) return [];
    if (outputOf(before) === outputOf(flight)) return [];
    return [`"${flight.name}": ${before.distance} m, now ${flight.distance} m`];
  });
};

describe("golden flights", () => {
  it("match the recorded flights exactly, or the simulation version was bumped", async () => {
    const current = flyGoldens();

    // Checked before the fixture, so `pnpm goldens` (vitest -u) cannot
    // re-record changed physics under an unchanged version.
    const drifted = driftedFlights(recorded as Goldens, current);
    if (drifted.length > 0) {
      throw new Error(
        `Golden flights changed under simulation version ${SIMULATION_VERSION}:\n` +
          drifted.map((line) => `  ${line}`).join("\n") +
          "\nIf the physics change is intended, bump SIMULATION_VERSION and run `pnpm goldens`.",
      );
    }

    // Fails when the fixture is stale, such as after a version bump, until
    // `pnpm goldens` re-records it.
    await expect(serialize(current)).toMatchFileSnapshot("./golden-flights.json");
  });
});
