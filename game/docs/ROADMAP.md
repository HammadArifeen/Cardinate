# OOZLE roadmap: from playable to full game

You are everything Mrs Spotswood ever wiped up, and it is Inspection Day. The next version puts the board inside a real room that gets filthier as you play. It opens with an 18-second joke where your own finger makes the mess, and lets the goo, your Oozling and the cleaners act instead of pose. Then it gives you a house to ruin for good: five rooms with a rule each, a route you choose, puzzles and a weekly challenge. It ships in five steps, and each one is a better game than the last.

Status: proposed, nothing below is built yet. Pictures are in `docs/roadmap/art`, their source in `docs/roadmap/concept`, and the specialists' full notes in `docs/roadmap/NOTES.md` (this file wins where they differ). Sizes: S, M, L.

## 1. A house worth ruining

**What the player notices:** Every room is a real, detailed place from the first second of play, and it stays splattered with the goo you popped.

- **Make room in the size limits** (S). Measured: scripts are 205,231 bytes gzipped against a 220,000 limit that counts every file. Change CI to two limits: the first script Home loads at most 115 kB (104.5 now), and everything at most 320 kB. The single-file preview is 793 kB of its 1 MB and would break about 90 kB (gzipped) from now, which nobody had noticed, so raise it to 1.25 MB. Each room loads as its own parcel, with today's flat colour as the fallback. _From: rooms R10, content c1._
- **Paint the room behind the board** (M). One still picture sits behind the board, painted once per stage and hung from the board's own layout, so it works from 320x568 up to large phones. Only the mock-up method has been timed (28 to 38 ms on a slowed desktop), so port that method: SVG text drawn once to a canvas, with sign lettering drawn separately in the real font. A screenshot script checks the contrast rules and fails the build when scenery gets too loud. Draw each breakable object in two states now, so milestone 4 can smash it. _From: rooms R1, rooms R2._
- **Make the board part of the room** (S). Bathroom: a bare patch of wall where the tiles fell off. Kitchen: the oven. Pool: the deep end. Laundry: 25 sock pigeonholes. Museum: the painting. It is one texture and one frame per room inside the existing drawBase, with no change to cell size or touch, and it is what small phones will notice most. _From: rooms R3._
- **Dress all five rooms** (L). Port the four drawn rooms and draw the Laundry, which does not exist yet and must be mocked up first. Fix along the way: the Museum vase is cut off by the bonus chip, Pool stains look like live goo, and the Bathroom's adhesive waves read as water. The four drawn rooms plus their shared kit measure 13 kB gzipped. _From: rooms R4, rooms R5._
- **Stains that stay, landing with the hit** (M). Each pop stamps 1 to 4 dried splats onto hand-picked spots in the scenery, and they stay for all four stages of that room, boss included. They are saved as a seed and a count, and each room and goo skin gets its own duller stain colour. In the same pass, move the score, the cleaner's health and the hurt face to the moment the goo bursts. They now fire 450 ms early on the biggest pop. _From: rooms R7, polish P1, polish P7._
- **Lights out for a boss** (S). The room clunks dark in two steps and the cleaner's marigold torch crosses it, while board, hand and score stay bright. When the cleaner is beaten the lights snap on and show the mess. It is one extra layer and repaints nothing. _From: rooms R8._
- **Use the same rooms between stages** (S). Tile choice, doors, shop and lab show the room you are in, stains included, and a 0.9 second slide walks you into the next one. Then delete the five sparse old scenes. The tank on Home stays. _From: rooms R9._

**Proof:** Screenshots of all five rooms at four phone sizes, with and without a boss, pass the contrast script. Ten seconds of play shows no backdrop painting. Five people glancing for two seconds name the board first. Killing the app and reopening it brings back the same stains. Score and burst change within 2 frames of each other at normal, double and skipped speed.

## 2. Inspection Day

**What the player notices:** The game opens with a funny, nearly wordless 18-second story, and your own finger sets off the mess.

- **The story on one page** (S). Mrs Spotswood has won Cleanest House 29 years running, her bath is marked DISPLAY ONLY, and the tap has just dripped. The drip is Blip, whose bio already says he fell out of a tap on a Tuesday. All story text lives in one file, 12 words or fewer a line. Call the trophy the Gleaming Glove, because Golden Glove is already a football award. _From: story story-bible._
- **Build the set and a small shot player** (M). Move the drawn bathroom into the game with one fixed floor plan, since the window and mirror jump about between drafts. The player moves SVG groups between timed poses. Skip is always visible, a tap jumps to the next shot, and the Less motion setting shows stills. Set and frames measure 14.7 kB gzipped as they stand, loaded only when needed. _From: story set-kit, story shot-player._
- **The intro: seven shots, 18 seconds** (L). Spotless, Drip, Plip, One Firm Stroke, Hold, Kersploosh, Ding Dong. The six Blips in the streak run together into the giant, so the separate joining shot goes: the tutorial teaches that seconds later. You press and hold at about 10 seconds, or it pops by itself 2.5 seconds later. Anyone with an existing save sees it once too and then lands on Home, and Settings gets 'Play the intro'. _From: story intro._
- **The blast becomes the board** (M). Kersploosh blows 25 tiles off the wall, and that bare patch is the real board. Blip hands you the first tile, and the painted patch must line up with the board to within 1 px. This replaces the tilt down to the floor, which clashed with the room design. Every 'floor' line of copy changes to match: 'Stick this on the bare patch', and 'Floor +N' becomes 'Slippery +N'. _From: story handoff, rooms R3, polish P6._
- **A tighter first five minutes** (S). Drop the 2.8 second 'Fill this' lecture. The fourth drag currently points at the wrong tile: in 400 checked first games a better drag makes a goo of 20, enough for KERSPLOOSH and a FLOODED finish. So point at it and hold back the 'pop it' line until then; no tile needs changing. In the first run only, Sir Squeegee is always the first boss, and the result screen shows the price of the next Oozling. _From: polish P6._
- **Sound for the scenes** (S). Creak, plip, counter flip, squeegee stroke, polite clapping and ding dong, all made with the existing synth. Your hold is the touch that lets a browser play sound, so the pop is the first thing you hear. Nothing queues up late if sound is blocked. _From: story story-sound._

**Proof:** Four of five people who watch it muted can say who wants the goo gone. Skipping at any moment lands on the same playable board. The first drag is possible within 1 second of the last shot. A test checks that the guided first stage ends in KERSPLOOSH and FLOODED. Tutorial completion is at least 85 %, and we track skips per shot and shorten the intro if over 40 % leave before the hold.

## 3. Everybody acts

**What the player notices:** The goo becomes a creature, your Oozling reacts to everything, and the cleaners leave their corner to do the dirty work themselves.

- **Goo with a face at every size** (M). Today the face stops growing, so 100 pips is a flat sheet with small eyes. Give it six looks by size, up to eyes 1.45 pips across, a snaggle tooth, a drool and a belly laugh. Before a pop it shrinks as one lump, not a waffle, and the face is never hidden under a hazard arrow or your finger. _From: polish P2._
- **One big pop worth filming** (M). The biggest pop gets an inhale, a short silence, the burst, a score that counts up and goo sliding down the inside of the screen, all under 2.4 seconds. Smaller pops get less, so it stays special. Leave out the two-colour flash, which brings a photosensitivity check for little gain. The clear screen becomes one flood, not two, and no longer sits still for 2 seconds. _From: polish P3, polish P7._
- **Your Oozling is on the job** (M). It climbs out of its porthole and stands on the bar. It watches your tile, covers its eyes when you hold a pop, ducks when a cleaner strikes and jumps to the spot when you use its ability. One shared set of poses covers all twelve; the special idle jokes wait. _From: polish P4._
- **Cleaners do their own dirty work** (L). Sir Squeegee headbutts the row, Big Soak sits on your goo, and Hooverella backs over your hand. Build Sir Squeegee first and check that his contact and the tile movement share a frame before starting the other seven. Keep each attack within 150 ms of today's length. A beaten cleaner is thrown off the top by the burst. _From: polish P5._
- **No dead buttons** (M). Tile choice, doors, lab and mutations all open on a large grey button that does nothing. Hide it until you pick, then push it up with the action named: 'Take the Spiller'. Chosen tiles fly to the deck and your Oozling eats the mutation. The shopkeeper and lab gags wait. _From: polish P8._
- **Let more people play** (S). Add three settings: tap a goo and then a Pop button instead of holding, clearer goo edges and hazards, and the Oozling on the left for left-handers. Holding to pop is the main action, and some people cannot do it. _From: polish P12._

**Proof:** With the board covered, a tester can tell from the Oozling alone whether the play was good or a cleaner is about to strike. New players name what each cleaner does after one attack, with no text. Stages run no more than 5 % longer than now. A mid-range Android phone holds 55 frames a second in the biggest pop. A full run can be finished without holding.

## 4. Ruin it properly

**What the player notices:** You choose your way through the house, each room plays by its own rule, and what you break stays broken for good.

- **Ground work for new rules** (M). Runs remember their route and what is on the board under the tiles. Saves and half-finished runs from today's build must load, and new save fields must be added to the repair step or they are silently dropped. The Daily, practice and dares keep today's rules, so friends on different versions still get the same board. _From: content c1._
- **Five rooms, five rules, a route you pick** (L). Bathroom: the first goo popped over the plughole pays one size higher. Laundry: diagonals join, targets up 12 %. Kitchen: tiles left on the hob grow a Zing, then burn. Museum: two vases to smash. Pool: the middle row drifts every third play. After the first run you pick Bathroom or Laundry, then Kitchen or Museum, then the Pool or the first room you turned down: eight routes, still 12 stages. two trials were re-run with similar win rates, but the routes themselves must be simulated again. _From: content c2._
- **The House: one map of permanent damage** (L). A cutaway of the five rooms with four breakables each, 20 in all. Each breaks for good when you do its deed, such as smashing both vases in one pop, and it then shows broken in play. An uninvited estate agent's valuation starts at £485,000 and falls with every deed and run, win or lose. You can share the picture. This one screen replaces separate achievements, scrapbook, snag list and street. _From: content c3, content c12, rooms R12, story scrapbook._
- **Small Spills: one-screen puzzles** (M). Three tiles, one pop, no clock: make the biggest mess you can for up to three stars. Ship 40, ten by hand as lessons and 30 picked from the generator. the generator solved four puzzles in 2 to 6 seconds each. Undo and hints are free, and CI solves every puzzle again so a rule change cannot break one unseen. _From: content c8._

**Proof:** With 300 simulated runs per skill level, every route is within 5 points of today's win rate (about 17 % casual, 60 % good), and beginners reach the second room no less often. Thirty existing Dailies deal the same boards as before. A saved run from today's build loads and finishes. Every deed has one test that triggers it and one that nearly does. Six of eight new testers can state a room's rule after one stage.

## 5. The verdict

**What the player notices:** A won run gets a proper ending, and there is something new to come back for each week.

- **The ending** (L). The Inspector fails the house, Mrs Spotswood comes home, looks at it, and gets in her own bath. Then her hand opens and there is a tap washer in it: she did it on purpose. It runs 14 seconds the first time and 2 seconds after that. Oozlings you have not hatched stand in as ink shapes, so the picture fills up over weeks and is worth sharing. _From: story finale._
- **Letters under the door** (S). Each Grime level you beat for the first time brings a short note from Mrs Spotswood: 'We came last. In the county. I have had the certificate framed.' Text only, kept in the House. Players with old wins get theirs in one bundle. _From: story letters._
- **House Rules: a weekly note on the fridge** (M). One odd rule a week, the same board for everybody, as many tries as you like, about 4 minutes. Start with four notes: Bubble Wrap Week, Small Bathroom, Nylon Carpet and Staff Meeting. Medal scores are worked out beforehand by the bots and stored, so it needs no server. A missed note comes round again. _From: content c9._
- **Bosses lose their temper** (S). From the second boss on, at half health the cleaner turns angry and changes one thing, such as striking a play sooner. The angry drawings already exist. Trials cost about 3 to 4 points of win rate, so lower the Inspector's target to even it out, and always show the move first. _From: content c4._
- **Something in every room to poke** (M). One hidden joke per room: the occupied bath, the mouse acting as estate agent, the plug marked DO NOT PULL, the lonely sock and the plaque that renames your mess. Add one small movement every 7 to 11 seconds, never while you drag and never in a loop. Found jokes are noted in the House and pay 5 pearls once. _From: rooms R4, rooms R5, rooms R6, rooms R12._
- **Store page** (S). One script rebuilds every store screenshot from staged real boards. Test three icons at 48 px beside other puzzle games. Cut the trailer from real play and the intro. _From: polish P12._

**Proof:** The ending plays correctly with 1, 6 and 12 Oozlings and every skin. Two phones in different time zones get the same weekly board. Gold goes to 5 to 15 % of good bots. Good bots beat 65 to 85 % of the later bosses they reach. After 20 seconds untouched, nothing is drawn. One command produces every store picture.

## Decisions that settled clashes

- What the board is: the story tilts the camera down to the floor, while the room design makes the board a patch of wall under a shelf. Settled: the wall. The blast knocks the tiles off it, and the 'floor' wording changes.
- Intro length: story asked for 25 seconds, polish for 12 at most. Settled: 18, with the player's finger in it at about 10.
- Number of rooms: story has 5, rooms 8, content 7. Settled: 5, all used in the main run and not only in endless.
- Room order: story and rooms keep a fixed order, content lets you choose. Settled: the first run is always Bathroom, Kitchen, Pool; after that you choose. Targets already follow the stage number, so any room fits any slot.
- Museum against Good Room: both are the front room nobody may use. Settled: the Museum keeps the joke.
- What the map is: a scrapbook, a snag list, a damage report and a street were four collection screens. Settled: one, called the House.
- Whose house it is: the story makes it Mrs Spotswood's home, the content plan puts a falling price on it. Settled: she is not selling; an uninvited estate agent keeps revaluing it. He is already in the 'Surprise Viewing' event.
- Stains or damage: one summary says stains last for good, its own detail says four stages. Settled: stains last for that room in that run; broken things last for ever.
- First pop: polish wanted to change the fourth tutorial tile because the goo ends at 19. In 400 first games a goo of 20 was always available from the existing hand, so the coach should point at it and the tile stays.
- Two drawing methods: rooms are drawn as SVG text, the story set as components. Settled: each keeps its method, but they share one palette and one list of props so the same duck is not drawn twice.
- Existing players: the intro was planned for first launch only, so the owner and anyone with a save would never see it. Settled: it plays once for everybody.
- Art bible: it says nothing friendly is ever marigold, and it has no humans. The ending breaks both. Settled: retired cleaners are an allowed exception in the ending only, and Mrs Spotswood gets her own short section.
- Size: the four plans together need far more than the limit. A rough estimate for this cut version is about 300 kB in total, so 320 kB holds only if the cuts hold.

## Left out for now

- **Good Room, Greenhouse, Estate Car and Loft (new rooms).** Five rooms in any order already give eight routes, and two of those five are hardly seen today. The Good Room is the same joke as the Museum. The Loft is first in line later: its leaky roof rule has been tried in simulation, though on its own it raised the casual win rate by about 7 points.
- **Intro shot 5 (joining, with the tape measure).** The tutorial teaches joining seconds later, and dropping it helps bring 25 seconds down to 18. The OH NO tape measure would make a good advert.
- **16 boss story cards, 12 hatching scenes, 5 arrival scenes and a 45-slot scrapbook.** That is a lot of staging and a lot of interruptions. Cleaners get their comedy on the board in milestone 3. The hatching lines are good, so put them on each Oozling's page as text.
- **Worst House on the Street.** Ten made-up neighbours are a second scoreboard for the same number. The shared picture of your house keeps the best part.
- **Save the clip (video recording).** Large, fragile across phones, and it records at the exact moment the game must not stutter. Try it as a two-day test once the big pop is finished.
- **Crease, Trundle, the Gloves and the Cellar.** Three new enemies nobody has simulated, one of which takes up a board cell and touches every rule. Eight cleaners who finally act, and lose their temper, will feel newer.
- **Odd Jobs.** Three more rule sets in the middle of a run that is already 12 to 15 minutes. Small Spills gives the change of pace outside the run. First choice if testers say runs drag.
- **Soap Bar and U-bend tiles.** The U-bend breaks the promise that one goo is one creature with one face. Soap puts the tile somewhere other than under your thumb. Both arrive on top of five new room rules.
- **Oozling habits.** Twelve more small rules to read and balance, and the content designer also named it first to drop.
- **Four running stories, 14 events.** Good writing that depends on features cut above. It can be added later as text, starting with the Sock.
- **21 tank ornaments, overheard chats and tank habits.** A lot of art for a screen that already works. Players do pile up globs after about day 20, so this is the next thing to build after milestone 5.
- **Cleaner voices, three-act boss music and room hums.** Worth doing, but the sound is already a strength. Add voices once the cleaners move.
- **A mop carried across the screen when you lose.** A nice joke, but it delays the button people want after losing. Look at it again once the cleaners can walk.
- **Ads for puzzle hints.** It is a teaching mode. Charging for help there would work against it.

## Known flaws in the concept pictures, to fix when building

- `story/storyboard.png`: Strong and funny at a glance; the best single picture to show. Say it is a draft: it reads 25 seconds, shot 5 is now cut, shot 8 changes, and the window and mirror move between shots.
- `story/frame-1-spotless.png`: Rich and clear, and shows the jump in detail. Flaws: Sir Squeegee is in the mirror but nobody stands in front of it, the wall switches from square tiles to bricks halfway down, and the light beam crosses the whole room.
- `story/frame-2-drip.png`: The funniest frame. Flaws: Blip's fingers grip the air beside the tap and not the tap, and the bath is cropped so close that it reads as a counter.
- `story/frame-3-plip.png`: The joke lands. Flaws: Big Soak and Sir Squeegee are cut off at the edges, the bath has vanished, and the sock on Tumbles looks like an arrow.
- `story/frame-4-one-firm-stroke.png`: Good comedy with plenty to find. Flaws: one Blip is half hidden behind the squeegee and another is cut off at the right edge, so six is hard to count, and the bath is far bigger than in frame 1.
- `story/frame-5-joins-up.png`: Well drawn, but this shot is cut. It also shows a board three cells wide, a duck with no reason to be there, and a tile whose goo does not meet the gap above it.
- `story/frame-6-hold.png`: Excellent, and could be the store picture. Flaw: the cleaner squashed at the right is turned so far that it cannot be recognised as Plunge.
- `story/frame-7-kersploosh.png`: A proper title card. Flaws: the white star sits hard and empty behind the logo, and the floor puddles are flat ovals beside glossy goo.
- `story/frame-8-ding-dong.png`: Not yet. Blip's hand reads as a thumbs down, the Inspector has no feet and floats above the mat, and the board lies on the floor, which no longer matches the plan. Redraw it with the bare patch of wall.
- `story/frame-9-finale.png`: Warm and full, with all 12 Oozlings there. Flaws: the raised foot is huge and looks like a separate stump, there is a visible seam in the foam, and Gulp is nearly lost behind it. Redraw the foot before it goes in the game.
- `rooms/before_after.png`: The clearest answer to 'more detail in the background'. Show this first. No serious flaw.
- `rooms/bath.png`: Good. Flaws: the waves in the cells read as water, one towel is a plain brown box, the stain by the toothbrushes looks like a flower, and the plant is clipped by the biscuit counter.
- `rooms/kitchen.png`: The best of the four; the mouse is a winner. Flaws: the green strip at the left edge does not read as anything, and the steam and kettle sit tight against the biscuit counter.
- `rooms/pool.png`: Good, and the plug begs to be pulled. Flaws: the stains are almost the same orange as live goo, one sits under the mutation icons, and the ladder simply stops.
- `rooms/museum.png`: Full of charm, mainly the dog. Flaws: the bonus chip cuts the top off the vase, the plaque looks like a button, and the pale frame breaks the designer's own contrast rule.
- `rooms/boss_light.png`: Dramatic, and the board reads better for it. Flaws: the hand tray cuts through the TO LET sign, and the torch beam looks broken where the board covers it.
- `rooms/small_320.png`: A working check, not a show piece. On the smallest phones most props vanish, stains poke out as odd triangles, and '+3' touches the biscuit counter.
- `rooms/free_map.png`: A measuring diagram for the builders. It means nothing to the owner.

## Open questions for the owner

- Are you happy for the game to have one human in it, Mrs Spotswood, an older woman who turns out to have loosened the tap herself? The story and the ending both rest on her.
- After milestone 3 the game will look and feel finished but have the same amount to do. Do you want to put it in front of real players then, or hold it back until milestones 4 and 5 are in?
