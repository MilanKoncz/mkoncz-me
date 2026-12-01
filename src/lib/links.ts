/** Links to other sites open in a new tab, without handing this page to the new one. */
export const newTab = { target: '_blank', rel: 'noopener noreferrer' } as const;

/** Whether a link leads to another site (http or https). Mail links and paths on this site do not. */
export const isExternal = (href: string): boolean => /^https?:\/\//.test(href);

/** Links without a URL stay hidden until one is added in the data. */
export const withHref = <T extends { href?: string | undefined }>(
  links: T[],
): (T & { href: string })[] =>
  links.filter((link): link is T & { href: string } => Boolean(link.href));

/** An address as it reads: "https://www.example.com/path/" becomes "example.com/path". */
export function shortUrl(href: string): string {
  const url = new URL(href);
  return (url.host.replace(/^www\./, '') + url.pathname).replace(/\/$/, '');
}
