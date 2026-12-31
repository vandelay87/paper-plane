import { halfWingArea, NOSE_FOLD_PAPER_MM2 } from "./airframe.js";
import { isRecord } from "./is-record.js";
import type { Design, WingPoint } from "./types.js";

/** Half the sheet's width: the spanwise room for one half-wing, in mm. */
const HALF_SHEET_WIDTH_MM = 105;
/** The sheet's length, in mm. */
const SHEET_LENGTH_MM = 297;

/**
 * Fewest and most control points a half-wing outline may have. The upper
 * bound also caps the work validating an untrusted outline costs.
 */
const MIN_WING_POINTS = 3;
const MAX_WING_POINTS = 16;

/**
 * Allowed whole-number range of each fold setting, inclusive, as
 * `[min, max]`. Every setting steps by 1.
 */
export const FOLD_RANGES = {
  noseFolds: [0, 4],
  elevatorBend: [-10, 10],
  wingtipFold: [0, 20],
} as const satisfies Record<string, readonly [number, number]>;

type FoldField = keyof typeof FOLD_RANGES;

const isFoldField = (field: string): field is FoldField => field in FOLD_RANGES;

/** The whole A4 sheet every design is cut and folded from, in mm². */
const A4_MM2 = 2 * HALF_SHEET_WIDTH_MM * SHEET_LENGTH_MM;

/** How much of the A4 sheet a design uses, in mm². */
export type PaperUsage = {
  budget: number;
  used: number;
  /** Negative when the design is over budget. */
  remaining: number;
};

/** Paper drawn by both wings and every nose fold, against the A4 budget. */
export const paperUsage = (design: Pick<Design, "wing" | "noseFolds">): PaperUsage => {
  const used = 2 * halfWingArea(design.wing) + design.noseFolds * NOSE_FOLD_PAPER_MM2;
  return { budget: A4_MM2, used, remaining: A4_MM2 - used };
};

/** One reason a design cannot be flown. */
export type DesignProblem =
  /** A fold setting is not a whole number within its range. */
  | { code: "out-of-range"; field: FoldField }
  /** The outline has fewer than 3 or more than 16 control points. */
  | { code: "out-of-range"; field: "wingPoints" }
  /**
   * The wing control point at index `point` lies off the sheet or off the
   * millimetre grid.
   */
  | { code: "out-of-range"; field: "wing"; point: number }
  /** The wing outline crosses, touches or doubles back on itself. */
  | { code: "self-intersecting" }
  /** The wing does not run along the body for any length. */
  | { code: "detached-wing" }
  /** Wings and nose folds together need more paper than the sheet holds. */
  | { code: "over-budget" };

/** Whether a design can be flown, and if not, every reason why not. */
export type DesignValidation = { valid: true } | { valid: false; reasons: DesignProblem[] };

const isWholeIn = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;

/** Whether `p` is a point with whole-millimetre coordinates on the sheet. */
const isOnSheet = (p: unknown): p is WingPoint =>
  isRecord(p) && isWholeIn(p.x, 0, HALF_SHEET_WIDTH_MM) && isWholeIn(p.y, 0, SHEET_LENGTH_MM);

/**
 * Which side of the line through `a` and `b` the point `c` lies: positive,
 * negative, or zero when the three are in line. Exact for integer points.
 */
const turn = (a: WingPoint, b: WingPoint, c: WingPoint): number =>
  Math.sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));

/** Whether `p`, already in line with segment `ab`, lies on it. */
const withinBox = (a: WingPoint, b: WingPoint, p: WingPoint): boolean =>
  Math.min(a.x, b.x) <= p.x &&
  p.x <= Math.max(a.x, b.x) &&
  Math.min(a.y, b.y) <= p.y &&
  p.y <= Math.max(a.y, b.y);

const onSegment = (a: WingPoint, b: WingPoint, p: WingPoint): boolean =>
  turn(a, b, p) === 0 && withinBox(a, b, p);

/** Whether segments `ab` and `cd` share any point, touching included. */
const segmentsMeet = (a: WingPoint, b: WingPoint, c: WingPoint, d: WingPoint): boolean => {
  const properlyCross = turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0;
  return (
    properlyCross ||
    onSegment(a, b, c) ||
    onSegment(a, b, d) ||
    onSegment(c, d, a) ||
    onSegment(c, d, b)
  );
};

const isSamePoint = (p: WingPoint, q: WingPoint): boolean => p.x === q.x && p.y === q.y;

/**
 * Whether the closed outline crosses, touches or doubles back on itself.
 * Neighbouring edges may only share their common corner; all other edges
 * may share nothing.
 */
const selfIntersects = (wing: WingPoint[]): boolean => {
  const n = wing.length;
  const at = (i: number): WingPoint => wing[i % n]!;
  for (let i = 0; i < n; i++) {
    if (isSamePoint(at(i), at(i + 1))) return true;
  }
  for (let i = 0; i < n; i++) {
    // Edge i runs from corner i to corner i + 1. The next edge turns at
    // corner i + 1 and must not fold back over edge i.
    const [a, b, c] = [at(i), at(i + 1), at(i + 2)];
    if (onSegment(a, b, c) || onSegment(b, c, a)) return true;
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      if (segmentsMeet(a, b, at(j), at(j + 1))) return true;
    }
  }
  return false;
};

/** Whether some edge of the outline lies along the body (the centre line). */
const joinsBody = (wing: WingPoint[]): boolean =>
  wing.some((p, i) => {
    const q = wing[(i + 1) % wing.length]!;
    return p.x === 0 && q.x === 0 && p.y !== q.y;
  });

const hasAllowedPointCount = (wing: unknown[]): boolean =>
  wing.length >= MIN_WING_POINTS && wing.length <= MAX_WING_POINTS;

/** Whether the wing outline has an allowed number of points, all on the sheet. */
const isOutline = (wing: unknown[]): wing is WingPoint[] =>
  hasAllowedPointCount(wing) && wing.every(isOnSheet);

/** A design whose fields may hold anything, such as one parsed from JSON. */
export type UntrustedDesign = { [Field in keyof Design]?: unknown };

/**
 * Whether a design can be flown, and if not, every reason why not. Safe to
 * call on untrusted input: malformed values are reported, never thrown on.
 *
 * The outline's shape (self-intersection, attachment and the paper budget)
 * is only checked once the outline is a polygon of points on the sheet,
 * since its shape means nothing before then.
 */
export const validateDesign = (design: UntrustedDesign): DesignValidation => {
  const reasons: DesignProblem[] = [];
  const wing: unknown[] = Array.isArray(design.wing) ? design.wing : [];
  const { noseFolds } = design;

  if (hasAllowedPointCount(wing)) {
    wing.forEach((p, point) => {
      if (!isOnSheet(p)) reasons.push({ code: "out-of-range", field: "wing", point });
    });
  } else {
    reasons.push({ code: "out-of-range", field: "wingPoints" });
  }
  for (const field of Object.keys(FOLD_RANGES).filter(isFoldField)) {
    const [min, max] = FOLD_RANGES[field];
    if (!isWholeIn(design[field], min, max)) reasons.push({ code: "out-of-range", field });
  }

  if (isOutline(wing)) {
    if (selfIntersects(wing)) {
      reasons.push({ code: "self-intersecting" });
    }
    if (!joinsBody(wing)) {
      reasons.push({ code: "detached-wing" });
    }
    if (typeof noseFolds === "number" && paperUsage({ wing, noseFolds }).remaining < 0) {
      reasons.push({ code: "over-budget" });
    }
  }

  return reasons.length === 0 ? { valid: true } : { valid: false, reasons };
};
