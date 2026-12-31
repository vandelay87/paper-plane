import type { WingPoint } from "@akli-dev/paper-plane";

/** Half the A4 sheet's width and its length, in mm. */
export const HALF_WIDTH_MM = 105;
export const LENGTH_MM = 297;

/**
 * Which half of the sheet, seen from above with the nose at the top: the
 * right half-wing as designed (1), or its mirror image on the left (-1).
 */
export type Side = 1 | -1;

/** Both halves of the sheet, right then left. */
export const SIDES: readonly Side[] = [1, -1];

/** SVG points for the outline on one side of the centre line. */
export const toSvgPoints = (wing: WingPoint[], side: Side): string =>
  wing.map(({ x, y }) => `${side * x},${y}`).join(" ");
