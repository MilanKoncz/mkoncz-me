/**
 * Where the sun stands, from coordinates and the date: the formulas of the NOAA solar calculator.
 * Pure functions, used at build time, in the browser and in the tests.
 * Altitudes are geometric, in degrees; sunrise and sunset are taken at -0.833° (refraction and the
 * sun's radius), the civil twilight at -6°. Times are instants (Date).
 */
import { minutesIn, utcOffset } from './zones.ts';

const RAD = Math.PI / 180;
const DAY = 86_400_000;
const MINUTE = 60_000;

/** Below this the sun has set. */
export const HORIZON = -0.833;
/** Below this it is night. */
export const CIVIL = -6;

export interface Spot {
  lat: number;
  lon: number;
}

interface Solar {
  /** Declination in degrees. */
  decl: number;
  /** Equation of time in minutes. */
  eqTime: number;
}

function solar(ms: number): Solar {
  const t = (ms / DAY + 2440587.5 - 2451545) / 36525;
  const l0 =
    (((280.46646 + t * (36000.76983 + t * 0.0003032)) % 360) + 360) % 360;
  const m = 357.52911 + t * (35999.05029 - 0.0001537 * t);
  const e = 0.016708634 - t * (0.000042037 + 0.0000001267 * t);
  const c =
    Math.sin(m * RAD) * (1.914602 - t * (0.004817 + 0.000014 * t)) +
    Math.sin(2 * m * RAD) * (0.019993 - 0.000101 * t) +
    Math.sin(3 * m * RAD) * 0.000289;
  const omega = 125.04 - 1934.136 * t;
  const lambda = l0 + c - 0.00569 - 0.00478 * Math.sin(omega * RAD);
  const eps0 =
    23 +
    (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60;
  const eps = eps0 + 0.00256 * Math.cos(omega * RAD);
  const decl = Math.asin(Math.sin(eps * RAD) * Math.sin(lambda * RAD)) / RAD;
  const y = Math.tan((eps / 2) * RAD) ** 2;
  const eqTime =
    (4 / RAD) *
    (y * Math.sin(2 * l0 * RAD) -
      2 * e * Math.sin(m * RAD) +
      4 * e * y * Math.sin(m * RAD) * Math.cos(2 * l0 * RAD) -
      0.5 * y * y * Math.sin(4 * l0 * RAD) -
      1.25 * e * e * Math.sin(2 * m * RAD));
  return { decl, eqTime };
}

/** True solar time in minutes (0 to 1440): 720 is the sun's highest point. */
function solarTime(ms: number, lon: number): number {
  const { eqTime } = solar(ms);
  const utcMinutes = (((ms % DAY) + DAY) % DAY) / MINUTE;
  return (((utcMinutes + eqTime + 4 * lon) % 1440) + 1440) % 1440;
}

/** Altitude of the sun's centre above the horizon, in degrees, without refraction. */
export function altitude(date: Date, spot: Spot): number {
  const ms = date.getTime();
  const { decl } = solar(ms);
  const hourAngle = solarTime(ms, spot.lon) / 4 - 180;
  const cosZenith =
    Math.sin(spot.lat * RAD) * Math.sin(decl * RAD) +
    Math.cos(spot.lat * RAD) * Math.cos(decl * RAD) * Math.cos(hourAngle * RAD);
  return 90 - Math.acos(Math.max(-1, Math.min(1, cosZenith))) / RAD;
}

/** Midnight at the start of the local date of an instant, as an instant. */
export function localMidnight(date: Date, timeZone: string): number {
  const ms = Math.floor(date.getTime() / MINUTE) * MINUTE;
  return ms - minutesIn(timeZone, date) * MINUTE;
}

/** The sun's highest point nearest to local midday of the date. */
function noonNear(midday: number, lon: number): number {
  let noon = midday;
  for (let i = 0; i < 3; i += 1) {
    const { eqTime } = solar(noon);
    const utcMidnight = Math.floor(noon / DAY) * DAY;
    const minutes = 720 - 4 * lon - eqTime;
    const candidates = [-1, 0, 1].map(
      (k) => utcMidnight + (minutes + k * 1440) * MINUTE,
    );
    noon = candidates.reduce((best, c) =>
      Math.abs(c - midday) < Math.abs(best - midday) ? c : best,
    );
  }
  return noon;
}

/** When the sun crosses an altitude before (-1) or after (+1) its highest point; undefined if it never does. */
function crossing(
  noon: number,
  spot: Spot,
  h0: number,
  side: -1 | 1,
): number | undefined {
  let at = noon;
  for (let i = 0; i < 4; i += 1) {
    const { decl } = solar(at);
    const cosH =
      (Math.sin(h0 * RAD) - Math.sin(spot.lat * RAD) * Math.sin(decl * RAD)) /
      (Math.cos(spot.lat * RAD) * Math.cos(decl * RAD));
    if (cosH > 1 || cosH < -1) return undefined;
    const hourAngle = Math.acos(cosH) / RAD;
    at = noon + side * hourAngle * 4 * MINUTE;
  }
  return at;
}

export interface SunTimes {
  /** Start of the civil twilight in the morning. */
  dawn?: Date | undefined;
  sunrise?: Date | undefined;
  noon: Date;
  sunset?: Date | undefined;
  /** End of the civil twilight in the evening. */
  dusk?: Date | undefined;
}

/** Sunrise, sunset and the civil twilight of the local date of an instant. */
export function sunTimes(date: Date, spot: Spot, timeZone: string): SunTimes {
  const midnight = localMidnight(date, timeZone);
  // Local midday of that date: midnight plus twelve hours, corrected for a change of offset on the day.
  const midday =
    midnight +
    12 * 3_600_000 -
    (utcOffset(timeZone, new Date(midnight + 12 * 3_600_000)) -
      utcOffset(timeZone, new Date(midnight))) *
      MINUTE;
  const noon = noonNear(midday, spot.lon);
  const at = (ms: number | undefined): Date | undefined =>
    ms === undefined ? undefined : new Date(Math.round(ms / 1000) * 1000);
  return {
    dawn: at(crossing(noon, spot, CIVIL, -1)),
    sunrise: at(crossing(noon, spot, HORIZON, -1)),
    noon: new Date(Math.round(noon / 1000) * 1000),
    sunset: at(crossing(noon, spot, HORIZON, 1)),
    dusk: at(crossing(noon, spot, CIVIL, 1)),
  };
}

export type Phase =
  'night' | 'dawn' | 'morning' | 'afternoon' | 'evening' | 'dusk';

/**
 * The part of the day: night below -6°, dawn and dusk between -6° and the horizon, morning from sunrise
 * to 12:00 local time, afternoon until two hours before sunset, evening until sunset.
 */
export function phaseAt(date: Date, spot: Spot, timeZone: string): Phase {
  const alt = altitude(date, spot);
  if (alt < CIVIL) return 'night';
  if (alt < HORIZON)
    return solarTime(date.getTime(), spot.lon) < 720 ? 'dawn' : 'dusk';
  if (minutesIn(timeZone, date) < 720) return 'morning';
  const { sunset } = sunTimes(date, spot, timeZone);
  if (sunset && date.getTime() >= sunset.getTime() - 2 * 3_600_000)
    return 'evening';
  return 'afternoon';
}

/** The phase as a word in a sentence: "Night in Seoul, afternoon in Berlin". */
export const PHASE_WORD: Record<Phase, string> = {
  night: 'night',
  dawn: 'dawn',
  morning: 'morning',
  afternoon: 'afternoon',
  evening: 'evening',
  dusk: 'dusk',
};

/** Altitudes across the local date, one per step, from local midnight on. */
export function dayCurve(
  date: Date,
  spot: Spot,
  timeZone: string,
  step = 15,
): number[] {
  const midnight = localMidnight(date, timeZone);
  return Array.from({ length: Math.round(1440 / step) + 1 }, (_, i) =>
    altitude(new Date(midnight + i * step * MINUTE), spot),
  );
}
