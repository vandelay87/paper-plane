import { validateDesign, type Design, type Throw } from '@akli-dev/paper-plane'

// Everything the game remembers between visits lives in localStorage. Stored
// values may be missing, hand-edited or written by an older version of the
// game, so each read checks the shape and falls back rather than trusting it.
// Storage itself may be unavailable (private browsing, quota), so writes and
// reads never throw.

const DESIGN_KEY = 'paper-plane:design'

const readText = (key: string): string | null => {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

const writeText = (key: string, value: string): void => {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Unsaved is better than crashed: the game plays on without storage.
  }
}

const readJson = (key: string): unknown => {
  const raw = readText(key)
  try {
    return raw === null ? null : JSON.parse(raw)
  } catch {
    return null
  }
}

const removeText = (key: string): void => {
  try {
    localStorage.removeItem(key)
  } catch {
    // Nothing stored is the same as nothing to forget.
  }
}

const writeJson = (key: string, value: unknown): void =>
  writeText(key, JSON.stringify(value))

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

const isInteger = (value: unknown): value is number => Number.isInteger(value)

// validateDesign checks every value as unknown input, so it doubles as the
// shape check. A design the editor could have produced may still have shape
// problems (a self-intersecting outline, say) mid-edit, but never a value
// out of range.
const isEditableDesign = (value: unknown): value is Design => {
  if (!isRecord(value)) return false
  const validation = validateDesign(value as Design)
  return (
    validation.valid ||
    validation.reasons.every(({ code }) => code !== 'out-of-range')
  )
}

const isFlyableDesign = (value: unknown): value is Design =>
  isRecord(value) && validateDesign(value as Design).valid

/** The design the player was last editing, or null if none is stored. */
export const loadDesign = (): Design | null => {
  const stored = readJson(DESIGN_KEY)
  return isEditableDesign(stored) ? stored : null
}

/** Remembers the design being edited, so a reload restores it. */
export const saveDesign = (design: Design): void =>
  writeJson(DESIGN_KEY, design)

const PLAYER_ID_KEY = 'paper-plane:player-id'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

/**
 * The player's identity: a random ID made on first load and kept from then
 * on. There are no accounts, so clearing storage makes a new player.
 */
export const ensurePlayerId = (): string => {
  const stored = readText(PLAYER_ID_KEY)
  if (stored !== null && UUID.test(stored)) return stored
  const id = crypto.randomUUID()
  writeText(PLAYER_ID_KEY, id)
  return id
}

const BEST_KEY = 'paper-plane:best'

/** The player's longest throw, and the design and throw that flew it. */
export type PersonalBest = {
  distance: number
  design: Design
  throw: Throw
}

const isThrow = (value: unknown): value is Throw =>
  isRecord(value) &&
  typeof value.angle === 'number' &&
  Number.isFinite(value.angle) &&
  isInteger(value.power)

// Only a design that can fly can have flown a personal best.
const isPersonalBest = (value: unknown): value is PersonalBest =>
  isRecord(value) &&
  typeof value.distance === 'number' &&
  Number.isFinite(value.distance) &&
  value.distance >= 0 &&
  isFlyableDesign(value.design) &&
  isThrow(value.throw)

/** The stored personal best, or null if the player has none. */
export const loadPersonalBest = (): PersonalBest | null => {
  const stored = readJson(BEST_KEY)
  return isPersonalBest(stored) ? stored : null
}

/** Remembers a new personal best, apart from the design being edited. */
export const savePersonalBest = (best: PersonalBest): void =>
  writeJson(BEST_KEY, best)

const NAME_KEY = 'paper-plane:display-name'

/** The name the player chose for the leaderboard, or null before they have. */
export const loadDisplayName = (): string | null => {
  const stored = readText(NAME_KEY)
  return stored !== null && stored.trim() !== '' ? stored : null
}

/** Remembers the player's display name, or forgets it given null. */
export const saveDisplayName = (name: string | null): void => {
  if (name === null) removeText(NAME_KEY)
  else writeText(NAME_KEY, name)
}
