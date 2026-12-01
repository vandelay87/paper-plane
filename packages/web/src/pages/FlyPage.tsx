import { Link, Typography } from '@akli-dev/ui'
import type { FC } from 'react'
import { validateDesign, type Design } from '@akli-dev/paper-plane'
import { describeProblems } from '../game/design-problems'
import Game from '../game/Game'
import type { PersonalBest } from '../game/local-store'
import type { Leaderboard } from '../game/use-leaderboard'
import styles from './FlyPage.module.css'
import LeaderboardPanel from './LeaderboardPanel'
import Page from './Page'
import PlaneCard from './PlaneCard'

type Props = {
  design: Design
  best: PersonalBest | null
  onAttempt: (attempt: PersonalBest) => void
  leaderboard: Leaderboard
}

/** The homepage: throw the current plane from the hill-top. */
const FlyPage: FC<Props> = ({ design, best, onAttempt, leaderboard }) => {
  const validation = validateDesign(design)
  return (
    <Page heading="Fly" title="Paper Plane" wide>
      <div className={styles.fly}>
        {validation.valid ? (
          <Game design={design} onAttempt={onAttempt} />
        ) : (
          // The design can only be changed in the Hangar, so it cannot become
          // flyable while this page is showing.
          <div className={styles.grounded}>
            <Typography variant="heading2" as="p">
              This plane can’t fly yet.
            </Typography>
            {describeProblems(validation.reasons).map((problem) => (
              <Typography key={problem} variant="body">
                {problem}
              </Typography>
            ))}
            <Link to="/hangar" variant="solid" className={styles.fix}>
              Fix it in the Hangar
            </Link>
          </div>
        )}
        <Typography variant="body">
          {best === null
            ? 'No personal best yet'
            : `Personal best: ${best.distance.toFixed(1)} m`}
        </Typography>
        <LeaderboardPanel leaderboard={leaderboard} />
        <PlaneCard design={design} />
      </div>
    </Page>
  )
}

export default FlyPage
