---
title: APEX
subtitle: Advanced Portfolio EXplorer
kind: Personal project
order: 1
form: panorama
period: Since Jul 2026
summary: A portfolio app for my Trade Republic account that I host on my own server, as a web app, a Windows app and an Android app with a home-screen widget.
description: APEX, a self-hosted portfolio app by Milan Koncz with ETF look-through, a dividend calendar and an AI assistant that names its sources.
role: Design, development and operation
team: Solo
status: In use
specs:
  - label: Automated tests
    value: 1,400+
stack:
  - Next.js
  - React
  - TypeScript
  - Tailwind CSS
  - Python
  - FastAPI
  - PostgreSQL
  - LiteLLM
  - Capacitor
  - Kotlin
  - Docker
  - Cloudflare Tunnel
  - GitHub Actions
principle: Every number is traceable. Missing data shows as a gap, never as zero.
decisions:
  - title: One valuation module for every view
    text: One module decides which positions count, when a dividend is booked and how gaps in the data are handled. Returns, forecasts and every other view use the same rules.
  - title: One origin, nothing public
    text: The browser talks to a single origin and requests are routed through the web frontend, so the API and the database stay on the container network. The server is reached through a Cloudflare tunnel with Zero Trust access, which is why APEX has no public link. Containers run without root privileges, database roles are separate and backups are encrypted.
  - title: An Android app that needs no rebuild
    text: The Capacitor shell loads the deployed web frontend, so interface updates reach Android without rebuilding the app. Kotlin handles the home-screen widget and the fingerprint lock.
outcome: I use APEX for my own portfolio. Over 1,400 automated tests, property-based tests and screenshot comparisons run in GitHub Actions.
cover:
  ratio: 1500 / 667
  file: overview
  alt: "Screenshot of the APEX overview with portfolio value, a value history chart and the day's change by holding"
  caption: "The overview, with the value history and the day's change by holding. Demo data."
pictures:
  - at: problem-1
    ratio: 1509 / 671
    file: world-map
    alt: Screenshot of the APEX world map, a globe with countries shaded by portfolio weight
    caption: The world map, with the portfolio weight of each country. Demo data.
  - at: problem-2
    ratio: 1514 / 673
    file: dividends
    alt: Screenshot of the APEX dividends page with key figures and a bar chart of received and expected dividends per month
    caption: Dividends received and expected, month by month. Demo data.
  - at: problem-3
    ratio: 1511 / 670
    file: assistant
    alt: Screenshot of the APEX chat, where the assistant answers a question about diversification with risk metrics and concentrations
    caption: "The AI assistant on diversification and risk, from the portfolio's own figures. Demo data."
  - at: decision-1
    ratio: 1431 / 636
    file: simulation
    alt: Screenshot of the APEX simulation comparing return, volatility and other metrics before and after leaving out one holding
    caption: 'A simulation: return and risk with one holding left out, on the same rules as every other view. Demo data.'
  - at: decision-3
    ratio: 1236 / 2285
    file: widget
    alt: "Screenshot of an Android home screen with the APEX widget, showing the day's change and the reasons behind three moves"
    caption: "The Android widget, with the day's moves and a short reason for each. Demo data."
links: []
placeholder: false
---

At the time, Trade Republic showed only a few key figures. I wanted to see at a glance how my portfolio is split up, which prices move and why, and I wanted to ask an AI about the whole portfolio.

So I built APEX. It imports the broker's exports and values every position, including savings plans, knock-out certificates, splits and foreign currencies. It shows time-weighted return, correlations and a world map, a dividend calendar with a forecast, yield on cost, and the costs from fees and TER. The ETF look-through breaks ETFs down into countries, sectors and single stocks from the providers' holdings data and shows where they overlap.

An AI assistant with web search explains price moves and names its sources. It can read the data, never change it. A Today page and the Android widget show the day's moves with short reasons.
