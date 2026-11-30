/** Rows for the timetables at each stop, built from profile.ts. A row without a period stays hidden. */
import { profile, type Award, type Entry, type PlaceId } from '../data/profile';

/** A line of text; href: the official website it names. */
export interface Line {
  text: string;
  lang?: string;
  href?: string;
}

export interface Row {
  when: string;
  entry: string;
  /** Link on the entry itself, where no detail line names the organisation. */
  href?: string;
  details: Line[];
}

export interface Group {
  title: string;
  rows: Row[];
}

function fromEntry(entry: Entry): Row | undefined {
  if (!entry.period) return undefined;
  return {
    when: entry.period,
    entry: entry.title,
    details: [
      entry.org && {
        text: entry.org,
        ...(entry.orgUrl ? { href: entry.orgUrl } : {}),
      },
      entry.note && { text: entry.note },
    ].filter((line): line is Line => Boolean(line)),
  };
}

function fromAward(award: Award): Row | undefined {
  if (!award.date) return undefined;
  const details: Line[] = [];
  if (award.original)
    details.push({
      text: award.original,
      lang: 'de',
      ...(award.url ? { href: award.url } : {}),
    });
  if (award.note) details.push({ text: award.note });
  // Without an original name the award's own name carries the link.
  const href = !award.original && award.url ? { href: award.url } : {};
  return { when: award.date, entry: award.name, ...href, details };
}

const present = (row: Row | undefined): row is Row => row !== undefined;

/** Everything that happened at one stop, grouped. Empty groups are left out. */
export function groupsAt(place: PlaceId): Group[] {
  const here = <T extends { place: PlaceId }>(list: T[]): T[] =>
    list.filter((item) => item.place === place);
  const work = here(profile.experience);
  return [
    { title: 'Study', rows: here(profile.education).map(fromEntry) },
    {
      title: 'Employment',
      rows: work.filter((e) => e.kind === 'employment').map(fromEntry),
    },
    { title: 'Scholarships', rows: here(profile.awards).map(fromAward) },
    {
      title: 'Volunteering',
      rows: work.filter((e) => e.kind === 'volunteering').map(fromEntry),
    },
    {
      title: 'Certifications',
      rows: here(profile.certifications).map(fromEntry),
    },
  ]
    .map((group) => ({ title: group.title, rows: group.rows.filter(present) }))
    .filter((group) => group.rows.length > 0);
}

/** "Since Feb 2026" as parts: words stay in the text face, values go mono. */
export function periodParts(text: string): { text: string; word: boolean }[] {
  return text
    .split(/(\bto\b|\bSince\b)/)
    .map((part) => part.trim())
    .filter((part) => part !== '')
    .map((part) => ({ text: part, word: part === 'to' || part === 'Since' }));
}
