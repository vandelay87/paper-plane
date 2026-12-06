import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CALM_CONDITIONS, simulateFlight } from '@akli-dev/paper-plane'
import { expectNoA11yViolations, mockSystemTheme, openAt } from '../tests/setup'
import App from './App'
import { DEFAULT_DESIGN } from './game/default-design'

type Answer = { status: number; body?: unknown } | 'offline'

const PLAYER_ID = '11111111-2222-4333-8444-555555555555'

const SILHOUETTE = {
  wing: [
    { x: 0, y: 40 },
    { x: 50, y: 60 },
    { x: 100, y: 100 },
    { x: 100, y: 120 },
    { x: 50, y: 180 },
    { x: 0, y: 200 },
  ],
}

const entryId = (rank: number) =>
  `00000000-0000-4000-8000-${String(rank).padStart(12, '0')}`

/** A public leaderboard entry, as the list endpoint returns it. */
const entry = (rank: number) => ({
  entryId: entryId(rank),
  rank,
  displayName: `Pilot ${rank}`,
  distance: 100 - rank / 2,
  silhouette: SILHOUETTE,
})

/** A real flight, so playback runs the way a server replay would. */
const FLIGHT = simulateFlight(
  DEFAULT_DESIGN,
  { angle: 10, power: 50, releaseHeight: 140 },
  CALM_CONDITIONS
)

/** An entry's replay, as the replay endpoint returns it. */
const replay = (rank: number) => ({
  entryId: entryId(rank),
  displayName: `Pilot ${rank}`,
  distance: FLIGHT.distance,
  silhouette: SILHOUETTE,
  flightPath: FLIGHT.path,
})

/**
 * Stands in for the leaderboard API at the fetch layer: two entries on the
 * board, and each entry's replay answering with the replies queued for it,
 * in order, repeating the last one.
 */
const mockApi = (replays: Record<string, (Answer | Promise<Answer>)[]>) => {
  const replayCalls: string[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: Parameters<typeof fetch>[0]) => {
      const url = new URL(String(input))
      let reply: Answer | Promise<Answer> = {
        status: 404,
        body: { error: 'no-entry' },
      }
      const asked = /^\/paper-plane\/entries\/([^/]+)\/replay$/.exec(
        url.pathname
      )
      if (url.pathname === '/paper-plane/entries') {
        reply = { status: 200, body: { entries: [entry(1), entry(2)] } }
      } else if (asked) {
        const id = decodeURIComponent(asked[1]!)
        replayCalls.push(id)
        const queue = replays[id] ?? []
        reply = (queue.length > 1 ? queue.shift() : queue[0]) ?? reply
      }
      const answer = await reply
      if (answer === 'offline') throw new TypeError('Failed to fetch')
      return new Response(JSON.stringify(answer.body ?? {}), {
        status: answer.status,
        headers: { 'Content-Type': 'application/json' },
      })
    })
  )
  return { replayCalls }
}

/** The loading placeholders on the page (akli-ui's Skeleton). */
const skeletons = (container: Element) =>
  container.querySelectorAll('[class*="_skeleton_"]')

const watchButton = (name: string) =>
  screen.findByRole('button', { name: `Watch ${name}’s replay` })

describe('Replay', () => {
  beforeEach(() => {
    mockSystemTheme(false)
    localStorage.setItem('paper-plane:player-id', PLAYER_ID)
    openAt('/leaderboard')
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('opens an entry’s replay from its row and starts playing it', async () => {
    const api = mockApi({ [entryId(2)]: [{ status: 200, body: replay(2) }] })
    const user = userEvent.setup()
    const { container } = render(<App />)

    await user.click(await watchButton('Pilot 2'))

    const heading = screen.getByRole('heading', { name: 'Pilot 2’s flight' })
    expect(heading).toHaveFocus()
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Replaying Pilot 2’s flight'
    )
    expect(api.replayCalls).toEqual([entryId(2)])
    await expectNoA11yViolations(container)
  })

  it('holds the stage with a placeholder while the replay loads', async () => {
    let answer: (reply: Answer) => void = () => {}
    mockApi({
      [entryId(1)]: [new Promise<Answer>((resolve) => (answer = resolve))],
    })
    const user = userEvent.setup()
    const { container } = render(<App />)

    await user.click(await watchButton('Pilot 1'))

    expect(screen.getByRole('status')).toHaveTextContent('Loading the replay…')
    expect(skeletons(container)).toHaveLength(1)
    await expectNoA11yViolations(container)

    answer({ status: 200, body: replay(1) })
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Replaying Pilot 1’s flight'
    )
    expect(skeletons(container)).toHaveLength(0)
  })

  it('plays the fetched flight path through to touchdown, and again', async () => {
    vi.useFakeTimers({
      toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'],
    })
    const api = mockApi({ [entryId(1)]: [{ status: 200, body: replay(1) }] })
    const user = userEvent.setup()
    const { container } = render(<App />)

    await user.click(await watchButton('Pilot 1'))
    await screen.findByText('Replaying Pilot 1’s flight')
    act(() => vi.advanceTimersByTime(FLIGHT.path.at(-1)!.t * 1000 + 100))

    expect(screen.getByRole('status')).toHaveTextContent(
      `Pilot 1’s flight landed at ${FLIGHT.distance.toFixed(1)} m`
    )
    expect(skeletons(container)).toHaveLength(0)

    // Watching again plays the flight already fetched.
    await user.click(screen.getByRole('button', { name: /watch again/i }))
    expect(screen.getByRole('status')).toHaveTextContent(
      'Replaying Pilot 1’s flight'
    )
    expect(api.replayCalls).toHaveLength(1)
  })

  it('goes back to the leaderboard when dismissed, focus on the entry it came from', async () => {
    mockApi({ [entryId(2)]: [{ status: 200, body: replay(2) }] })
    const user = userEvent.setup()
    render(<App />)

    await user.click(await watchButton('Pilot 2'))
    await user.click(
      screen.getByRole('button', { name: /back to leaderboard/i })
    )

    const board = screen.getByRole('table', { name: /leaderboard/i })
    expect(within(board).getByText('Pilot 1')).toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { name: /pilot 2’s flight/i })
    ).not.toBeInTheDocument()
    expect(await watchButton('Pilot 2')).toHaveFocus()
  })

  it('goes back to the leaderboard from the header’s Leaderboard link', async () => {
    mockApi({ [entryId(2)]: [{ status: 200, body: replay(2) }] })
    const user = userEvent.setup()
    render(<App />)

    await user.click(await watchButton('Pilot 2'))
    await screen.findByText('Replaying Pilot 2’s flight')
    await user.click(screen.getByRole('link', { name: 'Leaderboard' }))

    expect(
      screen.queryByRole('heading', { name: /pilot 2’s flight/i })
    ).not.toBeInTheDocument()
    const board = await screen.findByRole('table', { name: /leaderboard/i })
    expect(within(board).getByText('Pilot 1')).toBeInTheDocument()
  })

  it('says when a replay can’t be fetched, and tries again, leaving Fly playable', async () => {
    const api = mockApi({
      [entryId(1)]: ['offline', { status: 200, body: replay(1) }],
    })
    const user = userEvent.setup()
    const { container } = render(<App />)

    await user.click(await watchButton('Pilot 1'))
    expect(await screen.findByRole('status')).toHaveTextContent(
      /replay can’t be loaded/i
    )
    expect(skeletons(container)).toHaveLength(0)
    await expectNoA11yViolations(container)

    await user.click(screen.getByRole('button', { name: /try again/i }))
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Replaying Pilot 1’s flight'
    )
    expect(api.replayCalls).toEqual([entryId(1), entryId(1)])

    await user.click(screen.getByRole('link', { name: /^fly$/i }))
    expect(
      screen.getByRole('application', { name: /throw/i })
    ).toBeInTheDocument()
  })

  it('treats an unknown entry or a malformed replay as unavailable', async () => {
    mockApi({
      [entryId(1)]: [{ status: 404, body: { error: 'no-entry' } }],
      [entryId(2)]: [{ status: 200, body: { ...replay(2), flightPath: [] } }],
    })
    const user = userEvent.setup()
    render(<App />)

    await user.click(await watchButton('Pilot 1'))
    expect(await screen.findByRole('status')).toHaveTextContent(
      /replay can’t be loaded/i
    )
    await user.click(
      screen.getByRole('button', { name: /back to leaderboard/i })
    )
    await user.click(await watchButton('Pilot 2'))
    expect(await screen.findByRole('status')).toHaveTextContent(
      /replay can’t be loaded/i
    )
  })
})
