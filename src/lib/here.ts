/**
 * The visitor's place in the browser: the zone Intl reports, and the city's coordinates from the tzdata
 * table (src/data/tz-coords.json, tzdata 2026f, built by scripts/tz-coords.mjs). The table is fetched
 * only on the home page and only when needed: not for a visitor in Seoul or without a named zone.
 */
import { place } from '../data/profile';
import { GERMANY, SEOUL } from './zones';
import {
  browserZone,
  isAnonymous,
  locate,
  secondPlace,
  seoulLike,
  type Located,
  type ZoneTable,
} from './visitor';
import type { Spot } from './sun';

export const zone = browserZone();

let located: Promise<Located | undefined> | undefined;

/** The visitor's city with coordinates, or undefined when the zone names none or is not in the table. */
export function visitorCity(): Promise<Located | undefined> {
  if (!zone || isAnonymous(zone) || zone === SEOUL)
    return Promise.resolve(undefined);
  // A failed or slow load (offline, a chunk gone after a deploy) gives no city: Germany stands in.
  const timeout = new Promise<undefined>((resolve) => {
    window.setTimeout(() => resolve(undefined), 4000);
  });
  located ??= Promise.race([
    import('../data/tz-coords.json').then(
      (module) => locate(zone, module.default as ZoneTable),
      () => undefined,
    ),
    timeout,
  ]);
  return located;
}

/** A place with a sun: its name, zone and coordinates. */
export interface SunPlace extends Spot {
  name: string;
  timeZone: string;
  /** True when this is the visitor's own place. */
  visitor: boolean;
}

const seoul = place('seoul');
const mannheim = place('mannheim');

/** Seoul: Korea University. */
export const SEOUL_PLACE: SunPlace = {
  name: 'Seoul',
  timeZone: SEOUL,
  lat: seoul.lat,
  lon: seoul.lon,
  visitor: false,
};

/** The fallback beside Seoul: Germany, on the University of Mannheim. */
export const GERMANY_PLACE: SunPlace = {
  name: 'Germany',
  timeZone: GERMANY,
  lat: mannheim.lat,
  lon: mannheim.lon,
  visitor: false,
};

/**
 * The place beside Seoul with its sun: the visitor's city once its coordinates are known, Germany for a
 * visitor in Seoul (or on its offset), without a named zone, or while the table is still loading.
 */
export function sunPlace(city: Located | undefined, date: Date): SunPlace {
  if (!zone || !city || seoulLike(zone, date)) return GERMANY_PLACE;
  const second = secondPlace(zone, date);
  if (!second.visitor) return GERMANY_PLACE;
  return {
    name: city.city,
    timeZone: second.timeZone,
    lat: city.lat,
    lon: city.lon,
    visitor: true,
  };
}
