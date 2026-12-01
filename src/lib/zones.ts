/** Time zones of the route. Pure functions, used at build time and in the browser. */
export const SEOUL = 'Asia/Seoul';
export const GERMANY = 'Europe/Berlin';

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(timeZone: string): Intl.DateTimeFormat {
  let f = formatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });
    formatters.set(timeZone, f);
  }
  return f;
}

function partsOf(timeZone: string, date: Date): Record<string, number> {
  const out: Record<string, number> = {};
  for (const part of formatter(timeZone).formatToParts(date)) {
    if (part.type !== 'literal') out[part.type] = Number(part.value);
  }
  return out;
}

/** Minutes since local midnight. */
export function minutesIn(timeZone: string, date: Date): number {
  const p = partsOf(timeZone, date);
  return (p['hour'] ?? 0) * 60 + (p['minute'] ?? 0);
}

/** Offset from UTC in minutes, e.g. 540 for Seoul. */
export function utcOffset(timeZone: string, date: Date): number {
  const p = partsOf(timeZone, date);
  const asUtc = Date.UTC(
    p['year'] ?? 1970,
    (p['month'] ?? 1) - 1,
    p['day'] ?? 1,
    p['hour'] ?? 0,
    p['minute'] ?? 0,
  );
  return Math.round(
    (asUtc - Math.floor(date.getTime() / 60_000) * 60_000) / 60_000,
  );
}

/** How many hours Seoul is ahead of Germany at this moment: 8 in winter, 7 in summer. */
export function seoulAhead(date: Date): number {
  return (utcOffset(SEOUL, date) - utcOffset(GERMANY, date)) / 60;
}

/** "UTC+9", "UTC+1", "UTC+5:30". */
export function utcLabel(timeZone: string, date: Date): string {
  const minutes = utcOffset(timeZone, date);
  const sign = minutes < 0 ? '-' : '+';
  const h = Math.floor(Math.abs(minutes) / 60);
  const m = Math.abs(minutes) % 60;
  return `UTC${sign}${h}${m ? `:${String(m).padStart(2, '0')}` : ''}`;
}

/** "09:05" in a time zone. */
export function clockText(timeZone: string, date: Date): string {
  const minutes = minutesIn(timeZone, date);
  const h = String(Math.floor(minutes / 60)).padStart(2, '0');
  const m = String(minutes % 60).padStart(2, '0');
  return `${h}:${m}`;
}

export type Daypart = 'morning' | 'day' | 'evening' | 'night';

/** One Berlin daypart for each hour of the current Seoul date. */
export function germanyBand(date: Date): Daypart[] {
  const midnight =
    (Math.floor(date.getTime() / 60_000) - minutesIn(SEOUL, date)) * 60_000;
  return Array.from({ length: 24 }, (_, hour) => {
    const instant = new Date(midnight + hour * 3_600_000);
    return daypart(Math.floor(minutesIn(GERMANY, instant) / 60));
  });
}

/** Part of the day by local hour: morning 06 to 09, day 09 to 17, evening 17 to 20, night 20 to 06. */
export function daypart(hour: number): Daypart {
  if (hour >= 6 && hour < 9) return 'morning';
  if (hour >= 9 && hour < 17) return 'day';
  if (hour >= 17 && hour < 20) return 'evening';
  return 'night';
}

/** The daypart in a sentence: "Night in Seoul, daytime in Germany". */
export const DAYPART_WORD: Record<Daypart, string> = {
  morning: 'morning',
  day: 'daytime',
  evening: 'evening',
  night: 'night',
};
