import { useCallback, useEffect, useRef, useState } from "react";

import {
  fetchStanding,
  renamePlayer,
  submitAttempt,
  type LeaderboardFailure,
  type LeaderboardResult,
  type Standing,
  type SubmissionResult,
} from "./leaderboard-api";
import {
  loadDisplayName,
  loadUnsubmittedBest,
  recordSubmission,
  saveDisplayName,
  type PersonalBest,
} from "./local-store";

/**
 * A notice about the leaderboard. None of them stop play: the personal best
 * is always kept on the device whatever the leaderboard says.
 */
export type LeaderboardNotice = "unavailable" | "rate-limited" | "rejected" | "reload";

const noticeFor = (failure: LeaderboardFailure): LeaderboardNotice => {
  switch (failure.kind) {
    case "version-mismatch":
      return "reload";
    case "rate-limited":
    case "rejected":
      return failure.kind;
    default:
      return "unavailable";
  }
};

/** Why a rename did not go through, for the name form. */
const renameErrorFor = (failure: LeaderboardFailure): string => {
  switch (failure.kind) {
    case "invalid-name":
      return failure.message;
    case "rate-limited":
      return "Too many changes. Try again in a minute.";
    default:
      return "The leaderboard can’t be reached. Try again later.";
  }
};

/**
 * The player's side of the leaderboard: submitting each new personal best,
 * the display name it goes up under, and where it ranks.
 */
export const useLeaderboard = (playerId: string) => {
  // An unsubmitted personal best left by an earlier visit is submitted on
  // load, or as soon as the player chooses a name if they have none.
  const [stored] = useState(() => ({
    displayName: loadDisplayName(),
    unsubmittedBest: loadUnsubmittedBest(),
  }));
  const [displayName, setDisplayName] = useState(stored.displayName);
  const [standing, setStanding] = useState<Standing | null>(null);
  // Whether a named player is changing their name.
  const [renaming, setRenaming] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);
  const [notice, setNotice] = useState<LeaderboardNotice | null>(null);
  // The personal best still to reach the leaderboard, if any.
  const pendingRef = useRef<PersonalBest | null>(stored.unsubmittedBest);
  // Answers can arrive out of order; only the latest request's counts.
  const latestRef = useRef(0);
  // Bumped by each rename and by cancelling one, so a late answer to a
  // rename the player walked away from changes nothing.
  const renameRef = useRef(0);

  const keepName = useCallback((name: string | null) => {
    saveDisplayName(name);
    setDisplayName(name);
  }, []);

  /** Takes the leaderboard's answer to a submission of this best. */
  const takeAnswer = useCallback(
    async (best: PersonalBest, request: number, result: LeaderboardResult<SubmissionResult>) => {
      // However it went, a submission the leaderboard took or refused for
      // good is settled, even if a later request has overtaken it.
      if (result.ok) recordSubmission(best, "submitted");
      else if (result.failure.kind === "rejected") recordSubmission(best, "refused");
      if (request !== latestRef.current) return;
      if (result.ok) {
        if (pendingRef.current === best) pendingRef.current = null;
        setNotice(null);
        const { distance, newBest, rank } = result.value;
        if (newBest) {
          setStanding({ distance, rank });
          return;
        }
        // The leaderboard already held a longer flight: show that one.
        const held = await fetchStanding(playerId);
        if (request === latestRef.current && held.ok) setStanding(held.value);
        return;
      }
      const { failure } = result;
      if (failure.kind === "invalid-name") {
        // Back to joining: the player must choose another name, and a rename
        // still on its way must not bring the rejected one back.
        renameRef.current++;
        keepName(null);
        setRenaming(false);
        setNameError(failure.message);
        return;
      }
      setNotice(noticeFor(failure));
    },
    [keepName, playerId],
  );

  // State changes only once the answer arrives, never as the request goes,
  // so this is safe to start from an effect.
  const send = useCallback(
    (best: PersonalBest, name: string): Promise<boolean> => {
      const request = ++latestRef.current;
      return submitAttempt({
        playerId,
        displayName: name,
        design: best.design,
        throw: best.throw,
      }).then(async (result) => {
        await takeAnswer(best, request, result);
        return result.ok;
      });
    },
    [playerId, takeAnswer],
  );

  // A returning player's rank, if they have ever reached the leaderboard.
  const loadStanding = useCallback(() => {
    const request = ++latestRef.current;
    void fetchStanding(playerId).then((result) => {
      if (request === latestRef.current && result.ok) setStanding(result.value);
    });
  }, [playerId]);

  // On load, submit the personal best still waiting, which brings back its
  // rank; if it cannot go up, show the rank the leaderboard already holds.
  // Run once even when effects run twice (StrictMode), so nothing is sent
  // twice.
  const loadedRef = useRef(false);
  useEffect(() => {
    if (loadedRef.current) return;
    loadedRef.current = true;
    const { displayName: name, unsubmittedBest } = stored;
    if (name === null) return;
    if (unsubmittedBest === null) {
      loadStanding();
      return;
    }
    const sent = send(unsubmittedBest, name);
    // send has just taken the latest request number.
    const request = latestRef.current;
    void sent.then((reached) => {
      // Unless a newer request has taken over meanwhile.
      if (!reached && request === latestRef.current) loadStanding();
    });
  }, [loadStanding, send, stored]);

  /**
   * Puts a new personal best on the leaderboard, or keeps it until the
   * player chooses a name.
   */
  const submitBest = useCallback(
    (best: PersonalBest) => {
      pendingRef.current = best;
      if (displayName !== null) void send(best, displayName);
    },
    [displayName, send],
  );

  /**
   * Takes the name the player typed: joining the leaderboard, which submits
   * any personal best waiting for a name, or a rename.
   */
  const chooseName = useCallback(
    async (typed: string) => {
      const name = typed.trim();
      if (name === "") {
        setNameError("Choose a display name.");
        return;
      }
      setNameError(null);
      if (displayName === null) {
        keepName(name);
        if (pendingRef.current !== null) await send(pendingRef.current, name);
        return;
      }
      const rename = ++renameRef.current;
      const result = await renamePlayer(playerId, name);
      if (rename !== renameRef.current) return;
      // With no personal best up yet, the new name goes with the next one.
      if (!result.ok && result.failure.kind !== "no-personal-best") {
        setNameError(renameErrorFor(result.failure));
        return;
      }
      keepName(name);
      setRenaming(false);
    },
    [displayName, keepName, playerId, send],
  );

  const startRename = useCallback(() => {
    setNameError(null);
    setRenaming(true);
  }, []);

  const cancelRename = useCallback(() => {
    renameRef.current++;
    setNameError(null);
    setRenaming(false);
  }, []);

  /** Tries the personal best that did not reach the leaderboard again. */
  const retry = useCallback(() => {
    const pending = pendingRef.current;
    if (pending !== null && displayName !== null) void send(pending, displayName);
  }, [displayName, send]);

  return {
    displayName,
    standing,
    renaming,
    nameError,
    notice,
    submitBest,
    chooseName,
    startRename,
    cancelRename,
    retry,
  };
};

export type Leaderboard = ReturnType<typeof useLeaderboard>;
