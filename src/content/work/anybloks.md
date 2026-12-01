---
title: AnyBloks
subtitle: a Blokus adaptation
kind: University project
order: 3
form: board
period: Mar to May 2026
summary: A desktop adaptation of the board game Blokus with four rule variants, computer opponents and multiplayer over a local network or the internet, built by a team of five.
description: AnyBloks, a Blokus adaptation in Java and JavaFX with four rule variants, computer opponents and online multiplayer. A University of Mannheim team project.
role: Network layer, AI logic and CI/CD
team: Team of five
status: Completed
specs:
  - label: Rule variants
    value: '4'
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
  mine: I built the WebSocket communication between client and server, the central lobby registry and the game AI for the computer opponents. I set up the CI/CD pipeline, deployed the central server on my home server and built the desktop installers. I also contributed to the Maven setup, the REST endpoints, the server tests and LAN hosting.
  team: The game as a whole, with its rules, the JavaFX interface and the documentation, is the work of the team of five.
decisions:
  - title: Two channels, REST and WebSockets
    text: We used REST for stateless requests such as accounts and statistics, and dedicated WebSockets for live lobby and match events, with typed messages shared by client and server.
  - title: The server owns the game
    text: Game state and move validation stay on the server, so every client receives the same consistent state.
  - title: A server inside the client
    text: For LAN games the host runs an embedded server and clients find it through UDP discovery, so no central deployment is needed. Shared repository interfaces let the server switch between H2 for LAN games and MongoDB Atlas for the central server.
outcome: The project received a perfect grade. It was handed in on 25 May 2026, with installers for Windows, macOS and Debian-based Linux. GitLab CI ran Spotless, Checkstyle and the JUnit 5 tests and redeployed the central server on every merge into the protected main branch.
cover:
  ratio: 1534 / 845
  file: menu
  alt: Screenshot of the AnyBloks main menu with buttons to create or join a game, Custom Cup, single player and settings
  caption: The main menu.
pictures:
  - at: problem-1
    ratio: 1528 / 839
    file: game-classic
    alt: Screenshot of a Classic game with the player list and scores, the board, a timer, the remaining pieces and the chat
    caption: A game of Classic against three computer opponents.
  - at: problem-2
    ratio: 1527 / 846
    file: trigon
    alt: Screenshot of a game of the Trigon variant with triangular pieces on a hexagonal board
    caption: Trigon, with triangular pieces on a hexagonal board.
  - at: decision-1
    ratio: 1535 / 857
    file: lobby
    alt: Screenshot of a game lobby with the variant Classic selected, two computer opponents with their difficulty, the time limit and a chat
    caption: 'A lobby before the start: variant, computer opponents with their level, and chat, all live over WebSockets.'
  - at: decision-3
    ratio: 1522 / 846
    file: hosting
    alt: Screenshot of the choice between the central server and hosting on this device for a LAN game
    caption: The choice between the central server and a game hosted on this device.
links: []
placeholder: false
---

In the Software Engineering course at the University of Mannheim, our team of five had to make the board game Blokus playable on a computer: against computer opponents, in real time against other people, and with installers that bundle a Java runtime.

AnyBloks has four rule variants, Classic, Duo, Junior and Trigon, offline single player with three difficulty levels, online and LAN multiplayer with discoverable lobbies and chat, Custom Cup tournaments with configurable rounds and variants, accounts with player statistics, and installers for Windows, macOS and Debian-based Linux.
