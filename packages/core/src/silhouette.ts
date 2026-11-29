import type { Design, WingPoint } from './types.js'

/** Grid the silhouette snaps to, in mm: coarse enough to hide the design. */
const GRID_MM = 10

/**
 * A low-detail outline of a design: enough to show its rough shape on the
 * leaderboard, not enough to rebuild the plane.
 */
export type Silhouette = {
  /** The half-wing outline on a 10 mm grid; the other half mirrors it. */
  wing: WingPoint[]
}

const isSamePoint = (p: WingPoint, q: WingPoint): boolean =>
  p.x === q.x && p.y === q.y

const snap = (mm: number): number => Math.round(mm / GRID_MM) * GRID_MM

/**
 * The half-wing outline snapped to a coarse grid, with neighbouring points
 * that land together merged. Nose folds, elevator bend and wingtip fold are
 * left out.
 */
export const deriveSilhouette = (design: Design): Silhouette => {
  const wing: WingPoint[] = []
  for (const p of design.wing) {
    const point = { x: snap(p.x), y: snap(p.y) }
    const last = wing.at(-1)
    if (!last || !isSamePoint(last, point)) wing.push(point)
  }
  // The outline is closed, so its last point also neighbours its first.
  if (wing.length > 1 && isSamePoint(wing.at(-1)!, wing[0]!)) wing.pop()
  return { wing }
}
