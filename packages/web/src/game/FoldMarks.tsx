import { useId, type FC } from 'react'
import type { Design, WingPoint } from '@akli-dev/paper-plane'
import styles from './FoldMarks.module.css'
import { LENGTH_MM, SIDES, toSvgPoints } from './sheet'

/** How far apart the nose fold lines are drawn, from the front edge, in mm. */
const NOSE_FOLD_SPACING_MM = 8
/** Half the width of the drawn nose fold lines, either side of the body. */
const NOSE_FOLD_HALF_WIDTH_MM = 20
/** Trailing-edge stroke width, in px, for a 1° bend and for each degree more. */
const ELEVATOR_STROKE_PX = 2
const ELEVATOR_STROKE_PER_DEGREE_PX = 0.4

/**
 * The edges along the back of the outline: those whose outside faces
 * backwards. The root edge on the centre line and a tip edge running
 * straight back face sideways, so neither counts.
 */
const trailingEdges = (wing: WingPoint[]): [WingPoint, WingPoint][] => {
  const edges = wing.map((p, i): [WingPoint, WingPoint] => [
    p,
    wing[(i + 1) % wing.length]!,
  ])
  // Twice the signed area: its sign says which way round the outline runs,
  // and so which side of each edge is outside.
  const winding = Math.sign(
    edges.reduce((sum, [p, q]) => sum + p.x * q.y - q.x * p.y, 0)
  )
  return edges.filter(([p, q]) => -winding * (q.x - p.x) > 0)
}

type Props = {
  /** The design whose fold settings are drawn. */
  design: Design
}

/**
 * The fold settings drawn over the top-down sheet: a line across the nose
 * per nose fold, the trailing edges coloured by the elevator's direction and
 * thickened by its size, and the
 * strip of each wing beyond the wingtip fold. Rendered inside the sheet's
 * SVG, in its millimetre coordinates.
 */
const FoldMarks: FC<Props> = ({ design }) => {
  const clipId = useId()
  const halfSpan = Math.max(0, ...design.wing.map((p) => p.x))
  const tipFold = Math.min(design.wingtipFold, halfSpan)
  const trailing = trailingEdges(design.wing)
  const bend = design.elevatorBend > 0 ? 'up' : 'down'
  const bendWidth =
    ELEVATOR_STROKE_PX +
    (Math.abs(design.elevatorBend) - 1) * ELEVATOR_STROKE_PER_DEGREE_PX

  return (
    <>
      <clipPath id={clipId}>
        {SIDES.map((side) => (
          <polygon key={side} points={toSvgPoints(design.wing, side)} />
        ))}
      </clipPath>
      {tipFold > 0 &&
        SIDES.map((side) => (
          <rect
            key={side}
            data-testid="wingtip-fold"
            className={styles.wingtip}
            x={side > 0 ? halfSpan - tipFold : -halfSpan}
            y={0}
            width={tipFold}
            height={LENGTH_MM}
            clipPath={`url(#${clipId})`}
          />
        ))}
      {design.elevatorBend !== 0 &&
        SIDES.map((side) => (
          <path
            key={side}
            data-testid="elevator"
            data-bend={bend}
            className={styles[bend]}
            strokeWidth={bendWidth}
            d={trailing
              .map(([p, q]) => `M${side * p.x},${p.y}L${side * q.x},${q.y}`)
              .join('')}
          />
        ))}
      {Array.from({ length: design.noseFolds }, (_, i) => (
        <line
          key={i}
          data-testid="nose-fold"
          className={styles.noseFold}
          x1={-NOSE_FOLD_HALF_WIDTH_MM}
          x2={NOSE_FOLD_HALF_WIDTH_MM}
          y1={(i + 1) * NOSE_FOLD_SPACING_MM}
          y2={(i + 1) * NOSE_FOLD_SPACING_MM}
        />
      ))}
    </>
  )
}

export default FoldMarks
