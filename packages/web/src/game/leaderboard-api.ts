import {
  SIMULATION_VERSION,
  type Design,
  type FlightSample,
  type Silhouette,
  type Throw,
} from '@akli-dev/paper-plane'
import { isRecord } from './local-store'

// The leaderboard API at api.akli.dev/paper-plane. The server flies every
// submission itself, so the client never sends a distance. Every call
// resolves, never rejects: a failure is a value the game shows and plays on.

const API_URL: string =
  (import.meta.env.VITE_API_URL as string | undefined) ?? 'https://api.akli.dev'

/** Why a leaderboard call did not succeed. */
export type LeaderboardFailure =
  /** The server runs a different simulation version: the page is stale. */
  | { kind: 'version-mismatch' }
  /** The display name broke a rule; the message says which. */
  | { kind: 'invalid-name'; message: string }
  /** The page asked for no longer exists: start again from the top. */
  | { kind: 'invalid-cursor' }
  /** The player has no personal best on the leaderboard yet. */
  | { kind: 'no-personal-best' }
  /** Too many requests: try again in a while. */
  | { kind: 'rate-limited' }
  /** The server refused the request itself; sending it again won't help. */
  | { kind: 'rejected' }
  /** Offline, a server error, or an answer the game did not expect. */
  | { kind: 'unavailable' }

export type LeaderboardResult<T> =
  { ok: true; value: T } | { ok: false; failure: LeaderboardFailure }

/** Where a player's personal best sits: its rank and distance. */
export type Standing = { rank: number; distance: number }

const failureFrom = (status: number, body: unknown): LeaderboardFailure => {
  const error = isRecord(body) ? body.error : undefined
  if (error === 'version-mismatch') return { kind: 'version-mismatch' }
  if (error === 'invalid-name' && isRecord(body)) {
    return {
      kind: 'invalid-name',
      message:
        typeof body.message === 'string'
          ? body.message
          : 'That name cannot be used.',
    }
  }
  if (error === 'invalid-cursor') return { kind: 'invalid-cursor' }
  if (status === 404 && error === 'no-entry')
    return { kind: 'no-personal-best' }
  if (status === 429) return { kind: 'rate-limited' }
  if (status >= 400 && status < 500) return { kind: 'rejected' }
  return { kind: 'unavailable' }
}

const request = async (
  method: 'GET' | 'POST' | 'PUT',
  path: string,
  body?: unknown
): Promise<LeaderboardResult<Record<string, unknown>>> => {
  let response: Response
  try {
    response = await fetch(`${API_URL}/paper-plane${path}`, {
      method,
      headers:
        body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    return { ok: false, failure: { kind: 'unavailable' } }
  }
  let parsed: unknown
  try {
    parsed = await response.json()
  } catch {
    parsed = undefined
  }
  if (!response.ok) {
    return { ok: false, failure: failureFrom(response.status, parsed) }
  }
  return isRecord(parsed)
    ? { ok: true, value: parsed }
    : { ok: false, failure: { kind: 'unavailable' } }
}

const isCount = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= 1

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value)

const isDistance = isFiniteNumber

/** One player's personal best as the leaderboard shows it to anyone. */
export type Entry = {
  entryId: string
  rank: number
  displayName: string
  distance: number
  silhouette: Silhouette
}

const isSilhouette = (value: unknown): value is Silhouette =>
  isRecord(value) &&
  Array.isArray(value.wing) &&
  value.wing.every(
    (point) =>
      isRecord(point) &&
      typeof point.x === 'number' &&
      typeof point.y === 'number'
  )

const isEntry = (value: unknown): value is Entry =>
  isRecord(value) &&
  typeof value.entryId === 'string' &&
  isCount(value.rank) &&
  typeof value.displayName === 'string' &&
  isDistance(value.distance) &&
  isSilhouette(value.silhouette)

const entryFrom = (value: unknown): Entry | null => {
  if (!isEntry(value)) return null
  const { entryId, rank, displayName, distance, silhouette } = value
  return { entryId, rank, displayName, distance, silhouette }
}

type Submission = {
  playerId: string
  displayName: string
  design: Design
  throw: Throw
}

/** What the server made of a submission. */
export type SubmissionResult = {
  /** The submitted attempt's distance, as the server flew it. */
  distance: number
  /** Whether it beat the personal best the leaderboard already held. */
  newBest: boolean
  /** The player's rank after the submission. */
  rank: number
}

/** Submits an attempt that beat the player's personal best. */
export const submitAttempt = async (
  submission: Submission
): Promise<LeaderboardResult<SubmissionResult>> => {
  const result = await request('POST', '/submissions', {
    ...submission,
    simulationVersion: SIMULATION_VERSION,
  })
  if (!result.ok) return result
  const { distance, newBest, rank } = result.value
  if (!isDistance(distance) || typeof newBest !== 'boolean' || !isCount(rank)) {
    return { ok: false, failure: { kind: 'unavailable' } }
  }
  return { ok: true, value: { distance, newBest, rank } }
}

/** Changes the name shown beside the player's personal best. */
export const renamePlayer = async (
  playerId: string,
  displayName: string
): Promise<LeaderboardResult<null>> => {
  const result = await request(
    'PUT',
    `/players/${encodeURIComponent(playerId)}/name`,
    { displayName }
  )
  return result.ok ? { ok: true, value: null } : result
}

/** The player's personal best's distance and rank on the leaderboard. */
export const fetchStanding = async (
  playerId: string
): Promise<LeaderboardResult<Standing>> => {
  const result = await request(
    'GET',
    `/players/${encodeURIComponent(playerId)}`
  )
  if (!result.ok) return result
  const { distance, rank } = result.value
  if (!isDistance(distance) || !isCount(rank)) {
    return { ok: false, failure: { kind: 'unavailable' } }
  }
  return { ok: true, value: { distance, rank } }
}

/** A page of the leaderboard, best first. */
export type EntriesPage = {
  entries: Entry[]
  /** Where the next page starts, or null on the last page. */
  nextCursor: string | null
}

/** The leaderboard's top page, or the page that `cursor` names. */
export const fetchEntries = async (
  cursor?: string
): Promise<LeaderboardResult<EntriesPage>> => {
  const query =
    cursor === undefined ? '' : `?cursor=${encodeURIComponent(cursor)}`
  const result = await request('GET', `/entries${query}`)
  if (!result.ok) return result
  const { entries, nextCursor } = result.value
  const parsed = Array.isArray(entries) ? entries.map(entryFrom) : [null]
  if (
    parsed.some((e) => e === null) ||
    (nextCursor !== undefined && typeof nextCursor !== 'string')
  ) {
    return { ok: false, failure: { kind: 'unavailable' } }
  }
  return {
    ok: true,
    value: {
      entries: parsed as Entry[],
      nextCursor: typeof nextCursor === 'string' ? nextCursor : null,
    },
  }
}

/** The player's own entry and rank, for finding them on the board. */
export const fetchPlayerEntry = async (
  playerId: string
): Promise<LeaderboardResult<Entry>> => {
  const result = await request(
    'GET',
    `/players/${encodeURIComponent(playerId)}`
  )
  if (!result.ok) return result
  const found = entryFrom(result.value)
  return found === null
    ? { ok: false, failure: { kind: 'unavailable' } }
    : { ok: true, value: found }
}

/** An entry's flight, to watch: never the design or throw that flew it. */
export type Replay = {
  displayName: string
  distance: number
  silhouette: Silhouette
  flightPath: FlightSample[]
}

const isFlightSample = (value: unknown): value is FlightSample =>
  isRecord(value) &&
  isFiniteNumber(value.t) &&
  isFiniteNumber(value.x) &&
  isFiniteNumber(value.y) &&
  isFiniteNumber(value.pitch)

/** The flight path and silhouette of the entry that `entryId` names. */
export const fetchReplay = async (
  entryId: string
): Promise<LeaderboardResult<Replay>> => {
  const result = await request(
    'GET',
    `/entries/${encodeURIComponent(entryId)}/replay`
  )
  if (!result.ok) return result
  const { displayName, distance, silhouette, flightPath } = result.value
  if (
    typeof displayName !== 'string' ||
    !isDistance(distance) ||
    !isSilhouette(silhouette) ||
    !Array.isArray(flightPath) ||
    flightPath.length === 0 ||
    !flightPath.every(isFlightSample)
  ) {
    return { ok: false, failure: { kind: 'unavailable' } }
  }
  return {
    ok: true,
    value: { displayName, distance, silhouette, flightPath },
  }
}
