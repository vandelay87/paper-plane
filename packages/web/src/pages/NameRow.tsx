import { Button, Input } from '@akli-dev/ui'
import { useState, type FC, type FormEvent } from 'react'
import type { PersonalBest } from '../game/local-store'
import type { Leaderboard } from '../game/use-leaderboard'
import styles from './NameRow.module.css'

type Props = { best: PersonalBest | null; leaderboard: Leaderboard }

const NOTICES = {
  unavailable:
    'The leaderboard can’t be reached right now. Your personal best is saved on this device.',
  'rate-limited':
    'The leaderboard is busy. Your personal best is saved on this device; try again in a minute.',
} as const

const NAME_ID = 'display-name'
const NAME_ERROR_ID = 'display-name-error'

/**
 * One quiet row above the throw area: the personal best, where it stands on
 * the leaderboard, and the name it goes up under. A player without a name is
 * always invited to choose one.
 */
const NameRow: FC<Props> = ({ best, leaderboard }) => {
  const {
    displayName,
    standing,
    renaming,
    nameError,
    notice,
    chooseName,
    startRename,
    cancelRename,
    retry,
  } = leaderboard
  const [typed, setTyped] = useState('')
  const joining = displayName === null
  const editing = joining || renaming

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    void chooseName(typed)
  }

  const openRename = () => {
    setTyped(displayName ?? '')
    startRename()
  }

  return (
    <section className={styles.section} aria-label="Leaderboard">
      <div className={styles.row}>
        <span>
          {best === null
            ? 'Throw to set a personal best'
            : `Personal best ${best.distance.toFixed(1)} m`}
        </span>
        <span aria-hidden="true">·</span>
        {editing ? (
          <form className={styles.form} onSubmit={onSubmit}>
            <label htmlFor={NAME_ID} className={styles.visuallyHidden}>
              Display name
            </label>
            <div className={styles.field}>
              <Input
                id={NAME_ID}
                name="displayName"
                value={typed}
                placeholder={joining ? 'Your name' : undefined}
                autoComplete="nickname"
                invalid={nameError !== null}
                ariaDescribedBy={nameError !== null ? NAME_ERROR_ID : undefined}
                onChange={(event) => setTyped(event.target.value)}
              />
            </div>
            <Button type="submit">
              {joining ? 'Join leaderboard' : 'Save'}
            </Button>
            {!joining && (
              <Button variant="outline" onClick={cancelRename}>
                Cancel
              </Button>
            )}
          </form>
        ) : (
          <span>
            {standing === null
              ? `Playing as ${displayName}`
              : `#${standing.rank} as ${displayName}`}
          </span>
        )}
        {!editing && (
          <>
            <span aria-hidden="true">·</span>
            <button type="button" className={styles.link} onClick={openRename}>
              Change name
            </button>
          </>
        )}
      </div>
      {editing && nameError !== null && (
        <p id={NAME_ERROR_ID} role="alert" className={styles.error}>
          {nameError}
        </p>
      )}
      {/* Always present, so changes to it are announced. */}
      <div aria-live="polite">
        {standing !== null && (
          <span className={styles.visuallyHidden}>
            {`Rank ${standing.rank} on the leaderboard`}
          </span>
        )}
        {notice === 'rejected' && (
          <p className={styles.notice}>
            The leaderboard couldn’t accept this personal best. It is still
            saved on this device.
          </p>
        )}
        {(notice === 'unavailable' || notice === 'rate-limited') && (
          <p className={styles.notice}>
            {NOTICES[notice]}
            <Button variant="outline" size="sm" onClick={retry}>
              Try again
            </Button>
          </p>
        )}
      </div>
      {notice === 'reload' && (
        <p role="alert" className={styles.notice}>
          A new version of Paper Plane is out, so your personal best wasn’t
          submitted. Please reload to keep playing on the leaderboard.
          <Button size="sm" onClick={() => window.location.reload()}>
            Reload
          </Button>
        </p>
      )}
    </section>
  )
}

export default NameRow
