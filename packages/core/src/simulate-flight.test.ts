import {
  CALM_CONDITIONS,
  simulateFlight,
  type Design,
  type Flight,
  type Throw,
} from "@akli-dev/paper-plane";
import { describe, expect, it } from "vitest";

// A plain swept wing with some nose weight and a little up-elevator: the
// kind of plane a new player would make.
const defaultDesign: Design = {
  wing: [
    { x: 0, y: 40 },
    { x: 95, y: 110 },
    { x: 95, y: 170 },
    { x: 0, y: 190 },
  ],
  noseFolds: 3,
  elevatorBend: 6,
  wingtipFold: 0,
};

const goodThrow: Throw = { angle: 5, power: 50, releaseHeight: 140 };

const fly = (design: Design, thrown: Throw = goodThrow): Flight =>
  simulateFlight(design, thrown, CALM_CONDITIONS);

const airtime = (design: Design, thrown: Throw = goodThrow): number =>
  fly(design, thrown).path.at(-1)!.t;

const degrees = (radians: number): number => (radians * 180) / Math.PI;

const pitchesOf = (flight: Flight): number[] => flight.path.map((sample) => degrees(sample.pitch));

const meanPitchOver = (flight: Flight, seconds: number): number => {
  const early = flight.path.filter((sample) => sample.t <= seconds);
  return degrees(early.reduce((sum, s) => sum + s.pitch, 0) / early.length);
};

/** The furthest a wing flies when the player tunes its nose and elevator. */
const bestDistance = (wing: Design["wing"], wingtipFold = 0): number => {
  let best = 0;
  for (let noseFolds = 0; noseFolds <= 4; noseFolds++) {
    for (let elevatorBend = -10; elevatorBend <= 10; elevatorBend++) {
      const design = { wing, noseFolds, elevatorBend, wingtipFold };
      best = Math.max(best, fly(design).distance);
    }
  }
  return best;
};

const rectangle = (halfSpan: number, chord: number): Design["wing"] => [
  { x: 0, y: 40 },
  { x: halfSpan, y: 40 },
  { x: halfSpan, y: 40 + chord },
  { x: 0, y: 40 + chord },
];

describe("simulateFlight", () => {
  it("starts at the launch point and ends on the ground at the scored distance", () => {
    const { distance, path } = simulateFlight(defaultDesign, goodThrow, CALM_CONDITIONS);

    const first = path[0];
    const last = path.at(-1);
    expect(first).toMatchObject({
      t: 0,
      x: 0,
      y: CALM_CONDITIONS.launchHeight + 1.4,
    });
    expect(last?.y).toBe(0);
    expect(last?.x).toBe(distance);
    expect(distance).toBeGreaterThan(0);
  });

  it("samples the flight path at 30 Hz up to touchdown", () => {
    const { path } = simulateFlight(defaultDesign, goodThrow, CALM_CONDITIONS);

    const beforeTouchdown = path.slice(0, -1);
    beforeTouchdown.forEach((sample, i) => {
      expect(sample.t).toBeCloseTo(i / 30, 12);
    });
    const lastGap = path.at(-1)!.t - path.at(-2)!.t;
    expect(lastGap).toBeGreaterThan(0);
    expect(lastGap).toBeLessThanOrEqual(1 / 30 + 1e-12);
  });

  it("produces an identical flight every time for the same input", () => {
    const first = simulateFlight(defaultDesign, goodThrow, CALM_CONDITIONS);
    const second = simulateFlight(
      { ...defaultDesign, wing: defaultDesign.wing.map((p) => ({ ...p })) },
      { ...goodThrow },
      { ...CALM_CONDITIONS },
    );

    expect(second).toEqual(first);
  });

  it("glides a reasonable default design for 5 to 10 seconds", () => {
    expect(airtime(defaultDesign, goodThrow)).toBeGreaterThanOrEqual(5);
    expect(airtime(defaultDesign, goodThrow)).toBeLessThanOrEqual(10);
  });

  describe("design", () => {
    it("makes a nose-heavy plane dive into the ground", () => {
      const noseHeavy = { ...defaultDesign, noseFolds: 4, elevatorBend: 0 };

      const flight = fly(noseHeavy);

      expect(Math.min(...pitchesOf(flight))).toBeLessThan(-45);
      expect(airtime(noseHeavy)).toBeLessThan(airtime(defaultDesign) / 2);
    });

    it("makes a tail-heavy plane pitch up past vertical into a stall or loop", () => {
      const tailHeavy = { ...defaultDesign, noseFolds: 0 };

      const flight = fly(tailHeavy);

      expect(Math.max(...pitchesOf(flight))).toBeGreaterThan(90);
      expect(flight.distance).toBeLessThan(fly(defaultDesign).distance / 2);
    });

    it("holds the nose higher with more up-elevator", () => {
      const flat = fly({ ...defaultDesign, elevatorBend: 0 });
      const trimmedUp = fly({ ...defaultDesign, elevatorBend: 6 });

      expect(meanPitchOver(trimmedUp, 1.5)).toBeGreaterThan(meanPitchOver(flat, 1.5) + 10);
    });

    it("glides a long, thin wing further than a short, wide one of equal area", () => {
      const longAndThin = bestDistance(rectangle(100, 60));
      const shortAndWide = bestDistance(rectangle(60, 100));

      expect(longAndThin).toBeGreaterThan(shortAndWide * 1.3);
    });

    it("rewards a small wingtip fold but penalises folding away too much span", () => {
      const unfolded = bestDistance(defaultDesign.wing, 0);
      const smallFold = bestDistance(defaultDesign.wing, 4);
      const largeFold = bestDistance(defaultDesign.wing, 20);

      expect(smallFold).toBeGreaterThan(unfolded);
      expect(largeFold).toBeLessThan(unfolded);
    });
  });

  describe("throw", () => {
    // A big wing with little nose weight: low wing loading.
    const light: Design = {
      wing: rectangle(100, 60),
      noseFolds: 2,
      elevatorBend: 7,
      wingtipFold: 0,
    };
    // The default wing with the most nose weight, trimmed to fly.
    const heavy: Design = { ...defaultDesign, noseFolds: 4, elevatorBend: 9 };

    it("makes an over-hard throw stall a light plane", () => {
      const firm = fly(light, { angle: 5, power: 70, releaseHeight: 140 });
      const overHard = fly(light, { angle: 5, power: 100, releaseHeight: 140 });

      expect(Math.max(...pitchesOf(overHard))).toBeGreaterThan(90);
      expect(overHard.distance).toBeLessThan(firm.distance * 0.75);
    });

    it("lets a heavy plane carry a full-power throw further", () => {
      const firm = fly(heavy, { angle: 5, power: 70, releaseHeight: 140 });
      const full = fly(heavy, { angle: 5, power: 100, releaseHeight: 140 });

      expect(full.distance).toBeGreaterThan(firm.distance);
    });
  });

  describe("release height", () => {
    const at = (releaseHeight: number): Flight =>
      fly(defaultDesign, { ...goodThrow, releaseHeight });

    /** Metres per second the plane leaves the hand at, from the first step. */
    const releaseSpeed = (flight: Flight): number => {
      const [start, next] = flight.path;
      if (!start || !next) throw new Error("The flight has no first step.");
      return Math.hypot(next.x - start.x, next.y - start.y) / next.t;
    };

    it("lets go of the plane that many centimetres above the hill-top", () => {
      expect(at(50).path[0]?.y).toBe(CALM_CONDITIONS.launchHeight + 0.5);
      expect(at(220).path[0]?.y).toBe(CALM_CONDITIONS.launchHeight + 2.2);
    });

    it("flies the same design and throw a different distance from each height", () => {
      const distances = [50, 100, 140, 180, 220].map((h) => at(h).distance);

      expect(new Set(distances).size).toBe(distances.length);
    });

    it("throws fastest from the shoulder, slower crouched or overhead", () => {
      const shoulder = releaseSpeed(at(140));

      expect(releaseSpeed(at(100))).toBeLessThan(shoulder);
      expect(releaseSpeed(at(50))).toBeLessThan(releaseSpeed(at(100)));
      expect(releaseSpeed(at(180))).toBeLessThan(shoulder);
      expect(releaseSpeed(at(220))).toBeLessThan(releaseSpeed(at(180)));
    });
  });
});
