import { Header, Typography } from '@akli-dev/ui'
import type { FC } from 'react'
import { BrowserRouter } from 'react-router-dom'
import { SIMULATION_VERSION } from '@akli-dev/paper-plane'
import styles from './App.module.css'

const App: FC = () => (
  <BrowserRouter>
    <Header brand="Paper Plane" />
    <main className={styles.main} data-simulation-version={SIMULATION_VERSION}>
      <Typography variant="heading1">Paper Plane</Typography>
    </main>
  </BrowserRouter>
)

export default App
