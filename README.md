# wizard-arena-roguelike

Climb a ladder of rival wizards, win tricks from their hats, and stack them into a build
that lets you pull off ridiculous saves. A fast top-down arena game for desktop browsers,
played against bots.

An original game with its own spells, characters, arenas, art and audio, in the
knockback-arena genre popularised by custom maps. The repo name is a
working title.

**Status:** early. Duel an easy, medium or hard bot with a fireball, a lob and a dodge.

## Run it

Needs Node.js 26 (see `.nvmrc`).

```
npm install
npm run art      # only with the private art folder; skip it to use placeholder shapes
npm run dev      # open the local page
npm run check    # type-check, tests and production build
```

## Docs

- [Vision](docs/vision.md): the feeling, the inspirations and the principles
- [Tricks](docs/tricks.md): how powers combine during a run
- [Game design](docs/design.md): the rules, controls, spells and open questions
- [Art direction](docs/art.md): the look, and the art already owned
- [Architecture](docs/architecture.md): how the code is organised
- [Roadmap](docs/roadmap.md): what gets built, in order
- [Genre research](docs/research.md): what we learned, with sources
- [AGENTS.md](AGENTS.md): working rules for AI agents

## Licence

The code and docs are open source under [LICENSE](LICENSE). Artwork is **not** included or
covered: it is licensed separately and kept in a private repo. Without it, the game will
draw simple placeholder shapes.

Ideas live on the [Trello board](https://trello.com/b/73gqUAT1/warlocks-game).
