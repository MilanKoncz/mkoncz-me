---
title: Blokus
kind: University project
order: 3
form: board
summary: A digital version of the board game Blokus, built as a software engineering project at university.
description: A networked digital version of the board game Blokus in Java and JavaFX, built by Milan Koncz in a software engineering course.
role: Development
team: Student team
status: Completed
stack:
  - Java
  - JavaFX
  - Jetty
  - WebSockets
  - MongoDB
specs:
  - label: Fields
    value: 20 × 20
  - label: Pieces per player
    value: '21'
decisions:
  - title: Client and server from the start
    text: The game state lives on the server and the clients only show it, so a networked game and a local game follow the same rules.
  - title: Rules in a shared module
    text: Client and server use the same code to check a move, so a move the board accepts is never rejected by the server.
outcome: The game was completed and handed in as part of the software engineering course at the University of Mannheim. It can be played over the network.
cover:
  ratio: 1 / 1
  alt: Screenshot of the Blokus game board
  caption: A game in progress.
gallery:
  - ratio: 16 / 10
    alt: Screenshot of the Blokus lobby with open games
    caption: Lobby with open games.
  - ratio: 4 / 3
    alt: Screenshot of the end of a Blokus game with the scores
    caption: End of a game and the scores.
  - ratio: 1 / 1
    alt: Screenshot of the Blokus board early in a game
    caption: The board after the first rounds.
links:
  - label: View code
placeholder: true
todo: Replace the placeholder texts, add the year, confirm my role and the team, add screenshots and the repository link.
---

The course asked for a complete piece of software built as a team: requirements, design, code and tests. We chose Blokus because its rules are simple to explain and hard to get right, with 21 pieces per player, corner contact and no edge contact.

The project was as much about working as a team on one code base as it was about the game itself.
