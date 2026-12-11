/**
 * Where the visitor is, as far as the browser's time zone tells: the zone and the city in its name.
 * Nothing is asked for and nothing leaves the browser: no IP lookup, no geolocation.
 * Pure functions; the browser passes in Intl's zone, the tests pass in their own.
 */
import { GERMANY, SEOUL, utcOffset } from './zones.ts';

/**
 * Old zone names that browsers still report (CLDR keeps them), with the city's name today.
 * The inline script of the overview gets the same table, so the first paint already shows it.
 */
export const RENAMED: Record<string, string> = {
  'Asia/Calcutta': 'Kolkata',
  'Asia/Saigon': 'Ho Chi Minh',
  'Asia/Katmandu': 'Kathmandu',
  'Asia/Rangoon': 'Yangon',
  'Asia/Dacca': 'Dhaka',
  'Asia/Thimbu': 'Thimphu',
  'Asia/Ulan_Bator': 'Ulaanbaatar',
  'Europe/Kiev': 'Kyiv',
  'America/Godthab': 'Nuuk',
  'Atlantic/Faeroe': 'Faroe',
  'Pacific/Truk': 'Chuuk',
  'Pacific/Ponape': 'Pohnpei',
  'Pacific/Enderbury': 'Kanton',
};

/** The browser's time zone, or undefined. */
export function browserZone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
  } catch {
    return undefined;
  }
}

/** A zone that names no place: missing, UTC, GMT or Etc/*. */
export function isAnonymous(zone: string | undefined): boolean {
  return (
    !zone ||
    !zone.includes('/') ||
    zone.startsWith('Etc/') ||
    /^(UTC|GMT|UCT|Zulu|Universal|Greenwich)$/i.test(zone)
  );
}

/** "America/New_York" gives "New York", "Asia/Calcutta" gives "Kolkata"; undefined for a zone without a place. */
export function cityOf(zone: string | undefined): string | undefined {
  if (!zone || isAnonymous(zone)) return undefined;
  const renamed = RENAMED[zone];
  if (renamed) return renamed;
  const last = zone.split('/').pop() ?? '';
  return last.replace(/_/g, ' ') || undefined;
}

/** In Seoul, or on Seoul's offset at this moment. */
export function seoulLike(zone: string | undefined, date: Date): boolean {
  if (!zone || isAnonymous(zone)) return false;
  if (zone === SEOUL) return true;
  try {
    return utcOffset(zone, date) === utcOffset(SEOUL, date);
  } catch {
    return false;
  }
}

/** The place set beside Seoul: the visitor's city, Germany for a visitor in Seoul, "Your time" without a city. */
export interface SecondPlace {
  name: string;
  timeZone: string;
  /** True when this is the visitor's own place. */
  visitor: boolean;
}

export function secondPlace(zone: string | undefined, date: Date): SecondPlace {
  if (!zone || seoulLike(zone, date))
    return { name: 'Germany', timeZone: GERMANY, visitor: false };
  try {
    utcOffset(zone, date);
  } catch {
    return { name: 'Germany', timeZone: GERMANY, visitor: false };
  }
  return { name: cityOf(zone) ?? 'Your time', timeZone: zone, visitor: true };
}

export interface Difference {
  /** "9 h", "3 h 30 min"; empty when the same. */
  short: string;
  /** "9 hours", "3 hours 30 minutes"; empty when the same. */
  spoken: string;
  word: 'behind' | 'ahead' | 'same time';
}

/** How far a zone is behind or ahead of Seoul at a moment. */
export function difference(timeZone: string, date: Date): Difference {
  const minutes = utcOffset(timeZone, date) - utcOffset(SEOUL, date);
  if (minutes === 0) return { short: '', spoken: '', word: 'same time' };
  const abs = Math.abs(minutes);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  const unit = (n: number, one: string): string =>
    `${n} ${one}${n === 1 ? '' : 's'}`;
  const short = [h ? `${h} h` : '', m ? `${m} min` : '']
    .filter(Boolean)
    .join(' ');
  const spoken = [h ? unit(h, 'hour') : '', m ? unit(m, 'minute') : '']
    .filter(Boolean)
    .join(' ');
  return { short, spoken, word: minutes < 0 ? 'behind' : 'ahead' };
}

/** The tzdata table: version, coordinates by zone, old names to the zone they point to. */
export interface ZoneTable {
  v: string;
  z: Record<string, number[]>;
  a: Record<string, string>;
}

/** The visitor's city with coordinates. The name is always the zone's own (cityOf). */
export interface Located {
  city: string;
  lat: number;
  lon: number;
}

export function locate(
  zone: string | undefined,
  table: ZoneTable,
): Located | undefined {
  const city = cityOf(zone);
  if (!zone || !city) return undefined;
  const at = (key: string | undefined): Located | undefined => {
    const [lat, lon] = (key && table.z[key]) || [];
    return lat === undefined || lon === undefined
      ? undefined
      : { city, lat, lon };
  };
  const own = at(zone);
  if (own) return own;
  // An old name counts only when it is the same city: renamed (Calcutta, Kolkata) or moved into a
  // subfolder (America/Buenos_Aires). A zone merged into another city's keeps no distance.
  const target = table.a[zone];
  if (!target) return undefined;
  const same = RENAMED[zone] !== undefined || cityOf(target) === city;
  return same ? at(target) : undefined;
}
