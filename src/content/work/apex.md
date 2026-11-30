---
title: APEX
kind: Personal project
order: 1
form: panorama
period: Since Jul 2026
summary: A finance app I built for myself and run on my own server.
description: APEX, a personal finance app by Milan Koncz. Built with Next.js and FastAPI, self-hosted on his own server, in daily use since 2026.
role: Design, development and hosting
team: Solo
status: In use
stack:
  - Next.js
  - React
  - TypeScript
  - FastAPI
  - PostgreSQL
  - Docker
decisions:
  - title: Self-hosted, not a cloud service
    text: My financial data stays on a server I control. I accept the extra work of running, updating and backing it up myself.
  - title: Import first, analysis second
    text: Positions come in from the broker’s exports, and every figure is checked against the statement before a single chart is drawn.
  - title: One typed contract between front end and back end
    text: The API describes every endpoint, and the front end is written against that description, so a change breaks the build instead of the app.
outcome: APEX is in daily use. It shows how my portfolio develops over time, not just what it is worth today, and it runs on hardware I maintain.
cover:
  ratio: 16 / 10
  alt: Screenshot of the APEX dashboard
  caption: Dashboard with the portfolio over time.
gallery:
  - ratio: 16 / 10
    alt: Screenshot of the APEX import view
    caption: Import of a broker statement.
  - ratio: 9 / 19
    alt: Screenshot of APEX on a phone, portfolio overview
    caption: Overview on the phone.
  - ratio: 9 / 19
    alt: Screenshot of APEX on a phone, a single position
    caption: A single position on the phone.
  - ratio: 4 / 3
    alt: Screenshot of the APEX analysis view
    caption: Analysis by asset class.
links:
  - label: Source code
placeholder: true
todo: Replace the placeholder texts, confirm the period, add screenshots and a link.
---

I wanted one place that shows how my investments develop. Banking apps show balances and single transactions, but not the whole picture across accounts and years, and the tools that do are either expensive or want my data on their servers.

So I built APEX for myself: it reads the statements I already get, keeps them in my own database and turns them into views I actually use.
