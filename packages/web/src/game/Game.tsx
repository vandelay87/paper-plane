import { Button, Typography } from '@akli-dev/ui'
import { useEffect, useRef, useState, type FC, type KeyboardEvent } from 'react'
import {
  CALM_CONDITIONS,
  simulateFlight,
  validateDesign,
} from '@akli-dev/paper-plane'
import { DEFAULT_DESIGN } from './default-design'
import { describeProblems } from './design-problems'
import { FlightRenderer } from './FlightRenderer'
import styles from './Game.module.css'
import { aimBy, DEFAULT_ANGLE, powerAfter, toThrow } from './keyboard-throw'
import {
  ensurePlayerId,
  loadDesign,
  loadPersonalBest,
  saveDesign,
  savePersonalBest,
  type PersonalBest,
} from './local-store'
import WingEditor from './WingEditor'

const RAISE_KEYS = new Set(['ArrowUp', 'ArrowRight'])
const LOWER_KEYS = new Set(['ArrowDown', 'ArrowLeft'])
const isSpace = (event: KeyboardEvent): boolean => event.code === 'Space'

const Game: FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const meterRef = useRef<HTMLDivElement>(null)
  const rendererRef = useRef<FlightRenderer | null>(null)
  const chargeStartRef = useRef<number | null>(null)
  const [design, setDesign] = useState(() => loadDesign() ?? DEFAULT_DESIGN)
  const [angle, setAngle] = useState(DEFAULT_ANGLE)
  const [charging, setCharging] = useState(false)
  const [lastDistance, setLastDistance] = useState<number | null>(null)
  const [best, setBest] = useState(loadPersonalBest)
  const bestRef = useRef(best)
  const inFlightRef = useRef<PersonalBest | null>(null)
  const validation = validateDesign(design)
  const canThrow = validation.valid

  useEffect(() => {
    ensurePlayerId()
  }, [])

  useEffect(() => {
    const renderer = new FlightRenderer(canvasRef.current!)
    rendererRef.current = renderer
    return () => {
      renderer.destroy()
      rendererRef.current = null
    }
  }, [])

  useEffect(() => {
    rendererRef.current?.aim(angle)
  }, [angle])

  useEffect(() => {
    saveDesign(design)
  }, [design])

  // Animate the power meter while Space is held. It is drawn as a bar only:
  // the exact power is never shown.
  useEffect(() => {
    const meter = meterRef.current
    if (!charging || !meter) return
    let frame = requestAnimationFrame(function update() {
      const start = chargeStartRef.current ?? performance.now()
      meter.style.transform = `scaleX(${powerAfter(performance.now() - start) / 100})`
      frame = requestAnimationFrame(update)
    })
    return () => {
      cancelAnimationFrame(frame)
      meter.style.transform = 'scaleX(0)'
    }
  }, [charging])

  const startCharging = () => {
    if (!canThrow) return
    chargeStartRef.current = performance.now()
    setCharging(true)
    // Bring a landed plane back to the hill-top for the next throw.
    rendererRef.current?.aim(angle)
  }

  const cancelCharging = () => {
    chargeStartRef.current = null
    setCharging(false)
  }

  const recordIfBest = (attempt: PersonalBest) => {
    const current = bestRef.current
    if (current === null || attempt.distance > current.distance) {
      savePersonalBest(attempt)
      bestRef.current = attempt
      setBest(attempt)
    }
  }

  const release = () => {
    const start = chargeStartRef.current
    if (start === null) return
    cancelCharging()
    const thrown = toThrow(angle, powerAfter(performance.now() - start))
    const flight = simulateFlight(design, thrown, CALM_CONDITIONS)
    // Throwing again cuts the flight in the air short, but its distance was
    // settled when it left the hand, so it still counts towards the best.
    if (inFlightRef.current) recordIfBest(inFlightRef.current)
    const attempt = { distance: flight.distance, design, throw: thrown }
    inFlightRef.current = attempt
    rendererRef.current?.play(flight, () => {
      inFlightRef.current = null
      setLastDistance(flight.distance)
      recordIfBest(attempt)
    })
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (RAISE_KEYS.has(event.key)) {
      event.preventDefault()
      setAngle((current) => aimBy(current, 1))
    } else if (LOWER_KEYS.has(event.key)) {
      event.preventDefault()
      setAngle((current) => aimBy(current, -1))
    } else if (isSpace(event)) {
      event.preventDefault()
      if (!event.repeat && chargeStartRef.current === null) startCharging()
    }
  }

  const onKeyUp = (event: KeyboardEvent) => {
    if (isSpace(event)) {
      event.preventDefault()
      release()
    }
  }

  return (
    <div className={styles.game}>
      <WingEditor
        design={design}
        problems={validation.valid ? [] : describeProblems(validation.reasons)}
        onChange={setDesign}
      />
      {/* The throw area handles its own keys (arrows aim, Space charges), which
          is what role="application" announces; jsx-a11y does not count that
          role as interactive. */}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions */}
      <div
        className={styles.stage}
        role="application"
        aria-label="Throw area"
        aria-describedby="game-instructions"
        aria-disabled={!canThrow}
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabIndex={0}
        onKeyDown={onKeyDown}
        onKeyUp={onKeyUp}
        onBlur={cancelCharging}
      >
        <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />
      </div>
      <div className={styles.meter} aria-hidden="true">
        <div ref={meterRef} className={styles.meterFill} />
      </div>
      <Typography variant="body" id="game-instructions">
        {canThrow
          ? 'Select the throw area, aim with the arrow keys, then hold Space to wind up and release to throw.'
          : 'Fix your design to throw it.'}
      </Typography>
      <Typography variant="heading2" as="p" role="status">
        {lastDistance === null
          ? 'Throw to see how far your plane flies.'
          : `Last throw: ${lastDistance.toFixed(1)} m`}
      </Typography>
      <div className={styles.best}>
        <Typography variant="body">
          {best === null
            ? 'No personal best yet'
            : `Personal best: ${best.distance.toFixed(1)} m`}
        </Typography>
        <Button
          variant="outline"
          size="sm"
          disabled={best === null}
          onClick={() => best && setDesign(best.design)}
        >
          Load best design
        </Button>
      </div>
    </div>
  )
}

export default Game
