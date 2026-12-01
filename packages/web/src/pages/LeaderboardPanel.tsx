import { Button, Input, Typography } from '@akli-dev/ui'
import { useState, type FC, type FormEvent } from 'react'
import type { Leaderboard } from '../game/use-leaderboard'
import styles from './LeaderboardPanel.module.css'

type Props = { leaderboard: Leaderboard }

const NOTICES = {
  unavailable:
    'The leaderboard can’t be reached right now. Your personal best is saved on this device.',
  'rate-limited':
    'The leaderboard is busy. Your personal best is saved on this device; try again in a minute.',
} as const

const NAME_ID = 'display-name'
const NAME_ERROR_ID = 'display-name-error'

/** Where the player stands on the leaderboard, and the name they use there. */
const LeaderboardPanel: FC<Props> = ({ leaderboard }) => {
  const {
    displayName,
    standing,
    namePrompt,
    nameError,
    notice,
    chooseName,
    startRename,
    closeNamePrompt,
    retry,
  } = leaderboard
  const [typed, setTyped] = useState('')

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    void chooseName(typed)
  }

  const openRename = () => {
    setTyped(displayName ?? '')
    startRename()
  }

  return (
    <section className={styles.panel} aria-label="Leaderboard">
      {/* Always present, so changes to it are announced. */}
      <div aria-live="polite" className={styles.live}>
        {standing !== null && (
          <Typography variant="body">
            {`Rank ${standing.rank}: ${standing.distance.toFixed(1)} m on the leaderboard`}
            {displayName !== null && ` as ${displayName}`}
          </Typography>
        )}
        {notice === 'rejected' && (
          <Typography variant="body">
            The leaderboard couldn’t accept this personal best. It is still
            saved on this device.
          </Typography>
        )}
        {(notice === 'unavailable' || notice === 'rate-limited') && (
          <div className={styles.notice}>
            <Typography variant="body">{NOTICES[notice]}</Typography>
            <Button variant="outline" size="sm" onClick={retry}>
              Try again
            </Button>
          </div>
        )}
      </div>
      {notice === 'reload' && (
        <div role="alert" className={styles.notice}>
          <Typography variant="body">
            A new version of Paper Plane is out, so your personal best wasn’t
            submitted. Please reload to keep playing on the leaderboard.
          </Typography>
          <Button size="sm" onClick={() => window.location.reload()}>
            Reload
          </Button>
        </div>
      )}
      {namePrompt !== null ? (
        <form className={styles.form} onSubmit={onSubmit}>
          <Typography variant="body">
            {namePrompt === 'first'
              ? 'Choose a display name to go on the leaderboard.'
              : 'Change the name shown on the leaderboard.'}
          </Typography>
          <label htmlFor={NAME_ID} className={styles.label}>
            Display name
          </label>
          <Input
            id={NAME_ID}
            name="displayName"
            value={typed}
            autoComplete="nickname"
            invalid={nameError !== null}
            ariaDescribedBy={nameError !== null ? NAME_ERROR_ID : undefined}
            onChange={(event) => setTyped(event.target.value)}
          />
          {nameError !== null && (
            <p id={NAME_ERROR_ID} role="alert" className={styles.error}>
              {nameError}
            </p>
          )}
          <div className={styles.actions}>
            <Button type="submit">Save name</Button>
            <Button variant="outline" onClick={closeNamePrompt}>
              {namePrompt === 'first' ? 'Not now' : 'Cancel'}
            </Button>
          </div>
        </form>
      ) : (
        displayName !== null && (
          <Button variant="outline" size="sm" onClick={openRename}>
            Change name
          </Button>
        )
      )}
    </section>
  )
}

export default LeaderboardPanel
