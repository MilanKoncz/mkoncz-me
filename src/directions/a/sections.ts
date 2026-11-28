import { profile } from '../../data/profile';

/** One "page" of the issue. Page numbers are derived from the order here. */
export interface IssuePage {
  id: string;
  rubric: string;
  title: string;
  /** Headline for the cover, only on pages the cover leads with. */
  coverLine?: string;
}

const projectPages: IssuePage[] = profile.projects.map((project) => ({
  id: project.id,
  rubric: 'Work',
  title: project.title,
  ...(project.id === 'apex'
    ? { coverLine: 'APEX, the finance app I built and run on my own server' }
    : {}),
}));

export const pages: IssuePage[] = [
  { id: 'cover', rubric: 'Cover', title: profile.name },
  {
    id: 'profile',
    rubric: 'Profile',
    title: 'From Siegburg to Seoul',
    coverLine: 'From Siegburg to Seoul: a year at Korea University',
  },
  ...projectPages,
  { id: 'record', rubric: 'Record', title: 'Education and experience' },
  {
    id: 'honours',
    rubric: 'Honours',
    title: 'Scholarships',
    coverLine: 'Scholar of the German Academic Scholarship Foundation',
  },
  { id: 'contact', rubric: 'Contact', title: 'Write to me' },
];

/** Page number for a page id, starting at 1 for the cover. */
export function pageNumber(id: string): number {
  const index = pages.findIndex((p) => p.id === id);
  if (index === -1) throw new Error(`Unknown page: ${id}`);
  return index + 1;
}

export function issuePage(id: string): IssuePage {
  const found = pages.find((p) => p.id === id);
  if (!found) throw new Error(`Unknown page: ${id}`);
  return found;
}
