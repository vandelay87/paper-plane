import type { Throw } from "@akli-dev/paper-plane";

import { toReleaseHeight, toThrow, toThrowAngle } from "./throw-steps";

/** A pointer position on the throw area, in CSS px (y down), at a time in ms. */
export type PointerSample = {
  x: number;
  y: number;
  t: number;
};

/** Where the hand is when a gesture starts, and how the screen maps to it. */
export type Reach = {
  /** The hand's height above the hill-top at the press, in cm. */
  from: number;
  /** CSS px on screen per metre of the world. */
  pxPerMetre: number;
};

/** Release velocity is the best-fit line over this many ms before release. */
const VELOCITY_WINDOW_MS = 60;
/**
 * How far, in CSS px, the pointer must be pulled back to the left of the
 * press before the flick for the gesture to count as a throw.
 */
const MIN_WIND_UP = 40;
/**
 * The slowest flick, in CSS px per second, that throws. It is 10% power, so
 * no throw rounds down to nothing.
 */
const MIN_FLICK_SPEED = 250;
/** Flick speed, in CSS px per second, that reaches 100% power. */
const FULL_POWER_SPEED = 2500;

/** Least-squares slope of one coordinate against time, per ms. */
const slope = (samples: PointerSample[], key: "x" | "y"): number => {
  const n = samples.length;
  const meanT = samples.reduce((sum, p) => sum + p.t, 0) / n;
  const meanV = samples.reduce((sum, p) => sum + p[key], 0) / n;
  let num = 0;
  let den = 0;
  for (const p of samples) {
    num += (p.t - meanT) * (p[key] - meanV);
    den += (p.t - meanT) ** 2;
  }
  return den === 0 ? 0 : num / den;
};

type FlickMeasurement = {
  /** Furthest pull-back to the left of the press before the window, in px. */
  windUp: number;
  /** How far up the screen from the press the flick began, in px. */
  lift: number;
  /** Best-fit velocity over the window, in px/s, with y up. */
  vx: number;
  vy: number;
  speed: number;
};

/**
 * Measures a gesture as if it ended at its last sample. A gesture always has
 * at least one sample, the press.
 */
const measure = (samples: PointerSample[]): FlickMeasurement => {
  const press = samples[0]!;
  const windowStart = samples[samples.length - 1]!.t - VELOCITY_WINDOW_MS;
  // The wind-up only counts before the flick window, so the flick itself
  // cannot supply it.
  let windUp = 0;
  for (const p of samples) {
    if (p.t < windowStart) windUp = Math.max(windUp, press.x - p.x);
  }
  // The flick begins where the pointer last turned forward, so the hand stays
  // where the pull-back left it however the flick itself moves. A sample at
  // the same spot as the one before it, such as a release reported where the
  // pointer last moved, is no turn.
  let flickStart = samples.length - 1;
  while (flickStart > 0) {
    const before = samples[flickStart - 1]!;
    const after = samples[flickStart]!;
    const samePlace = before.x === after.x && before.y === after.y;
    if (before.x >= after.x && !samePlace) break;
    flickStart--;
  }
  const lift = press.y - samples[flickStart]!.y;
  // A pointer resting before release leaves too few samples in the window to
  // fit, which reads as no speed at all.
  const recent = samples.filter((p) => p.t >= windowStart);
  const vx = slope(recent, "x") * 1000;
  const vy = -slope(recent, "y") * 1000;
  return { windUp, lift, vx, vy, speed: Math.hypot(vx, vy) };
};

const isFlick = ({ speed, vx }: FlickMeasurement): boolean => speed >= MIN_FLICK_SPEED && vx > 0;

/**
 * The hand's height, in cm, with the pointer `lift` px up the screen from the
 * press: it follows the pointer at the world's scale, within its reach.
 */
const handAt = (lift: number, { from, pxPerMetre }: Reach): number =>
  toReleaseHeight(pxPerMetre > 0 ? from + (lift / pxPerMetre) * 100 : from);

const directionOf = ({ vx, vy }: FlickMeasurement): number => (Math.atan2(vy, vx) * 180) / Math.PI;

/**
 * Turns a press → pull back → flick → release gesture into a Throw, or null
 * when it is not a throw. `samples` run from the press to the release. The
 * release height is where the pull-back left the hand when the flick began,
 * so the flick's own direction never moves it.
 */
export const flickToThrow = (samples: PointerSample[], reach: Reach): Throw | null => {
  const measured = measure(samples);
  if (measured.windUp < MIN_WIND_UP || !isFlick(measured)) return null;
  const power = Math.min(measured.speed, FULL_POWER_SPEED) / FULL_POWER_SPEED;
  const thrown = toThrow(directionOf(measured), power * 100, handAt(measured.lift, reach));
  // The minimum flick speed keeps this from happening; the check keeps it
  // true if that minimum is ever lowered.
  return thrown.power === 0 ? null : thrown;
};

/** What the throw area shows while a gesture is under way. */
export type FlickPreview = {
  /** How far the arm is drawn back, 0 to 1; 1 is twice the minimum wind-up. */
  pull: number;
  /** The angle the flick is heading, once it is moving forward fast enough. */
  angle: number | null;
  /** The hand's height above the hill-top, in cm. */
  releaseHeight: number;
};

/** Feedback for a gesture still in progress, from the press to now. */
export const flickPreview = (samples: PointerSample[], reach: Reach): FlickPreview => {
  const press = samples[0]!;
  const last = samples[samples.length - 1]!;
  const measured = measure(samples);
  const back = Math.max(0, press.x - last.x);
  return {
    pull: Math.min(1, back / (MIN_WIND_UP * 2)),
    angle: isFlick(measured) ? toThrowAngle(directionOf(measured)) : null,
    releaseHeight: handAt(measured.lift, reach),
  };
};
