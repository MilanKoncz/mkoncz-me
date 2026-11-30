/** The shape of /terminal.json. */
export interface TerminalData {
  name: string;
  role: string;
  university: string;
  now: {
    institution: string;
    city: string;
    period: string;
    scholarship: string;
  };
  next: { title: string; text: string; expected: string };
  route: {
    name: string;
    country: string;
    post: number;
    role: string;
    km?: number;
  }[];
  totalKm: number;
  work: {
    slug: string;
    title: string;
    kind: string;
    summary: string;
    year?: string;
    href: string;
  }[];
  contact: {
    email: string;
    href: string;
    links: { label: string; href: string }[];
  };
  languages: { name: string; native: string; lang: string; level: string }[];
}
