import { Typography } from '@akli-dev/ui'
import {
  useRef,
  useState,
  type FC,
  type KeyboardEvent,
  type PointerEvent,
} from 'react'
import { paperUsage } from '@akli-dev/paper-plane'
import type { Design, WingPoint } from '@akli-dev/paper-plane'
import FoldControls from './FoldControls'
import FoldMarks from './FoldMarks'
import { HALF_WIDTH_MM, LENGTH_MM, toSvgPoints } from './sheet'
import styles from './WingEditor.module.css'

/** Which way an arrow key moves a point, in mm per step. */
type Step = { dx: number; dy: number }

const ARROW_STEPS: Record<string, Step> = {
  ArrowLeft: { dx: -1, dy: 0 },
  ArrowRight: { dx: 1, dy: 0 },
  ArrowUp: { dx: 0, dy: -1 },
  ArrowDown: { dx: 0, dy: 1 },
}
const SHIFT_STEP_MM = 10

/** Square millimetres as square centimetres, to one decimal place. */
const toCm2 = (mm2: number): string => (mm2 / 100).toFixed(1)

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value))

/** Rounds a position to the millimetre grid and keeps it on the half sheet. */
const snapToSheet = ({ x, y }: WingPoint): WingPoint => ({
  x: clamp(Math.round(x), 0, HALF_WIDTH_MM),
  y: clamp(Math.round(y), 0, LENGTH_MM),
})

/** Where a point sits on the drawn sheet, as fractions of its size. */
const toSheetFraction = ({ x, y }: WingPoint) => ({
  left: (HALF_WIDTH_MM + x) / (2 * HALF_WIDTH_MM),
  top: y / LENGTH_MM,
})

/** CSS that places a point's handle over the drawn sheet. */
const toPercentPosition = (point: WingPoint) => {
  const { left, top } = toSheetFraction(point)
  return { left: `${left * 100}%`, top: `${top * 100}%` }
}

/** The sheet position, in mm, under a spot given as fractions of its size. */
const fromSheetFraction = (left: number, top: number): WingPoint => ({
  x: left * 2 * HALF_WIDTH_MM - HALF_WIDTH_MM,
  y: top * LENGTH_MM,
})

/** A change refused for want of paper. */
type Refusal = { from: Design; note: string }

type Props = {
  design: Design
  /** Why the design cannot fly, in plain language; empty when it can. */
  problems: string[]
  /** The id of the element listing the problems, for controls it explains. */
  problemsId: string
  onChange: (design: Design) => void
}

/**
 * A top-down view of the A4 sheet, nose at the top. The player drags the
 * control points of the right half-wing, or moves them with the arrow keys;
 * the left half mirrors it. Moves that would need more paper than the sheet
 * holds are refused, and any reason the design cannot fly is announced.
 */
const WingEditor: FC<Props> = ({ design, problems, problemsId, onChange }) => {
  const sheetRef = useRef<HTMLDivElement>(null)
  const draggingRef = useRef<number | null>(null)
  // The last change refused for want of paper, and the design it was
  // refused from. The note about it only shows while that is still the
  // design, so it never outlives a later change.
  const [refusal, setRefusal] = useState<Refusal | null>(null)
  const outOfPaper = refusal?.from === design ? refusal.note : null
  const usage = paperUsage(design)

  /**
   * Changes the design unless it would then need more than the sheet holds.
   * A change that saves paper always goes through, so a design that is
   * somehow over budget can still be brought back within it.
   */
  const changeWithinPaper = (next: Design, note: string) => {
    const needed = paperUsage(next)
    if (needed.remaining < 0 && needed.used > usage.used) {
      setRefusal({ from: design, note })
      return
    }
    onChange(next)
  }

  const moveTo = (index: number, to: WingPoint) =>
    changeWithinPaper(
      { ...design, wing: design.wing.with(index, snapToSheet(to)) },
      'Not enough paper for that move.'
    )

  const onKeyDown = (index: number) => (event: KeyboardEvent) => {
    const step = ARROW_STEPS[event.key]
    if (!step) return
    event.preventDefault()
    const size = event.shiftKey ? SHIFT_STEP_MM : 1
    const from = design.wing[index]!
    moveTo(index, { x: from.x + step.dx * size, y: from.y + step.dy * size })
  }

  const onPointerDown = (index: number) => (event: PointerEvent) => {
    draggingRef.current = index
    // Capture keeps the drag on this point even when the pointer outruns it.
    // Optional because not every environment implements pointer capture.
    event.currentTarget.setPointerCapture?.(event.pointerId)
  }

  const onPointerMove = (index: number) => (event: PointerEvent) => {
    const sheet = sheetRef.current
    if (draggingRef.current !== index || !sheet) return
    const rect = sheet.getBoundingClientRect()
    moveTo(
      index,
      fromSheetFraction(
        (event.clientX - rect.left) / rect.width,
        (event.clientY - rect.top) / rect.height
      )
    )
  }

  const endDrag = () => {
    draggingRef.current = null
  }

  return (
    <div className={styles.editor}>
      <Typography variant="body" aria-live="polite">
        Paper left: {toCm2(usage.remaining)} of {toCm2(usage.budget)} cm²
      </Typography>
      <div ref={sheetRef} className={styles.sheet}>
        <svg
          className={styles.drawing}
          viewBox={`${-HALF_WIDTH_MM} 0 ${2 * HALF_WIDTH_MM} ${LENGTH_MM}`}
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <line
            className={styles.centreLine}
            x1={0}
            y1={0}
            x2={0}
            y2={LENGTH_MM}
          />
          <polygon
            className={styles.wing}
            points={toSvgPoints(design.wing, -1)}
          />
          <polygon
            className={styles.wing}
            points={toSvgPoints(design.wing, 1)}
          />
          <FoldMarks design={design} />
        </svg>
        {design.wing.map((point, index) => (
          <button
            // A point's index is its identity: points move, but are never reordered.
            // oxlint-disable-next-line react/no-array-index-key
            key={index}
            type="button"
            className={styles.point}
            style={toPercentPosition(point)}
            aria-label={`Wing point ${index + 1}: ${point.x} mm out, ${point.y} mm back`}
            onKeyDown={onKeyDown(index)}
            onPointerDown={onPointerDown(index)}
            onPointerMove={onPointerMove(index)}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
          />
        ))}
      </div>
      <FoldControls
        design={design}
        onChange={(next) =>
          changeWithinPaper(next, 'Not enough paper for that many nose folds.')
        }
      />
      <div id={problemsId} role="alert" className={styles.problems}>
        {outOfPaper && <Typography variant="body">{outOfPaper}</Typography>}
        {problems.map((problem) => (
          <Typography key={problem} variant="body">
            {problem}
          </Typography>
        ))}
      </div>
    </div>
  )
}

export default WingEditor
