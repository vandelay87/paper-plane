import type { FC } from 'react'
import { FOLD_RANGES } from '@akli-dev/paper-plane'
import type { Design } from '@akli-dev/paper-plane'
import styles from './FoldControls.module.css'

/** The design settings made by folding the paper. */
type FoldField = keyof typeof FOLD_RANGES

/** One fold setting's slider. */
type Fold = {
  field: FoldField
  /** The slider's visible and accessible name. */
  label: string
  /** The setting in words, as shown and announced. */
  describe: (value: number) => string
}

/** Each fold setting's slider; its range comes from core's `FOLD_RANGES`. */
const FOLDS: Fold[] = [
  {
    field: 'noseFolds',
    label: 'Nose folds',
    describe: (folds) => (folds === 1 ? '1 fold' : `${folds} folds`),
  },
  {
    field: 'elevatorBend',
    label: 'Elevator bend',
    describe: (degrees) =>
      degrees === 0
        ? 'Flat'
        : `${Math.abs(degrees)}° ${degrees > 0 ? 'up' : 'down'}`,
  },
  {
    field: 'wingtipFold',
    label: 'Wingtip fold',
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
    {FOLDS.map(({ field, label, describe }) => (
      <label key={field} className={styles.control}>
        <span className={styles.name}>
          {label}
          <span aria-hidden="true">{describe(design[field])}</span>
        </span>
        <input
          type="range"
          min={FOLD_RANGES[field][0]}
          max={FOLD_RANGES[field][1]}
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
