/**
 * Geometry of the sun arcs: one small drawing per place, the local day from 00 to 24 across, the horizon
 * as a line, the sun's real altitude above it (0 to 75° over the full height, both drawings alike).
 * The whole day's curve is drawn and cut at the horizon by a clip, so the arc meets the line exactly;
 * with the midnight sun it runs through, in the polar night nothing shows above the line.
 * Pure, used by clock.ts.
 */
import {
  CIVIL,
  HORIZON,
  altitude,
  localMidnight,
  phaseAt,
  type Phase,
  type Spot,
} from './sun';
import { minutesIn } from './zones';

/** The drawing in SVG units: width, height, the horizon's y, the height of the top altitude above it. */
export const ARC = {
  w: 240,
  h: 84,
  horizon: 60,
  scale: 54,
  top: 75,
  below: 14,
} as const;

const STEP = 10;
const MINUTE = 60_000;

const x = (minutes: number): number => (minutes / 1440) * ARC.w;
const y = (alt: number): number =>
  ARC.horizon - (Math.max(-30, Math.min(ARC.top, alt)) / ARC.top) * ARC.scale;
const round = (n: number): number => Math.round(n * 10) / 10;

/**
 * The sun's altitude across the local date as an SVG path, to be clipped at the horizon.
 * Each point stands at its own local time, so on the day the clocks change the arc still meets the sun.
 */
export function arcPath(date: Date, spot: Spot, timeZone: string): string {
  const midnight = localMidnight(date, timeZone);
  const points: string[] = [];
  const count = 1440 / STEP;
  for (let i = 0; i <= count; i += 1) {
    const instant = new Date(midnight + i * STEP * MINUTE);
    const minutes = i === count ? 1440 : minutesIn(timeZone, instant);
    points.push(`${round(x(minutes))} ${round(y(altitude(instant, spot)))}`);
  }
  return `M${points.join('L')}`;
}

export interface Now {
  phase: Phase;
  /** Where the sun or the moon stands, in SVG units. */
  x: number;
  y: number;
  /** sun above the horizon, twilight just below it (a ring on the line), moon at night. */
  body: 'sun' | 'twilight' | 'moon';
}

/** The sun now: its place on the drawing and the part of the day. */
export function arcNow(date: Date, spot: Spot, timeZone: string): Now {
  const alt = altitude(date, spot);
  const phase = phaseAt(date, spot, timeZone);
  const at = round(x(minutesIn(timeZone, date)));
  if (alt >= HORIZON)
    return { phase, x: at, y: round(y(Math.max(0, alt))), body: 'sun' };
  if (alt >= CIVIL) return { phase, x: at, y: ARC.horizon, body: 'twilight' };
  return { phase, x: at, y: ARC.horizon + ARC.below, body: 'moon' };
}
