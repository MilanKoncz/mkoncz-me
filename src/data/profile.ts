import type { ImageMetadata } from 'astro';

/** Brands with a mark beside their link. */
export type Brand = 'linkedin' | 'github';

/**
 * Single source of content for the site.
 * Anything marked `todo` is a placeholder that still needs confirmation.
 */

export interface Link {
  label: string;
  /** Without a URL the link stays hidden until one is added. */
  href?: string;
  /** Visible text, e.g. a handle or an address. */
  display: string;
  /** Brand mark shown before the text. */
  icon?: Brand;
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

export interface Entry {
  title: string;
  org?: string;
  /** Official website of the organisation, checked by hand. Without one the name is not linked. */
  orgUrl?: string;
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
  /** The awarding body, where the name does not already say it. */
  org?: string;
  /** Official website of the awarding body, checked by hand. */
  url?: string;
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
  /** One short paragraph for the opening; also the description in structured data and the terminal. */
  intro: string;
  /** When I am open to internships or work. Not shown until text is set. */
  availability: { text?: string; todo?: string };
  places: Place[];
  legs: Leg[];
  languages: Language[];
  /** Newest first. */
  education: Entry[];
  /** Newest first. */
  experience: Experience[];
  certifications: Entry[];
  awards: Award[];
  contact: {
    invitation: string;
    email: Link;
    links: Link[];
    cv: Link;
  };
  /** Details for the legal notice. */
  legal: {
    /** Postal address, one line per entry. */
    address: string[];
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
    'I study Business Information Systems at the University of Mannheim and build web software, down to the servers it runs on. This year I am at Korea University in Seoul on the Global KU Scholarship. The German Academic Scholarship Foundation supports my studies.',
  availability: {
    todo: 'Add a line such as "Open to internships from summer 2027" once dates are clear.',
  },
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
      story: 'Hungarian is one of my two native languages.',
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
        'Siegburg lies near Bonn. I went to school here, at the Anno-Gymnasium.',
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
        'Business Information Systems joins technology and management. I like both halves: writing the code, and deciding what it is for, who runs it and how it stays secure.',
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
  ],
  education: [
    {
      title: 'Exchange Student',
      org: 'Korea University',
      orgUrl: 'https://www.korea.edu/sites/en/index.do',
      place: 'seoul',
      period: 'Aug 2026 to Jul 2027',
      note: 'Business Information Systems',
    },
    {
      title: 'B.Sc. Business Information Systems',
      org: 'University of Mannheim',
      orgUrl: 'https://www.uni-mannheim.de/en/',
      place: 'mannheim',
      period: 'Sep 2024 to Aug 2027',
    },
    {
      title: 'Abitur',
      org: 'Anno-Gymnasium Siegburg',
      orgUrl: 'https://anno-gymnasium-su.de/',
      place: 'siegburg',
      period: '2016 to 2024',
    },
  ],
  experience: [
    {
      kind: 'volunteering',
      title: 'Member, Finance and Education',
      org: 'STADS Mannheim e.V.',
      orgUrl: 'https://www.stads.de/',
      place: 'mannheim',
      period: 'Since Feb 2026',
      note: 'Automating processes with Python and Power BI. I lead the SQL course in 2026.',
    },
    {
      kind: 'volunteering',
      title: 'Project Manager',
      org: 'Google Developer Groups on Campus Mannheim',
      todo: 'No link: the chapter page on gdg.community.dev was archived (404, checked 2026-11-30).',
      place: 'mannheim',
      period: 'Mar to Aug 2025',
    },
    {
      kind: 'employment',
      title: 'Student Assistant',
      org: 'University IT, University of Mannheim',
      orgUrl: 'https://www.uni-mannheim.de/en/it/',
      place: 'mannheim',
      period: 'Feb 2025 to Aug 2026',
      note: 'Developing and integrating university software, and running server infrastructure.',
    },
    {
      kind: 'volunteering',
      title: 'Head of Information Technology',
      org: 'Enactus Mannheim e.V.',
      orgUrl: 'https://www.enactus-mannheim.com/',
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
      title: 'Certified Data Protection Officer',
      org: 'Marco Becker Management Consultants',
      orgUrl: 'https://marco-becker.eu/',
      place: 'mannheim',
      period: 'Nov 2026',
    },
  ],
  awards: [
    {
      name: 'German Academic Scholarship Foundation',
      original: 'Studienstiftung des deutschen Volkes',
      url: 'https://www.studienstiftung.de/en',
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
      name: 'Online scholarship',
      org: 'e-fellows.net',
      url: 'https://www.e-fellows.net/',
      date: 'Jun 2026',
      place: 'mannheim',
    },
  ],
  contact: {
    invitation: 'Questions about my work, a programme or an internship?',
    email: {
      label: 'Email',
      href: 'mailto:milan@mkoncz.me',
      display: 'milan@mkoncz.me',
    },
    links: [
      {
        label: 'LinkedIn',
        href: 'https://www.linkedin.com/in/milankoncz/',
        display: 'LinkedIn',
        icon: 'linkedin',
      },
      {
        label: 'GitHub',
        href: 'https://github.com/MilanKoncz',
        display: 'GitHub',
        icon: 'github',
      },
    ],
    cv: {
      label: 'CV',
      display: 'Download CV (PDF)',
      todo: 'Add PDF.',
    },
  },
  legal: {
    address: ['Seeburgstraße 18', '36110 Schlitz', 'Germany'],
  },
};

/** Look up a place by id. Throws if the id is unknown. */
export function place(id: PlaceId): Place {
  const found = profile.places.find((p) => p.id === id);
  if (!found) throw new Error(`Unknown place: ${id}`);
  return found;
}
