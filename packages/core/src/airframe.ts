import { atan2 } from "./deterministic-math.js";
import type { Design, WingPoint } from "./types.js";

// The physical plane a design folds into. Design units are millimetres;
// everything here is SI (metres, kilograms, radians).

/** Paper drawn from the A4 sheet by each nose fold, in mm². */
export const NOSE_FOLD_PAPER_MM2 = 3000;

/** Paper weight in kg/m² (80 gsm office paper). */
const PAPER_DENSITY = 0.08;
/** Width of the folded keel along the centre line, in mm. */
const KEEL_WIDTH_MM = 15;
/** How far behind the front of the sheet the folded nose paper sits, in mm. */
const NOSE_FOLD_OFFSET_MM = 15;
/** Spanwise strips the wing is sliced into for its distributions. */
const STRIPS = 64;
/** Span efficiency of a flat paper wing with no wingtip fold. */
const BASE_EFFICIENCY = 0.75;
/** Most extra span efficiency wingtip folds can add; keeps efficiency below 1. */
const WINGTIP_FOLD_GAIN = 0.3;
/** Fold, in mm, that gives half of the wingtip gain. */
const WINGTIP_FOLD_HALF_GAIN_MM = 5;
/** Smallest effective half-span, in mm, so degenerate wings stay finite. */
const MIN_HALF_SPAN_MM = 5;

const MM = 0.001;
const MM2 = MM * MM;

export type Airframe = {
  /** kg */
  mass: number;
  /** Pitch moment of inertia about the centre of gravity, kg·m². */
  inertia: number;
  /** Lifting (projected) area of both wings, m². */
  area: number;
  /** Effective span of both wings, m. */
  span: number;
  aspectRatio: number;
  /** Quarter-chord sweep, radians; positive sweeps back. */
  sweep: number;
  /** Distance the centre of pressure sits behind the centre of gravity, m. */
  staticMargin: number;
  /**
   * Second moment of lifting area about the centre of gravity, m⁴: how
   * strongly the wing resists pitching through the air.
   */
  dampingMoment: number;
  /** Span efficiency for induced drag. */
  efficiency: number;
};

/** Shoelace area of the half-wing outline, mm². */
export const halfWingArea = (wing: WingPoint[]): number => {
  let twice = 0;
  wing.forEach((p, i) => {
    const q = wing[(i + 1) % wing.length]!;
    twice += p.x * q.y - q.x * p.y;
  });
  return Math.abs(twice) / 2;
};

type Strip = {
  /** Spanwise centre of the strip, mm. */
  x: number;
  /** Total chord, mm. */
  chord: number;
  /** Chordwise centroid, mm. */
  centroid: number;
  /** Chordwise quarter-chord point, mm. */
  quarterChord: number;
  /** Chordwise second moment of the chord about its own centroid, mm². */
  spread: number;
};

/**
 * Where the outline's edges cross the chordwise line at spanwise position
 * `x`, front to back, in mm.
 */
export const crossingsAt = (wing: WingPoint[], x: number): number[] => {
  const crossings: number[] = [];
  wing.forEach((p, i) => {
    const q = wing[(i + 1) % wing.length]!;
    if ((p.x <= x && x < q.x) || (q.x <= x && x < p.x)) {
      crossings.push(p.y + ((x - p.x) * (q.y - p.y)) / (q.x - p.x));
    }
  });
  return crossings.sort((a, b) => a - b);
};

/** Slices the outline along the line at spanwise position `x`. */
const sliceAt = (wing: WingPoint[], x: number): Omit<Strip, "x"> => {
  const crossings = crossingsAt(wing, x);

  let chord = 0;
  let firstMoment = 0;
  let quarterMoment = 0;
  let secondMoment = 0;
  for (let i = 0; i + 1 < crossings.length; i += 2) {
    const front = crossings[i]!;
    const back = crossings[i + 1]!;
    const length = back - front;
    const middle = (front + back) / 2;
    chord += length;
    firstMoment += length * middle;
    quarterMoment += length * (front + length / 4);
    secondMoment += length * (middle * middle + (length * length) / 12);
  }
  if (chord === 0) {
    return { chord: 0, centroid: 0, quarterChord: 0, spread: 0 };
  }
  const centroid = firstMoment / chord;
  return {
    chord,
    centroid,
    quarterChord: quarterMoment / chord,
    spread: secondMoment / chord - centroid * centroid,
  };
};

export const airframe = (design: Design): Airframe => {
  const { wing } = design;
  const xs = wing.map((p) => p.x);
  const halfSpan = Math.max(...xs, 0);
  // The body is the keel along the centre line, from the nose at the front
  // of the sheet back to the wing's trailing edge.
  const back = Math.max(...wing.map((p) => p.y), 0);

  const stripWidth = halfSpan / STRIPS;
  const strips: Strip[] = [];
  for (let i = 0; i < STRIPS; i++) {
    const x = (i + 0.5) * stripWidth;
    strips.push({ x, ...sliceAt(wing, x) });
  }

  // Mass, as mm² of paper, then the centre of gravity (chordwise, mm).
  const wingPaper = 2 * halfWingArea(wing);
  const keelLength = back;
  const keelPaper = KEEL_WIDTH_MM * keelLength;
  const nosePaper = design.noseFolds * NOSE_FOLD_PAPER_MM2;
  const noseY = NOSE_FOLD_OFFSET_MM;
  const keelY = back / 2;

  let stripPaper = 0;
  let stripMoment = 0;
  for (const strip of strips) {
    stripPaper += strip.chord * stripWidth;
    stripMoment += strip.chord * stripWidth * strip.centroid;
  }
  const wingY = stripPaper > 0 ? stripMoment / stripPaper : keelY;
  const paper = wingPaper + keelPaper + nosePaper;
  const cg = (wingPaper * wingY + keelPaper * keelY + nosePaper * noseY) / paper;

  // Pitch inertia about the centre of gravity, in mm² of paper × mm². The
  // strips share out the exact shoelace area of the wing.
  const paperPerStripArea = stripPaper > 0 ? wingPaper / stripPaper : 0;
  let inertiaMm = 0;
  for (const strip of strips) {
    const offset = strip.centroid - cg;
    const stripMass = strip.chord * stripWidth * paperPerStripArea;
    inertiaMm += stripMass * (offset * offset + strip.spread);
  }
  inertiaMm += keelPaper * ((keelY - cg) * (keelY - cg) + (keelLength * keelLength) / 12);
  inertiaMm += nosePaper * (noseY - cg) * (noseY - cg);

  // Lift comes only from the strips inboard of the wingtip folds.
  const fold = Math.min(design.wingtipFold, halfSpan);
  const liftingHalfSpan = Math.max(halfSpan - fold, MIN_HALF_SPAN_MM);
  let liftingArea = 0;
  let pressureMoment = 0;
  let dampingMoment = 0;
  let sweepXX = 0;
  let sweepXY = 0;
  let sweepX = 0;
  let sweepY = 0;
  for (const strip of strips) {
    if (strip.x > liftingHalfSpan) continue;
    const area = strip.chord * stripWidth;
    const arm = strip.quarterChord - cg;
    liftingArea += area;
    pressureMoment += area * strip.quarterChord;
    dampingMoment += area * (arm * arm + strip.spread);
    sweepX += area * strip.x;
    sweepY += area * strip.quarterChord;
    sweepXX += area * strip.x * strip.x;
    sweepXY += area * strip.x * strip.quarterChord;
  }
  liftingArea = Math.max(liftingArea, MIN_HALF_SPAN_MM * MIN_HALF_SPAN_MM);
  const cp = pressureMoment / liftingArea || cg;

  // Sweep: the area-weighted best-fit slope of the quarter-chord line.
  const meanX = sweepX / liftingArea;
  const meanY = sweepY / liftingArea;
  const varianceX = sweepXX / liftingArea - meanX * meanX;
  const covariance = sweepXY / liftingArea - meanX * meanY;
  const sweep = varianceX > 0 ? atan2(covariance, varianceX) : 0;

  const area = 2 * liftingArea * MM2;
  const span = 2 * liftingHalfSpan * MM;
  return {
    mass: paper * MM2 * PAPER_DENSITY,
    inertia: inertiaMm * MM2 * MM2 * PAPER_DENSITY,
    area,
    span,
    aspectRatio: (span * span) / area,
    sweep,
    staticMargin: (cp - cg) * MM,
    dampingMoment: 2 * dampingMoment * MM2 * MM2,
    efficiency:
      BASE_EFFICIENCY * (1 + (WINGTIP_FOLD_GAIN * fold) / (fold + WINGTIP_FOLD_HALF_GAIN_MM)),
  };
};
