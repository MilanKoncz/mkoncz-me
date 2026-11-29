/** Projects on the work track, read from the content collection. */
import { getCollection, type CollectionEntry } from 'astro:content';

export type Project = CollectionEntry<'work'>;
export type PlateImage = Project['data']['cover'];

/** All projects in track order. */
export async function projects(): Promise<Project[]> {
  const all = await getCollection('work');
  return all.sort((a, b) => a.data.order - b.data.order);
}

/** URL of a project's detail page. */
export const projectHref = (project: Project): string => `/work/${project.id}/`;

/** The last year in a period, e.g. "2025 to 2026" gives "2026". */
export function yearOf(period: string | undefined): string | undefined {
  const years = period?.match(/\b\d{4}\b/g);
  return years?.[years.length - 1];
}

/** Landscape, square or portrait, from a ratio like "16 / 10". */
export function shapeOf(ratio: string): 'wide' | 'square' | 'tall' {
  const [x = 1, y = 1] = ratio.split('/').map((n) => Number(n.trim()));
  if (x === y) return 'square';
  return x > y ? 'wide' : 'tall';
}
