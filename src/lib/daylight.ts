/**
 * The day of a place as a line, 00 to 24 in its own local time: night, civil twilight and daylight as
 * stretches, from the sun's real altitude (src/lib/sun.ts). Each stretch stands at local clock time, so
 * the day the clocks change still lines up. Pure, used by clock.ts and the tests.
 */
import {
  CIVIL,
  HORIZON,
  altitude,
  localMidnight,
  phaseAt,
  sunTimes,
  type Phase,
  type Spot,
} from './sun.ts';
import { clockText, minutesIn } from './zones.ts';

const MINUTE = 60_000;
const STEP = 2;

export type Light = 'night' | 'twilight' | 'day';

/** A stretch of the local day, in minutes from 0 to 1440. */
export interface Run {
  from: number;
  to: number;
  light: Exclude<Light, 'night'>;
}

const lightOf = (alt: number): Light =>
  alt >= HORIZON ? 'day' : alt >= CIVIL ? 'twilight' : 'night';

/** The twilight and daylight stretches of the local date; the rest is night. */
export function dayRuns(date: Date, spot: Spot, timeZone: string): Run[] {
  const midnight = localMidnight(date, timeZone);
  const count = 1440 / STEP;
  const runs: Run[] = [];
  let open: Run | undefined;
  for (let i = 0; i <= count; i += 1) {
    const instant = new Date(midnight + i * STEP * MINUTE);
    const at = i === count ? 1440 : minutesIn(timeZone, instant);
    const light = i === count ? 'night' : lightOf(altitude(instant, spot));
    if (open && (light !== open.light || at < open.from)) {
      open.to = at < open.from ? 1440 : at;
      runs.push(open);
      open = undefined;
    }
    if (!open && light !== 'night') open = { from: at, to: at, light };
  }
  return runs.filter((run) => run.to > run.from);
}

export interface DayNow {
  phase: Phase;
  /** Local minutes since midnight. */
  at: number;
  /** sun above the horizon, a ring in the twilight, the moon at night. */
  body: 'sun' | 'twilight' | 'moon';
  /** Local "07:42", or undefined when the sun does not rise or set today. */
  sunrise?: string | undefined;
  sunset?: string | undefined;
  /** Where sunrise and sunset stand on the line, in local minutes. */
  sunriseAt?: number | undefined;
  sunsetAt?: number | undefined;
}

/** The place now: the part of the day, where now stands, and today's sunrise and sunset. */
export function dayNow(date: Date, spot: Spot, timeZone: string): DayNow {
  const light = lightOf(altitude(date, spot));
  const { sunrise, sunset } = sunTimes(date, spot, timeZone);
  const local = (d: Date | undefined): string | undefined =>
    d ? clockText(timeZone, d) : undefined;
  const at = (d: Date | undefined): number | undefined =>
    d ? minutesIn(timeZone, d) : undefined;
  return {
    phase: phaseAt(date, spot, timeZone),
    at: minutesIn(timeZone, date),
    body: light === 'day' ? 'sun' : light === 'twilight' ? 'twilight' : 'moon',
    sunrise: local(sunrise),
    sunset: local(sunset),
    sunriseAt: at(sunrise),
    sunsetAt: at(sunset),
  };
}
