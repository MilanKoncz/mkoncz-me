---
title: Enactus Mannheim website
kind: Student association
order: 2
form: sheet
period: Since Jul 2026
summary: The new website for Enactus Mannheim, with an admin panel for applications, the newsletter and event sign-ups.
description: The new Enactus Mannheim website by Milan Koncz, with an admin panel for applications, the newsletter and event sign-ups. Live since 2026.
role: Development
status: Live
specs:
  - label: Online since
    value: Sep 2026
stack:
  - Next.js
  - React
  - TypeScript
  - Tailwind CSS
  - Neon Postgres
  - Resend
  - Vercel
decisions:
  - title: One admin panel instead of three tools
    text: Applications, the newsletter and event sign-ups used to live in separate forms and spreadsheets. Now the board manages all three in one place.
  - title: Content the board can change without me
    text: Texts, dates and team members are edited in the panel, so the site stays current when the people who run it change every year.
  - title: Hosting that needs no server of its own
    text: The site runs on a managed platform with a managed database, so a student association does not have to maintain infrastructure.
outcome: The site has been live since September 2026. Applications for the new semester and sign-ups for events already run through it.
cover:
  ratio: 16 / 10
  alt: Screenshot of the Enactus Mannheim home page
  caption: Home page.
gallery:
  - ratio: 16 / 10
    alt: Screenshot of the admin panel with incoming applications
    caption: Admin panel, applications.
  - ratio: 9 / 19
    alt: Screenshot of the website on a phone, home page
    caption: Home page on the phone.
  - ratio: 9 / 19
    alt: Screenshot of the website on a phone, event sign-up
    caption: Event sign-up on the phone.
  - ratio: 16 / 10
    alt: Screenshot of the newsletter editor in the admin panel
    caption: Admin panel, newsletter.
links:
  - label: Visit website
    href: https://www.enactus-mannheim.com/
placeholder: true
todo: Replace the placeholder texts, confirm my role and the team, add screenshots.
---

Enactus Mannheim needed a website that does more than present the association. Applications, the newsletter and event sign-ups ran through separate tools, and every hand-over between boards meant new logins and lost data.

The new site brings the public pages and the internal work together, built so that the next board can run it without me.
