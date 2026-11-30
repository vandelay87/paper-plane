import { Link, Typography } from '@akli-dev/ui'
import {
  useEffect,
  useRef,
  useState,
  type FC,
  type KeyboardEvent,
  type PointerEvent,
} from 'react'
import {
  CALM_CONDITIONS,
  simulateFlight,
  type Design,
  type Throw,
} from '@akli-dev/paper-plane'
import { flickPreview, flickToThrow, type PointerSample } from './flick-throw'
import { FlightRenderer } from './FlightRenderer'
import styles from './Game.module.css'
import { aimBy, DEFAULT_ANGLE, powerAfter } from './keyboard-throw'
import type { PersonalBest } from './local-store'
import { toThrow } from './throw-steps'

const RAISE_KEYS = new Set(['ArrowUp', 'ArrowRight'])
const LOWER_KEYS = new Set(['ArrowDown', 'ArrowLeft'])
const isSpace = (event: KeyboardEvent): boolean => event.code === 'Space'

type Gesture = { pointerId: number; samples: PointerSample[] }

/**
 * A pointer event's position on the throw area, at the time it happened.
 * Takes the native event: React's own timeStamp is not the event's.
 */
const toSample = (
  event: globalThis.PointerEvent,
  area: DOMRect
): PointerSample => ({
  x: event.clientX - area.left,
  y: event.clientY - area.top,
  t: event.timeStamp,
})

type Props = {
  /** The plane to throw; it must be one that can fly. */
  design: Design
  /**
   * Called with each throw once its distance is settled: when it lands, or
   * when it is cut short by throwing again or by leaving the page.
   */
  onAttempt: (attempt: PersonalBest) => void
}

/**
 * The hill-top: aim and throw the plane, by pointer or keyboard, and watch
 * it fly. Shows the last throw.
 */
const Game: FC<Props> = ({ design, onAttempt }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const meterRef = useRef<HTMLDivElement>(null)
  const rendererRef = useRef<FlightRenderer | null>(null)
  const chargeStartRef = useRef<number | null>(null)
  const gestureRef = useRef<Gesture | null>(null)
  const [angle, setAngle] = useState(DEFAULT_ANGLE)
  const [charging, setCharging] = useState(false)
  const [lastDistance, setLastDistance] = useState<number | null>(null)
  const inFlightRef = useRef<PersonalBest | null>(null)

  useEffect(() => {
    const renderer = new FlightRenderer(canvasRef.current!)
    rendererRef.current = renderer
    return () => {
      renderer.destroy()
      rendererRef.current = null
    }
  }, [])

  // A flight cut short by leaving the page was settled when it left the
  // hand, so it still counts.
  useEffect(
    () => () => {
      if (inFlightRef.current) onAttempt(inFlightRef.current)
    },
    [onAttempt]
  )

  useEffect(() => {
    rendererRef.current?.aim(angle)
  }, [angle])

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
    chargeStartRef.current = performance.now()
    setCharging(true)
    // Bring a landed plane back to the hill-top for the next throw.
    rendererRef.current?.aim(angle)
  }

  const cancelCharging = () => {
    chargeStartRef.current = null
    setCharging(false)
  }

  const throwPlane = (thrown: Throw) => {
    const flight = simulateFlight(design, thrown, CALM_CONDITIONS)
    // Throwing again cuts the flight in the air short, but its distance was
    // settled when it left the hand, so it still counts towards the best.
    if (inFlightRef.current) onAttempt(inFlightRef.current)
    const attempt = { distance: flight.distance, design, throw: thrown }
    inFlightRef.current = attempt
    rendererRef.current?.play(flight, () => {
      inFlightRef.current = null
      setLastDistance(flight.distance)
      onAttempt(attempt)
    })
  }

  const release = () => {
    const start = chargeStartRef.current
    if (start === null) return
    cancelCharging()
    throwPlane(toThrow(angle, powerAfter(performance.now() - start)))
  }

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!event.isPrimary || event.button !== 0) return
    if (gestureRef.current || chargeStartRef.current !== null) return
    const stage = event.currentTarget
    // Keep receiving the gesture even if the pointer leaves the throw area.
    stage.setPointerCapture(event.pointerId)
    const area = stage.getBoundingClientRect()
    gestureRef.current = {
      pointerId: event.pointerId,
      samples: [toSample(event.nativeEvent, area)],
    }
    rendererRef.current?.windUp(0, null)
  }

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const gesture = gestureRef.current
    if (!gesture || event.pointerId !== gesture.pointerId) return
    const area = event.currentTarget.getBoundingClientRect()
    // Coalesced events are every position the pointer reported since the
    // last frame, so the flick is measured from all of them.
    const coalesced = event.nativeEvent.getCoalescedEvents?.() ?? []
    for (const reported of coalesced.length > 0
      ? coalesced
      : [event.nativeEvent]) {
      gesture.samples.push(toSample(reported, area))
    }
    const { pull, angle: heading } = flickPreview(gesture.samples)
    rendererRef.current?.windUp(pull, heading)
  }

  const endGesture = () => {
    gestureRef.current = null
    rendererRef.current?.aim(angle)
  }

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const gesture = gestureRef.current
    if (!gesture || event.pointerId !== gesture.pointerId) return
    const last = gesture.samples[gesture.samples.length - 1]
    const area = event.currentTarget.getBoundingClientRect()
    const releasedAt = toSample(event.nativeEvent, area)
    if (releasedAt.t > last.t) gesture.samples.push(releasedAt)
    const thrown = flickToThrow(gesture.samples)
    endGesture()
    if (thrown) throwPlane(thrown)
  }

  const onPointerCancel = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerId === gestureRef.current?.pointerId) endGesture()
  }

  const onKeyDown = (event: KeyboardEvent) => {
    // One throw at a time: keys wait while a pointer gesture is under way.
    if (gestureRef.current) {
      if (
        RAISE_KEYS.has(event.key) ||
        LOWER_KEYS.has(event.key) ||
        isSpace(event)
      ) {
        event.preventDefault()
      }
      return
    }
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
      {/* The throw area handles its own keys (arrows aim, Space charges), which
          is what role="application" announces; jsx-a11y does not count that
          role as interactive. */}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions */}
      <div
        className={styles.stage}
        role="application"
        aria-label="Throw area"
        aria-describedby="game-instructions"
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabIndex={0}
        onKeyDown={onKeyDown}
        onKeyUp={onKeyUp}
        onBlur={cancelCharging}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
      >
        <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />
      </div>
      <div className={styles.meter} aria-hidden="true">
        <div ref={meterRef} className={styles.meterFill} />
      </div>
      <Typography variant="body" id="game-instructions">
        Press on the throw area, pull back, then flick forward and let go. Or
        select it, aim with the arrow keys, then hold Space to wind up and
        release to throw.
      </Typography>
      <div className={styles.result}>
        <Typography variant="heading2" as="p" role="status">
          {lastDistance === null
            ? 'Throw to see how far your plane flies.'
            : `Last throw: ${lastDistance.toFixed(1)} m`}
        </Typography>
        {lastDistance !== null && (
          <Link to="/hangar" tone="muted" underline>
            Tweak your plane?
          </Link>
        )}
      </div>
    </div>
  )
}

export default Game
