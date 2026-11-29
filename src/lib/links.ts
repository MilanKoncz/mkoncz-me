import type { Link } from '../data/profile';

/** Placeholder links render without href, so they never pretend to work. */
export const hrefOf = (link: Link): string | undefined =>
  link.href === '#' ? undefined : link.href;
