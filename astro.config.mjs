import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://www.mkoncz.me',
  // Every page lives at a path with a trailing slash; canonical URLs and the sitemap agree on it.
  trailingSlash: 'always',
  // The styles are small: inline on every page, so first paint waits for no request but the page itself.
  build: { inlineStylesheets: 'always' },
  // The depot is a hidden page: noindex and left out of the sitemap.
  integrations: [sitemap({ filter: (page) => !page.includes('/secret/') })],
});
