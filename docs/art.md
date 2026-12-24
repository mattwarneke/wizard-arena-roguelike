# Art direction

**DECIDED:** painted characters and ground with glowing cartoon magic, using art already
owned. No pixel art: the two styles clash side by side.

Paths start from `Documents/Code`. **TD** is
`UnityTD/UnityTD/LabyrinthTowerDefense/Assets`.

## What we have

| Need | Source | Verdict |
|---|---|---|
| Wizards | TD `Prefabs/Units/Sprites/Characters New` (MiMU, 2D SD Character Human Pack) | Use. Mage, wizard, witch and priest outfits in separate parts, so they recolour well |
| Movement and reactions | TD `Prefabs/Units/Animations/Heroes/NewAnimations` | Use as reference: idle, run, hurt, fall, roll, die |
| Casting | Same folder: `push`, `pull`, `buff-up`, `attack-swing`, `attack-smash` | Use. No clip is named "cast", but these suit it |
| Fire magic | `Assets/Effects`, `Assets/Projectiles/Fireball` | Use. Fireball, circling fireballs, slash, falling flame, ring, two walls. Mostly red, blue, green and pink |
| Ice and arcane | `Assets/Projectiles/Snowball`, `Assets/Projectiles/Orb` | Use. Snowball and two animated orbs |
| Small effects | TD `Prefabs/Effects/Sprites` | Use. Rune circle, shock rings, dizzy stars, smoke, boulder |
| Arena ground | TD `Sprites/World/ForestTiles` (Daniel Thomas, Hand Painted Grassland) | Use. Grass, dirt, water, trees in several seasons |
| Spell buttons | MiMU, 150 Fantasy Skill Icons (downloaded pack) | Use |
| Pixel effects | `Assets/Pixel effects itch` (public domain, 20 sheets) | Not used |

Missing: burning ground, a reflect shield, a blink effect and cracked arena edges. These
can be made in code with glow, particles and simple shapes.

## Order of work
- **DECIDED** Everyone shares one human model until fighting feels right. Changing
  animations later is costly once there is a lot of art.
- **DECIDED** Start with one simple opponent and build up from there.
- **DECIDED** Later, rivals can be different creatures from the packs we own.

## Look
- One wizard model to start. Each player gets a robe and hat colour, and their magic uses
  the same colour so you always know whose spell is coming.
- Starting characters: Fire Mage and Ice Mage, then Forest Mage. All three existed in the
  tower defence game. Rebuild them from Characters New parts, because the old versions mix
  two character packs with different outlines.
- Keep heads modest in size, as in the tower defence game.
- Characters are drawn from the side, so they flip left and right rather than rotate. The
  casting arm and an aim marker show the real direction.
- Ground is calm and slightly dark. Magic is the brightest thing on screen.

## Technology
The art is flat 2D, so we draw it with PixiJS, a 2D renderer.
Unity animations convert well: `npm run art` turns all 30 clips into data the browser plays.

- `tools/unity.mjs` reads the clips, body layout and outfits. `tools/build-art.mjs` picks
  what we use and writes it to `public/art`, which git ignores.
- Open `/?poses=run,push` to see any clips frozen at six moments. `/?poses` lists all.
- Casting uses the end of the `push` clip. While running, only the arms and head cast.
- The painted people face left, and the painted fireball flies left.
- Cloth is dyed in code, so a new wizard colour needs no new art.

## Licences
- **Never commit purchased art to a public repo.** Our copies live in a separate private
  repo, `matts-game-art-private`, checked out beside this one as `game-art`. `/art/` and `/public/art/` are ignored
  here, so a local build can use the files without publishing them.
- Confirm each pack's licence covers a
  browser game before anything is published online.
- Origin still to confirm: `Assets/Effects`, `Projectiles/Fireball`, `Orb`, `Snowball`.
- Record every file used in `docs/assets.md`.
