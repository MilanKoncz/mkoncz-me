# mkoncz.me

The personal website of Milan Koncz, live at [mkoncz.me](https://www.mkoncz.me).

![The home page of mkoncz.me: a greeting, a portrait with an introduction and the route from Budapest to Seoul](docs/home.webp)

## Concept

The site is laid out like a surveyed route. Milan's way from Budapest (km 0) through Siegburg and Mannheim to Seoul is a line that runs down the whole page. Each place is a stop with its own entries for school, study, work and volunteering, and the open leg points to the next step, a Master's degree. Projects sit on a thinner siding that branches off at Mannheim and joins the route again in Seoul. The clock runs on Seoul time, beside the visitor's own, with the sun in both places. There are a few things to find.

## Technology

- [Astro](https://astro.build) 7 with TypeScript in strict mode
- Native CSS with design tokens as custom properties, no UI library and no CSS framework
- [GSAP](https://gsap.com) with ScrollTrigger for the route animation, native scrolling
- Self-hosted variable fonts through Fontsource (Overpass, Azeret Mono)
- Images served as AVIF and WebP through Astro's image pipeline
- Hosted on [Vercel](https://vercel.com)

## Quality

- Unit tests with `node:test` (70 tests)
- GitHub Actions runs lint, type check and tests on every pull request
- Lighthouse on mobile: 100 for accessibility, best practices and SEO on the home page and the project pages
- Accessibility: contrast of at least AA for all text, touch targets of at least 44 px, keyboard operation, a skip link, and reduced motion and no JavaScript both show the finished state
- Security headers on every route and no cookies

## Run it locally

Requires Node 26 and pnpm.

```sh
pnpm install
pnpm dev       # development server
pnpm test      # unit tests
pnpm build     # production build into dist/
```

`pnpm lint` and `pnpm check` run ESLint and the Astro type check.

## Project structure

```text
src/pages/       routes: home, project pages, legal pages, 404
src/layouts/     base layout and legal layout
src/components/  Astro components for the route, stops and projects
src/content/     project texts as Markdown with a typed schema
src/data/        the content of the home page
src/lib/         clock, time zones, geometry, motion, header logic
src/styles/      design tokens, base and route styles
src/arcade/      extras with their logic and tests
src/eggs/        extras that load on demand
public/          icons, social image, robots.txt
```

© 2026 Milan Koncz. All rights reserved. The code is public for reference; it may not be reused without permission.
