import { crossingsAt } from "./airframe.js";
import type { Design, WingPoint } from "./types.js";

/** Grid the silhouette snaps to, in mm. */
const GRID_MM = 10;

/**
 * Where the edges are measured, as fractions of the half-span: the middle
 * of the root, middle and tip thirds of the wing.
 */
const STATIONS = [1 / 6, 1 / 2, 5 / 6] as const;
/** Where each measurement is drawn, as fractions of the half-span. */
const PLACEMENTS = [0, 1 / 2, 1] as const;

/**
 * A low-detail outline of a design: enough to show its rough shape on the
 * leaderboard, not enough to rebuild the plane.
 */
export type Silhouette = {
  /**
   * The half-wing as six points on a 10 mm grid: the leading edge from
   * root to tip, then the trailing edge from tip to root. The other half
   * mirrors it.
   */
  wing: WingPoint[];
};

const snap = (mm: number): number => Math.round(mm / GRID_MM) * GRID_MM;

/**
 * Measures the leading and trailing edges at three fixed spanwise stations
 * and joins them into a six-point outline on a coarse grid. However many
 * control points the wing has, and wherever they sit, only that envelope
 * survives. Nose folds, elevator bend and wingtip fold are left out.
 */
export const deriveSilhouette = (design: Design): Silhouette => {
  const halfSpan = Math.max(0, ...design.wing.map((p) => p.x));
  const edges = STATIONS.map((station, i) => {
    const crossings = crossingsAt(design.wing, halfSpan * station);
    return {
      x: snap(halfSpan * PLACEMENTS[i]!),
      front: snap(crossings[0] ?? 0),
      back: snap(crossings.at(-1) ?? 0),
    };
  });
  return {
    wing: [
      ...edges.map(({ x, front }) => ({ x, y: front })),
      ...edges.toReversed().map(({ x, back }) => ({ x, y: back })),
    ],
  };
};
