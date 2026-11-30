---
title: AnyBloks
subtitle: a Blokus adaptation
kind: University project
order: 3
form: board
period: Mar to May 2026
summary: A desktop adaptation of the board game Blokus with four rule variants, computer opponents and multiplayer over a local network or the internet, built by a team of five.
description: AnyBloks, a Blokus adaptation in Java and JavaFX with four rule variants, computer opponents and online multiplayer. A University of Mannheim team project.
role: Network layer, CI/CD and deployment
team: Team of five
status: Completed
specs:
  - label: Submitted
    value: 25 May 2026
  - label: Rule variants
    value: '4'
  - label: Computer opponent levels
    value: '3'
stack:
  - Java 21
  - Maven
  - JavaFX
  - Jetty
  - Jersey
  - WebSockets
  - MongoDB Atlas
  - H2
  - GitLab CI
  - JUnit 5
contribution:
  mine: I built the WebSocket communication between client and server and the central lobby registry. I set up the CI/CD pipeline, deployed the central server on my home server and built the desktop installers. I also contributed to the Maven setup, the REST endpoints, the server tests, LAN hosting and the computer opponents.
  team: The game as a whole, with its rules, the JavaFX interface and the documentation, is the work of the team of five.
decisions:
  - title: Two channels, REST and WebSockets
    text: We used REST for stateless requests such as accounts and statistics, and dedicated WebSockets for live lobby and match events, with typed messages shared by client and server.
  - title: The server owns the game
    text: Game state and move validation stay on the server, so every client receives the same consistent state.
  - title: A server inside the client
    text: For LAN games the host runs an embedded server and clients find it through UDP discovery, so no central deployment is needed. Shared repository interfaces let the server switch between H2 for LAN games and MongoDB Atlas for the central server.
outcome: Handed in on 25 May 2026, with installers for Windows, macOS and Debian-based Linux. GitLab CI ran Spotless, Checkstyle and the JUnit 5 tests and redeployed the central server on every merge into the protected main branch.
cover:
  ratio: 16 / 10
  file: game-classic
  alt: Screenshot of a game of Classic in progress
  caption: A game of Classic.
gallery:
  - ratio: 16 / 10
    file: menu
    alt: Screenshot of the AnyBloks main menu
    caption: The main menu.
  - ratio: 16 / 10
    file: lobby
    alt: Screenshot of the online lobby with open games
    caption: The online lobby.
  - ratio: 16 / 10
    file: trigon
    alt: Screenshot of a game of the Trigon variant with triangular pieces
    caption: Trigon, the variant with triangular pieces.
links: []
placeholder: false
todo: Add the screenshots (game-classic, menu, lobby, trigon) to src/assets/work/anybloks/.
---

In the Software Engineering course at the University of Mannheim, our team of five had to make the board game Blokus playable on a computer: against computer opponents, in real time against other people, and with installers that bundle a Java runtime.

AnyBloks has four rule variants, Classic, Duo, Junior and Trigon, offline single player with three difficulty levels, online and LAN multiplayer with discoverable lobbies and chat, Custom Cup tournaments with configurable rounds and variants, accounts with player statistics, and installers for Windows, macOS and Debian-based Linux.
