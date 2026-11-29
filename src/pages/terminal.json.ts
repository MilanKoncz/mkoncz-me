/**
 * What the terminal knows, built from profile.ts and the work collection at build time.
 * Loaded only when someone opens the terminal, so no page carries it.
 */
import type { APIRoute } from 'astro';
import { profile } from '../data/profile';
import { stops, totalKm } from '../lib/geo';
import { withHref } from '../lib/links';
import { projectHref, projects, yearOf } from '../lib/work';
import type { TerminalData } from '../eggs/terminal-data';

export const GET: APIRoute = async () => {
  const work = await projects();
  const data: TerminalData = {
    name: profile.name,
    role: profile.role,
    university: profile.university,
    now: {
      institution: profile.now.institution,
      city: profile.now.city,
      period: profile.now.period,
      scholarship: profile.now.scholarship,
    },
    next: {
      title: profile.next.title,
      text: profile.next.text,
      expected: profile.expected,
    },
    route: stops.map((stop) => ({
      name: stop.place.name,
      country: stop.place.country,
      post: stop.post,
      role: stop.place.role,
      ...(stop.arrival ? { km: stop.arrival.km } : {}),
    })),
    totalKm,
    work: work.map((project) => {
      const year = yearOf(project.data.period);
      return {
        slug: project.id,
        title: project.data.title,
        kind: project.data.kind,
        summary: project.data.summary,
        href: projectHref(project),
        ...(year ? { year } : {}),
      };
    }),
    contact: {
      email: profile.contact.email.display,
      href: profile.contact.email.href ?? '',
      links: withHref([...profile.contact.links, profile.contact.cv]).map(
        (link) => ({ label: link.display, href: link.href }),
      ),
    },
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
