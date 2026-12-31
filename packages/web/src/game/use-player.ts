import type { Design } from "@akli-dev/paper-plane";
import { useCallback, useEffect, useRef, useState } from "react";

import { DEFAULT_DESIGN } from "./default-design";
import {
  ensurePlayerId,
  loadDesign,
  loadPersonalBest,
  saveDesign,
  savePersonalBest,
  type PersonalBest,
} from "./local-store";

/**
 * Everything about the player that outlives a page: who they are, the
 * design they are working on and their personal best. It lives above the
 * pages, so moving between them never loses work, and is saved as it
 * changes, so a reload restores it.
 */
export const usePlayer = () => {
  const [playerId] = useState(ensurePlayerId);
  const [design, setDesign] = useState<Design>(() => loadDesign() ?? DEFAULT_DESIGN);
  const [best, setBest] = useState(loadPersonalBest);
  // Flights land in callbacks made before the latest render, so the best to
  // beat is read from a ref, never from a stale closure.
  const bestRef = useRef(best);

  useEffect(() => {
    saveDesign(design);
  }, [design]);

  /**
   * Keeps an attempt as the personal best if it flew further, and says
   * whether it did.
   */
  const recordAttempt = useCallback((attempt: PersonalBest): boolean => {
    const current = bestRef.current;
    if (current !== null && attempt.distance <= current.distance) return false;
    savePersonalBest(attempt);
    bestRef.current = attempt;
    setBest(attempt);
    return true;
  }, []);

  return { playerId, design, setDesign, best, recordAttempt };
};
