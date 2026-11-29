/** Links without a URL stay hidden until one is added in the data. */
export const withHref = <T extends { href?: string | undefined }>(
  links: T[],
): (T & { href: string })[] =>
  links.filter((link): link is T & { href: string } => Boolean(link.href));
