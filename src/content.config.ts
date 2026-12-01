import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

/** A picture placeholder in its real aspect ratio, e.g. "16 / 10". */
const plate = z.object({
  ratio: z.string().regex(/^\d+(\.\d+)? \/ \d+(\.\d+)?$/),
  alt: z.string(),
  caption: z.string().optional(),
  /**
   * Name of the screenshot file, without extension. The picture is picked up from
   * src/assets/work/<project>/<file>.png (or .jpg, .jpeg, .webp) as soon as it exists.
   */
  file: z
    .string()
    .regex(/^[a-z0-9-]+$/)
    .optional(),
});

/**
 * A picture in the text of the detail page: after a paragraph of the problem ("problem-2" follows the
 * second paragraph), beside a key decision ("decision-1" to "decision-3"), or after "My part" or the outcome.
 */
const placed = plate.extend({
  at: z.string().regex(/^(problem-[1-9]|decision-[1-3]|contribution|outcome)$/),
});

/**
 * Projects for the Work section and their detail pages.
 * The Markdown text of each file is the section "The problem".
 */
const work = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/work' }),
  schema: z.object({
    title: z.string(),
    /** What kind of project, e.g. "Personal project". */
    kind: z.string(),
    /** A line under the title on the detail page and the home page, e.g. "a Blokus adaptation". */
    subtitle: z.string().optional(),
    /** Position on the work track, from 1. */
    order: z.number().int().positive(),
    /** Composition on the home page: an app, a website, a board game. */
    form: z.enum(['panorama', 'sheet', 'board']),
    /** When it ran, e.g. "2025 to 2026" or "Since 2025". The year on the home page is the last year in it. */
    period: z.string().optional(),
    summary: z.string(),
    /** Meta description for search results, 120 to 160 characters. Falls back to the summary. */
    description: z.string().optional(),
    role: z.string(),
    /** Who commissioned it. */
    client: z.string().optional(),
    /** Team size or a short description, e.g. "4 students". */
    team: z.string().optional(),
    status: z.string(),
    stack: z.array(z.string()).default([]),
    /** Further measured values for the data sheet. */
    specs: z
      .array(z.object({ label: z.string(), value: z.string() }))
      .default([]),
    /** The guiding idea, set large under the summary. */
    principle: z.string().optional(),
    /** For team projects: my share and the team's. */
    contribution: z.object({ mine: z.string(), team: z.string() }).optional(),
    decisions: z
      .array(z.object({ title: z.string(), text: z.string() }))
      .min(2)
      .max(3),
    outcome: z.string(),
    /** The title picture, also shown on the home page. */
    cover: plate,
    /** Pictures in the text, each where it explains something. */
    pictures: z.array(placed).max(6).default([]),
    /** Links without a URL stay hidden. */
    links: z
      .array(
        z.object({
          label: z.string(),
          href: z
            .url({ protocol: /^https$/ })
            .startsWith('https://')
            .optional(),
        }),
      )
      .default([]),
    /** The texts are placeholders: the page says so. */
    placeholder: z.boolean().default(false),
    todo: z.string().optional(),
  }),
});

export const collections = { work };
