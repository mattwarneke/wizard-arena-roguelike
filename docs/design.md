# Game design

Labels: **DECIDED** by the owner, **PROPOSED** as a starting point, **OPEN** to be decided.

## Design goals (DECIDED)
- **Pull plays out of your hat.** A player who looks beaten can still turn it around with
  a clever, well-timed play.
- **Magic is the star.** Casting should feel magical, not like firing a gun with a
  different skin.

What that means for spells (**PROPOSED**):
- Spells interact with each other, the arena and knockback, so players discover combos.
- Most spells have a second, less obvious use. Blink escapes, but also sets up a burst.
- Being near the edge opens options instead of only removing them.
- Comebacks come from skill and timing, never from hidden luck or free power.
- Each spell has its own shape, motion and sound, readable at a glance.

## Core
- **DECIDED** Top-down arena. Wizards knock each other into death zones with skill
  shots. Fast, chaotic, short rounds.
- **DECIDED** A quick match lasts 3-5 minutes. Best of 3 is on the ideas list. Longer
  ladder runs are proposed in `vision.md`.
- **DECIDED** Single player against bots with several difficulties. No networking for now.
- **DECIDED** Desktop first. Mobile is not a target, so controls are not simplified for it.
- **DECIDED** The danger area burns health over time; it does not kill instantly. Being
  knocked out there is a chance to make a play and get back. A wizard is out at zero health.
- **DECIDED** `wizard-arena-roguelike` is the working name.
- **DECIDED** Painted wizards with glowing magic; see `docs/art.md`.
- **OPEN** Final title and setting.

## Arena
- **DECIDED** The plain circle is temporary. Real arenas have pillars and other blockers, so
  players can juke, break line of sight and set up plays.
- Built: four stone pillars. They stop walking and fireballs, and end a slide with a slam.
  Glancing one lets you slip past it.
- **OPEN** Should a slam hurt? For now it doesn't. A pillar can save you from the fire, so a
  little damage may be a fair price.
- **PROPOSED** Later: pillars that break, bounce shots or move.
- **OPEN** What replaces the circle's shape and its ring of fire.

## Match flow (PROPOSED)
1. Everyone spawns spaced around a safe arena.
2. Fight. The safe area shrinks in warned steps so rounds cannot stall.
3. Last wizard standing wins the round.
4. Short break to pick or improve a spell (added after v0.1).
5. First to 2 round wins takes the match. Aim for 60-90 seconds per round.

## Scaling (PROPOSED)
- Hits deal damage and knockback. The more damage taken this round, the further you fly.
  A fresh wizard survives a clean hit near the centre; a worn-down one may not.
- Burning counts as damage taken, so time in the fire also makes the next hit send you further.
- Growth has a cap, so one spell cannot cross the whole arena.
- Knockback fades through friction. Players keep partial steering while sliding, so
  recovery is a skill.
- A new hit replaces the current slide instead of adding to it.
- Damage and knockback bonus reset every round.
- Both sides get upgrade choices each round; the loser gets slightly more choice, not
  more raw power.
- **OPEN** Burn speed. First guess: a full health bar lasts just under 7 seconds. It should leave time for one real recovery attempt, not a stroll.

## Controls (PROPOSED)
WASD moves and the mouse aims, independently. Click-to-move is dropped: one cursor would
have to both steer and aim.

A spell casts **on key press, toward the cursor**, not where the body faces. Each spell
declares one targeting type:

| Type | Behaviour | Example |
|---|---|---|
| Direction | Flies in a line toward the cursor | Basic shot |
| Point | Happens at the cursor, clamped to max range | Blink |
| Self | Happens around the caster; cursor ignored | Knockback burst, reflect |

| Input | Action |
|---|---|
| WASD | Move |
| Mouse | Aim |
| Left click | Basic shot |
| Right click | Lob |
| Space | Dodge |
| Q / E / R / F | Spells won later, such as reflect and speed boost |

An optional "hold to preview, release to cast" setting can come later. Keys are
rebindable eventually, so code uses actions, never raw keys.

## Spell bar
- **DECIDED** Spells, hotkeys and cooldowns sit in a bar at the bottom centre, not in rings at
  the player's feet.
- Built: lit means ready. A used spell darkens, sweeps round like a clock and counts down the
  seconds, then flashes when it is back. Spells won later join the same row.
- The arena shrinks a little to leave room, so the bar never covers the fight.

## Dodging
- **DECIDED** Space is a short dodge with a cooldown, so wasting one can be punished.
- Built: a 2.6 metre dash the way you walk (toward the cursor if standing still), ready again
  after 2.5 seconds. Shots pass through you during it. It softens a slide, drops a spell still
  in the wind-up and gives that spell back. Pillars stop it, and fire still burns.
- **PROPOSED** Blink becomes a spell you can win: further, and over pillars.
- **DECIDED** Damaging magic has travel time and is mostly dodgeable. Big spells need
  setting up. Blink is the main dodge; walking works against ordinary shots at range.

- **DECIDED** The dodge rule: when players are most of the arena apart, a person has time to
  see an ordinary shot and sidestep it. A test checks this for the fireball.
- **DECIDED** Faster spells come later, and pay for it with long cooldowns.

Rules for every damaging spell (**PROPOSED**):
- It either travels visibly or shows a warning on the ground first. No instant hits.
- **DECIDED** Fewer, harder-hitting fireballs: one every 2 seconds instead of 1.1, so each one
  matters and baiting out a dodge pays off. Matt still has to judge the feel.
- **DECIDED** New spells should add tactics, not just test mechanics.
- **PROPOSED** Next three: Reflect, then Return Rune, then Frost Patch, on cooldowns of
  roughly 8 to 15 seconds.
- Fireball today: about 0.5 seconds to react from 9 metres, 0.3 from 7, almost none from 5. Up close you need
  blink, reflect or good prediction.
- Harder-hitting means slower, more obvious or more setup.
- Tests check the first two rules against each spell's speed and size.

## Flushing people out (Matt's question; answers PROPOSED)
Pillars reward hiding, so something must reward coming out. Early bots proved it: two of them
chased each other round one pillar forever. Matt's ideas: the arena shifts, things appear on
the floor, or area attacks.
1. **A lobbed spell. Built, and Matt likes it.** It flies over pillars, marks the ground, bursts
   outward, then leaves the ground burning (Matt's idea). The blast spares its thrower; the
   fire burns everyone.
2. **Pillars that crumble** after a few hits, so no hiding place lasts.
3. **A shifting arena:** pillars sink and rise elsewhere, always with a warning.
4. **Hazards on the floor** that make standing still a bad idea.

## Footwork
- **DECIDED** Positioning should feel like a platform fighter's footwork: small, quick
  shuffles to reach the right spot, then a hit that sends someone flying.
- **DECIDED** A speed boost is one of the powers you can win.
- **PROPOSED** Make it a short burst that is quick to start and stop. It must not replace
  blink: speed wins position, blink escapes.

## Combos (Matt likes the idea; details PROPOSED)
- Hits on the same rival within about 1.5 seconds build a chain, and each one hits a bit harder.
- Boost knockback more than damage, with a cap at the third hit.
- Repeating one spell adds nothing; the chain grows only with a **different** spell. That
  rewards inventive plays over holding the button.
- The victim can always steer, blink or reflect, so no chain is guaranteed.
- **DECIDED** The feel to protect: hit someone, then lob where they will land.
- Now possible: fireball and lob are the first pair.

## Spells (PROPOSED)
Everyone starts with Fireball, the lob and a dodge, and adds spells between rounds. Mages share one
spell pool; the starting mage only changes their first extra spell.

| Spell | What it does | The clever use | Art |
|---|---|---|---|
| **Fireball** | Straight shot, medium speed | Knock other spells off course | Fireball, all colours |
| **Blink** | Short jump toward the cursor | Return from the fire, or jump in to attack | Made in code |
| **Flame Burst** | Short wind-up, then a ring pushes everyone near you away | Blink in, then burst | Exploding flame ring |
| **Reflect** | Brief shield sends spells back | Turn their finisher into yours | Made in code |
| **Ember Wheel** | Three fireballs circle you; press again to fling one | Bodyguard now, shots later | Circling fireballs |
| **Snowball** | Starts small and slow, grows as it rolls | Weak up close, frightening across the arena | Snowball |
| **Frost Patch** | Ice on the ground; everyone slides further on it | Lay it before a knockback, or skate home on it | Blue drop, made in code |
| **Drift Orb** | Slow orb that barely hurts until any spell hits it, then it shoots off | Bank shots | Orbs |
| **Flame Wall** | Fire grows out in a line; shots passing through get stronger | Shoot through your own wall | Flame walls |
| **Falling Ember** (built as the lob) | Marks the ground, bursts after a pause, leaves fire | Knock someone into the mark | Fireball, in an arc |
| **Boulder** | Raises a rock that blocks shots and can be knocked about | Cover, then a weapon | Stone |
| **Return Rune** | Place a rune; press again soon to be pulled back to it | Get launched, then snap back | Rune circle |

First four after the basics: Flame Burst, Reflect, Snowball, Return Rune. They cover
attack, defence, range and comebacks.

## Keeping it fair (PROPOSED)
- After each round **everyone** picks one of three offers: a new spell or a twist on one
  they own. The round's loser sees four offers. Winning never pays extra.
- Twists trade one thing for another (faster but smaller) instead of adding raw power.
- At most four extra spells, so choices matter and controls stay simple.
- Everything resets each match.
- Bots play thousands of matches to flag spells that win far more or less than half.
  People then decide whether it is a real problem.
- **OPEN** Best of 3 gives only two picks. First to 3 wins gives up to four and shows off
  builds better, but needs rounds under about 50 seconds to fit in 5 minutes.

## Bots
Built: Easy, Medium and Hard duels from the GO button. Numbers are in `src/sim/bot.ts`.
Every level sees rivals late by its reaction time and uses the same controls as a player.

| Level | Reaction | Aim | Behaviour |
|---|---|---|---|
| Easy | Slow | Shoots at current position | Avoids the edge, wastes spells |
| Medium | Medium | Leads targets a little | Dodges sometimes, uses blink to recover |
| Hard | Quick, still human | Leads targets well | Pushes toward edges, uses combos |

## Feel
"Juice" is on the ideas list: brief hit pause, shake, trails, scorch marks and strong
sound, scaled to knockback strength. Always readable over flashy.
