# Architecture

TypeScript, Vite, PixiJS and Vitest. No server.

```
human input ─┐
             ├─> commands ─> src/sim (fixed ticks) ─> state + events ─> src/client
bots ────────┘
```

- `src/sim/`: movement, spells, collisions, knockback, rounds and bots. Deterministic:
  same seed and commands give the same match. Compiled without browser types, so
  accidental DOM use fails the type-check.
- `src/client/`: PixiJS rendering, input, camera, sound and menus. Reads sim state and
  never changes it directly. Draws between ticks for smoothness.
  `stage.ts` runs the loop, `actor.ts` draws one wizard, `ground.ts` draws the arena.
- `src/sim/steer.ts`: finds a way round pillars. Bots will use it too.
- `src/sim/bot.ts`: the rivals. `tests/arena-match.ts` plays them against each other to
  check balance.
- `src/sim/practice.ts`: the practice target. It sends commands like any player or bot.
- `tests/`: run the sim without a browser, including bot-versus-bot matches for balance.

Planned conventions: 60 ticks per second; units in metres and seconds; flat 2D positions
in the sim; spells and arenas defined as data. Walking velocity and
knockback velocity stay separate so steering never erases a hit.

Commands plus a deterministic sim also leave a route to online play later. That is a side
benefit, not something to build for now.
