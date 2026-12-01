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

  it.each([
    {
      shape: 'its silhouette',
      silhouette: {
        wing: [
          { x: 0, y: 40 },
          { x: 50, y: 60 },
          { x: 100, y: 100 },
          { x: 100, y: 120 },
          { x: 50, y: 180 },
          { x: 0, y: 200 },
        ],
      },
    },
    {
      shape: 'the dart, when its silhouette is too thin to draw',
      silhouette: {
        wing: [
          { x: 0, y: 40 },
          { x: 50, y: 40 },
        ],
      },
    },
  ])(
    'draws a replay with the plane as $shape, through to touchdown',
    ({ silhouette }) => {
      // A canvas with size and a 2D context that accepts every call, so the
      // frames are drawn rather than skipped.
      const calls = new Set<string>()
      const context = new Proxy({} as CanvasRenderingContext2D, {
        get:
          (_, name) =>
          (...args: unknown[]) => {
            calls.add(String(name))
            return args
          },
        set: () => true,
      })
      const drawable = document.createElement('canvas')
      drawable.getContext = (() =>
        context) as unknown as typeof drawable.getContext
      drawable.getBoundingClientRect = () => new DOMRect(0, 0, 400, 300)
      document.body.append(drawable)
      const drawing = new FlightRenderer(drawable)
      const flight = simulateFlight(
        DEFAULT_DESIGN,
        { angle: 10, power: 50, releaseHeight: 140 },
        CALM_CONDITIONS
      )
      const onEnd = vi.fn()

      drawing.play(flight, onEnd, silhouette)
      vi.advanceTimersByTime(15_000)

      expect(onEnd).toHaveBeenCalledOnce()
      expect(calls).toContain('fill')
      drawing.destroy()
      drawable.remove()
    }
  )
})
