import { SHOULDER_HEIGHT, validateDesign, type Design, type Throw } from "@akli-dev/paper-plane";

// Everything the game remembers between visits lives in localStorage. Stored
// values may be missing, hand-edited or written by an older version of the
// game, so each read checks the shape and falls back rather than trusting it.
// Storage itself may be unavailable (private browsing, quota), so writes and
// reads never throw.

const DESIGN_KEY = "paper-plane:design";

const readText = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

const writeText = (key: string, value: string): void => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Unsaved is better than crashed: the game plays on without storage.
  }
};

const readJson = (key: string): unknown => {
  const raw = readText(key);
  try {
    return raw === null ? null : JSON.parse(raw);
  } catch {
    return null;
  }
};

const removeText = (key: string): void => {
  try {
    localStorage.removeItem(key);
  } catch {
    // Nothing stored is the same as nothing to forget.
  }
};

const writeJson = (key: string, value: unknown): void => writeText(key, JSON.stringify(value));

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const isInteger = (value: unknown): value is number => Number.isInteger(value);

// validateDesign checks every value as unknown input, so it doubles as the
// shape check. A design the editor could have produced may still have shape
// problems (a self-intersecting outline, say) mid-edit, but never a value
// out of range.
const isEditableDesign = (value: unknown): value is Design => {
  if (!isRecord(value)) return false;
  const validation = validateDesign(value);
  return validation.valid || validation.reasons.every(({ code }) => code !== "out-of-range");
};

const isFlyableDesign = (value: unknown): value is Design =>
  isRecord(value) && validateDesign(value).valid;

/** The design the player was last editing, or null if none is stored. */
export const loadDesign = (): Design | null => {
  const stored = readJson(DESIGN_KEY);
  return isEditableDesign(stored) ? stored : null;
};

/** Remembers the design being edited, so a reload restores it. */
export const saveDesign = (design: Design): void => writeJson(DESIGN_KEY, design);

const PLAYER_ID_KEY = "paper-plane:player-id";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * The player's identity: a random ID made on first load and kept from then
 * on. There are no accounts, so clearing storage makes a new player.
 */
export const ensurePlayerId = (): string => {
  const stored = readText(PLAYER_ID_KEY);
  if (stored !== null && UUID.test(stored)) return stored;
  const id = crypto.randomUUID();
  writeText(PLAYER_ID_KEY, id);
  return id;
};

const BEST_KEY = "paper-plane:best";

/** The player's longest throw, and the design and throw that flew it. */
export type PersonalBest = {
  distance: number;
  design: Design;
  throw: Throw;
};

/** A throw as stored: one saved before release height existed has none. */
type StoredThrow = Omit<Throw, "releaseHeight"> & { releaseHeight?: number };

/** A personal best as stored, with how far its submission has got. */
type StoredBest = Omit<PersonalBest, "throw"> & { throw: StoredThrow; submission?: unknown };

const isStoredThrow = (value: unknown): value is StoredThrow =>
  isRecord(value) &&
  typeof value.angle === "number" &&
  Number.isFinite(value.angle) &&
  isInteger(value.power) &&
  (value.releaseHeight === undefined || isInteger(value.releaseHeight));

// Only a design that can fly can have flown a personal best.
const isStoredBest = (value: unknown): value is StoredBest =>
  isRecord(value) &&
  typeof value.distance === "number" &&
  Number.isFinite(value.distance) &&
  value.distance >= 0 &&
  isFlyableDesign(value.design) &&
  isStoredThrow(value.throw);

const SUBMISSION_STATES = ["unsubmitted", "submitted", "refused"] as const;

/**
 * How far a personal best has got towards the leaderboard. It is unsubmitted
 * until a submission puts it there, or the leaderboard refuses it for good.
 */
export type SubmissionState = (typeof SUBMISSION_STATES)[number];

const isSubmissionState = (value: unknown): value is SubmissionState =>
  SUBMISSION_STATES.some((state) => state === value);

/**
 * The personal best alone, without what is stored alongside it, and with a
 * release height: a throw saved without one was thrown from the shoulder.
 */
const withoutSubmission = ({
  distance,
  design,
  throw: { angle, power, releaseHeight = SHOULDER_HEIGHT },
}: StoredBest): PersonalBest => ({
  distance,
  design,
  throw: { angle, power, releaseHeight },
});

/** The stored personal best, or null if the player has none. */
export const loadPersonalBest = (): PersonalBest | null => {
  const stored = readJson(BEST_KEY);
  return isStoredBest(stored) ? withoutSubmission(stored) : null;
};

/**
 * The stored personal best if it has yet to reach the leaderboard. One saved
 * before the leaderboard existed has no submission state, so counts as
 * unsubmitted.
 */
export const loadUnsubmittedBest = (): PersonalBest | null => {
  const stored = readJson(BEST_KEY);
  if (!isStoredBest(stored)) return null;
  const { submission } = stored;
  return isSubmissionState(submission) && submission !== "unsubmitted"
    ? null
    : withoutSubmission(stored);
};

/**
 * Remembers a new personal best, apart from the design being edited. It is
 * unsubmitted until marked otherwise.
 */
export const savePersonalBest = (best: PersonalBest): void =>
  writeJson(BEST_KEY, {
    ...withoutSubmission(best),
    submission: "unsubmitted" satisfies SubmissionState,
  });

const samePersonalBest = (a: PersonalBest, b: PersonalBest): boolean =>
  JSON.stringify(withoutSubmission(a)) === JSON.stringify(withoutSubmission(b));

/**
 * Records how a submission of this personal best went. A newer personal best
 * may have replaced it meanwhile; that one keeps its own state.
 */
export const recordSubmission = (best: PersonalBest, submission: SubmissionState): void => {
  const stored = loadPersonalBest();
  if (stored !== null && samePersonalBest(stored, best))
    writeJson(BEST_KEY, { ...stored, submission });
};

const NAME_KEY = "paper-plane:display-name";

/** The name the player chose for the leaderboard, or null before they have. */
export const loadDisplayName = (): string | null => {
  const stored = readText(NAME_KEY);
  return stored !== null && stored.trim() !== "" ? stored : null;
};

/** Remembers the player's display name, or forgets it given null. */
export const saveDisplayName = (name: string | null): void => {
  if (name === null) removeText(NAME_KEY);
  else writeText(NAME_KEY, name);
};
