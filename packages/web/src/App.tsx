import { Header } from '@akli-dev/ui'
import { useCallback, type FC } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { SIMULATION_VERSION } from '@akli-dev/paper-plane'
import styles from './App.module.css'
import type { PersonalBest } from './game/local-store'
import { useLeaderboard } from './game/use-leaderboard'
import { usePlayer } from './game/use-player'
import FlyPage from './pages/FlyPage'
import HangarPage from './pages/HangarPage'
import LeaderboardPage from './pages/LeaderboardPage'
import { useFocusHeadingOnNavigation } from './pages/use-focus-heading'

const LINKS = [
  { label: 'Fly', to: '/' },
  { label: 'Hangar', to: '/hangar' },
  { label: 'Leaderboard', to: '/leaderboard' },
]

const Pages: FC = () => {
  const { playerId, design, setDesign, best, recordAttempt } = usePlayer()
  const leaderboard = useLeaderboard(playerId)
  const { submitBest } = leaderboard
  const onAttempt = useCallback(
    (attempt: PersonalBest) => {
      if (recordAttempt(attempt)) submitBest(attempt)
    },
    [recordAttempt, submitBest]
  )
  useFocusHeadingOnNavigation()
  return (
    <Routes>
      <Route
        path="/"
        element={
          <FlyPage
            design={design}
            best={best}
            onAttempt={onAttempt}
            leaderboard={leaderboard}
          />
        }
      />
      <Route
        path="/hangar"
        element={
          <HangarPage design={design} best={best} onChange={setDesign} />
        }
      />
      <Route
        path="/leaderboard"
        element={<LeaderboardPage playerId={playerId} />}
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

const App: FC = () => (
  <BrowserRouter>
    <Header brand="Paper Plane" links={LINKS} />
    <main className={styles.main} data-simulation-version={SIMULATION_VERSION}>
      <Pages />
    </main>
  </BrowserRouter>
)

export default App
