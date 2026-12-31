import { useCallback, useEffect, useRef, useState } from "react";

import { fetchEntries, fetchPlayerEntry, type Entry } from "./leaderboard-api";

/**
 * What went wrong reading the leaderboard: its top page could not be read,
 * or the next page could not be added below the entries already shown.
 */
export type LeaderboardProblem = "top" | "more";

/**
 * The leaderboard as the Leaderboard page shows it: the top entries, read a
 * page at a time, and the player's own entry. It belongs to the page alone,
 * so nothing here touches Fly or the Hangar.
 */
export const useLeaderboardEntries = (playerId: string) => {
  // Null until the top page first arrives.
  const [entries, setEntries] = useState<Entry[] | null>(null);
  // Where the next page starts; null once the last page is shown.
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [problem, setProblem] = useState<LeaderboardProblem | null>(null);
  // The player's own entry, if they have one on the board.
  const [playerEntry, setPlayerEntry] = useState<Entry | null>(null);
  // Bumped by each read of the top page, so an answer to an older read,
  // or to a page asked for before it, is dropped.
  const generation = useRef(0);

  /** Reads the top page, replacing the entries shown once it arrives. */
  const loadTop = useCallback(() => {
    const request = ++generation.current;
    void fetchEntries().then((result) => {
      if (request !== generation.current) return;
      setLoadingMore(false);
      if (!result.ok) {
        setProblem("top");
        return;
      }
      setEntries(result.value.entries);
      setNextCursor(result.value.nextCursor);
    });
  }, []);

  useEffect(loadTop, [loadTop]);

  useEffect(() => {
    let live = true;
    // Without it the leaderboard still shows; there is just nothing to pin.
    void fetchPlayerEntry(playerId).then((result) => {
      if (live && result.ok) setPlayerEntry(result.value);
    });
    return () => {
      live = false;
    };
  }, [playerId]);

  /** Reads the top page again after it could not be read. */
  const retry = useCallback(() => {
    setProblem(null);
    loadTop();
  }, [loadTop]);

  /** Adds the next page below the entries already shown. */
  const showMore = useCallback(() => {
    if (nextCursor === null || loadingMore) return;
    const request = generation.current;
    setProblem(null);
    setLoadingMore(true);
    void fetchEntries(nextCursor).then((result) => {
      if (request !== generation.current) return;
      if (result.ok) {
        setLoadingMore(false);
        setEntries((shown) => [...(shown ?? []), ...result.value.entries]);
        setNextCursor(result.value.nextCursor);
      } else if (result.failure.kind === "invalid-cursor") {
        // The entry the cursor named has gone: start again from the top.
        setNextCursor(null);
        loadTop();
      } else {
        setLoadingMore(false);
        setProblem("more");
      }
    });
  }, [loadTop, loadingMore, nextCursor]);

  // Pinned only once there are entries for it to be out of sight among.
  const pinned =
    playerEntry !== null &&
    entries !== null &&
    !entries.some(({ entryId }) => entryId === playerEntry.entryId)
      ? playerEntry
      : null;

  return {
    entries,
    playerEntryId: playerEntry?.entryId ?? null,
    /** The player's entry while it is not among the entries shown. */
    pinned,
    hasMore: nextCursor !== null,
    loadingMore,
    problem,
    retry,
    showMore,
  };
};
