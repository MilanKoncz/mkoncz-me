/**
 * Single source of content for the site.
 * Anything marked `todo` is a placeholder that still needs confirmation.
 */

export interface Link {
  label: string;
  href: string;
  /** Visible text, e.g. a handle or an address. */
  display: string;
  todo?: string;
}

export type PlaceId = 'siegburg' | 'mannheim' | 'seoul';

export interface Place {
  id: PlaceId;
  name: string;
  country: string;
  /** Decimal degrees, north positive. */
  lat: number;
  /** Decimal degrees, east positive. */
  lon: number;
  timeZone: string;
  /** What this place is in the story. */
  role: string;
  period: string;
  /** One or two sentences for this stop on the route. */
  story: string;
}

export interface Leg {
  from: PlaceId;
  to: PlaceId;
  /** Great-circle distance in kilometres, rounded. */
  km: number;
}

export interface Language {
  name: string;
  /** The language's name for itself. */
  native: string;
  /** BCP 47 tag for the native name. */
  lang: string;
  level: string;
  todo?: string;
}

export interface Picture {
  /** CSS aspect-ratio value, e.g. "4 / 5". */
  ratio: string;
  alt: string;
  /** Short description of what the picture shows. */
  caption?: string;
  todo: string;
}

export type ProjectId = 'apex' | 'enactus' | 'blokus';

export interface Project {
  id: ProjectId;
  title: string;
  kind: string;
  year?: string;
  summary: string;
  facts: string[];
  /** What I did on the project. */
  role: string;
  status: string;
  /** Further measured values for the data sheet. */
  specs?: { label: string; value: string }[];
  link: Link;
  image: Picture;
  todo?: string;
}

export interface Entry {
  title: string;
  org?: string;
  place?: string;
  period: string;
  /** Short periods for the timetable, one line each. Defaults to `period`. */
  periods?: string[];
  note?: string;
  todo?: string;
}

export interface Award {
  name: string;
  /** Original name where it differs from the English one. */
  original?: string;
  year?: string;
  note?: string;
  /** The place the award belongs to, if it is tied to one. */
  place?: PlaceId;
  todo?: string;
}

export interface Profile {
  name: string;
  givenName: string;
  familyName: string;
  domain: string;
  role: string;
  university: string;
  degree: string;
  expected: string;
  next: {
    title: string;
    text: string;
  };
  now: {
    institution: string;
    city: string;
    country: string;
    period: string;
    scholarship: string;
  };
  /** One short paragraph for the opening. */
  intro: string;
  places: Place[];
  legs: Leg[];
  languages: Language[];
  /** Newest first. */
  education: Entry[];
  /** Newest first. */
  experience: Entry[];
  certifications: Entry[];
  awards: Award[];
  projects: Project[];
  contact: {
    invitation: string;
    email: Link;
    links: Link[];
    cv: Link;
  };
  portrait: Picture;
}

export const profile: Profile = {
  name: 'Milan Koncz',
  givenName: 'Milan',
  familyName: 'Koncz',
  domain: 'mkoncz.me',
  role: 'Business Informatics student',
  university: 'University of Mannheim',
  degree: 'B.Sc. Business Informatics',
  expected: '2027',
  next: {
    title: 'A Master’s in Data Science and AI',
    text: 'I want to go deeper into data science and AI.',
  },
  now: {
    institution: 'Korea University',
    city: 'Seoul',
    country: 'South Korea',
    period: '2026/27',
    scholarship: 'Global KU Scholarship',
  },
  intro:
    'I study Business Informatics at the University of Mannheim. I build software, and I run what I build. This year I am on exchange at Korea University in Seoul.',
  places: [
    {
      id: 'siegburg',
      name: 'Siegburg',
      country: 'Germany',
      lat: 50.7998,
      lon: 7.2075,
      timeZone: 'Europe/Berlin',
      role: 'Where I grew up',
      period: 'Home',
      story:
        'I grew up in Siegburg, near Bonn, in a family with Hungarian roots.',
    },
    {
      id: 'mannheim',
      name: 'Mannheim',
      country: 'Germany',
      lat: 49.4833,
      lon: 8.4625,
      timeZone: 'Europe/Berlin',
      role: 'Where I study',
      period: 'B.Sc., expected 2027',
      story:
        'Business Informatics sits where technology meets management. I like both halves: writing the code, and deciding what it is for, who runs it and how it stays secure.',
    },
    {
      id: 'seoul',
      name: 'Seoul',
      country: 'South Korea',
      lat: 37.5894,
      lon: 127.0323,
      timeZone: 'Asia/Seoul',
      role: 'Where I am now',
      period: '2026/27',
      story:
        'I am spending this academic year on exchange at Korea University.',
    },
  ],
  legs: [
    { from: 'siegburg', to: 'mannheim', km: 171 },
    { from: 'mannheim', to: 'seoul', km: 8610 },
  ],
  languages: [
    {
      name: 'German',
      native: 'Deutsch',
      lang: 'de',
      level: 'Native',
      todo: 'Confirm level.',
    },
    {
      name: 'Hungarian',
      native: 'Magyar',
      lang: 'hu',
      level: 'Family language',
      todo: 'Confirm level.',
    },
    {
      name: 'English',
      native: 'English',
      lang: 'en',
      level: 'Fluent',
      todo: 'Confirm level.',
    },
    { name: 'Korean', native: '한국어', lang: 'ko', level: 'B1' },
  ],
  education: [
    {
      title: 'Exchange year',
      org: 'Korea University',
      place: 'Seoul',
      period: '2026/27',
      note: 'Global KU Scholarship',
    },
    {
      title: 'B.Sc. Business Informatics',
      org: 'University of Mannheim',
      place: 'Mannheim',
      period: 'Expected 2027',
      todo: 'Add the year studies began.',
    },
  ],
  experience: [
    {
      title: 'Student Assistant',
      org: 'University IT, University of Mannheim',
      place: 'Mannheim',
      period: 'Feb 2025 to Aug 2026, again from Jan 2027',
      periods: ['Feb 2025 to Aug 2026', 'From Jan 2027'],
      todo: 'Add one sentence on what the role involves. Check the dates against the exchange year.',
    },
  ],
  certifications: [
    {
      title: 'Certified Data Protection Officer',
      period: '2026',
      todo: 'Name the issuing body.',
    },
  ],
  awards: [
    {
      name: 'German Academic Scholarship Foundation',
      original: 'Studienstiftung des deutschen Volkes',
      todo: 'Add the year.',
    },
    {
      name: 'e-fellows.net scholarship',
      todo: 'Add the year.',
    },
    {
      name: 'Global KU Scholarship',
      year: '2026/27',
      note: 'Korea University, for the exchange year.',
      place: 'seoul',
    },
  ],
  projects: [
    {
      id: 'apex',
      title: 'APEX',
      kind: 'Personal project',
      summary: 'A finance app I built for myself and run on my own server.',
      facts: ['Designed and built by me.', 'Self-hosted on my own server.'],
      role: 'Design, development and hosting',
      status: 'In use',
      link: {
        label: 'APEX',
        href: '#',
        display: 'View project',
        todo: 'Add link.',
      },
      image: {
        ratio: '16 / 10',
        alt: 'Screenshot of APEX',
        caption: 'APEX, main screen.',
        todo: 'Add a screenshot and describe it.',
      },
      todo: 'Add the year.',
    },
    {
      id: 'enactus',
      title: 'Enactus Mannheim website',
      kind: 'Student association',
      year: '2026',
      summary:
        'The new website for Enactus Mannheim, with an admin panel for applications, the newsletter and event sign-ups.',
      facts: [
        'Admin panel for applications, newsletter and events.',
        'Live since September 2026.',
      ],
      role: 'Development',
      status: 'Live since September 2026',
      link: {
        label: 'Enactus Mannheim',
        href: '#',
        display: 'Visit website',
        todo: 'Add URL.',
      },
      image: {
        ratio: '16 / 10',
        alt: 'Screenshot of the Enactus Mannheim website',
        caption: 'Enactus Mannheim, home page.',
        todo: 'Add a screenshot and describe it.',
      },
      todo: 'Confirm my role on the project.',
    },
    {
      id: 'blokus',
      title: 'Blokus',
      kind: 'University project',
      summary:
        'A digital version of the board game Blokus, built as a software engineering project at university.',
      facts: ['Software engineering project.', 'University of Mannheim.'],
      role: 'Development',
      status: 'Completed',
      specs: [{ label: 'Board', value: '20 × 20 fields' }],
      link: {
        label: 'Blokus',
        href: '#',
        display: 'View code',
        todo: 'Add repository link.',
      },
      image: {
        ratio: '1 / 1',
        alt: 'Screenshot of the Blokus game board',
        caption: 'Blokus, a game in progress.',
        todo: 'Add a screenshot and describe it.',
      },
      todo: 'Add the year and confirm my role.',
    },
  ],
  contact: {
    invitation: 'Questions about my work, a programme or an internship?',
    email: {
      label: 'Email',
      href: 'mailto:hello@mkoncz.me',
      display: 'hello@mkoncz.me',
      todo: 'Confirm address.',
    },
    links: [
      {
        label: 'GitHub',
        href: '#',
        display: 'GitHub',
        todo: 'Add profile URL.',
      },
      {
        label: 'LinkedIn',
        href: '#',
        display: 'LinkedIn',
        todo: 'Add profile URL.',
      },
    ],
    cv: {
      label: 'CV',
      href: '#',
      display: 'Download CV (PDF)',
      todo: 'Add PDF.',
    },
  },
  portrait: {
    ratio: '4 / 5',
    alt: 'Portrait of Milan Koncz',
    todo: 'Add photo.',
  },
};

/** Look up a place by id. Throws if the id is unknown. */
export function place(id: PlaceId): Place {
  const found = profile.places.find((p) => p.id === id);
  if (!found) throw new Error(`Unknown place: ${id}`);
  return found;
}
