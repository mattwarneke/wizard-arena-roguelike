# Working rules

Read `docs/vision.md`, `docs/tricks.md`, `docs/design.md` and `docs/architecture.md` before changing gameplay.

- **Build only what was asked.** The roadmap is an order, not permission to skip ahead.
- **Keep it original.** Do not copy names, spells, numbers, maps, art, text or audio
  from Warcraft, Dota or other games. Genre ideas are fine; make our own version.
- **`src/sim` is pure game rules.** No PixiJS, DOM, wall clock or `Math.random`.
  Time comes from fixed ticks and randomness from a seeded generator.
- **Bots play fair.** They send the same commands as a human and get no hidden
  information. Difficulty changes their reactions, aim and decisions.
- **Balance numbers live in data,** not scattered through logic.
- **Every rule gets a test** in `tests/`. Fix bugs by adding a failing test first.
- **Run `npm run check` before saying work is done.** For visible changes, also play
  it in the browser and look for console errors.
- **Assets need a known licence.** This repo is public, so never commit purchased art
  here (see `docs/art.md`). Record source and licence in
  `docs/assets.md` when the first asset is added. `tools/check-art.mjs` blocks image and
  sound files that are not on its approved list.
- **No networking** until the owner asks for it.
- Trello holds raw ideas; `docs/design.md` holds decisions. Items marked OPEN are the
  owner's call: propose, do not silently decide.

## Working with Matt

- **Matt decides the vibe** and playtests the feel. Mark ideas DECIDED or PROPOSED; only he
  moves one to DECIDED. Write decisions into the docs the same day.
- **Research first:** see how good games solve a mechanic, then design our own version.
- **Small features first,** each with checks, before anything ambitious.
- Give one recommendation and ask one question at a time.
- Passing checks don't prove it feels good. Say exactly what to try, and what nobody has
  played yet.
- Build from small, separate parts that talk through events.
- Mind token use: carry over the intent of old work rather than redoing it at great cost.
