import type { FC } from 'react'
import type { Design } from '@akli-dev/paper-plane'
import styles from './FoldControls.module.css'

/** The design settings made by folding the paper. */
type FoldField = 'noseFolds' | 'elevatorBend' | 'wingtipFold'

/** One fold setting's slider. */
type Fold = {
  field: FoldField
  /** The slider's visible and accessible name. */
  label: string
  /** Lowest and highest whole-number setting; every step is 1. */
  min: number
  max: number
  /** The setting in words, as shown and announced. */
  describe: (value: number) => string
}

/** Each fold setting with the whole-number range core accepts for it. */
const FOLDS: Fold[] = [
  {
    field: 'noseFolds',
    label: 'Nose folds',
    min: 0,
    max: 4,
    describe: (folds) => (folds === 1 ? '1 fold' : `${folds} folds`),
  },
  {
    field: 'elevatorBend',
    label: 'Elevator bend',
    min: -10,
    max: 10,
    describe: (degrees) =>
      degrees === 0
        ? 'Flat'
        : `${Math.abs(degrees)}° ${degrees > 0 ? 'up' : 'down'}`,
  },
  {
    field: 'wingtipFold',
    label: 'Wingtip fold',
    min: 0,
    max: 20,
    describe: (mm) => `${mm} mm`,
  },
]

type Props = {
  design: Design
  /** Asks for a design with one fold setting changed. */
  onChange: (design: Design) => void
}

/** Sliders for the paper-folding settings, each held to its range and step. */
const FoldControls: FC<Props> = ({ design, onChange }) => (
  <fieldset className={styles.folds}>
    <legend>Folds</legend>
    {FOLDS.map(({ field, label, min, max, describe }) => (
      <label key={field} className={styles.control}>
        <span className={styles.name}>
          {label}
          <span aria-hidden="true">{describe(design[field])}</span>
        </span>
        <input
          type="range"
          min={min}
          max={max}
          step={1}
          value={design[field]}
          aria-valuetext={describe(design[field])}
          onChange={(event) =>
            onChange({ ...design, [field]: Number(event.target.value) })
          }
        />
      </label>
    ))}
  </fieldset>
)

export default FoldControls
