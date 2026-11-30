/**
 * What the terminal knows: a small file system, built from profile.ts and the work collection at build time.
 * Loaded only when someone opens the terminal, so no page carries it.
 */
import type { APIRoute } from 'astro';
import { profile } from '../data/profile';
import { km, latitude, longitude, stops, totalKm } from '../lib/geo';
import { withHref } from '../lib/links';
import { groupsAt } from '../lib/record';
import { projectHref, projects } from '../lib/work';
import type { DirNode, FileNode, TerminalData } from '../eggs/terminal-data';

const file = (lines: string[], href?: string): FileNode => ({
  kind: 'file',
  lines,
  ...(href ? { href } : {}),
});

const dir = (
  children: DirNode['children'],
  href?: string,
  hidden = false,
): DirNode => ({
  kind: 'dir',
  children,
  ...(href ? { href } : {}),
  ...(hidden ? { hidden } : {}),
});

export const GET: APIRoute = async () => {
  const work = await projects();
  const links = withHref([...profile.contact.links, profile.contact.cv]);

  const route: DirNode['children'] = {};
  for (const stop of stops) {
    const place = stop.place;
    const lines = [
      `${place.name}, ${place.country}`,
      `${place.role}.`,
      '',
      `km ${km(stop.post)}`,
      `${latitude(place)} ${longitude(place)}`,
      place.timeZone,
    ];
    if (stop.arrival)
      lines.push(`${km(stop.arrival.km)} km from the stop before`);
    lines.push('', place.story);
    for (const group of groupsAt(place.id)) {
      lines.push('', group.title);
      for (const row of group.rows) {
        lines.push(`  ${row.when}  ${row.entry}`);
        for (const detail of row.details) lines.push(`    ${detail.text}`);
      }
    }
    route[`${place.id}.txt`] = file(lines, `/#${place.id}`);
  }
  route['next.txt'] = file(
    [
      `Next: ${profile.next.title}`,
      'Not reached yet.',
      '',
      profile.next.text,
      '',
      `${km(totalKm)} km so far.`,
    ],
    '/#next',
  );

  const projectsDir: DirNode['children'] = {};
  for (const project of work) {
    const d = project.data;
    const lines = [d.title, d.kind, ''];
    if (d.period) lines.push(`When    ${d.period}`);
    lines.push(`Role    ${d.role}`);
    if (d.team) lines.push(`Team    ${d.team}`);
    lines.push(`Status  ${d.status}`);
    if (d.stack.length) lines.push(`Stack   ${d.stack.join(', ')}`);
    lines.push(
      '',
      d.summary,
      '',
      `open ~/work/${project.id} for the whole page.`,
    );
    const href = projectHref(project);
    projectsDir[project.id] = dir({ 'README.txt': file(lines, href) }, href);
  }

  const data: TerminalData = {
    root: dir(
      {
        'about.txt': file(
          [
            profile.name,
            `${profile.role} at the ${profile.university}.`,
            `Now in ${profile.now.city} at ${profile.now.institution} for ${profile.now.period}, on the ${profile.now.scholarship}.`,
            '',
            profile.intro,
          ],
          '/',
        ),
        'contact.txt': file(
          [
            profile.contact.invitation,
            '',
            `Email     ${profile.contact.email.display}`,
            ...links.map((link) => `${link.label.padEnd(10)}${link.href}`),
          ],
          '/#contact',
        ),
        route: dir(route, '/#route'),
        work: dir(projectsDir, '/#work'),
        legal: dir({
          'legal-notice': dir({}, '/impressum/'),
          privacy: dir({}, '/datenschutz/'),
        }),
        '.secret': dir(
          {
            'README.txt': file([
              'You found the hidden track.',
              'Six games, all drawn in lines.',
              '',
              'cd here to go there, or try ↑ ↑ ↓ ↓ ← → ← → B A on any page.',
            ]),
          },
          '/secret/',
          true,
        ),
      },
      '/',
    ),
    languages: profile.languages.map(({ name, native, lang, level }) => ({
      name,
      native,
      lang,
      level,
    })),
  };
  return new Response(JSON.stringify(data), {
    headers: { 'Content-Type': 'application/json' },
  });
};
