/**
 * Best scores per game in localStorage, and per level of play where a game has levels to choose
 * (tic tac toe: easy, medium, hard). The privacy notice covers it; the data never leaves the device.
 * Storage can be missing or blocked (private windows, settings): then scores live only for the visit.
 */
import { trackHash, type GameId } from '../names.ts';

/** Keyed by track number, so the stored names never spell a game. */
const key = (game: GameId, variant?: string): string =>
  variant
    ? `arcade:${trackHash(game)}:${variant}`
    : `arcade:${trackHash(game)}`;
const memory = new Map<string, number>();

export function best(game: GameId, variant?: string): number | undefined {
  const k = key(game, variant);
  try {
    const raw = localStorage.getItem(k);
    const value = raw === null ? Number.NaN : Number(raw);
    if (Number.isSafeInteger(value) && value > 0)
      return Math.max(value, memory.get(k) ?? 0);
  } catch {
    // Fall through to the visit's memory.
  }
  return memory.get(k);
}

/** Saves a score if it beats the best. Returns whether it did. */
export function record(game: GameId, score: number, variant?: string): boolean {
  if (!Number.isSafeInteger(score) || score <= 0) return false;
  const previous = best(game, variant) ?? 0;
  if (score <= previous) return false;
  const k = key(game, variant);
  memory.set(k, score);
  try {
    localStorage.setItem(k, String(score));
  } catch {
    // Kept in memory only.
  }
  return true;
}
