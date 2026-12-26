# Genre research

Used to understand the genre, not as a specification to copy. Researched December 2026
from search summaries; the Steam and Liquipedia pages blocked direct reading.

- The Warcraft III map *Warlock* is about knocking opponents into lava around an arena.
  Damage taken makes later knockback bigger, and players buy abilities and items after
  each round. It has free-for-all and team modes.
  ([map listings](https://wc3maps.com/map/25540))
- *Warlock Brawl* for Dota 2 softened knockback growth for very high-damage hits. We take
  the principle (growth needs a limit), not the formula.
  ([changelog](https://steamcommunity.com/sharedfiles/filedetails/changelog/296662770))
- *Warlock Brawl*'s fireball flies 4.8 times walking speed, but only once every 4.8 seconds.
  Its first-level lightning, teleport and shield wait 14 to 16.5 seconds. The lesson we take:
  rare shots make timing and baiting matter. We keep our own numbers.
  ([code](https://github.com/warlockbrawl/warlock), read December 2026)
- *Spellsworn* used a changing, shrinking battlefield, with spell purchases and upgrades
  each round. ([wiki](https://spellsworn.fandom.com/wiki/Spellsworn))
- *Battlerite* defaults to WASD movement with mouse-aimed abilities.
  ([controls](https://www.gamepressure.com/battlerite/user-interface-and-controls/z19611))

## Builds that combine

- *Hades II* gives each main action one slot, offers powers with a shared theme, and
  unlocks special powers for owning the right mix.
  ([overview](https://maxroll.gg/hades-2/guides/hades-2-boons-and-gods-guide)) We take: a
  strong theme per family, and rewards for mixing. Ours come from rivals' hats, change the
  arena itself, and need no levels or stat upgrades.
- *Slay the Spire* aimed for every card to be viable for some purpose, not equal, and used
  data from every test run plus player feedback.
  ([how they balanced it](https://gamedeveloper.com/design/how-i-slay-the-spire-i-s-devs-use-data-to-balance-their-roguelike-deck-builder))
  We take: that goal, with bots supplying the data.

## Gaps

Not confirmed: the original's exact round count, gold income, shrink timing, health and
lava damage. We do not need them; ours come from playtesting.
