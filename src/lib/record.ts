/** Rows for the timetables at each stop, built from profile.ts. A row without a period stays hidden. */
import { profile, type Award, type Entry, type PlaceId } from '../data/profile';

export interface Row {
  when: string;
  entry: string;
  details: { text: string; lang?: string }[];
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
    details: [entry.org, entry.note]
      .filter((text): text is string => Boolean(text))
      .map((text) => ({ text })),
  };
}

function fromAward(award: Award): Row | undefined {
  if (!award.date) return undefined;
  const details: Row['details'] = [];
  if (award.original) details.push({ text: award.original, lang: 'de' });
  if (award.note) details.push({ text: award.note });
  return { when: award.date, entry: award.name, details };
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
    {
      title: 'Volunteering',
      rows: work.filter((e) => e.kind === 'volunteering').map(fromEntry),
    },
    {
      title: 'Certifications',
      rows: here(profile.certifications).map(fromEntry),
    },
    { title: 'Scholarships', rows: here(profile.awards).map(fromAward) },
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
