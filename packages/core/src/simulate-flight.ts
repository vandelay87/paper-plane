import { airframe, type Airframe } from './airframe.js'
import { atan2, cos, PI, sin, sqrt } from './deterministic-math.js'
import type {
  Conditions,
  Design,
  Flight,
  FlightSample,
  Throw,
} from './types.js'
import { SHOULDER_HEIGHT, THROW_RANGES } from './validate-throw.js'

/** v1's only conditions: no wind, launched from the hill-top. */
export const CALM_CONDITIONS: Conditions = { wind: 0, launchHeight: 8 }

// The constants are tuned for how the game feels, not for real-world
// magnitudes; the relationships between them stay physically correct.

const toRadians = (degrees: number): number => (degrees * PI) / 180

const STEP_RATE = 120
const SAMPLE_RATE = 30
const STEPS_PER_SAMPLE = STEP_RATE / SAMPLE_RATE
const DT = 1 / STEP_RATE
/** Flights are cut off here, so a plane that never lands still ends. */
const MAX_STEPS = 120 * STEP_RATE

const GRAVITY = 9.81
/** Air density, kg/m³, lowered so paper flies at a watchable speed. */
const AIR_DENSITY = 0.2
/** Throw speed at 100% power from the shoulder, m/s. */
const MAX_THROW_SPEED = 12
const [LOWEST_RELEASE, HIGHEST_RELEASE] = THROW_RANGES.releaseHeight
/** The share of the throw speed lost at the edges of the reach. */
const REACH_SPEED_LOSS = 0.3

/**
 * The share of the throw speed a release height keeps: all of it at the
 * shoulder, falling off smoothly by REACH_SPEED_LOSS at either end of the
 * reach.
 */
const reachFactor = (releaseHeight: number): number => {
  const offset =
    releaseHeight < SHOULDER_HEIGHT
      ? (SHOULDER_HEIGHT - releaseHeight) / (SHOULDER_HEIGHT - LOWEST_RELEASE)
      : (releaseHeight - SHOULDER_HEIGHT) / (HIGHEST_RELEASE - SHOULDER_HEIGHT)
  return 1 - REACH_SPEED_LOSS * offset * offset
}

/** Stall angle of a very high aspect ratio wing. */
const BASE_STALL_ANGLE = toRadians(10)
/** Extra stall angle per unit of 1 / aspect ratio: stubby wings stall late. */
const LOW_ASPECT_STALL_ANGLE = toRadians(12)
/** Fraction of the peak lift left just past the stall. */
const POST_STALL_LIFT = 0.55
const BASE_DRAG = 0.03
/** Drag of the wing broadside on to the air. */
const BROADSIDE_DRAG = 1.2
/** Nose-up pitching moment coefficient per degree of up-elevator. */
const ELEVATOR_MOMENT_PER_DEGREE = 0.004
/** Scales the wing's resistance to pitching through the air. */
const PITCH_DAMPING = 3
/** Pitch damping, N·m·s, that holds even when the plane is still. */
const STILL_AIR_DAMPING = 2e-7

/** Wraps an angle into (-π, π]. */
const wrap = (angle: number): number => {
  const turns = Math.round(angle / (2 * PI))
  return angle - turns * 2 * PI
}

type Aerodynamics = {
  liftSlope: number
  stallAngle: number
  stallLift: number
  inducedDragFactor: number
  meanChord: number
}

const aerodynamicsOf = (plane: Airframe): Aerodynamics => {
  const { aspectRatio } = plane
  const liftSlope =
    ((2 * PI * aspectRatio) / (aspectRatio + 2)) * cos(plane.sweep)
  const stallAngle = BASE_STALL_ANGLE + LOW_ASPECT_STALL_ANGLE / aspectRatio
  return {
    liftSlope,
    stallAngle,
    stallLift: liftSlope * stallAngle,
    inducedDragFactor: 1 / (PI * plane.efficiency * aspectRatio),
    meanChord: plane.area / plane.span,
  }
}

const liftCoefficient = (aero: Aerodynamics, alpha: number): number => {
  if (alpha <= aero.stallAngle && alpha >= -aero.stallAngle) {
    return aero.liftSlope * alpha
  }
  // Past the stall the lift collapses, then fades like a flat plate's.
  return (
    (POST_STALL_LIFT * aero.stallLift * sin(2 * alpha)) /
    sin(2 * aero.stallAngle)
  )
}

/**
 * Simulates a design thrown from the hill-top, released at the throw's
 * release height above it, until it touches the ground.
 * The flight's distance is how far downrange it lands, and never negative.
 */
export const simulateFlight = (
  design: Design,
  thrown: Throw,
  conditions: Conditions
): Flight => {
  const plane = airframe(design)
  const aero = aerodynamicsOf(plane)
  const halfDensity = 0.5 * AIR_DENSITY
  const pressure = halfDensity * plane.area
  const elevatorMoment = ELEVATOR_MOMENT_PER_DEGREE * design.elevatorBend

  const angle = toRadians(thrown.angle)
  const speed =
    (thrown.power / 100) * MAX_THROW_SPEED * reachFactor(thrown.releaseHeight)
  let x = 0
  let y = conditions.launchHeight + thrown.releaseHeight / 100
  let vx = speed * cos(angle)
  let vy = speed * sin(angle)
  let pitch = angle
  let pitchRate = 0
  const path: FlightSample[] = [{ t: 0, x, y, pitch }]

  for (let step = 1; step <= MAX_STEPS; step++) {
    const airX = vx - conditions.wind
    const airY = vy
    const airSpeed = sqrt(airX * airX + airY * airY)
    const alpha = wrap(pitch - atan2(airY, airX))
    const liftCoeff = liftCoefficient(aero, alpha)
    const sinAlpha = sin(alpha)
    const dragCoeff =
      BASE_DRAG +
      liftCoeff * liftCoeff * aero.inducedDragFactor +
      BROADSIDE_DRAG * sinAlpha * sinAlpha
    const normalCoeff = liftCoeff * cos(alpha) + dragCoeff * sinAlpha

    // Lift is perpendicular to the air-relative velocity, drag opposes it.
    const forceScale = pressure * airSpeed
    const forceX = forceScale * (-liftCoeff * airY - dragCoeff * airX)
    const forceY =
      forceScale * (liftCoeff * airX - dragCoeff * airY) - plane.mass * GRAVITY

    const dynamicPressure = pressure * airSpeed * airSpeed
    const moment =
      dynamicPressure *
        (elevatorMoment * aero.meanChord - plane.staticMargin * normalCoeff) -
      (PITCH_DAMPING *
        halfDensity *
        aero.liftSlope *
        plane.dampingMoment *
        airSpeed +
        STILL_AIR_DAMPING) *
        pitchRate

    // Semi-implicit Euler: velocities first, then positions from them.
    vx += (forceX / plane.mass) * DT
    vy += (forceY / plane.mass) * DT
    pitchRate += (moment / plane.inertia) * DT
    const nextX = x + vx * DT
    const nextY = y + vy * DT
    const nextPitch = pitch + pitchRate * DT

    if (nextY <= 0) {
      const fraction = y / (y - nextY)
      const touchdownX = x + (nextX - x) * fraction
      path.push({
        t: (step - 1 + fraction) / STEP_RATE,
        x: touchdownX,
        y: 0,
        pitch: pitch + (nextPitch - pitch) * fraction,
      })
      return { distance: Math.max(touchdownX, 0), path }
    }
    x = nextX
    y = nextY
    pitch = nextPitch
    if (step % STEPS_PER_SAMPLE === 0) {
      path.push({ t: step / STEP_RATE, x, y, pitch })
    }
  }
  return { distance: Math.max(x, 0), path }
}
