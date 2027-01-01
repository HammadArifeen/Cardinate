# Specialist design notes

Source material for `docs/ROADMAP.md`. Where the two disagree, the roadmap wins: it holds the decisions, and several ideas below were cut or changed there.


## Story

Inspection Day. Mrs Spotswood has won the Golden Glove for Cleanest House 29 years running. Her bath is roped off and marked DISPLAY ONLY. On Tuesday the tap drips, and the drip is Blip. Every mess washed down her sink in 30 years is still in the pipes, and they want to come up. The cleaners have one day before The Inspector calls. A won run fails the inspection, and Mrs Spotswood finally gets in her own bath. She loosened the tap herself. The intro is 25 seconds, almost wordless, skippable, and the player does the pop. All 8 intro frames and the finale are drawn with the game's own characters.


### Inspection Day: the story, on one page (S) `story-bible`

WHO THE GOO IS: everything Mrs Spotswood ever wiped, rinsed or flushed away. It never left; it went down the plughole and made friends. Blip is the newest: his bio already says he fell out of a tap on a Tuesday, so the story starts on that Tuesday.
WHO OWNS THE HOUSE: Mrs Doreen Spotswood, Number 9. 29 Golden Gloves (a rubber glove on a plinth) for Cleanest House. Nobody has visited in years, because nobody is allowed to sit down.
WHY THE CLEANERS WANT YOU GONE: glove number 30 is judged today and The Inspector is on his way. They are not evil, they are proud and very tired.
WHAT YOU WANT: to come up the pipes, room by room, and be allowed to stay.
ENDING: you fail the inspection for her. She comes home, looks at it, puts one foot in it, and laughs. Last shot: she opens her hand and there is a tap washer in it. She did it on purpose.
RULES FOR ALL COPY: dry, short, 12 words or fewer a line; the goo never speaks in full sentences; cleaners are polite; nobody is hurt, only embarrassed. Everything marigold belongs to the cleaners, including the trophies.
Owner: contract/story.ts, text only, one record per beat.

**Why:** Every existing piece gets a reason. 12 stages are the 12 hours before the verdict, the Inspector is last because he is the judge, and the crew look like rivals with a job instead of random bosses. Players have someone to root for and a secret to find.

**Done when:** story.ts holds every line listed in these items. A test checks that every cleaner, Oozling and room has its lines and none is over 12 words, except grime letters (max 25). Someone who has not seen this plan can say who owns the house and what the goo wants after one won run.


### The set: a furnished bathroom kit in code (M) `set-kit`

Move the set pieces drawn for the frames (plan/story/set.tsx) into src/art/set/: glazed wall tiles with highlights, cornice, dado, skirting, perspective checker floor, roll-top bath, rope and posts, tap, window with duck topiary, mirror, LOOK / DON'T towels, glove shelf, flip counter, door, splats, drips, foam. All flat shapes in the five world palettes, no gradients, no blur. Each piece takes a world so Kitchen, Pool, Laundry and Museum can reuse walls, floor, shelf and window. Before merging, settle one floor plan per room: in the draft frames the window moves between shots, which is fine for a storyboard but not for a real set. Two small changes to existing art: a `clean` prop on Cleaner (the hurt face without goo on it; needed in shots 3 to 6) and a `look` prop on Cleaner eyes so they can stare at the drip.

**Why:** This is the missing background detail the owner asked for, and it serves the cutscene, the room arrival shots and the play backdrop from one set of parts.

**Done when:** Frames 1 to 9 render from src/art at 390x844, 360x640 and 430x932 with no cropped face and no floating object. Contrast 4.5:1 on all text and no text under 13 px (the plinth numbers are decoration and may be smaller). Kit size reported in CI.


### A small shot player (M) `shot-player`

A lazy-loaded src/ui/story/ chunk. A scene is a list of shots: {ms, camera from/to (x, y, zoom), actors with keyframes for position, squash, tilt and mood, sounds at times}. It moves plain SVG groups with CSS transforms only. Goo uses the existing 3 Hz spring, cleaners move in steps. Controls: a Skip pill top right at all times, a tap anywhere jumps to the next shot, Android back skips. With reduced motion it shows each shot as a still for 1.5 s with cross-cuts. It pauses when the app is hidden. What has been seen is stored through the existing meta.markSeen ('story.intro', 'story.boss.hoover' and so on).

**Why:** Nobody is ever trapped in a cutscene, and later scenes cost an hour of staging each instead of new code.

**Done when:** Skip works within 100 ms at any frame. 60 fps on the 2020 mid-range Android target with at most 8 characters on screen. Closing the app mid-scene and reopening lands in a playable place. Player code is 4 kB gzipped or less.

**Needs:** set-kit


### The intro: 25 seconds, no speech (L) `intro`

Starts by itself on first launch, silent until the first touch. Replaces the current Splash screen.
1. 0.0 to 3.5 s. SPOTLESS. Wide shot, slow push in. Feather, Hooverella and Big Soak work; Sir Squeegee admires himself in the mirror; counter reads DAYS SINCE LAST DRIP 10,957 (30 years). Sound: squeaks, a clock. Joke: a bath behind a velvet rope.
2. 3.5 to 6.5. DRIP. Cut to the tap. Blip stretches out, hanging on by his fingers. Four deadpan faces rise behind the bath rim. Sound: one long rubbery creak.
3. 6.5 to 9.0. PLIP. Cut wide and low. Tiny plip, tiny Blip waving. The counter flips to 0. Camera dead still for one full second. Sound: plip, then nothing, then the flip.
4. 9.0 to 12.0. ONE FIRM STROKE. Squeegee wipes across frame and bows. Six Blips stand up in the streak behind him. Judges hold up 10, 10, 9.9; Spritz has noticed. Sound: squeak, polite clapping, pop-pop-pop.
5. 12.0 to 15.0. JOINS UP. Camera above the floor. A Blip shoves a tile in, the goo touches and becomes one creature with one face. The tape measure runs 1 to 6, then OH NO. Sound: the game's own join sound, rising.
6. 15.0 to 18.0. HOLD. It fills the room holding its breath, wearing the bath as a hat. Caption: HOLD, with the pop ring. The player's finger does it; after 2.5 s it goes by itself.
7. 18.0 to 21.0. KERSPLOOSH. Shake, splat, logo, 'Make a mess.' Music starts.
8. 21.0 to 25.0. DING DONG. See the handoff item.
Frames are drawn: frame-1 to frame-8 and storyboard.png.

**Why:** Funny without sound, and the first 20 seconds already teach join, grow and hold to pop. Shots 3, 4 and 7 also work cut out as adverts and store video.

**Done when:** Each shot matches its drawn frame at its midpoint. Of 5 people shown it muted, 4 can say 'the goo joins up and they want it gone'. First-run drop-off before the first tile placed is no worse than with today's Splash. Skip rate is tracked per shot.

**Needs:** shot-player, set-kit


### From the last shot straight into the first drag (M) `handoff`

Shot 8: the Inspector stands in the doorway under INSPECTION DAY, on a mat reading WIPE YOUR FEET. Squeegee and Soak act natural; Soak is sitting on a lump of goo that has eyes. His shadow falls across an empty 5x5 floor. Blip turns to the player and holds up a tile. The camera tilts down 250 px over 0.7 s until the painted floor sits exactly on the real board, then the real board and tray fade in over 200 ms with Blip's tile sliding into the hand slot the tutorial uses. The tutorial's 'goal' beat is skipped, so the next thing said is the existing line: 'Drag this onto the floor.' The arrow points at the rigged middle cell (TUTORIAL_CELLS[0]). Draw the real first hand tile, not the square used in the draft frame. Skip lands on the same spot. If a dare link opened the app, the dare card still comes back after the tutorial, as now.

**Why:** No menu, no loading, no 'Show me how' button. The joke ends with the tile in your hand.

**Done when:** The painted floor and the real board line up within 1 px at 360, 390 and 430 wide. Time from last shot to first possible drag is under 1 s. Skipping at any point reaches the same state. Existing tutorial tests still pass.

**Needs:** intro


### Cleaners: a card the first time you meet, and the first time you win (M) `boss-scenes`

MET (3 s, before the boss stage, first time only): room backdrop, the cleaner does one action, name and existing title, one line. BEATEN (2.5 s, inside the existing 'is out' screen): a picture of what they do next with their day off, plus the existing defeat line. After that they turn up in the Tank background, retired.
Sir Squeegee. Met: wipes the camera lens. 'I shall need that floor back.' Beaten: finger-paints on a window.
Big Soak. Met: drinks the bath. 'Just a little squeeze.' Beaten: wrung out on a washing line, blissful.
Spritz. Met: sprays the caption and you cannot read it. Beaten: waters the fern; the fern dies.
Tumbles. Met: spits out one sock. 'Not mine.' Beaten: full of Oozlings going round, all cheering.
Miss Feather. Met: dusts Blip, who sneezes. Beaten: wears the cobweb she missed, as a stole.
Hooverella. Met: inhales her own name card. Beaten: on her back, wheels spinning, 'Again.'
Plunge. Met: stuck to the wall, mid-speech. Beaten: stuck to the ceiling, at peace.
The Inspector. Met: writes down YOUR name. Beaten: goes into the finale.
Repeat meetings keep today's fast entrance.

**Why:** Eight reasons to reach a boss you have not seen. Beaten foes become housemates, which makes the Tank fill up.

**Done when:** All 16 cards play once each, keyed on seen marks and beatenCleaners. They never repeat in a run, never delay a repeat boss, and can be skipped with one tap. Existing saves with beaten cleaners do not get a queue of old cards.

**Needs:** shot-player, story-bible


### Arriving in a room (S) `rooms`

1.5 s on first entry to each world, on top of the between-stage screen: Blip's eyes come up through that room's plughole, the camera pulls back, one line on a porcelain plate.
Bathroom: 'Nobody has had a bath in here since it was fitted.'
Kitchen: 'One biscuit. Under glass. Since 1998.'
Pool: 'She has never been in. She checks it is still wet.'
Laundry (endless): 'Twenty-nine white shirts. Nobody wears shirts.'
Museum (endless): 'It is just the front room. Nobody is allowed in.'
The clock on the run map moves one hour per stage, so stage 12 is three o'clock: inspection. On later visits the room shows one extra splat for each time you have cleared it, up to 5, and stays messy between runs.

**Why:** Each world feels like a place with a history and the run has a deadline you can see. The Museum reveal is a joke every British visitor to an aunt's house will recognise.

**Done when:** Five arrivals, each shown once, each readable in 1.5 s. Splat count is read from existing stats or one new small profile field, with a migration test.

**Needs:** set-kit, story-bible


### Oozling hatched: which mess were you? (M) `hatch`

When an Oozling is hatched, a 3 s scene: the glove shelf slides along to that year's plaque, the spill happens, the Oozling climbs out of it. Then the plaque line is kept on their page in the Book.
Nib, year 1: 'Ink. On the guest book. There were no more guests.'
Gulp, year 3: 'Blackcurrant squash, cream carpet. The carpet lost.'
Freckle, year 5: 'Strawberry bubble bath. Somebody said just a minute.'
Twirl, year 7: 'One ice cream, nine stairs and a landing.'
Dot, year 12: 'The freezer, defrosted. Nobody asked Dot.'
Mimi, year 14: 'Two nail varnishes. Each blames the other.'
Shuv, year 16: 'Washing-up liquid, in the dishwasher. It opened the door itself.'
Peep, year 19: 'Lime jelly with two grapes in. It was looking at people.'
Boomer, year 20: 'Cherryade, shaken. The ceiling has been painted twice.'
Sparky, year 23: 'Blue toothpaste. The brush was still on.'
Slick, year 27: 'Beetroot, then hair gel. It was a big evening.'
Blip, year 30: 'A tap. Tuesday. You were there.'
Hatching stays a straight purchase of the one you chose, with the price shown. No surprise and no odds.

**Why:** Turns a shop purchase into a small story, and the twelve together tell you about Mrs Spotswood: the early ones have people in them, the later ones do not.

**Done when:** 12 scenes from one template with a spill shape and colour each (no more than 300 bytes gzipped per Oozling). Plays on hatch only, not for Oozlings already owned, but can be replayed from the Book.

**Needs:** shot-player, story-bible


### The ending of a won run (L) `finale`

Replaces the static Won panel the first time; 14 s, skippable.
1. 0 to 3 s. The Inspector, beaten, wipes one finger through the goo, looks at it, tastes it. Writes. Turns the clipboard: SPOTLESS? NO.
2. 3 to 5. Front door. Everyone freezes, goo included. Two slippers and a shopping bag.
3. 5 to 8. Silence. She looks at the rope. She lifts one slipper and puts it down in the goo. Squelch. The counter on the wall turns over: DAYS SINCE LAST BATH 0.
4. 8 to 12. Frame 9: in the display bath with a cup of tea, one foot out, all 12 Oozlings about the room, the Inspector in a party hat.
5. 12 to 14. Close on her hand as it opens: a tap washer. She winks. Cut to the existing buttons and score line under 'The house is yours'.
Oozlings you have not hatched yet stand in the picture as ink shapes (the existing `locked` look), so the same picture fills in over weeks. Later wins show only shot 4, 2 s, with your own goo skin and companion on her head. The picture can be shared as an image.

**Why:** A run currently ends in a panel. This gives it a real last laugh, a twist, a picture worth posting and a visible reason to hatch everyone.

**Done when:** First win plays all five shots and later wins play 2 s. Correct with 1, 6 and 12 Oozlings and with every skin. Share image comes out at 1080x1920 through the existing share card code. 'Keep oozing' and 'Finish on a high' still work exactly as now.

**Needs:** shot-player, set-kit, boss-scenes


### After the ending: ten letters under the door (S) `letters`

Each Grime level won for the first time pushes one letter under the bathroom door, next to the pearls already paid. Mrs Spotswood is now on your side and keeps entering the competition so the cleaners have something to do.
1. 'Dear goo. They have sent a stricter form. Please be worse. D. Spotswood.'
2. 'The Inspector came round on his day off. He brought a flannel. I hid it.'
3. 'I have taken the covers off the chairs. They are green. I had no idea.'
5. 'I found the guest book. There is ink on it. I have asked Nib to sign.'
8. 'The small cleaners are on work experience. Be kind. Do not be clean.'
10. 'We came last. In the county. I have had the certificate framed.'
Four more in the same vein for 4, 6, 7 and 9. After letter 10 the thirtieth plinth on the shelf gets its trophy: a Golden Glove pointing down.
Endless gets one running gag: every 4 stages the Inspector adds a page to his report ('Page 7. I have stopped numbering the rooms.').

**Why:** Gives the hardest mode a story reward that is not power, and makes the next level worth one more try.

**Done when:** Letters arrive once, in order, and are kept in the scrapbook. Players who already hold Grime wins receive theirs in one bundle, not ten pop-ups. No letter mentions buying anything.

**Needs:** finale, story-bible


### The Scrapbook: replay anything (M) `scrapbook`

A tab in the existing Book: a porcelain page per room with slots for the intro, 8 met cards, 8 beaten cards, 5 arrivals, 12 hatchings, the finale and 10 letters: 45 slots. Unseen ones show as ink shapes with a plain hint ('Beat Plunge'). Tap to replay, tap share for a still or, where the phone allows it, a short clip of the intro. 'Play the intro' also sits in Settings above 'Play the tutorial again'. Finishing a page pays a small one-off amount of globs (50), never anything that helps in a run.

**Why:** Skipping costs nothing, collectors get a checklist, and sharing the funny bits is one tap.

**Done when:** 45 slots, all reachable offline and without paying. Works with an existing save. The still export matches the on-screen frame.

**Needs:** boss-scenes, rooms, hatch, finale, letters


### Sound for the scenes, newly made (S) `story-sound`

Built from the existing synth instruments in src/audio, no files: tap creak, plip, counter flip, squeegee stroke, polite clapping (six people, one glove), breath held, ding dong, slipper squelch, and a 2-bar sting that is the home tune played by a dripping tap. Rule: the loudest thing in the intro is the KERSPLOOSH and the second loudest is the silence after the plip. Shot 6 is also where sound gets switched on: browsers only allow it after a touch, so the player's hold unlocks the audio and the pop is the first thing they hear. Haptics: one light tick on the plip, a rising buzz during the hold, a heavy hit on the pop.

**Why:** Makes the jokes land harder for people with sound on, without the scenes ever needing it.

**Done when:** Every cue fires within 30 ms of its frame. Respects the sound and haptics settings. With sound blocked nothing breaks and no cue queues up and plays late. On iOS Safari the pop is audible on release of the first hold, or the cue is moved to release.

**Needs:** intro


### Risks

- Size: CI stops at 220,000 bytes of gzipped scripts and the game is at about 205 kB. The nine drawn stills plus the set kit measure 12.6 kB gzipped on their own, before any motion. My estimate for everything here is 30 to 40 kB. The limit has to change before work starts: keep 220 kB for what loads first and give lazy story code its own limit (about 45 kB). The 2 MB total budget is not in danger.
- Time to first play: 25 seconds is long for a mobile game's first open. Mitigation: skip always visible, a tap advances a shot, and the player acts at 15 s. If more than 40 % of players skip before shot 5, cut shot 4 to 2 s and shot 1 to 2 s.
- Hold versus skip: shot 6 asks for a press while a tap elsewhere means next. In shot 6 only the Skip pill may skip; every other touch counts as the hold.
- Speed: a full SVG room with 8 characters is hundreds of shapes. On old Android phones, moving the camera over live SVG may drop frames. Test shot 4 and the finale first; the fallback is to draw the still room to a canvas once and move only the characters.
- The frames are storyboards, not a finished set: window and mirror positions differ between shots, and the tile in Blip's hand in frame 8 is a stand-in for the real first tile. Both are fixed in set-kit and handoff.
- Too many interruptions: 45 scenes could nag. Rule: at most one story scene between two stages, first time only, 3 s or less except the intro and the finale.
- Mrs Spotswood is the first human in the game. If she reads as the butt of the joke it turns sour; the joke must always be the rules of the house, never her being old or alone.
- Names: search 'Spotswood' and 'Golden Glove' (also a football award) as trade marks before the store listing uses them. Inside the game they are low risk. Number of years (10,957 days) must stay in step with the 30 plinths.
- Text in pictures (DISPLAY ONLY, LOOK / DON'T, OH NO, the counter) has to come from story.ts so it can be translated later.


## Rooms

Every room gets one rule: the board IS the biggest object in the room. In the Bathroom it is a bare patch of wall, in the Kitchen the oven, in the Pool the deep end, in the Museum the painting. Props stand on its top edge, hang from its bottom edge and carry on behind it, so the free quarter of the screen reads as a whole place. Scenery is painted once per stage. Your pops stain it for good, a boss puts the lights out, and each room hides one joke. I mocked up four rooms on the real play screen and measured them. The hand stays about twice as visually busy as the scenery. Cost: about 3 kB gzipped per room.


### Room backdrop: one painted canvas behind the play screen (M) `R1`

Layers, back to front: (1) wall, whose tile pitch equals the board cell so the grid lines up; (2) 'runners', tall things that pass behind the board and come out again in every gap (curtain, pipe, chain, cooker body); (3) ledge props standing on the board's top edge; (4) things hanging in the gap between board and hand; (5) floor stage above the action bar; (6) stains; (7) a boss light sheet; then the existing board, hand and HUD.
A new src/art/rooms/ folder holds one file per room: paint(g, layout) plus a short actor list. Layers 1-6 share ONE canvas at 2x maximum, about 5 MB for 390x844, painted on stage start and on resize. Props hang from computeLayout() anchors (board top, gap, hand bottom, bar top), never from fixed screen positions.
Files: src/art/rooms/*, src/ui/run/play.tsx (mount first in .rn-play), run.css (drop the flat background). Sign text is drawn with canvas text so it uses the real font.

**Why:** The flat colour becomes a place on the very first frame of play, which is exactly what the owner asked for.

**Done when:** A backdrop shows in all 5 rooms at 320x568, 360x640, 390x844 and 430x932, with and without a boss. Painting it takes under 40 ms with a 4x slowed CPU (mock-ups measured 28-38 ms). Once painted it adds no script work to a frame: a profile of 10 s of play shows no backdrop paint calls.


### Free-space map and contrast rules, checked by a script (S) `R2`

Measured free areas:
- 390x844: strip between bonus chip and crumbs x99-325, y57-103; ledge band y103-151 (48 px); gap y525-566 (41 px); floor y670-766 (96 px, minus the companion button bottom right); side gutters 8-12 px. Total 26.6 % of the screen.
- 390x844 with a boss: ledge 32 px (y147-180), floor 68 px.
- 320x568: ledge 2 px, gap 12 px, floor 10 px, sides 18 px. Only the strip (about 156x46) can hold props.
Rules:
1. Contrast against the room colour: wall at most 1.5:1; props mostly under 2.6:1. Anything above 3:1 covers at most 4 % of the screen, with no single patch over 40x40 px.
2. No marigold, ever. Nothing in the goo's colour except stains and the hidden joke.
3. No text sits on bare scenery: the crumb count, the '+3' mutation count and similar get a dark pill.
4. Behind the mutation icons: wall only.
5. Sign text 15 px or larger.
6. Scenery edge density stays below 65 % of the hand's.
Build it from my measuring script as a screenshot test.

**Why:** Rich without getting in the way: the eye still lands on the porcelain tiles first. It also stops later rooms drifting into clutter.

**Done when:** The script passes for every room. Mock-up results, edge density as a share of the hand's: Bathroom 62 %, Kitchen 50 %, Pool 56 %, Museum 48 %. Area above 3:1: 2.1 %, 0.3 %, 3.7 %, 5.7 %, so the Museum's pale frame and plaque need toning down. In a 2-second glance test, 5 of 5 people name the board first.

**Needs:** R1


### Board and hand tray made of each room's material (S) `R3`

Replace the single drawBase() look with one cell texture and one frame per room. All cell texture stays within about 1.15:1 of the cell colour, and cell size and input do not change.
- Bathroom: bare wall where the tiles fell off, with combed adhesive waves and a pale trim. You are re-tiling it, badly. Hand = enamel bath rack.
- Kitchen: the oven, 25 dimpled tin wells, enamel rim. Hand = warming drawer.
- Pool: mosaic floor inside white coping, with a mark at each column. Hand = the same coping.
- Laundry: 25 sock pigeonholes in painted wood. Hand = ironing board, pointed end left, its legs showing in the floor band.
- Museum: woven canvas in a carved bone frame with corner rosettes. Hand = display case.
Files: src/board/art.ts drawBase, board.ts paintBase (already cached in one base canvas), theme.ts gets a 'material' field.

**Why:** The board belongs to the room instead of floating on it, so each world feels new to the hands. It is also the cheapest large visual gain in this plan.

**Done when:** All 5 materials are in. Threat hatching, foam and target markers stay as easy to spot on each of them as today. I tried plus signs in the Kitchen cells and removed them because they read as 'tap here': no texture may look like a symbol. No change in frame time.


### Bathroom and Kitchen set dressing (drawn, ready to port) (M) `R4`

BATHROOM props: loo roll, soap with suds, pump bottle, green shampoo, duck, toothbrush mug, spider plant on the glass shelf; spotted shower curtain down the left; hot pipe down the right; two towels hanging behind the hand; roll-top bath full of foam; a loo roll making a run for it.
Ambient: suds pop one by one; the towel rail drips; the runaway roll unwinds another inch.
Hidden joke: someone is already in the bath. Two eyes in the foam follow the tile you drag. Tap them and they sink with a bubble; on the 7th tap they come up wearing a snorkel: 'Occupied.'
KITCHEN props: pot, frying pan with egg, tin, jar, kettle on a live hob, utensil rail, fridge edge, dresser edge, oven handle with gingham towel, cupboards, striped floor, one egg that did not make it.
Ambient: pot lid rattles; kettle steams; the mouse blinks and ducks.
Hidden joke: a mouse hole with a TO LET sign and the mouse acting as estate agent. Tap it and the sign flips to 'UNDER OFFER'; after the Kitchen boss it says 'SOLD'.

**Why:** These are the first two rooms everyone sees, and the picture people will share.

**Done when:** Matches bath.png and kitchen.png at 390x844 and bath_s.png and kitchen_s.png at 320x568. At least 7 recognisable props per room on a tall phone and at least 2 on the smallest. The joke can be tapped without ever stealing a board or hand touch.

**Needs:** R1, R3


### Pool and Museum (drawn), Laundry (specified) (M) `R5`

POOL, cut away at the waterline: windows, diving board, beach ball, lane rope and a duck wearing a shark fin above; ladder, slanted light, bubbles, goggles, weed and a lilac fish below.
Ambient: waterline rocks; bubbles rise; the fin glides along the lane.
Hidden joke: a bath plug on a long chain beside the sign DO NOT PULL. The 5th tap pulls it, the water drops behind the board with a gurgle, then refills.
MUSEUM: damask wall, bust, vase, two paintings, skirting, rope, parquet, a night-watch dog asleep in a peaked cap.
Ambient: the dog breathes and Zs rise; the portrait's eyes follow your tile; the picture light flickers once.
Hidden joke: the brass plaque retitles your mess as you score: 'Untitled (Mess)', 'Mess No. 4', 'Mess, on loan', and after a huge pop 'Priceless. Sorry.'
LAUNDRY: washing line of odd socks, pants and a tiny jumper on the ledge; peg bag and labels in the gap; ironing-board legs, sock pile and a humming dryer on the floor.
Ambient: washing sways; a peg gives up; the dryer judders two steps.
Hidden joke: one lonely sock. Each cleared stage hangs up another that does not match. The 20th matches: 'A pair. Statistically impossible.'

**Why:** Each world gets its own view, its own gag and something to show a friend. Endless mode stops looking like spare rooms.

**Done when:** Pool and Museum match pool.png and museum.png. Laundry is mocked up and passes the R2 script before any code is written. Every joke works offline and remembers that it was found.

**Needs:** R1, R3, R4


### Ambient life on a strict diet (S) `R6`

One small scheduler, room.ts. One ambient event at a time, each at most 1.5 s, then a wait of 7-11 s. Movement only through transform and opacity on at most 3 small actor elements per room, each under 120x120 px. Never an endless loop.
It holds still while: a tile is being dragged, a play or pop is resolving, a sheet or the flood is up, the app is hidden, or <html> has the class 'oz-rest' (20 s without a touch, src/art/rest.ts).
Goo things wobble, porcelain clinks once, rubber moves in steps, as the art bible says.
Reduced motion: no scheduler at all. Actors hold their best still pose, and state changes (boss light, stains, signs) switch instantly.

**Why:** The room feels lived in when you pause to think, and is quiet when you act. It respects batteries.

**Done when:** A test with fake timers shows zero events under each of the listed conditions. After 20 s untouched, no animation frames are requested. With 'Less motion' on, two screenshots 30 s apart are identical.

**Needs:** R1


### Stains that stay: the room gets filthier as you score (M) `R7`

On every pop, 1 to 4 flat dried splats land on the scenery: PLOP 1, SPLAT 2, KERSPLOOSH 3, KABLOOEY and up 4. Each is stamped once onto the backdrop canvas, so 20 stains cost the same as none. Landing spots come from about 12 hand-picked anchors per room, never on a face, a sign or behind HUD text, and only in bands at least 24 px tall.
They stay for all 4 stages of that room, so the boss walks into your mess. Store only a seed and a count, in run memory and the save.
Room reactions at 25, 50 and 75 % of the target: a towel slips off one hook, the pan tips, a picture hangs crooked. On clear, the cleanest object left in the room gets hit last.
Colour: each room has its own hand-picked stain colour, flatter and duller than live goo and with no shine.
Files: src/ui/game.ts onBoardEvent 'pop', src/board/fx.ts for the flying drop, src/art/rooms.

**Why:** Progress you can see without reading a number, and the fantasy of the game made literal: you are ruining a clean house.

**Done when:** A full run ends each world visibly dirty. Killing and reopening the app brings back the same stains. Nobody mistakes a stain for playable goo in 5 quick tests. Stain colours passed by eye: simply mixing goo with the background gave brown in the Pool and blood in the Museum, so both are now hand-set.

**Needs:** R1, R2


### Lights out when a Cleaner arrives (S) `R8`

Boss stages: the room lights clunk off in two steps (120 ms apart) during the boss entrance. One flat ink sheet at 46 % covers the scenery only; board, hand and HUD stay at full brightness. A hard-edged marigold torch beam from the Cleaner crosses the room in two flat steps (12 % and 13 %). Props squash down to the smaller ledge.
As the boss loses health: at 50 % the torch jitters, at 20 % it blinks. Beaten: torch off, lights snap on, and the whole dirty room is revealed for a beat before the reward.
Grimy stages with a mini Cleaner: beam only, no blackout.
File: one extra element in the backdrop, driven by hud intent and hurt, with a switch clunk in src/audio/sfx.ts.

**Why:** The boss takes over the room, not only the top bar. In the mock-up it also makes the board easier to read, because everything else drops back.

**Done when:** Matches boss_light.png. Marigold still means enemy only. With reduced motion the switch is a single instant change. Turning it on and off repaints nothing on the backdrop canvas.

**Needs:** R1


### Use the same rooms between stages, and retire the sparse ones (S) `R9`

Draft, doors, shop, lab and boss-reward screens show the same painted room, stains included, moved up so the floor stage and ledge fill the header. The doors screen stands its doors on that room's floor. Moving to the next world plays a 0.9 s sideways slide from the old backdrop to the new one: out of the bathroom, past a door frame, into the kitchen.
Delete the five ROOMS drawings in src/art/scenes.tsx once replaced; TankScene stays. The share card uses the same painter behind the board picture.
Files: src/ui/run/between.tsx, shareCard.ts, scenes.tsx.

**Why:** The run becomes one walk through a house rather than five colour changes, and shared pictures look like a real game.

**Done when:** No screen in a run shows flat colour or the old scenes. Removing them gives back a few kB. The slide never delays the next tap.

**Needs:** R1, R4, R5


### Room parcels and a size limit that fits (S) `R10`

The mock-up generators come to 3.5, 3.1, 3.0 and 2.6 kB gzipped plus a 1.1 kB shared kit, so 5 rooms are about 16 kB and 8 rooms about 25 kB. Today's scripts are about 205 kB against a 220 kB CI limit that counts every file, so 5 rooms alone just break it.
Load each room as its own parcel: the Bathroom with the run, the next room while the current one is being played, all cached for offline by the existing service worker. Change CI from one total to two limits: first load at most 150 kB (set it after measuring), everything together at most 300 kB.
Fallback if a parcel is late: today's flat colour with the new board material, never a wait.

**Why:** The player never sees a loading screen for scenery, and every other new-content plan also needs this room in the budget.

**Done when:** CI reports both numbers. First load is no larger than now. With the network cut after the home screen has settled, a full run still shows every room.


### Three new rooms for endless and seasons (L) `R11`

Each needs a board-object, a runner, a joke and its own colours (text on all three backgrounds measures 6.7:1 or better).
1. THE GREENHOUSE: background #2A6132, violet goo #B04DFF. Board = seed tray of 25 compost cells. Ledge of labelled pots, a hose runs behind everything, tomatoes on the floor. Ambient: a snail crosses in real time, one pixel a second, and takes the whole stage. Joke: a gnome that faces a different way each time you look.
2. THE LOFT: background #64402A, petrol-blue goo #0A9DBC. Board = an old board game box with half the pieces missing. Christmas decorations, a dressmaker's dummy, a water tank. Ambient: a bare bulb swings. Joke: a box marked DO NOT OPEN, containing a smaller box marked TOLD YOU.
3. THE ESTATE CAR: background #74264F, sea-green goo #12A87E. Board = the boot floor. Houses slide past the back window in slow steps. Ambient: nodding dog, drifting crisp packet. Joke: the sat nav: 'You have arrived at a stain.'
Order: Greenhouse first. Endless then goes Laundry, Museum, Greenhouse, Loft, Car.

**Why:** Fresh places are the clearest reason to push deeper into endless, and the car takes the goo out of the house, which opens up later story.

**Done when:** Each room is mocked up over the real screen first and passes the R2 script, including goo against tile. WORLDS grows to 8 with no fixed 5 left in engine, board, music or share code. Target tuning is rerun with npm run sim.

**Needs:** R1, R2, R3, R10


### Snag list: one Collection page for the hidden jokes (S) `R12`

Finding a room's joke stamps a line on a clipboard in Collection, written as the cleaners' own complaint form: 'Bathroom: bath occupied. Occupant refused to give name.' 'Kitchen: unlicensed mouse, now letting.' 'Pool: somebody pulled it.' 'Laundry: one (1) pair of socks.' 'Museum: artist at large.'
Unfound lines show the room and a smudge, no hint for the first 3 visits, then a small nudge ('Something is watching your tiles.'). Each pays 5 pearls once; all 5 unlock a free clipboard badge for the profile. No timers, nothing for sale, no effect on play.
Files: src/meta/save.ts (one short list), src/ui/home/Collection.tsx.

**Why:** Gives people a reason to poke the scenery, something to tell friends about, and a small free pearl source.

**Done when:** All 5 jokes can be found, are saved, and pay exactly once. A player who never touches the scenery misses no power and sees no nagging dot.

**Needs:** R4, R5


### Risks

- Small phones gain far less. At 320x568 only a strip of about 156x46 px is free and the mutation icons cover it later in a run, so those players mainly get the board material, the edges and the boss light. Do R3 and R8 well before adding props.
- At 320 px wide with 4 or more mutations the '+3' count already touches the crumbs pill in my mock-up. Show 3 icons plus the count on that width, or drop the pill padding.
- Museum scenery is 5.7 % above 3:1, over my own 4 % rule, because its background is nearly black. The bone frame and plaque need toning down before building.
- Laundry, the three new rooms, all movement and the 25/50/75 % reactions are described but not drawn or tested. New-room colours are provisional: goo against tile must be checked on the real board.
- Goo skins change the goo colour, so a room's hand-picked stain colour may not match. Simplest fix: give each skin a stain colour, and check the worst pairs (Magma in the Kitchen, Deep Space in the Laundry).
- Board shake moves the board canvases. In the game the frame must live in the board's own base canvas (R3), not in the backdrop, or the frame will stay still while the tiles shake.
- Bigger phones and notches shift every band. Anchoring to the layout handles this, but real devices with a notch and iPads (560 px wide frame) have not been tested.
- The mock-ups inject a picture under the live game at run time. Paint times come from a desktop browser with the CPU slowed 4x, not from a real phone.


## Content

Ruin one house for good. Each run crosses three of seven rooms by a route you pick, and each room has one house rule that changes how you build goo. Good deeds leave permanent damage on a house map and in the play background, and the asking price falls from £485,000. Around that sit short odd jobs, bosses that lose their temper, two new cleaners, a cellar finale, running stories, puzzles, a weekly rule and a tank worth furnishing. I tried the room rules, boss tempers, new tiles and puzzle generator in a copy of the engine: most barely move the win rate. Items 1-4 make the bigger game, 5-8 make runs deeper, 9-12 bring people back.


### Ground work and the opening order (M) `c1-ground`

Sizes here: S up to about 150 lines, M about 500, L about 1,200.

ENGINE: RunState gets `route: number[]` (room ids). StageState gets `fix: {kind, cell, n}[]` for things on the floor under tiles; `foam` (25 cells, one event, drawn in board.ts) is the model to copy. New event `{e:'fix'}`. worldOf(index) becomes roomOf(state, index). Old saved runs default to Bathroom, Kitchen, Pool and no fixtures. RunConfig gets `open` (rooms, tiles and jobs unlocked) and `story`. New Profile fields go through repairProfile.

RULES DATE: the Daily, practice and dares build decks from the same pools as runs, so any new tile changes today's board. Pools get a version. Daily seeds before a chosen date use version 1; new random seeds start with '2:'.

SIZE: 205 of 220 kB is used. Raise the total CI limit to 320 kB and add a stricter one: what Home loads first may not grow by more than 10 kB. Map, puzzles, weekly and tank shop are separate chunks.

OPENING ORDER. Days come from the game's own 30-day simulation (2 runs a day, with the Daily and quests). One run a day is about half as fast.
- Day 1, session 1: first run with no house rule. First damage appears on the map. Level 2: first Oozling, tank.
- Day 1, session 2: Bathroom rule. First route choice for those who beat a boss.
- Day 2 (run 3, level 3): Daily, quests, dares, Laundry. First story chapter.
- Day 3 (run 6, level 4): Small Spills, skins, odd jobs.
- Days 4-5: the Street at 6 damages. Good Room and pass at level 5.
- Day 7 (level 6): weekly House Rules, Soap tile, first habit, about 12 damages.
- Day 9 (level 7): Museum. Day 11 (level 8): U-bend.
- Day 14: about 24 damages, which opens the Cellar. First story ends.
- Day 15 (level 10): Loft.
- Day 30: about 34 of 42 damages, asking price near £130,000, 4 or 5 rooms written off, Grime 3-5. Two rooms, later Grime and a new pass season remain.

**Why:** Every early session has one or two new things, not a pile. It also stops later content from breaking saved runs or the shared Daily.

**Done when:** A saved run from today's build loads and finishes. A snapshot test shows that 30 version 1 Daily seeds deal the same boards as today. sim.test.ts includes the new openings and still finds something new at least every 2 sessions for 14 days, now extended to every 3 sessions up to day 30. CI checks both size limits.


### Seven rooms, one house rule each, and a route you choose (L) `c2-rooms`

A run stays 12 stages: 3 rooms of 4. Targets follow the stage number, so any room fits any slot.
- Slot 1: Bathroom or Laundry.
- Slot 2: Kitchen or The Good Room (the front room nobody may sit in).
- Slot 3: Pool, Museum or The Loft.
That gives 12 routes. After a boss's mutation pick, the existing doors screen asks 'Which way?' and shows each room's name, rule and possible bosses. Slot 1 is chosen on the setup screen. Endless visits unseen rooms first.

HOUSE RULES (fixtures sit in the 8 cells around the centre):
- Bathroom, Plughole: one cell. The first goo popped over it pays one size tier higher, then it is bunged up. Rename the current 'Plughole' mutation to 'Bullseye'.
- Laundry, Static: diagonal pips join. Targets x1.12. Owners of Superglue get +1 mult here.
- Kitchen, Hob: two rings. A tile left on one for 2 more plays turns a goo pip into a Zing; after 5 it burns and one becomes a Fizz.
- Good Room, Cream Carpet: a pop of 10+ stains its cells. Tiles that ooze on a stain get +1 mult per stain, up to 3.
- Pool, Lane: every 3rd play the middle row drifts one cell right, wraps round, and its tiles ooze. Arrows show it one play ahead.
- Museum, Exhibits: two vases block cells. Pop goo beside one to break it: +1 slick floor and 2 crumbs. Not on boss stages. 'Do not touch. Obviously.'
- Loft, Leaky Roof: every 2nd play the marked cell drips. A tile there gains a pip and oozes, then the mark moves.

TRIED with 150 runs per bot, one rule in all 12 stages. Wins for casual / good, base 18 / 59%: Plughole 16 / 63, Hob 13 / 67, Carpet 18 / 64, Vases 17 / 61, Roof 25 / 61, Static 26 / 69 (hence x1.12), Lane 15 / 65. Without the ooze, Lane dropped to 5 / 45, so that part must stay.

COST: cheap are Static (the board already has a diagonal mode), Carpet (one line in cellBonus), Vases (blank tiles plus the ducks code) and Roof (the spill code). Dearer are Hob and Lane, which need drawing and a warning. Good Room and Loft need a palette, a scene and music.

**Why:** Which cell you use starts to matter, and matters differently per room. Two deep runs no longer feel alike, and choosing a room that suits your build is a real plan.

**Done when:** With 300 runs per bot, every route is within 5 points of today's win rate (casual 17%, good 59%). Six of eight new testers can say a room's rule after one stage. Previews match results on every fixture (the fuzz test covers them). Each rule shows in a still screenshot without text.

**Needs:** c1-ground


### The Damage Report: a house map that stays ruined (L) `c3-damage`

A new House screen from Home: a cutaway of 7 rooms. Each has 6 breakables, 42 in all. A deed done in that room breaks one for good. It shows on the map and in that room's play background. This is the achievements page, the stamp book and the meta goal in one.

VALUES per room, in order: £3,000, 5,000, 6,000, 8,000, 9,000, 14,000 (£315,000 in all). A run also takes off £100 per stage and £1,000 per boss, so a loss still counts. The asking price starts at £485,000. Below zero it reads 'Negative equity' and carries on.

DEEDS 1, 5 and 6 are the same everywhere: clear a stage; beat the boss; flood the boss (2x its target). Deeds 2 to 4 in each room:
- Bathroom: pop over the Plughole; pop 20; join both ducks. (Loo roll, mirror, shower curtain.)
- Laundry: pop 30; spin 5 tiles in a stage; win with no toss. (Line, peg bag, ironing board.)
- Kitchen: cook 3 Zings; pop 35; blow up 2 tiles in a stage. (Hob, plate rack, blender.)
- Good Room: stain 12 cells; ooze on a triple stain; pop twice in a row. (Carpet, sofa cover, the good china.)
- Pool: a goo across the whole lane; move 8 tiles in a stage; clear with 4 plays left. (Lane rope, lilo, diving board.)
- Museum: break both vases in one pop; pop 45; score a goo with 6 Zings. (Vases, the bust, the portrait.)
- Loft: 5 drips land on tiles; fill a tile to 9 pips; pop 55. (Water tank, boxes, the floor itself.)
Undone deeds show as a grey outline with the deed in words.

REWARDS: 40 globs each. All 6 in a room is 'Written off' and pays 10 pearls and a tank ornament. Price lines: under £400,000 'Characterful'. Under £250,000 'Ideal for a builder'. Under £100,000 'Cash buyers only. Bring boots.'

A pure function in src/meta/damage.ts reads the event log of each action and saves at once. At most one banner per stage. Runs only, never practice or dares.

**Why:** The owner asked for more background detail and more to do; this makes them one thing. You see what you did last week each time you play, and the next outline says what to try tonight.

**Done when:** Every deed has a test that triggers it and one that nearly does. The simulated player reaches about 12 damages in 14 runs, 24 in 28 and 34 in 60, within 20%. Killing the app right after a deed keeps it. Each broken item is clear on the map at 360 px width.

**Needs:** c1-ground, c2-rooms


### Bosses lose their temper, two new cleaners, and the Cellar (L) `c4-cleaners`

TEMPER: from the second boss on, at half health the cleaner turns angry (that art mood exists) with one line. One thing changes:
- Squeegee, Plunge, Hooverella, Inspector: act one play sooner.
- Big Soak takes 6 pips, not 4. Spritz foams 3 cells, not 2. Tumbles spins 3 tiles, not 2. Miss Feather marks 2 cells.
TRIED (without Feather): good bot wins 59 to 55%, casual 18 to 15%. The Inspector is beaten by 65% of good bots who reach him, was 74%. Lower his target by 5% to even it out. The angry move is always shown before it happens.

RESIDENTS: each room has a pool of 3 bosses instead of any of seven, so the route shows who you may meet.

NEW:
- Crease (iron), 'Flat Is A State Of Mind'. Every 2 plays presses the marked tile: its Zings become plain goo. Marks the tile with most Zings. Answer: pop it or swap it first. 'I do not do sleeves.' Small engine cost.
- Trundle (robot hoover), 'Mapped Your Home Without Asking'. Stands on the board in one cell. After each play he rolls one cell forward and eats up to 3 pips from the tile he enters. At an edge he turns right. Box him in on four sides and he is stuck for 3 plays. 'Recalculating.' Larger cost: a cleaner that occupies a cell, in previews, moves and free-cell checks. Never the first boss.

CELLAR: at 24 damages, beating the Inspector offers a 13th stage, 'Something is wearing gloves down there'. Boss: The Gloves, a pair. Every 2 plays the left moves a marked tile to a marked cell, the right scrubs 3 marked pips. Target 8,200. Winning plays a short ending and pays 20 pearls once. Losing still counts as a won run.

**Why:** Boss fights get a second act without new controls. Trundle is the first enemy you can trap, which makes a good story and a good clip. The Cellar is a clear goal for week two.

**Done when:** `npm run sim bosses`: each boss in slots 2 and 3 is beaten by 65-85% of good bots who reach it. Trundle and Crease pass the fuzz and replay tests. Trundle can never make a stage with no legal move that is not already a fail. Testers can say what an angry boss will do before it does it.

**Needs:** c1-ground, c2-rooms


### Odd Jobs: three one-minute set pieces (M) `c5-jobs`

A new door, 'Odd job', from level 4 (weight 16, like the grimy door, at most 2 a run, never just before a boss). 5 or 6 plays on the same board with your own deck. You cannot fail; you are paid by how well you did. Cleaners, abilities, mutations that give plays, and the slick floor are off.

1. PLUMB IT IN, 6 plays. A tap tile on the left edge and a drain on the right, both fixed. Join them in one goo. Joined with 2+ plays left: choose 1 of 2 common mutations. Joined: 6 crumbs. Not joined: 2 crumbs, and 'You have invented a fountain.' Uses the ducks check.

2. THE JELLY MOULD, 5 plays. An outline of about 16 pips over four cells in the middle. Fill it. It is made from four tiles already on top of your draw pile, turned and placed by the seed, so it can always be done perfectly. 100%: one of your tiles gains a Zing. 75%: 6 crumbs. Less: 2 crumbs.

3. MOP DASH, 5 plays and 1 pop. A mop wipes the bottom row after your 1st play, the next row after your 2nd, and so on up. Score what you can before it arrives. 50% of the coming stage's target: a free remove from your deck. 25%: 6 crumbs. Less: 2 crumbs.

StageState.mode gets 'job'; a small objective file sits beside bonus.ts. Doing an odd job can be a daily quest.

**Why:** A change of pace in the middle of a 12-minute run. Each uses goo in another way: as a pipe, as a shape, as a race. Nothing new to learn with the thumb.

**Done when:** 1,000 seeded moulds are all solvable (checked by replaying the seed's own answer). Plumbing is joined by 50-70% of casual bots. Median time under 60 seconds. Adding the door moves the win rate by less than 3 points. Leaving and resuming mid-job works.

**Needs:** c1-ground


### Two new tiles that change how you aim (M) `c6-tiles`

SOAP BAR (level 6). Place it and it slides the way its arrow points until it meets a tile or the wall. It oozes where it stops, with +1 mult for each cell it slid. Turn it to aim, like every arrow tile. The preview draws the slide path and the landing spot. 'Slides until something stops it. Like most of us.'

U-BEND (level 8). Its middle pip is joined to the middle pip of every other U-bend on the board, so goo in two far corners counts as one goo. One alone does nothing special. A player who holds exactly one is always offered a second within the next 2 drafts. A small pipe mark and a matching gurgle show the link. 'Comes out somewhere else. Usually the neighbours.'

TRIED as 2 copies added to the starting deck, good bot wins: a plain tile 47%, Sparker 53%, Spiller 65%, U-bend 45%, Soap 49%. So neither is too strong. The bots do not plan for them, so people should do better.

Each takes weight 12 in SPECIAL_WEIGHTS, from version 2 pools only.

COST: Soap needs a change in place() and in previewTile, and the drag code must show a landing cell that is not the cell under the thumb. U-bend needs grid.ts and the same rule in board/sim.ts regroup, because the board works out groups by itself. One goo in two places has one face: put it on the larger half and make the other half blink.

**Why:** Soap rewards planning a landing. U-bends make the corners worth using and suit late huge pops. Both make new decks without a longer rule book.

**Done when:** The preview equals the result for 10,000 random Soap drops. Board and engine agree on groups in a fuzz test with 0 to 4 U-bends. chains.test.ts still finds no chain that clears a stage alone. Win rate with a pair of either is no more than 6 points above a pair of Sparkers.

**Needs:** c1-ground


### Oozling habits (M) `c7-habits`

At level 3 each Oozling gets one habit, a small passive that suits its ability. It is free, always on, and shown on its page before you hatch it. Level 5 gives a grown-up look (hat, moustache, cape), for looks only.

- Blip, Head Start: each stage begins with 15 charge.
- Gulp, Doggy Bag: an eaten tile pays 1 crumb per 2 pips.
- Twirl, Pirouette: the first tile turned each stage gains a Zing.
- Nib, Good Nose: a rerolled hand always holds a tile with a Zing, if the pile has one.
- Mimi, Plus One: the copy also joins the draw pile for this stage.
- Shuv, Follow Through: shoved tiles ooze at +1 mult.
- Peep, Night Shift: shows the next 3 tiles in the pile.
- Dot, Deep Freeze: a frozen cleaner's next countdown is 1 play longer.
- Sparky, Static Hair: the first Zap each stage makes 2 Zings.
- Slick, Product: an encore on goo of 20+ adds +1 to the slick floor.
- Freckle, Left It Running: the flooded tile drips 1 pip on each neighbour.
- Boomer, Aftertaste: the free pop leaves 2 goo pips behind.

Most are a line or two in companions.ts next to the ability. Daily and weekly lend an Oozling at level 3 with its habit, so they stay equal for all. Levels cost globs only, and globs are never sold.

**Why:** Level 3 becomes a goal you can name, not just a slightly faster charge. Old favourites get a second look at no cost in new controls.

**Done when:** `npm run sim companions` (300 runs each, level 3): the gap between best and worst Oozling is no wider than today, and none gains more than 5 points of casual win rate. Each habit has one test and shows a visible or audible sign when it fires.

**Needs:** c1-ground


### Small Spills: one-screen puzzles (M) `c8-puzzles`

A board partly filled, 3 tiles, 1 pop, no clock, no draws. Make the biggest mess you can. 3 stars for the best possible score, 2 for 80%, 1 for 60%. Undo and restart are free and unlimited.

PACK: 60 puzzles in 5 drawers of 12, each on one idea: joining, popping early, arrows, Fizz, and everything at once. Each next drawer needs 18 more stars. The first 10 are made by hand as lessons, since these ideas are hard to teach in a run. The rest come from the generator and are picked by hand. 'Today's spill' is one more a day from 300 stored seeds.

TRIED: a generator and full solver on the real engine, with 5 open cells and 1 special tile. 10 puzzles took 1.6 to 8 seconds each to solve completely (38,000 to 204,000 endings). Each had 1 to 7 best endings and 1 to 3 right first moves. Simply taking the best next move got 75% or less of the best score in 8 of 10; the other two were too easy and would be thrown out. So: generate on a computer, keep those where that simple play gets 75% or less and there are at most 2 right first moves, store seed and best score. About 15 bytes each.

ENGINE: mode 'puzzle', `noDraw`, fixed hand, closed cells. Dares can carry a seed like 'p:31'.

REWARDS: 10 globs per star, 10 pearls per full drawer. Hints show where the first tile goes: 3 free, then one per rewarded ad.

**Why:** A two-minute thing for a bus stop, when a run is too long. It teaches better play, so runs go better too. A screenshot of one puzzle with 'best is 1,179, I got 1,040' is an easy thing to send.

**Done when:** A script re-solves every shipped puzzle and CI fails if a rule change moves a best score. A puzzle opens in under 300 ms. Eight testers finish drawer 1 without help; at least half try a second puzzle straight away.

**Needs:** c1-ground


### House Rules: a weekly note on the fridge (M) `c9-house-rules`

From level 6. One odd rule a week, Monday to Sunday, the same seed for all. Usually three stages with a fixed deck and a lent Oozling, about 4 minutes, as many tries as you like, best score counts. Eight notes in turn:
1. Bubble Wrap Week: 8 plays and 9 pops. Every size tier needs 20% fewer pips.
2. Staff Meeting: three bosses in a row, all in a temper.
3. Small Bathroom: the outer ring is tiled shut. 9 cells, 14 plays.
4. Nylon Carpet: diagonals join. Targets x1.6.
5. Shaken Van: every tile has a Fizz, and blasts pay double.
6. Roof's Gone: two drips every play.
7. Stiff Neck: no turning tiles. Hold 5.
8. One Enormous Bath: one stage, 24 plays, 3 pops, no target.

MEDALS from bot scores for that seed, worked out on a computer before release and stored: bronze = casual median, silver = good median, gold = top 10% of good. Bronze 80 globs, silver 120 globs, gold 5 pearls and a rosette on the tank's rosette rack. A missed note comes back 8 weeks later with its medal still open, and the screen says so.

Notes are data: a start rule, a deck rule, a list of fixtures from c2, and targets. Shared and dared with a seed like 'w2027-10'. Works offline.

**Why:** A reason to return each week that is different each time. It reuses the room rules, so each costs little. Nobody is punished for a week away.

**Done when:** All 8 notes run through the three bots with no stuck stage. Gold is reached by 5-15% of good bots. Two phones in different time zones get the same board for the same week number. Adding a ninth note takes one data entry and no new screen.

**Needs:** c1-ground, c2-rooms, c4-cleaners


### Odd noises that go somewhere (M) `c10-stories`

Four stories across runs, 14 new events beside the 13 there are. A story door has a small bell on it. At most one chapter per run. Every option moves the story on; the choices change what you get now and which ending you see.

- THE SOCK (3). It asks you to find the other one. It is behind the drum in the Laundry. They are not the same size. Nobody mentions it.
- THE CAT (4). It saw you. It wants rent: 4 crumbs, or a tile it sits on for one stage (one cell closed). Chapter 3: it brings you a live Crumb. Ending: it moves into the tank room, or it takes your chair.
- TRUNDLE (4, needs c4). First stuck on a table leg. Then he asks what dirt feels like. Then he leaves you his map, which names the next room's boss. Ending: he resigns, or he is updated and remembers nothing, very politely.
- THE VIEWING (3). The estate agent from today's event comes back as the asking price falls: first charmed, then sweating, then asking if you are, in fact, the owner. Ending: you sign something.

Rewards per chapter match today's events (about 5 crumbs or +1 play). Each ending pays 150 globs and one ornament, and adds a line to the Damage Report.

ENGINE: Profile.story = {cat: 2, catA: 1}. The run is given the next chapter at its start, and eventChoose reports it back in the log. mishaps.ts already has the format. Mostly writing; the cat's closed cell reuses c8's closed cells.

**Why:** The best joke in the game now happens once and is forgotten. A story gives 'what happens next' as a reason for one more run, and makes the odd noise door worth choosing.

**Done when:** A player who takes the bell door each time finishes the Sock by about day 14 at the latest and all four by about day 25 in the simulation. No chapter repeats or is skipped after an app kill. Every line read aloud by someone not on the project; anything that needs explaining is cut.

**Needs:** c1-ground, c3-damage, c4-cleaners, c8-puzzles


### Furnish the tank, and overhear things (M) `c11-tank`

Six places in the tank. Hold one to change what stands there. 21 ornaments at the start, each with one thing it does when touched:
- 7 from written-off rooms: cracked mirror (Oozlings pull faces), the bust (someone climbs in and looks out), the hob (bubbles), and so on.
- 4 from stories. 1 rosette rack that fills from weekly golds.
- 6 for globs: 400, 700, 1,100, 1,600, 2,200, 3,000. A plug that empties the tank and lets everyone flop until it refills; a bell; a see-saw; an egg timer; a slide; a very small piano.
- 1 Seaside set of 3 for 120 pearls: deckchair, bucket, a gull that will not leave.
About one new ornament per pass season, in place of a duplicate skin or a small pearl tier.

OVERHEARD: 10 short talks between two Oozlings, when both and a certain ornament are in the tank. Four lines each. Blip and Peep at the mirror: 'Who is that?' 'Us.' 'He looks tired.' The first time pays 20 globs and it goes in the Book. At most one a visit.

No ornament changes runs or glob income, and the shop says so.

The simulation shows why globs need a use: the player saves up 3,000 to 6,000 more than once after day 20, with only Oozlings and their levels to buy. This set takes 9,000.

Builds on TankScene's two layers and Toys in tank.tsx. Ornaments are fixed circles for the floating Oozlings to bump into. The art is the main cost.

**Why:** The tank becomes a place to potter in, not a collect button. Trophies from every other part of the game end up here, where you see them each time you open it. It is also the fairest thing to sell.

**Done when:** Six ornaments and 12 Oozlings keep 60 fps while touched on the test phone, and the tank still falls asleep when idle. In the 30-day simulation something worth buying is always within 3 days' income. Each ornament reacts within 50 ms. No text implies an advantage.

**Needs:** c3-damage


### The Worst House on the Street (M) `c12-street`

A ranking without a server. Opens at 6 damages. Your total damage in pounds places you on a street of 10 cartoon households, marked 'made up, mostly':
- No. 2, Mr and Mrs Tidy: a coaster, off-centre. £2,000
- No. 4, The Vicar: jam. £8,000
- No. 6, Two students: 'it was like that'. £20,000
- No. 8, A toddler called Rex: £45,000
- No. 10, The Hendersons' puppy: £80,000
- No. 12, A wedding: £130,000
- No. 14, A DIY enthusiast: £190,000
- No. 16, Bees: £260,000
- No. 18, A burst main: £350,000
- No. 20, A documentary crew: £450,000
Passing each pays 3 pearls and a short note through the door.

REAL PEOPLE: 'Invite them to look round' makes a picture of your map with the asking price, and a code or link `?house=`: name, total, the 42 damages as bits, and the same checksum dares use. A friend who opens it sees your ruined house drawn in full, and you move into their street. Up to 20 friends, each dated ('as of 3 January'). A new code updates the old one. Share line: 'My house was worth £485,000. It is now worth £212,400. Come and see.'

Builds on share.ts, shareCard.ts, the dare card on Home and c3's map. No fake players, no live ranks, no notifications about friends.

**Why:** A falling house price is a joke people can understand without playing, which a score is not. It gives friends a reason to open a link and look at something, not only to compete.

**Done when:** A code from one phone opens the same house on another, offline. Broken or edited codes are refused politely. The link stays under 300 characters. The picture is readable at chat thumbnail size: one house, one price. Cartoon neighbours can't be mistaken for players.

**Needs:** c3-damage


### Risks

- REJECTED, new modes: a real-time mini-game (catching drips, running from a mop) needs new controls, art and tuning for a minute of play. Odd Jobs do the same work on the same board. Also rejected: a fourth room per run, because 12 stages already take 12-15 minutes.
- REJECTED, duplicates: separate achievements, stamp book and room mastery pages. The Damage Report is all three. Also elite versions of small cleaners: boss tempers give most of the effect, and the grimy door is already the hard option.
- REJECTED, board ideas: a dark Loft where you can't see the board (unfair on a small screen), ice as a fixture (Soap does the sliding with a choice in it), another pip kind (the four there are is what people can read at that size), and player-made puzzles (need moderation).
- REJECTED, pressure and power: a global online ranking, energy, selling habits, ornaments that raise income, paid weekly tries, and limited-time items that never come back. They break the promise of fair money or need a server.
- MONEY: pearls gain one fair use (the Seaside set, later sets, pass ornaments). Hints add one optional ad. By my count free pearls rise by about 130 over the first month (written-off rooms, Street, drawers, Cellar, weekly golds) on top of about 155 in the simulation. Check that against the weekly band in sim.test.ts, and lower one source if the two pearl Oozlings come too easily.
- EVIDENCE: my trials used 150 runs per bot (200 for bosses), so results can be off by about 4 points, and more for bosses. They used one rule in every stage, without drawing or warnings. Crease, Trundle, The Gloves, jobs, habits and weekly notes are not tried yet, and damage counts per day are my estimate. Code is in docs/roadmap/concept/content/proto/ (src/engine/twist.ts, puzzle.ts).
- VERSIONS: any change to tile pools or rules changes shared boards. Without the version step in item 1, two friends on different app versions would get different Dailies and dares. Old versions can't be fixed afterwards, so do this before a wide launch.
- SIZE: I expect the rules, text and screens here to add 50-60 kB gzipped, and the art for 42 breakables and 21 ornaments perhaps as much again. That is an estimate. If 320 kB is too tight, ship rooms in two steps: five rooms with rules first, then Good Room and Loft.
- BEGINNERS: in the simulation about 47% of beginner runs end before the first boss falls, so much of this is unseen by weak players. That is why Laundry is a slot 1 room, puzzles and jobs open at level 4, and lost runs still lower the house price. Watch how many players see a second room in week one.
- TOO MUCH AT ONCE: twelve systems can bury a simple game. Home should gain two buttons only: House (with the Street inside) and Play more (Daily, Small Spills, House Rules). If one thing must go, drop habits; if two, also drop the U-bend.
- If only a third can be built: ground work, rooms, Damage Report and Small Spills. Those four answer 'more detail in the bg' and 'more stuff to do' most directly, and the rest attaches to them later.


## Polish

The base feel is good. Goo, pips, cleaner telegraphs and the finger's response are already strong. What is missing is cause and effect, and performers. A pop's score lands and the cleaner dies about half a second before the goo bursts. Cleaners never leave their corner. Your Oozling sits in a porthole and only bounces when charged. The biggest goo is a flat sheet with a small face. Every choice opens on a dead grey button. This plan fixes timing first, then lets goo, pet and cleaners act, makes one pop worth filming, and adds a tight first five minutes, voices and a store kit. Ranked: items 1 to 6 change how every minute feels.


### The hit lands when you see it (S) `P1`

The score and the cleaner's health change when the pop event starts, not when the goo bursts. In code that gap is 450 ms on an OOZEMAGEDDON (260 swell + 60 clench + 130 freeze); I measured about 540 ms in software rendering. Spritz has crosses for eyes before anything touches him.
Change in src/ui/game.ts (onBoardEvent): hold the pop's score, hurt and haptic, and apply them on the board's 'burst' cue. The inhale sound stays at the start. Flush the held values if playback is cancelled or the app is hidden. Ignore the five small follow-up bursts of tier 4.
Four small timing faults to fix in the same pass:
1. The pops counter does not drop until the whole animation is over, because pop sends no count event. Spend one drop at release: it swells to 1.3 for 80 ms, then falls off the bar in 180 ms.
2. A beaten cleaner still shows 'In 3 plays' and a live hazard. Clear both on the killing burst.
3. In the tutorial, 'Drag this onto the floor' comes back for about 600 ms after you have done it. Hide the coach until the next line is ready.
4. Blip's tip and the cleaner's taunt are drawn on top of each other ('...py.'). One bubble at a time: the taunt waits for the tip.

**Why:** Pop, hit, number: the brain joins them only when they arrive together. This is the cheapest large gain in the build.

**Done when:** In a frame-by-frame capture of a tier 2 and a tier 4 pop, the tube, health bar and hurt face first change within 2 frames of the burst. The pops counter drops at release. No two bubbles overlap in the boss stage at 390x844 and 360x640. The cancel, background and fast-animation paths end on the same numbers as the engine. Evidence: weak1_score_before_burst.png.


### The goo is a creature at every size (M) `P2`

A 100-pip goo is a flat pink rectangle with a face about 1.5 cells wide, because the face stops growing at 0.76 of a pip. The clench shrinks every pip on its own, so the creature turns into a waffle just before the payoff.
Faces (src/board/faces.ts, drawFace in art.ts), by goo size:
- 2 to 5: eyes only. 6 to 19: as now.
- 20 to 34: brows, and the mouth opens while you drag.
- 35 to 54: eye radius 1.05 pips, one snaggle tooth, a slow drool drip every 4 s.
- 55 and up: eye radius 1.45 pips over a 4x3 pip seat, a belly laugh after each play. The laugh is a ripple through the body: 420 ms, 6 px.
Body: one slow swell travels across any goo of 20 or more every 3.2 s (4 % size). Sheen blobs are placed per 12 pips, so a big body shows several highlights, not one in the corner.
Clench: pull pip positions 22 % towards the centre and keep each radius, so it shrinks as one lump.
Threat: the face must never sit under a hazard arrow. Give marked cells the same penalty that special tiles already get in the face-placing score.
While holding: the face slides at least 2 pips away from the finger, so the ring never covers the strain.

**Why:** The pitch is 'one enormous wobbling creature'. The reward for growing it should be meeting it. It also gives the store its first screenshot.

**Done when:** Side-by-side sheet at 5, 12, 20, 35, 55 and 100 pips shows six clearly different characters at phone size. No waffle frame in any clench. The face is never under an arrow in 50 random boss boards. Frame time is unchanged on the low-quality path. Evidence: weak3_biggest_goo.png.


### One big pop worth filming (M) `P3`

Exact timeline for tier 4, from release:
- Before release: music ducks to 30 % as the ring fills, and hand tiles rattle 1 px from 60 % charge.
- 0 to 260 ms: inhale. Goo swells, the pet crouches, the cleaner looks up.
- 260 to 320: clench as one lump (P2).
- 320 to 450: total silence and freeze. For the first 60 ms the picture is two flat colours, ink wall and light goo. Once only, and never with Less motion.
- 450: burst. Board and tray kick to 1.045 in 60 ms, back to 1 in 320 ms. The score starts now.
- 450 to 1,250: letters slam in as they do today, but at the top edge so the board stays visible.
- 500 to 1,200: a number under the word counts up from 0, jumping 15 % in size at each new digit.
- 600 to 2,200: five splats (60 to 110 px) hit the inside of the screen, hold 300 ms, then slide down at 24 px/s. Kept off the hand tray.
- 1,250 to 1,500: the number drops into the tube. Above twice the target the tube's cap flies off and goo runs out of it.
Total under 2.4 s, and a tap skips it as now.
Keep it rare: tiers 0 and 1 gain nothing but P1. Tier 2 gets the kick and the count. Tier 3 adds the screen splats. Only tier 4 gets the silence and the two-colour frame.
Files: pop() in src/board/playback.ts, word and stain in fx.ts, burst() in src/audio/sfx.ts.

**Why:** A contrast of silence and noise, one clear number and goo on the glass: it reads with the sound off in a 3-second clip, and it makes players chase the next size.

**Done when:** Five people who have not seen the game can say from a silent 3-second clip what happened and whether it was good. Each tier can be told apart in a blind test. The playback holds 55 fps or more on a 2020 mid-range Android. No more than three full-screen changes of brightness in any second.

**Needs:** P1, P2


### Your Oozling is on the job (M) `P4`

Today the pet has two states in play: idle and charged. Take it out of the porthole. It stands on the bar at 108 px (80 px on 640-high phones) and the charge ring becomes a puddle under its feet that fills. Tap area and position stay the same.
Reactions, all driven by events and cues that already exist:
- Drag: pupils follow the tile. Two or more links: leans in 6 degrees.
- Play: nod (160 ms). Play of 12 or more pips: 14 px hop (320 ms).
- You hold a pop: covers its eyes. Burst tier 2 and up: blown back 10 degrees with a splat on its face, which it licks off after 2 s.
- Cleaner moves next: shivers. Cleaner strikes: ducks until only eyes show.
- Charge full: 30 px leap, heavy landing (1.25 wide, 0.78 high), its own coo.
- Two plays left: sweats.
Using the ability: it leaps to the target in a 260 ms arc, does the thing, and hops back in 220 ms. Gulp bites the tile. Twirl lands on it and spins with it. Sparky sneezes a bolt. Dot breathes on the cleaner. Today this is two rings and sparks.
Idle after 8 s, one joke each: Gulp coughs up the die and re-eats it, Twirl falls over, Sparky hiccups and looks round to see who did it, Dot drips and refreezes.
Files: ActionBar in src/ui/run/hud.tsx, new src/ui/run/pet.tsx, moods 'wow', 'scared' and a look offset in src/art/kit.tsx, one new board cue for the target's position.

**Why:** You collect twelve of these, and they should be company. It makes choosing one matter emotionally as well as tactically, and gives every clip a reaction shot.

**Done when:** With the board covered, a tester can tell from the pet alone: good play, big pop, cleaner about to strike, ability ready. Every ability shows the pet at the target. Nothing overlaps hand slot 3 at 360x640. Everything stops with Less motion except the pose change. Evidence: mock_before_after.png, right side.

**Needs:** P1


### Cleaners do their own dirty work (L) `P5`

Right now the character stays in the corner looking smug while a faceless copy of its tool crosses the board. Send the character. The existing SVG, at about 150 px, hops out of the corner (120 ms crouch, 260 ms travel, stepped rubber motion), does the move inside the existing 250 ms stroke, and leaves in 260 ms. That adds about 120 ms to a turn.
- Sir Squeegee turns sideways and headbutts the row, then dabs his brow.
- Big Soak sits on the marked pips, gets up 10 % fatter and pinker (three times at most, and it stays), and wrings out when beaten.
- Spritz hops backwards with each squirt and blows on his nozzle.
- Tumbles judders across the board like a machine on spin, 6 px a step, and the marked tiles turn as he passes.
- Miss Feather dusts the cell, sneezes, and the blank tile is the sneeze.
- Hooverella reverses over your hand, swallows the tile, hiccups one crumb puff (for show, not paid).
- Plunge lands on the edge and pumps three times, 90 ms each.
- The Inspector ticks a box on his clipboard, then borrows the tool.
Being hit should show as well. Above 25 % of health in one go: knocked back 24 px. Splats stay on them at 66 % and 33 %. Defeat: thrown up by the burst itself, off the top, hat or cap falling back a second later.
Files: cleaner() in src/board/playback.ts sends position and timing as a cue; new src/ui/run/boss.tsx moves the art; the tool drawings in board/art.ts go or become the blade only.

**Why:** The enemies already have the best names and lines in the game. Seeing them act turns a rules reminder into a villain, and each attack becomes a little gag.

**Done when:** Watching with no text, a new player can say which cleaner does what after one attack each. Tiles move on the same frame as the character's contact for all eight. An attack takes no more than 150 ms longer than today. At double speed and with Less motion the board ends correct. Evidence: weak2_cleaner_attack.png.

**Needs:** P1


### The first five minutes (M) `P6`

Measured now: button, slide, then 2.8 s of 'Fill this to 60' with nothing to do, a first pop that is a plain SPLAT, about 2 s of a still 'Cleared!' screen, then a 12-tile deck to read.
Target clock, after a skippable intro of 12 s at most:
- 0:12 The intro's last frame is the board. A tile is already dropping into the hand and the glove points at once.
- 0:14 First drag. No lecture: when the +5 flies into the tube, Blip says 'That is the tube. Fill it.'
- 0:20 to 0:32 Second, third and fourth tiles, with turning taught on the third.
- 0:35 First pop. The scripted goo comes to 19 pips, one short of the next size. Add a pip to the fourth tile so it becomes KERSPLOOSH and pays 100, not 57. 49 + 100 is over twice the target of 60, so stage 1 ends in FLOODED!
- 0:45 First tile choice: hide the deck panel, two options, tap and take. 'This one is yours now.'
- 1:00 to 2:30 Stages 2 and 3. In stage 2 Sir Squeegee's eyes rise over the tray for 1.2 s, tut, and sink.
- About 3:00 to 4:30 Sir Squeegee, always him for the first boss.
- 5:00 Win or lose, the result screen shows an egg rattling in the tank with the exact price left to hatch it.
Rules: never more than 9 words in a bubble, never two new ideas on one screen, no tab bar on Home until there is something behind it.
Files: src/ui/run/tutorial.tsx, tutorial deck and target in src/engine/stage.ts, Draft in between.tsx, hint order in advice.ts.

**Why:** This is where a store visitor becomes a player. First touch, first big word and first funny villain all come sooner.

**Done when:** Ten new players, no help: first drag within 3 s of the board appearing, first pop before 0:45 for nine of them, all can say what the tube is. 85 % or more finish the tutorial in soft launch (goal already in RELEASE.md). The scripted tiles are covered by a unit test that checks KERSPLOOSH and FLOODED. Evidence: weak4_clear_wait.png.

**Needs:** P1, P8


### Endings that land: one flood, and a proper mopping up (M) `P7`

Clearing: a tier 4 pop floods half the screen, drains, and then a second pink flood with the same face rises, cutting off FLOODED! after two letters. Then the screen stands still for about 2 s.
New order, 2.0 s in all: the goo already on the board runs down and becomes the rising flood (500 ms). If a tier 4 flood is up, it keeps rising instead of draining. Spare plays fly in one at a time as tiles and turn into biscuits, 70 ms each with a rising note, 8 at most and the rest as one lump. The face looks at the count, then at you, and winks. Then it drains by itself. For a boss, the beaten cleaner floats past on the flood like a bath toy while its last line shows.
The mess stays: pop stains outside the board do not fade during a stage. They sit on the wall in a flat mix of goo and wall colour, 24 at most, and the flood washes them into the next room.
Losing: the goo sags for 650 ms and a sheet covers it. Instead a mop, carried by this room's cleaner, crosses the screen once (600 ms, left to right) and leaves a clean shining strip with one pair of eyes blinking in the corner. Then the sheet. On the result screen the same cleaner polishes the title behind 'Mopped up on stage 3', and one drop of goo slides in when you tap 'Go again'.
Files: src/ui/run/flood.tsx, 'cleared' and 'failed' in playback.ts, stains in fx.ts, Failed in play.tsx, result.tsx.

**Why:** Wins stop feeling like a loading screen and losses become the punchline instead of a dialog. A dirty wall shows progress without a number.

**Done when:** Stage clear to usable next screen is 2.6 s or less without a tap (about 3.5 s now), under 0.8 s with one. No word is ever cut off by a flood. Players asked 'how did you lose?' name the cleaner. Stains never sit on tiles, hand or text. Note: the background lead's play scene must leave a layer for stains.

**Needs:** P1, P3, P5


### Choices with no dead buttons and no cuts (M) `P8`

Tile choice, doors, mutations, shop and lab all open on the largest thing on screen being a grey button that does nothing.
- No selection: no main button. That space holds the one-line hint.
- Tap a card: it hops 18 px (180 ms, overshoot), the others lean away 4 degrees, and the button pushes up from below in 180 ms with the action named: 'Take the Spiller', 'Into the lab'. A second tap on the same card also confirms.
- Take a tile: it flies to the deck stack in a 260 ms arc, the number ticks, clink.
- Take a mutation: your Oozling eats it, its face bulges three times (360 ms), and the icon pops out into the strip on top. This is where the growing joke belongs.
- Doors: the pet waddles to the door (300 ms), knocks or is pulled in depending on the door, and a circle in the door's own colour closes and opens on the next room (260 + 260 ms). Today it closes and cuts.
- Shop: old Slime & Sons watches your finger, leans 8 px towards what you touch, and counts the biscuits out loud. 'No refunds' stays.
- Lab: the two tiles are poured in, the tank shakes for 500 ms, and the new tile drops out with a ding, like toast.
- Buttons everywhere: the sheen slides 6 px with the press, and release overshoots to 1.03 for 90 ms. On .btn, once.
Files: src/ui/run/between.tsx, lab.tsx, run.css, .btn in styles.css.

**Why:** About a third of a run is spent here. Each pick gets a cause, a travel and a landing, so building a deck feels like gaining things.

**Done when:** No disabled main button is visible on entering any of the six screens. Every pick shows the object travelling to where it is kept. Door to usable next room is 700 ms or less. Double taps never act twice (the existing guard stays). Evidence: weak5_dead_buttons.png.

**Needs:** P4


### Voices, rooms and silence (M) `P9`

The synth score and effects are good and already follow the music's key. Add characters and contrast, still with no audio files.
1. Every bubble talks. 35 to 60 ms blips per syllable from the existing voice generator, 12 at most per line. Squeegee: plummy low reed. Big Soak: wet and slow. Spritz: all S. Tumbles: underwater, in a loop. Miss Feather: breathy, ends in a sneeze. Hooverella: rising swoop. Plunge: one grunt per word. The Inspector: pen clicks. Oozlings reuse their ability coo.
2. Boss fight has three acts from one tune: drums and bass only until the first strike, full band after it, and below 33 % health the cleaner's own instrument wobbles out of tune.
3. Room bed at 12 % volume: bath drips, kitchen fridge hum and a clock, pool slap and echo, laundry rumble in tempo, museum footsteps that stop when you pop something.
4. Silence before tier 4: music at 0 for the 130 ms freeze, 1.7 s climb back (that climb exists).
5. Stings of 1 s or less in the room's key: stage start, last play, mopped up (theremin slides down, then a squeak).
6. Ordinary taps vary within 3 notes of the key.
Files: src/audio/sfx.ts, songs.ts, music.ts, plus one 'say' call in contract/api.ts.

**Why:** Sound is half the joke in a game about goo. Talking cleaners are what people will imitate.

**Done when:** With eyes shut, a listener matches at least 6 of 8 voices to portraits after one introduction. Never more than one voice at once. Nothing louder than the tier 4 burst. 10 minutes of stage play without a request to turn it off from five testers. Audio tests cover the new voices, and a muted game does no audio work.

**Needs:** P3, P5


### A tank you want to look into (M) `P10`

Home already floats and bumps nicely, but the toys treat each other as balloons and nothing ever happens.
Three layers, all in src/ui/home/tank.tsx and the TankScene art:
- Habits, one every 20 to 35 s and only while you watch: Gulp swallows a smaller Oozling and spits it across the tank. Sparky touches Dot, both jump, Dot drips. Twirl makes a whirlpool and everyone goes round once. Mimi copies whoever you poked last.
- The outside world, once per visit: a cleaner passes behind the glass and wipes it with a squeak. It leaves a clean streak you can smear with a finger. Everyone pretends to be furniture until it has gone.
- Coming home: after a run the one you took drops in from the top, still wearing splats in that room's goo colour, and the rest crowd round. After a boss win it brings the cleaner's hat or cap, which stays on a shelf in the tank (8 to collect, plain decoration).
Returning after hours away: all asleep in a pile, and the first touch wakes them in a wave, 90 ms apart.
Also let the nav icons play a 200 ms action when tapped (the book opens, the brush dabs), and make globs roll up where they land.

**Why:** Gives a reason to open the app for thirty seconds without playing, and makes the next hatch wanted for what it will do to the others.

**Done when:** In a 60-second unattended recording at least two habits happen, and no two visits open the same way. The tank still falls asleep and stops drawing after 20 s without a touch. Works with 1, 5 and 12 Oozlings at 360x640. Keep in step with whoever owns the home plan; the shelf of hats can move there.

**Needs:** P4


### Save the clip (L) `P11`

The share button offers a still picture of a moving thing. Record the pop.
When a hold starts on a goo of KABLOOEY size or larger, draw the board's layers into a 720x1280 canvas at 30 fps and start the phone's own video recorder. Stop 1.8 s after the burst, or throw it away if the finger lets go early. The result is a 3 to 4 s clip, with the room behind it, a small Oozle mark bottom left and the number rolling.
Offered in the one place the picture is offered now, and only for a new biggest size in that run: 'Show someone'. First tap shares the clip, the picture stays as the second choice. Kept in memory only and replaced by the next one.
Switched off on the low-quality path, on any phone whose recorder fails a one-off test, and after one dropped-frame warning. Then it is the picture, exactly as today.
Files: src/ui/run/shareCard.ts, snapshot code in src/board/board.ts, share() in src/platform to accept a video file.

**Why:** This is the most direct route from a good pop to somebody else's phone, with no screen-recording skill needed.

**Done when:** On an iPhone (iOS 16.4 and current) and three Androids (one old), a shared clip plays in the common messaging apps. Recording costs less than 3 ms a frame. 20 pops in a row do not raise memory. Where unsupported, players see the old picture and no error. Build it behind a switch and decide after a 2-day test.

**Needs:** P3


### Store shelf and everyone can play (M) `P12`

Store page:
- Icon: the present one is clear but calm, and its tile is cut off. Test three: A, the present one. B, the same goo mid-yell with a marigold squeegee blade coming in from the right. C, one huge eye, goo dripping over it. Judge at 48 px beside ten puzzle games.
- Feature image uses plain lettering. Use the dripping logo with eyes and show the 100-pip creature.
- Screenshots: a script (scripts/store-shots.mjs) opens staged real boards and saves 1320x2868 and 1080x2400. Order: 1 the giant face, 'Grow it'. 2 the burst, 'Pop it'. 3 Squeegee mid-headbutt, 'They clean. You do not.' 4 three mutations, 'Break the rules'. 5 the tank, 'Raise a gang'. 6 daily card, 'Same board, whole world'.
- Trailer, 20 s, real play: 0 to 3 the last tile and the tier 4 pop. 3 to 6 'You are goo. In a clean house.' 6 to 11 three cleaners attacking. 11 to 15 a mutation being eaten, and a chain. 15 to 18 the tank pretending to be furniture. 18 to 20 logo and one wink.
Access, in Settings:
- Clear goo: thicker rim, ink outline, white and ink hazard stripes. Measured need: laundry green on tile is 1.8 to 1, and orange pool goo against marigold is 1.6 to 1.
- Pop without holding: tap the goo, then tap a Pop button.
- Left-handed bar: pet on the left. Bigger text: 115 %.
- Less motion stays and also follows the phone. Add 'No flashes'.
- Every menu usable by screen reader. Say plainly in the listing that the board is not, yet.

**Why:** The art sells itself if the right frames are shown. Hold-to-pop and close colours currently shut some people out of the main action.

**Done when:** One command rebuilds all screenshots from the current build. The chosen icon wins a 20-person pick-one test. A full run can be finished with no holding, with one left thumb, and in greyscale without mistaking a hazard for goo. 115 % text clips nowhere at 360x640. Current store size rules checked on the day of upload.

**Needs:** P2, P3, P5


### Risks

- Size: my rough total for all 12 items is 13 to 16 kB gzipped, and only about 15 kB is free under the 220 kB limit. Backgrounds, the intro and new content will not fit as well. Either raise the limit for later-loaded parts (run, home, intro) and keep a strict one on what loads first, or cut P11 and half of P10.
- Polish can make the game slower. Each item carries a time limit, and the total should hold: a stage must not take more than 5 % longer than now. Measure with the play bots before and after.
- Cleaners and pet are page elements above a canvas. If their position and the board's timing drift, tiles will move without contact. Prove it with Sir Squeegee alone before building the other seven.
- Moving score changes to the burst (P1) touches the path that handles skipping, double speed, background and revive. Test those before anything is built on top.
- All timings come from software rendering on a server, not a phone. Real devices will be smoother, so tune final values on one iPhone and one mid-range Android.
- The two-colour frame and screen splats need the flash check. Keep to one brightness change per pop and obey both motion settings.
- Overlap with other leads: wall stains and door rooms with backgrounds, the first 12 seconds with the intro, hats and habits with home. Agree layers and the intro's last frame first.
- Changing the fourth tutorial tile changes the scripted stage, so its tests and the coach's conditions must move with it.
- Too much talking would wear thin. One voice at a time, 12 syllables at most, and the taunt limit already in the game stays.
- The disabled-button and deck-hiding changes remove information some players want. Keep the deck one tap away.
