import { Typography } from '@akli-dev/ui'
import {
  useRef,
  useState,
  type FC,
  type KeyboardEvent,
  type PointerEvent,
} from 'react'
import { paperUsage, validateDesign } from '@akli-dev/paper-plane'
import type { Design, WingPoint } from '@akli-dev/paper-plane'
import { describeProblems } from './design-problems'
import styles from './WingEditor.module.css'

/** Half the A4 sheet's width and its length, in mm. */
const HALF_WIDTH_MM = 105
const LENGTH_MM = 297

const ARROW_STEPS: Record<string, WingPoint> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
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

/** SVG points for the outline, or its mirror image across the centre line. */
const toSvgPoints = (wing: WingPoint[], side: 1 | -1): string =>
  wing.map(({ x, y }) => `${side * x},${y}`).join(' ')

type Props = {
  design: Design
  onChange: (design: Design) => void
}

/**
 * A top-down view of the A4 sheet, nose at the top. The player drags the
 * control points of the right half-wing, or moves them with the arrow keys;
 * the left half mirrors it. Moves that would need more paper than the sheet
 * holds are refused, and any reason the design cannot fly is announced.
 */
const WingEditor: FC<Props> = ({ design, onChange }) => {
  const sheetRef = useRef<HTMLDivElement>(null)
  const draggingRef = useRef<number | null>(null)
  const [outOfPaper, setOutOfPaper] = useState(false)
  const usage = paperUsage(design)
  const validation = validateDesign(design)
  const problems = validation.valid ? [] : describeProblems(validation.reasons)

  /** Moves a point unless the wing would then need more than the sheet. */
  const moveTo = (index: number, to: WingPoint) => {
    const moved = { ...design, wing: design.wing.with(index, snapToSheet(to)) }
    const fits = paperUsage(moved).remaining >= 0
    setOutOfPaper(!fits)
    if (fits) onChange(moved)
  }

  const onKeyDown = (index: number) => (event: KeyboardEvent) => {
    const step = ARROW_STEPS[event.key]
    if (!step) return
    event.preventDefault()
    const size = event.shiftKey ? SHIFT_STEP_MM : 1
    const from = design.wing[index]!
    moveTo(index, { x: from.x + step.x * size, y: from.y + step.y * size })
  }

  const onPointerDown = (index: number) => (event: PointerEvent) => {
    draggingRef.current = index
    // jsdom has no pointer capture; browsers keep the drag on this point.
    event.currentTarget.setPointerCapture?.(event.pointerId)
  }

  const onPointerMove = (index: number) => (event: PointerEvent) => {
    const sheet = sheetRef.current
    if (draggingRef.current !== index || !sheet) return
    const rect = sheet.getBoundingClientRect()
    moveTo(index, {
      x:
        ((event.clientX - rect.left) / rect.width) * 2 * HALF_WIDTH_MM -
        HALF_WIDTH_MM,
      y: ((event.clientY - rect.top) / rect.height) * LENGTH_MM,
    })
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
        </svg>
        {design.wing.map((point, index) => (
          <button
            key={index}
            type="button"
            className={styles.point}
            style={{
              left: `${((HALF_WIDTH_MM + point.x) / (2 * HALF_WIDTH_MM)) * 100}%`,
              top: `${(point.y / LENGTH_MM) * 100}%`,
            }}
            aria-label={`Wing point ${index + 1}: ${point.x} mm out, ${point.y} mm back`}
            onKeyDown={onKeyDown(index)}
            onPointerDown={onPointerDown(index)}
            onPointerMove={onPointerMove(index)}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
          />
        ))}
      </div>
      <div role="alert" className={styles.problems}>
        {outOfPaper && (
          <Typography variant="body">
            Not enough paper for that move.
          </Typography>
        )}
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
