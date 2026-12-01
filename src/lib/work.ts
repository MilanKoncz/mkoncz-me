/** Projects on the work track, read from the content collection. */
import { getCollection, type CollectionEntry } from 'astro:content';
import type { ImageMetadata } from 'astro';

export type Project = CollectionEntry<'work'>;
export type PlateImage = Project['data']['cover'];

/**
 * A picture place as the page draws it: the real screenshot when its file exists, else the placeholder
 * frame. The ratio, the shape and the dimension lines follow the real file, so a screenshot in another
 * format never breaks the layout.
 */
export interface Picture {
  alt: string;
  caption?: string | undefined;
  /** The screenshot, once its file is in src/assets/work/<project>/. */
  image?: ImageMetadata | undefined;
  /** Aspect ratio for CSS, e.g. "16 / 10", from the file when there is one. */
  ratio: string;
  shape: 'wide' | 'square' | 'tall';
  /** The two labels on the dimension lines: pixels of the file, or the planned ratio. */
  dims: [string, string];
}

const files = import.meta.glob<ImageMetadata>(
  '/src/assets/work/*/*.{png,jpg,jpeg,webp,PNG,JPG,JPEG,WEBP}',
  { eager: true, import: 'default' },
);

/** "<project>/<file>" in lower case, so "Dashboard.PNG" still matches the name "dashboard". */
const keyOf = (project: string, file: string): string =>
  `${project}/${file}`.toLowerCase();

const assets = new Map<string, ImageMetadata>();
for (const [path, image] of Object.entries(files)) {
  const match = path.match(/\/work\/([^/]+)\/([^/]+)\.[a-z]+$/i);
  if (!match?.[1] || !match[2]) continue;
  const key = keyOf(match[1], match[2]);
  if (assets.has(key))
    console.warn(
      `[work] src/assets/work/${key} exists twice (another extension); one of them is ignored.`,
    );
  assets.set(key, image);
}

/** Landscape, square or portrait, from a ratio like "16 / 10". Within 4 % of 1 counts as square. */
export function shapeOf(ratio: string): 'wide' | 'square' | 'tall' {
  const [x = 1, y = 1] = ratio.split('/').map((n) => Number(n.trim()));
  if (Math.abs(x / y - 1) < 0.04) return 'square';
  return x > y ? 'wide' : 'tall';
}

/** The picture place of a project: placeholder or real screenshot. */
export function pictureOf(project: Project, plate: PlateImage): Picture {
  const image = plate.file
    ? assets.get(keyOf(project.id, plate.file))
    : undefined;
  const [x = '1', y = '1'] = plate.ratio.split('/').map((n) => n.trim());
  const ratio = image ? `${image.width} / ${image.height}` : plate.ratio;
  return {
    alt: plate.alt,
    caption: plate.caption,
    image,
    ratio,
    shape: shapeOf(ratio),
    dims: image ? [String(image.width), String(image.height)] : [x, y],
  };
}

let checked = false;

/** All projects in track order. */
export async function projects(): Promise<Project[]> {
  const all = await getCollection('work');
  if (!checked) {
    checked = true;
    warnAboutStrays(all);
  }
  return all.sort((a, b) => a.data.order - b.data.order);
}

/** Pictures in src/assets/work/ that no picture place points to: a typo in a name or a wrong folder. */
function warnAboutStrays(all: Project[]): void {
  const used = new Set(
    all.flatMap((project) =>
      [project.data.cover, ...project.data.pictures].flatMap((plate) =>
        plate.file ? [keyOf(project.id, plate.file)] : [],
      ),
    ),
  );
  for (const key of used) {
    if (!assets.has(key))
      console.warn(
        `[work] No image found for src/assets/work/${key}; check the name and the folder.`,
      );
  }
  for (const key of assets.keys()) {
    if (!used.has(key))
      console.warn(
        `[work] src/assets/work/${key} matches no picture place; check the name and the folder.`,
      );
  }
}

/** URL of a project's detail page. */
export const projectHref = (project: Project): string => `/work/${project.id}/`;

/** The last year in a period, e.g. "2025 to 2026" gives "2026". */
export function yearOf(period: string | undefined): string | undefined {
  const years = period?.match(/\b\d{4}\b/g);
  return years?.[years.length - 1];
}

/** "1/3" as mono HTML, the slash at half a cell. Pair it with a spoken "1 of 3". */
export const positionMono = (index: number, count: number): string =>
  `${index + 1}<span class="sep">/</span>${count}`;

/** A mono value as HTML: separators (× . , : /) take half a cell, so "20 × 20" does not drift apart. */
export const monoValue = (text: string): string =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/\s*([×.,:/])\s*/g, '<span class="sep">$1</span>');
