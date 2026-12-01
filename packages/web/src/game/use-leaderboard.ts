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
export type LeaderboardNotice =
  'unavailable' | 'rate-limited' | 'rejected' | 'reload'

/** Why the player is being asked for a name, if they are. */
export type NamePrompt = 'first' | 'rename' | null

const noticeFor = (failure: LeaderboardFailure): LeaderboardNotice => {
  switch (failure.kind) {
    case 'version-mismatch':
      return 'reload'
    case 'rate-limited':
    case 'rejected':
      return failure.kind
    default:
      return 'unavailable'
  }
}

/** Why a rename did not go through, for the name form. */
const renameErrorFor = (failure: LeaderboardFailure): string => {
  switch (failure.kind) {
    case 'invalid-name':
      return failure.message
    case 'rate-limited':
      return 'Too many changes. Try again in a minute.'
    default:
      return 'The leaderboard can’t be reached. Try again later.'
  }
}

/**
 * The player's side of the leaderboard: submitting each new personal best,
 * the display name it goes up under, and where it ranks.
 */
export const useLeaderboard = (playerId: string) => {
  const [displayName, setDisplayName] = useState(loadDisplayName)
  const [standing, setStanding] = useState<Standing | null>(null)
  const [namePrompt, setNamePrompt] = useState<NamePrompt>(null)
  const [nameError, setNameError] = useState<string | null>(null)
  const [notice, setNotice] = useState<LeaderboardNotice | null>(null)
  // The personal best still to reach the leaderboard, if any.
  const pendingRef = useRef<PersonalBest | null>(null)
  // Answers can arrive out of order; only the latest request's counts.
  const latestRef = useRef(0)
  // Bumped by each rename and by closing the form, so a late answer to a
  // rename the player walked away from changes nothing.
  const renameRef = useRef(0)

  const keepName = useCallback((name: string | null) => {
    saveDisplayName(name)
    setDisplayName(name)
  }, [])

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
        keepName(null)
        setNameError(failure.message)
        setNamePrompt('first')
        return
      }
      setNotice(noticeFor(failure))
    },
    [keepName, playerId]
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
        setNamePrompt('first')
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
      if (name === '') {
        setNameError('Choose a display name.')
        return
      }
      setNameError(null)
      if (namePrompt === 'first') {
        keepName(name)
        setNamePrompt(null)
        if (pendingRef.current !== null) await send(pendingRef.current, name)
        return
      }
      const rename = ++renameRef.current
      const result = await renamePlayer(playerId, name)
      if (rename !== renameRef.current) return
      // With no personal best up yet, the new name goes with the next one.
      if (!result.ok && result.failure.kind !== 'no-personal-best') {
        setNameError(renameErrorFor(result.failure))
        return
      }
      keepName(name)
      setNamePrompt(null)
    },
    [keepName, namePrompt, playerId, send]
  )

  const startRename = useCallback(() => {
    setNameError(null)
    setNamePrompt('rename')
  }, [])

  const closeNamePrompt = useCallback(() => {
    renameRef.current++
    setNameError(null)
    setNamePrompt(null)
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
    namePrompt,
    nameError,
    notice,
    submitBest,
    chooseName,
    startRename,
    closeNamePrompt,
    retry,
  }
}

export type Leaderboard = ReturnType<typeof useLeaderboard>
