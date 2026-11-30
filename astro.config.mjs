import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://mkoncz.me',
  // Every page lives at a path with a trailing slash; canonical URLs and the sitemap agree on it.
  trailingSlash: 'always',
  // The depot is a hidden page: noindex and left out of the sitemap.
  integrations: [sitemap({ filter: (page) => !page.includes('/secret/') })],
});
