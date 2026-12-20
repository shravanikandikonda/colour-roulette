# Colour Roulette

A real-time multiplayer colour guessing game where two players
build hidden candy stacks and take turns guessing colours to
eliminate their opponent's candies.

[Play Colour Roulette](https://colour-roulette.vercel.app/)

## About the Project

Colour Roulette was inspired by a physical candy guessing game.
I built a digital version that allows friends to play together
on a shared device or remotely through private multiplayer rooms.

The project explores real-time communication, server-side game
validation, session recovery and interactive frontend design.

## Features

- Online and offline two-player gameplay
- Private rooms with six-character invitation codes
- Shareable invitation links
- Three difficulty levels
- Hidden candy stacks
- Real-time turn synchronisation
- Server-side move validation
- Automatic reconnection with a 30-second recovery window
- Match statistics and rematches
- Background music and sound effects
- Responsive interface

## How to Play

1. Create a room or join an existing one.
2. Choose a difficulty level when creating a room.
3. Arrange your own candy stack using six available colours.
4. Lock your stack and wait for your opponent.
5. Take turns guessing a colour in your opponent's stack.
6. The opponent removes candies from the bottom up to and
   including the first occurrence of the guessed colour.
7. If the colour is absent, the turn is wasted.
8. The first player to empty their opponent's stack wins.

## Difficulty Levels

| Difficulty | Candies per player |
|------------|-------------------|
| Easy       | 12 |
| Medium     | 15 |
| Hard       | 17 |

## Tech Stack

| Technology | Purpose |
|------------|---------|
| React | User interface |
| TypeScript | Type safety |
| CSS | Styling and animations |
| Node.js | Backend runtime |
| Express.js | HTTP server framework |
| Socket.IO | Real-time communication |
| Web Audio API | Music and sound effects |
| Vercel | Frontend deployment |
| Render | Backend deployment |

## System Architecture

```mermaid
flowchart TD
    A[Player 1 - React Client]
    B[Player 2 - React Client]
    C[Socket.IO Server]
    D[Game Engine]
    E[Room and Session Storage]
    F[Move Validation]
    G[Match Statistics]

    A <--> C
    B <--> C
    C <--> D
    D <--> E
    D --> F
    D --> G
```

## Technical Highlights

### Server-Authoritative Gameplay

The backend manages player turns, validates submitted candy
stacks and calculates eliminations. Each player receives only
their own stack data during gameplay.

### Real-Time Communication

Socket.IO events synchronise player actions, room creation,
turn changes and match results.

### Session Recovery

Session identifiers stored in sessionStorage allow players
to reconnect to interrupted matches within a 30-second window.

### Room Management

JavaScript Maps store active rooms and player sessions in
server memory. Room codes are checked for uniqueness before
creation.

## Local Installation

### Clone the repository

```bash
git clone https://github.com/shravanikandikonda/colour-roulette.git
cd colour-roulette
```

### Start the backend

```bash
cd server
npm install
node index.js
```

### Start the frontend

Open a separate terminal in the project root.

```bash
cd client
npm install
npm run dev
```

Open http://localhost:5173 in your browser.

## Environment Variables

| Variable | Location | Purpose |
|----------|----------|---------|
| CLIENT_URL | Backend | Allowed frontend origin |
| VITE_SERVER_URL | Frontend | Backend server URL |
| PORT | Backend | Server port |

## Current Limitations

- Active matches are stored in server memory.
- Server restarts clear active rooms.
- The free hosting service may introduce a cold-start delay.
- Match history is not permanently stored.

## Future Improvements

- Persistent player profiles
- Global leaderboards
- Match history
- Custom candy themes
- Spectator mode
- Best-of-three matches

## Author

Shravani Kandikonda

[GitHub](https://github.com/shravanikandikonda)