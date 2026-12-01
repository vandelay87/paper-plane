import { useCallback, useEffect, useRef, useState } from 'react'
import {
  fetchStanding,
  renamePlayer,
  submitAttempt,
  type LeaderboardFailure,
  type Standing,
} from './leaderboard-api'
import {
  loadDisplayName,
  saveDisplayName,
  type PersonalBest,
} from './local-store'

/**
 * A notice about the leaderboard. None of them stop play: the personal best
 * is always kept on the device whatever the leaderboard says.
 */
export type LeaderboardNotice = 'unavailable' | 'rate-limited' | 'reload'

/** Why the player is being asked for a name, if they are. */
export type Naming = 'first' | 'rename' | null

const noticeFor = (failure: LeaderboardFailure): LeaderboardNotice =>
  failure.kind === 'version-mismatch'
    ? 'reload'
    : failure.kind === 'rate-limited'
      ? 'rate-limited'
      : 'unavailable'

/**
 * The player's side of the leaderboard: submitting each new personal best,
 * the display name it goes up under, and where it ranks.
 */
export const useLeaderboard = (playerId: string) => {
  const [displayName, setDisplayName] = useState(loadDisplayName)
  const [standing, setStanding] = useState<Standing | null>(null)
  const [naming, setNaming] = useState<Naming>(null)
  const [nameError, setNameError] = useState<string | null>(null)
  const [notice, setNotice] = useState<LeaderboardNotice | null>(null)
  // The personal best still to reach the leaderboard, if any.
  const pendingRef = useRef<PersonalBest | null>(null)
  // Answers can arrive out of order; only the latest request's counts.
  const latestRef = useRef(0)

  const send = useCallback(
    async (best: PersonalBest, name: string) => {
      const request = ++latestRef.current
      const result = await submitAttempt({
        playerId,
        displayName: name,
        design: best.design,
        throw: best.throw,
      })
      if (request !== latestRef.current) return
      if (result.ok) {
        if (pendingRef.current === best) pendingRef.current = null
        setNotice(null)
        const { distance, newBest, rank } = result.value
        if (newBest) {
          setStanding({ distance, rank })
          return
        }
        // The leaderboard already held a longer flight: show that one.
        const held = await fetchStanding(playerId)
        if (request === latestRef.current && held.ok) setStanding(held.value)
        return
      }
      const { failure } = result
      if (failure.kind === 'invalid-name') {
        saveDisplayName(null)
        setDisplayName(null)
        setNameError(failure.message)
        setNaming('first')
        return
      }
      setNotice(noticeFor(failure))
    },
    [playerId]
  )

  // A returning player's rank, if they have ever reached the leaderboard.
  useEffect(() => {
    if (loadDisplayName() === null) return
    const request = ++latestRef.current
    void fetchStanding(playerId).then((result) => {
      if (request === latestRef.current && result.ok) setStanding(result.value)
    })
  }, [playerId])

  /** Puts a new personal best on the leaderboard, asking for a name first. */
  const submitBest = useCallback(
    (best: PersonalBest) => {
      pendingRef.current = best
      if (displayName === null) {
        setNaming('first')
        return
      }
      void send(best, displayName)
    },
    [displayName, send]
  )

  /** Takes the name the player typed, for a first submission or a rename. */
  const chooseName = useCallback(
    async (typed: string) => {
      const name = typed.trim()
      setNameError(null)
      if (naming === 'first') {
        saveDisplayName(name)
        setDisplayName(name)
        setNaming(null)
        if (pendingRef.current !== null) await send(pendingRef.current, name)
        return
      }
      const result = await renamePlayer(playerId, name)
      if (!result.ok && result.failure.kind === 'invalid-name') {
        setNameError(result.failure.message)
        return
      }
      if (!result.ok && result.failure.kind === 'version-mismatch') {
        setNotice('reload')
        return
      }
      if (!result.ok && result.failure.kind !== 'no-entry') {
        setNameError(
          result.failure.kind === 'rate-limited'
            ? 'Too many changes. Try again in a minute.'
            : 'The leaderboard can’t be reached. Try again later.'
        )
        return
      }
      // With no entry yet, the new name goes up with the next submission.
      saveDisplayName(name)
      setDisplayName(name)
      setNaming(null)
    },
    [naming, playerId, send]
  )

  const startRename = useCallback(() => {
    setNameError(null)
    setNaming('rename')
  }, [])

  const cancelNaming = useCallback(() => {
    setNameError(null)
    setNaming(null)
  }, [])

  /** Tries the personal best that did not reach the leaderboard again. */
  const retry = useCallback(() => {
    const pending = pendingRef.current
    if (pending !== null && displayName !== null)
      void send(pending, displayName)
  }, [displayName, send])

  return {
    displayName,
    standing,
    naming,
    nameError,
    notice,
    submitBest,
    chooseName,
    startRename,
    cancelNaming,
    retry,
  }
}

export type Leaderboard = ReturnType<typeof useLeaderboard>
