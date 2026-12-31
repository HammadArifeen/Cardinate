# OOZLE — design spec (working title; the name lives in `src/contract/brand.ts` only)

**One line:** you are goo loose in a spotless house. Drop splatty tiles so the goo joins up into one
enormous wobbling creature, then POP it — before the cleaners mop you up.

Mobile, portrait, one thumb, 60–90 s per stage, 12–15 min per run, playable offline, resumable at any moment.

## 0. What we inherit (domin0 / Cardinate, Unity) and what changes
Kept: 5×5 board of tiles, each tile 3×3 pips; orthogonally touching pips connect; placing a tile scores
its connected group × multiplier; stars raise the multiplier; bombs blow after the 2nd activation;
rotator/pusher/puller tiles cause chain reactions; pick new tiles and passives between stages; daily seed.
Problems found in the original:
1. One card in hand, one verb (place). → hand of 3, rotate, **pop**, toss, companion ability, telegraphed enemies.
2. Connections shown as black dots on white squares; you must trace them by eye. → goo visibly *fuses*; a group is one creature with one face.
3. Passives described as C# source code. → one plain sentence + icon.
4. Hover-only information. → tap / long-press sheets.
5. Fail-able side tasks (timer etc.) feel unfair. → optional Bonus Goals that only ever give rewards.
6. Curses are invisible rules. → Cleaners: visible bosses that announce their next move.
7. Nothing persists except stats. → companions, tank, collection, quests, streaks, skins, grime levels.
8. Exponential par wall (level 20+ ≈ ×3000). → tuned by simulation bots.
9. Unbounded cascade "tilt" throws away the turn. → "SLIPPED!" keeps everything scored so far.

## 1. Core loop (a STAGE)
- Board 5×5 cells (cx,cy), cy grows DOWN. Pips are global 15×15 (gx = cx*3+px, gy = cy*3+py).
- You have **Plays** (base 12), **Pops** (base 3), **Tosses** (base 2). Draw pile = shuffled copy of deck; reshuffle discards when empty.
- Hand size 3. Tap a hand tile = rotate 90° clockwise (free, unlimited). Drag onto an empty cell = Play.
- Any two orthogonally adjacent goo pips (within or across tiles) are connected. Diagonals never connect.
- **Play resolves**: the tile activates → each distinct group touching the tile scores `size × mult`.
  mult = 1 + activated Zings in the group + bonuses. Then specials act (spin/shove/slurp/spill/spark), re-activating tiles at mult+1.
- **POP** (press-and-hold a group): scores `size × mult × tier`, all its pips are washed off the board; tiles left with no pips vanish.
  Doesn't cost a Play. Tiers by size: <10 PLOP ×2 · 10–19 SPLAT ×3 · 20–34 KERSPLOOSH ×5 · 35–54 KABLOOEY ×8 · 55+ OOZEMAGEDDON ×12.
  **Slick floor:** a pop of size ≥10 adds `2 + Zings in that goo` to EVERY multiplier until the stage ends (shown as "Floor +N" on a tab above the action bar, or on the pops button on short phones; it adds, it never multiplies, so it is never written "xN").
  (constants in `engine/balance.ts`, tuned with `npm run sim`)
  Tension: pop one goo early to make the floor slick, or keep growing for the next tier — and before a cleaner soaks it. In the sims one early pop beats none by 10–45 %, two early pops lose.
- Reach the target → stage cleared at once (after the current resolution). Unused plays pay crumbs. Score ≥2× target = "FLOODED!" bonus.
- Out of plays: player may still use remaining pops/ability, and a standing panel names what is left, how far it is, and a way to give up. Fail only when plays = 0 and nothing left can help and target not met — or by giving up. Giving up with no plays left still offers the second chance.
- If the board is full, no play is possible; pop to make room (counts as fail condition only when no pops remain).
- Each tile can ooze twice in one play, pop or ability (`OOZE_CAP`). A chain of 6 or more that runs dry shows SLIPPED! (keeps score). `chains.test.ts` searches pairs and triples of special tiles: no chain clears a stage by itself.

### Pip kinds
0 none · 1 goo · 2 **Zing** (star: +1 mult each time it's in a scored group) · 3 **Fizz** (bomb: 1st activation lights it, 2nd detonates its tile: tile removed, scores 15×mult) · 4 **Crumb** (goo pip that pays 1 crumb the first time it scores, then becomes 1)
### Tile kinds
plain · spinR / spinL (rotates tiles in its arrow directions, re-activates them) · shove (pushes them 1 cell away) · slurp (pulls tiles up to 2 away toward it) · spill (adds one goo pip to each neighbour in arrow directions at the pip nearest to it, or a random empty pip) · spark (just re-activates neighbours in arrow directions at mult+2).
Special tiles have few/no pips. Arrows rotate with the tile, so you aim them by tapping.

## 2. Run structure
3 worlds × 4 stages = 12 stages; stage 4 of each world is a Cleaner boss. Then win → "Keep oozing" endless (worlds loop, targets grow).
Worlds: 0 Bathroom, 1 Kitchen, 2 Pool, (endless:) 3 Laundry, 4 Museum.
After each stage: **Draft** 1 of 3 tiles (or skip for 3 crumbs) → after non-boss: choose 1 of 2–3 **Doors** → next stage. After boss: pick 1 of 3 **Mutations** (rare+ weighted) → next world.
Doors: `shop` (3 tiles, 2 mutations, 1 consumable-like service: remove a tile; reroll) · `lab` (choose: FUSE two deck tiles into one = union of pips; or DAB: paint one pip on a tile; or ZING: turn one pip into a Zing) · `nest` (free common mutation pick of 2) · `event` (small choice with odds shown) · `grimy` (next stage has a mini cleaner + target ×1.25, but reward = mutation pick) .
**Bonus goal** on every non-boss stage (optional, +5 crumbs or +1 toss next stage …): e.g. "Touch 5 pips with one tile", "Make a goo of 30", "Pop two goos in a row", "Connect the two ducks", "Clear with 4 plays left".
**Grime levels** 0–10 (ascension): each adds one harder rule and pays more globs (+20 % at level 1, then +10 % per level); the first win on each level pays 10 pearls.
**New mutations:** 12 of the mutations join the draw one by one at player levels 6–17 (`MUTATION_LEVEL` in `meta/economy.ts`); the set is neutral for the win rate.
**Difficulty target** (bots, `npm run sim`): beginner clears stages 1–3 nearly always and the first boss about half the time; casual wins 10–20 % of runs; good 55–70 %.

### Cleaners (bosses; HP bar = target). Each telegraphs its next move on the board; acts every N plays.
- squeegee "Sir Squeegee": shoves a marked row/column one cell; tiles pushed off the edge are wiped.
- sponge "Big Soak": marks 4 pips on your biggest goo, then soaks them up (2 pips in world 1).
- spritz "Spritz": foams 2 marked cells (1 in world 1); goo doesn't connect through foam for 3 plays.
- tumbles "Tumbles" (washing machine): rotates marked tiles; your hand arrives randomly rotated and tapping can't rotate.
- feather "Miss Feather" (duster): drops a blank clean tile on the marked cell; fill it first and she misses. Never the first boss.
- hoover "Hooverella": sucks away one marked hand tile.
- plunger "Plunge": drags every tile one cell toward the marked edge.
- inspector "The Inspector" (final boss of a run): alternates two random powers above.

### Mutations (passives) — one sentence each, stackable where noted
Common: topdog(+1 mult top row, stack) bottomfeeder(+1 bottom row, stack) lefty/righty(+1 side cols, stack) bullseye(+4 mult centre cell, stack) extratoss(+1 toss, stack) snackdrawer(+4 crumbs per stage, stack) choosy(+1 draft option, stack) thickskin(targets −8%, stack max 3) stretchy(3 oozes per tile instead of 2) starter(first play each stage +3 mult) cornered(+2 mult in corners)
Uncommon: bighand(+1 hand size, max 2) onemore(+1 play, stack max 3) roller(spun tiles gain a Zing) pusher(shoved tiles gain a Zing) puller(slurped tiles gain a Zing) oneeighty(spinners trigger twice) force(shove hits the whole line and slides to the wall) vacuum(slurp hits the whole line) detonator(blown tiles activate neighbours) regrowth(blown tiles are replaced by a random tile) lucky(better drafts, stack) lefthandpath(odd plays score 0, even plays ×3) loner(tiles placed touching nothing give +1 play once per stage) fusewarm(lit Fizz pips give +2 mult) crumbtrail(every 10th pip scored drops a crumb)
Rare: extrapop(+1 pop, stack max 2) starchild(every 30th scored pip becomes a Zing) fizzician(every 20th scored pip becomes a Fizz) defuse(Fizz become Zing instead of blowing) danger(Zings become Fizz after scoring; Fizz blasts ×3) aftershock(pops activate all tiles bordering the popped goo) splitter(pops leave 3 random goo pips behind) snowball(+1 mult to pops per pop this stage) twins(first tile each stage is placed twice: a copy returns to hand) bigbang(pop tier thresholds −20%) greed(draft 2 tiles)
Legendary: megagoo(diagonal pips connect) perpetual(pops ≥35 refund the pop) goldengoo(every pip in a pop ≥20 pays score AND 1 crumb per 5 pips)

### Companions ("Oozlings") — pick one per run; ability is charged by scored pips
blip Dribble: add 1 goo pip to any tile · gulp Gulp: eat a placed tile, +1 play · twirl Twirl: rotate a placed tile · mimi Copycat: duplicate a hand tile · sparky Zap: turn any pip into a Zing · shuv Shove: push a row/col 1 cell any way · peep Swap: swap two placed tiles · boomer Free Pop: next pop is free & +1 tier · freckle Flood: fill all 9 pips of a tile · slick Encore: re-activate a tile at mult+3 · nib Reroll: redraw hand and get +1 toss · dot Freeze: cleaner skips its next move.
Rarity: blip starter; gulp twirl nib common; mimi shuv peep dot rare; sparky slick freckle boomer epic. Levels 1–5 (faster charge).

## 3. Modes
- **Big Mess** (the run). - **Daily Splat**: same seed for everyone, one single long stage: 14 plays, 3 pops, fixed deck & 2 mutations, no target: high score; 1 official try, unlimited practice. Splat #1 is 31 December 2026 (`FIRST_DAILY`). Emoji share + image. Streak with one free "freeze" per week. - **Dare**: any daily/practice result makes a link `?dare=<code>` (or a code to paste where there is no link); friend plays the identical board and sees the score to beat. A dare on today's unplayed Daily opens the friend's one official try, never a rehearsal. No server required.

## 4. Meta / retention
Soft currency **Globs**, premium **Pearls** (also earned slowly). Tank (home screen): your Oozlings live there, poke them, collect globs they dribble (cap 8 h). Hatch Oozlings with globs (deterministic: choose which to buy; no loot boxes). Level them. 3 daily quests + weekly chest. Player level → feature unlocks paced over the first ~8 runs. Collection book. Grime levels. Goo skins. Splat Pass (free + premium track, 30 tiers, never sells power): 28-day seasons from 28 December 2026, each with its own skins; the last 7 days say so on the buy panel, the last 3 days do not sell it; a skin already owned pays 40 pearls and says so.
## 5. Monetisation (fair, offline-tolerant)
Rewarded (opt-in): revive once per run (+3 plays), double run globs, one shop reroll, fill tank now. Interstitial: only after a finished run, never in the first 5 runs, ≥4 min apart, never in a run that showed a rewarded ad; removed forever by any purchase, reinstall included. "No more ads" is the cheapest item. The public web build sells nothing and shows no ads; `VITE_DEMO_STORE=1` adds a labelled stand-in store for previews. IAP: No-Ads, Starter Bundle, Pearl packs, Splat Pass, skins. No paid randomness. Every price from the store; prices in code are placeholders.

## 6. ART BIBLE — "Glaze"
Three materials; the player reads the board by material, never by icon legend.
1. **PORCELAIN** (neutral: tiles, panels): matte, flat, pale, corner radius 14 % of side, thickness shown by ONE hard darker band under it (no blur, no gradient).
2. **GOO** (you): glossy, saturated, always round, always alive: darker same-hue rim, lighter top-left sheen band, two crisp highlight blobs. Every connected group has exactly one face: two white eyes with ink pupils; mouth appears from size 6; expression follows state (idle, looking-at-drag, thrilled, scared-of-cleaner, about-to-pop).
3. **RUBBER** (enemies): marigold #FFC21A solid with ink details, always marigold in every world. Threat markers on the board are marigold hazard hatching. Nothing friendly is ever marigold.
Ink = #2A1533 (never pure black). No outlines around shapes except goo's own rim. No drop-shadow blur, no glassmorphism, no gradients on UI, no emoji as art, no text smaller than 13 px, contrast ≥ 4.5:1.
Special pips stay readable by SHAPE: Zing = white 4-point sparkle on goo; Fizz = ink round pip with white fuse ring (lit: ring pulses, pip shakes); Crumb = biscuit-brown square crumb.
Fonts: display `Bagel Fat One` (titles, numbers, buttons), text `Gabarito Variable`.
Worlds (bg / tile / tile band / goo): Bathroom #0B6E6E/#EAF6EF/#B9DCD2/#FF3D8B · Kitchen #B93A26/#FFF1D0/#E9C98F/#3557FF · Pool #1C46C4/#E1F2FF/#A9CDEE/#FF7A1A · Laundry #5B3596/#F1E9FF/#CDB9EE/#58CC2E · Museum #1F1D28/#F5F1E8/#C9C1B0/#F2263F.
Motion: squash & stretch on everything goo; anticipation → action → overshoot → settle. Goo moves like jelly (spring, ~3 Hz, damping .35), porcelain moves like porcelain (fast, one bounce, clink), rubber squeaks (stop-motion steps). Input response < 50 ms. Cascades accelerate: each step 6 % faster, floor 45 %.
Oozling anatomy: one blob body from the goo material, 1–3 eyes, ONE prop/feature that explains the ability; silhouettes distinguishable at 32 px.

## 7. Technical
Vite + TypeScript strict + Preact + @preact/signals; Capacitor 8 for iOS/Android. Board = stacked canvases (2D porcelain below, WebGL2 goo, 2D faces/particles above) with a graceful Canvas2D fallback if WebGL2 is missing.
Engine is pure & deterministic (seeded RNG inside the state, JSON-serialisable state, no Date/Math.random/DOM). It returns an ordered event list; the view replays events. UI never computes rules.
Budget: ≤ 2 MB total bundle, 60 fps on a 2020 mid-range Android, pause RAF when hidden/covered/idle. Home loads first, the run and the other screens follow as separate chunks. Minimum: iOS 16.4, Android WebView 113.

### Ownership (each builder writes ONLY in its folder)
contract/ (lead) · engine/ · board/ · art/ · ui/ · meta/ · audio/ · platform/ + android/ ios/ + CI
