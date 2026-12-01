---
title: Enactus Mannheim website
kind: Website for a student association
order: 2
form: sheet
period: Since Aug 2026
summary: The website of Enactus Mannheim e.V. for students, partners and the Enactus network, with an admin panel that the board runs without code changes.
description: The Enactus Mannheim website by Milan Koncz, bilingual, with applications, Ideathon and an admin panel for the board. Live since September 2026.
role: Concept and development (sole developer)
client: Board of Enactus Mannheim e.V.
status: Live
specs:
  - label: Live since
    value: Sep 2026
  - label: Unit and integration tests
    value: '~1,900'
  - label: End-to-end tests
    value: '~430'
stack:
  - Next.js
  - React
  - TypeScript
  - Tailwind CSS
  - next-intl
  - Zod
  - Neon Postgres
  - Vercel
  - Resend
  - Vitest
  - Playwright
decisions:
  - title: Content that cannot break the live site
    text: Translated text sits in message files and facts in content files validated with Zod, so a typo at a board handover breaks the build instead of the site. Records that change often, such as recruiting windows, events and jobs, live in the database and are edited in the admin panel.
  - title: Privacy by design
    text: A honeypot and a signed time token replace a captcha. Applications and CVs are deleted six months after the application window closes, by a daily job. CVs sit in private storage that is only reachable through an authenticated route. YouTube videos load through youtube-nocookie only after a click, and the fonts are self-hosted.
  - title: Store first, notify second
    text: Forms are validated on the client and the server with the same schemas, and a submission is stored before any mail is sent. If a mail fails, the record is still there and the board can resend it from the admin panel.
outcome: Live since September 2026 at enactus-mannheim.com. About 1,900 unit and integration tests and about 430 end-to-end tests in Chromium and WebKit run alongside accessibility checks and time-zone tests. Two incidents left lasting guards. The system status page now detects migrations that were not applied, and a regression test covers an inherited cache setting that had caused a burst of ISR writes.
cover:
  ratio: 1520 / 690
  file: home
  alt: Screenshot of the Enactus Mannheim home page with the logo, the line We are Entrepreneurship and a row of partner logos
  caption: The home page, with the partner companies below the opening.
pictures:
  - at: problem-2
    ratio: 1510 / 688
    file: ideathon
    alt: Screenshot of the Ideathon page with the headline From idea to pitch, the UN Sustainable Development Goals and the prize money
    caption: The Ideathon page, four days from idea to pitch.
  - at: problem-3
    ratio: 1510 / 690
    file: interviews
    alt: "Screenshot of the admin panel's interview planning matrix with time slots over two days; applicant names are hidden"
    caption: 'Interview planning in the admin panel: who is free when. Names hidden.'
  - at: decision-2
    ratio: 1502 / 686
    file: system-status
    alt: "Screenshot of the admin panel's system status page with the last and next run of the deletion job and a log of recent jobs"
    caption: The system status page, with every run of the daily deletion job.
links:
  - label: Website
    href: https://www.enactus-mannheim.com
  - label: Source code
    href: https://github.com/Enactus-Mannheim-eV/website
placeholder: false
---

Enactus Mannheim needed a website for three audiences: students who should want to join, corporate partners who should see that the association delivers, and the wider Enactus network. The board also needed to run recruiting, events and incoming messages itself, without a code change.

The public site is bilingual, German with English under /en: projects, events with a calendar, the process in eight stations with stage gates, partners, jobs, the Ideathon and the InnoLab. Applicants rank their preferred areas with a statement, upload a PDF CV and pick interview time slots. The application window runs with a countdown in Berlin time, and visitors can sign up for a notification when it opens, with double opt-in and no information leak.

The board works in an admin panel with about twelve areas, from applications with CSV export and CV download to interview planning as a matrix, contact messages with a spam tab, mail status with resending and a system status page.
