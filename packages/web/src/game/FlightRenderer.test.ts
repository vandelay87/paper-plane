import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CALM_CONDITIONS, simulateFlight } from '@akli-dev/paper-plane'
import { DEFAULT_DESIGN } from './default-design'
import { FlightRenderer } from './FlightRenderer'

// The renderer only draws what it is given, so it is smoke-tested: it mounts
// on a canvas, plays a flight through and tears down cleanly.
describe('FlightRenderer', () => {
  let canvas: HTMLCanvasElement
  let renderer: FlightRenderer

  beforeEach(() => {
    vi.useFakeTimers({
      toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'],
    })
    canvas = document.createElement('canvas')
    document.body.append(canvas)
    renderer = new FlightRenderer(canvas)
  })

  afterEach(() => {
    renderer.destroy()
    canvas.remove()
    vi.useRealTimers()
  })

  it('mounts on a canvas and plays a flight to touchdown', () => {
    const flight = simulateFlight(
      DEFAULT_DESIGN,
      { angle: 10, power: 50, releaseHeight: 140 },
      CALM_CONDITIONS
    )
    const onEnd = vi.fn()

    renderer.aim(10, 140)
    renderer.play(flight, onEnd)
    vi.advanceTimersByTime(15_000)

    expect(onEnd).toHaveBeenCalledOnce()
  })

  it('draws a throw winding up and returns to aiming', () => {
    expect(() => {
      renderer.windUp(0.5, null, 140)
      renderer.windUp(1, 25, 200)
      vi.advanceTimersByTime(100)
      renderer.aim(10, 50)
      vi.advanceTimersByTime(100)
    }).not.toThrow()
  })
})
