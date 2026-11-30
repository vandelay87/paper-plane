import { Typography } from '@akli-dev/ui'
import type { FC } from 'react'
import Page from './Page'

/** The shared all-time leaderboard; filled in by a later ticket. */
const LeaderboardPage: FC = () => (
  <Page heading="Leaderboard">
    <Typography variant="body">The leaderboard is on its way.</Typography>
  </Page>
)

export default LeaderboardPage
