import type { ImageMetadata } from 'astro';
import seoulPhoto from '../assets/seoul-korea-university.jpg';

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

export type PlaceId = 'budapest' | 'siegburg' | 'mannheim' | 'seoul';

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
  /** Optional photo taken at this place. Stops without one show no placeholder. */
  photo?: Photo;
}

export interface Photo {
  src: ImageMetadata;
  /** English alt text. */
  alt: string;
  /** Short line under the photo. */
  caption?: string;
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
  /** The stop this entry belongs to. */
  place: PlaceId;
  /** Shown on the left axis. A row without a period stays hidden. */
  period?: string;
  /** One sentence on what it involves. */
  note?: string;
  todo?: string;
}

export interface Experience extends Entry {
  kind: 'employment' | 'volunteering';
}

export interface Award {
  name: string;
  /** Original name where it differs from the English one. */
  original?: string;
  /** When it was awarded. A row without a date stays hidden. */
  date?: string;
  note?: string;
  /** The stop where it was awarded. */
  place: PlaceId;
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
  experience: Experience[];
  certifications: Entry[];
  awards: Award[];
  projects: Project[];
  contact: {
    invitation: string;
    email: Link;
    links: Link[];
    cv: Link;
  };
}

export const profile: Profile = {
  name: 'Milan Koncz',
  givenName: 'Milan',
  familyName: 'Koncz',
  domain: 'mkoncz.me',
  role: 'Business Information Systems student',
  university: 'University of Mannheim',
  degree: 'B.Sc. Business Information Systems',
  expected: '2027',
  next: {
    title: 'A Master’s degree',
    text: 'Computer science, data or AI. Deciding in 2027.',
  },
  now: {
    institution: 'Korea University',
    city: 'Seoul',
    country: 'South Korea',
    period: '2026/27',
    scholarship: 'Global KU Scholarship',
  },
  intro:
    'I study Business Information Systems at the University of Mannheim. I build software, and I run what I build. This year I am on exchange at Korea University in Seoul.',
  places: [
    {
      id: 'budapest',
      name: 'Budapest',
      country: 'Hungary',
      lat: 47.4979,
      lon: 19.0402,
      timeZone: 'Europe/Budapest',
      role: 'Where I was born',
      period: 'Born',
      story: 'My Hungarian roots start here.',
    },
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
        'I grew up in Siegburg, near Bonn, and went to school at the Anno-Gymnasium.',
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
        'Business Information Systems sits where technology meets management. I like both halves: writing the code, and deciding what it is for, who runs it and how it stays secure.',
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
      photo: {
        src: seoulPhoto,
        alt: 'Milan Koncz smiling, in a navy sweater over a white collar, on the lawn in front of a stone building at Korea University.',
        caption: 'At Korea University.',
      },
    },
  ],
  legs: [
    { from: 'budapest', to: 'siegburg', km: 934 },
    { from: 'siegburg', to: 'mannheim', km: 171 },
    { from: 'mannheim', to: 'seoul', km: 8610 },
  ],
  languages: [
    { name: 'German', native: 'Deutsch', lang: 'de', level: 'Native' },
    { name: 'Hungarian', native: 'Magyar', lang: 'hu', level: 'Native' },
    {
      name: 'English',
      native: 'English',
      lang: 'en',
      level: 'Full professional',
    },
    { name: 'Korean', native: '한국어', lang: 'ko', level: 'B1' },
    { name: 'Latin', native: 'Latina', lang: 'la', level: 'Elementary' },
  ],
  education: [
    {
      title: 'Exchange Student',
      org: 'Korea University',
      place: 'seoul',
      period: 'Aug 2026 to Jul 2027',
      note: 'Business Information Systems',
    },
    {
      title: 'B.Sc. Business Information Systems',
      org: 'University of Mannheim',
      place: 'mannheim',
      period: 'Sep 2024 to Aug 2027',
    },
    {
      title: 'Abitur',
      org: 'Anno-Gymnasium Siegburg',
      place: 'siegburg',
      period: '2016 to 2024',
    },
  ],
  experience: [
    {
      kind: 'volunteering',
      title: 'Member, Finance and Education',
      org: 'STADS Mannheim e.V.',
      place: 'mannheim',
      period: 'Since Feb 2026',
      note: 'Automating processes with Python and Power BI. I lead the SQL course in 2026.',
    },
    {
      kind: 'volunteering',
      title: 'Project Manager',
      org: 'Google Developer Groups on Campus Mannheim',
      place: 'mannheim',
      period: 'Mar to Aug 2025',
    },
    {
      kind: 'employment',
      title: 'Student Assistant',
      org: 'University IT, University of Mannheim',
      place: 'mannheim',
      period: 'Feb 2025 to Aug 2026',
      note: 'Developing and integrating university software, and running server infrastructure.',
    },
    {
      kind: 'volunteering',
      title: 'Head of Information Technology',
      org: 'Enactus Mannheim e.V.',
      place: 'mannheim',
      period: 'Since Sep 2024',
      note: 'The association’s website and IT infrastructure.',
    },
    {
      kind: 'employment',
      title: 'Private Tutor',
      place: 'siegburg',
      period: 'Since 2023',
      note: 'Mathematics, computer science and English.',
    },
  ],
  certifications: [
    {
      title: 'Data Protection Officer',
      org: 'Marco Becker Management Consultants',
      place: 'mannheim',
      period: 'Nov 2026',
    },
  ],
  awards: [
    {
      name: 'German Academic Scholarship Foundation',
      original: 'Studienstiftung des deutschen Volkes',
      date: 'Nov 2026',
      place: 'mannheim',
    },
    {
      name: 'Global KU Scholarship',
      date: 'Oct 2026',
      note: 'Korea University, for the exchange year.',
      place: 'seoul',
    },
    {
      name: 'e-fellows.net scholarship',
      date: 'Jun 2026',
      place: 'mannheim',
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
};

/** Look up a place by id. Throws if the id is unknown. */
export function place(id: PlaceId): Place {
  const found = profile.places.find((p) => p.id === id);
  if (!found) throw new Error(`Unknown place: ${id}`);
  return found;
}
