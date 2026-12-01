import { Button, Typography } from '@akli-dev/ui'
import type { FC } from 'react'
import type { Entry } from '../game/leaderboard-api'
import {
  useLeaderboardEntries,
  type LeaderboardProblem,
} from '../game/use-leaderboard-entries'
import styles from './LeaderboardPage.module.css'
import Page from './Page'
import PlaneSilhouette from './PlaneSilhouette'

type Props = { playerId: string }

const Columns: FC = () => (
  <thead>
    <tr>
      <th scope="col">Rank</th>
      <th scope="col">Plane</th>
      <th scope="col">Name</th>
      <th scope="col" className={styles.distance}>
        Distance
      </th>
    </tr>
  </thead>
)

const ShownEntry: FC<{ entry: Entry; own: boolean }> = ({ entry, own }) => (
  <tr
    className={own ? styles.own : undefined}
    aria-current={own ? 'true' : undefined}
  >
    <th scope="row">{entry.rank}</th>
    <td>
      <PlaneSilhouette
        silhouette={entry.silhouette}
        label={`${entry.displayName}’s plane, seen from above`}
        className={styles.silhouette}
      />
    </td>
    <td>
      {entry.displayName}
      {own && <span className={styles.you}> (you)</span>}
    </td>
    <td className={styles.distance}>{`${entry.distance.toFixed(1)} m`}</td>
  </tr>
)

/** What the status line says, announced as it changes. */
const statusFor = (
  entries: Entry[] | null,
  problem: LeaderboardProblem | null
): string => {
  if (problem !== null) return 'The leaderboard can’t be reached right now.'
  if (entries === null) return 'Loading the leaderboard…'
  return entries.length > 0 ? `Showing ${entries.length} entries` : ''
}

/**
 * The shared all-time leaderboard: the longest flights, best first, ten at
 * a time, with the player's own entry always to be found.
 */
const LeaderboardPage: FC<Props> = ({ playerId }) => {
  const {
    entries,
    playerEntryId,
    pinned,
    hasMore,
    loadingMore,
    problem,
    retry,
    showMore,
  } = useLeaderboardEntries(playerId)
  return (
    <Page heading="Leaderboard">
      {entries !== null && entries.length > 0 && (
        <table className={styles.leaderboard} aria-label="Leaderboard">
          <Columns />
          <tbody>
            {entries.map((entry) => (
              <ShownEntry
                key={entry.entryId}
                entry={entry}
                own={entry.entryId === playerEntryId}
              />
            ))}
          </tbody>
        </table>
      )}
      {pinned !== null && (
        <table
          className={`${styles.leaderboard} ${styles.pinned}`}
          aria-label="Your entry"
        >
          <Columns />
          <tbody>
            <ShownEntry entry={pinned} own />
          </tbody>
        </table>
      )}
      {entries !== null && entries.length === 0 && (
        <Typography variant="body">
          No flights yet. Throw one from Fly and be the first on the board.
        </Typography>
      )}
      {/* Always present, so changes to it are announced. */}
      <p role="status" className={styles.status}>
        {statusFor(entries, problem)}
      </p>
      {problem === 'top' && (
        <Button variant="outline" className={styles.action} onClick={retry}>
          Try again
        </Button>
      )}
      {hasMore && (
        <Button variant="outline" className={styles.action} onClick={showMore}>
          {loadingMore ? 'Loading…' : 'Show more'}
        </Button>
      )}
    </Page>
  )
}

export default LeaderboardPage
