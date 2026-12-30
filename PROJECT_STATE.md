# PROJECT_STATE: GOPsRally

Updated: 2026-12-29 · Rules: `AGENTS.md`

## What it is

Arcade rally for the phone browser: left / brake / right, automatic throttle, learning the track pays off. Current game: **GOPs Rally 0.9**, public at https://naatti21.github.io/GOPsRally/v09/ (Pages serves `main` root). 0.8 stays at `/v08/` with its shared lists.

## Current code

- `pull-up/` is a separate 3D wingsuit game, not part of the rally (Teemu chose the direction 2026-12-24 and liked the first taste): one self-contained `index.html` built from `src/` with `node pull-up/build.mjs`. Four modes: The Line, Gates, Nerve, Free flight. Public since 2026-12-24 at https://naatti21.github.io/GOPsRally/pull-up/ (not linked from the rally). Changing the mountain or the flight means running `node pull-up/tools/courses.mjs` before the build. Two earlier tries, `ride-or-tide/` and `no-skating/`, were rejected and remain only in the history of PR #50. Real-phone frame rate after the graphics round, Safari and medal times for people are untested. `pull-up/README.md` lists files, rules and checks.
- `plush/` is Beat the Stuffing, a separate 3D plush-toy 3v3 brawler, not part of the rally (Teemu asked for it 2026-12-24): eight toys with physical skills, one arena (inside a claw machine), a five-fight cup. Plain modules, no build step; three.js is vendored. Not linked from anywhere; merging makes it public through Pages. Balanced with computer players only; real-phone frame rate, Safari, sound and control feel are untested. `plush/README.md` lists files, rules and checks.
- `v09/` is 0.9, released 2026-12-28 at Teemu's word (his reason: constant width was the problem, wants naturally varying width, more camber and his own racing line): the four 0.8 courses with a width per side and metre, banked bends and one off-camber bend each. `widths.mjs` holds the shape; every other file keeps counting across the road as if it were 19 m wide and `place()` turns that into metres. Own storage keys and replay versions, no shared list until the server knows `v09/` (`OPEN` in `community.mjs`). See `v09/README.md`.
- `v10/` is 0.10, unreleased (Teemu 2026-12-30 chose to make it from graphics trial C): forest reflections on wet ground, finer cars, trees and objects, a helicopter with a real flight path (`forest`, `fine`, `objects`, `flight`), engine sounds of their own for all four cars with KETTU as the model (he called the old synth junk; it is gone from `v10/`), and two courses, Lynx Lanes for ILVES and Bear Mire for KARHU, because KETTU and SUSI won everywhere. After his first test (courses generic, camber alike in every bend and throwing the car, SUSI not credible) both new courses were redrawn (`corners.mjs`, `country.mjs`), every bend on all six courses got its own camber in `tracks.mjs`, and SUSI got a new engine with three voices to pick from in `tests/listen.html` (`SUSI_VOICES`; keep one before release). Handling and car files are byte-identical to `v09/` (`tests/same.test.mjs`); courses are not, so storage keys and replay versions (11, 12) are its own. Compare cars with `tests/hard-driver.mjs`, never `circuit-driver.mjs`: the careful one hides grip. Release waits for his play test. See `v10/README.md`.
- `v08/` adds courses, surfaces and solid scenery on top of 0.7 (Teemu 2026-12-23), released 2026-12-24: Gravel Ridge, Rainy Hollow (3.5 km, asphalt, gravel, mud, puddles, 59 m of climb), Frost Lake (3.2 km, snow, ice, 49 m) and Salmonsnake Tail (3.0 km, asphalt and gravel, 51 m; coast, village, rock gallery; own line and art, only the mood of a seaside mountain course as inspiration, never copy a real game's layout or names), each also in reverse, CHASE camera only. One handling, 0.7's CONTACT (`handling.mjs`); TURN++ is gone at Teemu's request. `ground.mjs` holds factors on that gravel handling; gravel is exactly 1 and tested bit for bit against `v07/`. `course.mjs` builds road, land and scenery together, because trees, rocks, buildings, cars, rails and bridge piers stop the car (`solids.mjs`) and so belong to the simulation and to replays: moving a prop changes old replays. Bridges are a second surface layer that answers only when the car's height is given. Records per course and direction, on the device and on the shared list. Replay version 3. `v08/README.md` lists files and checks.
  - Life around the road is drawing only and never read by the simulation, so listed replays stay valid: `wreck.mjs` (signs, fences, tape, flags and tyre stacks break), `alive.mjs` (birds, animals, helicopter, smoke, flares), `ghost.mjs` (a driven lap as a glass car, and the gap to it), `notes.mjs` (co-driver notes read off the centerline), `medals.mjs` (medal times set from a test driver's laps, untuned by people), night light and glow in `renderer.mjs`. `tests/life.test.mjs` pins the released solid scenery with a hash per course.
  - Springs (Teemu 2026-12-26: the car felt like a hard box and tyres came through the body): `suspension.mjs` draws a soft body with its own weight on the stiff simulated chassis and keeps every wheel inside its arch. Drawing only, no change to `contact.mjs` numbers. The look on a real phone is unchecked.
  - Cars (Teemu 2026-12-24, instead of paint jobs): `cars.mjs` has KETTU, the released car untouched, and SUSI (RWD, oversteers under power), ILVES (FWD, tucks in under braking) and KARHU (4X4, best on snow and ice) as factors on its ground table and `STOCK` in `handling.mjs`. Teemu found the first, milder numbers too alike, with the fastest car best everywhere. One list for all, the car is in the replay (version 4) and in the server's `cars` table. Numbers are frozen by a hash once released. Balanced with a test driver only, so that each course suits another car.
  - Engine sound (Teemu 2026-12-26): `engine.mjs` gives KETTU and KARHU their own engines, the default; the old sound stays selectable with the Engine button and SUSI and ILVES still use it. Built-in Web Audio nodes, no worklet. `tests/listen.html` is the A/B page: listening, a blind test and frame times. Teemu heard more rally and feeling in it. Long run on his warm Android 2026-12-27: p95 16.5 ms with both, last round 16.6 ms, no dropouts with the new sound. Safari is untested.
- `v07/` is the visual overhaul on top of 0.6 (Teemu 2026-12-21), awaiting Codi's review. Simulation files are byte-identical to `v06/` (tested); everything new is drawing: `renderer`, `shaders`, `land`, `scenery`, `props`, `car`, `textures`, `views`, `dust`. All assets are generated in code. Cameras: CLASSIC (unchanged) and CHASE. `v07/README.md` lists files and checks, including `budget.mjs`.
- `server/leaderboard/` is the shared Top list (Teemu 2026-12-22): Cloudflare Worker + SQLite Durable Object. It imports the `v07/` simulation and re-drives each submitted replay before listing it. `v07/community.mjs` is the client, `v07/banner.mjs` the share picture. Deployed by `.github/workflows/leaderboard.yml` once the two Cloudflare secrets exist in this repo; until then the game shows the local Top 10.
- `v06/` is the separate Rally Feel experiment. Same physics and replay format as 0.5, separate local records, slip-driven tracks and dust, speed zoom and opt-in Web Audio. Run the same checks below with `v06` substituted for `v05-showcase`.

- `v05-showcase/` is the live game and is self-contained (`README.md` there documents rules and checks): `circuit.mjs` (2.2 km track: two jumps, chicane, hairpin), `drive.mjs`/`contact.mjs`/`turnpp.mjs`/`surface.mjs` (physics), `race.mjs`, `replay.mjs`, `renderer.mjs`, `scenery.mjs`, `preview.mjs` (`PUBLIC_URL`).
- Root `index.html`, `game.js`, `renderer3d.js` and `v04`…`v046wgt/` are older previews with their own publish workflows. A new folder = a new preview.
- Checks (from repo root with `python3 -m http.server 4173` running): `node tests/smoke-test.cjs`, `node tests/3d-smoke-test.cjs`, `node --test v05-showcase/tests/circuit.test.mjs`, `node v05-showcase/tests/phone.mjs`, `node v05-showcase/tests/circuit-browser.mjs`. In the cloud container set `ROADS_PLAYWRIGHT_MODULE=/opt/node-tools/node_modules/playwright/index.mjs CHROMIUM_PATH=/opt/pw-browsers/chromium`.

## Done

Two-thumb controls LEFT·BRAKE·RIGHT (#36/#37); no checkpoints, a lap counts when the car crosses the line having driven at least 80 % of the track on the road; up to 5 laps, best counts (lap 1 standing, rest flying, can end early); TURN++ and Contact drive modes (Contact a bit looser, `CONTACT_LOOSENESS`); local Top 10 per mode with nicknames up to 12 characters (v07: shared list); replay codes (deflate + base64url, ~3 000 chars) that a friend's browser re-drives headless and accepts only on an exact lap-time match, watchable at 1×/2×/4×; "Copy for Discord" short masked link (#38). Replay links use `#<code>`.

## Failed approaches

- Per-wheel tyre grip from suspension loads (`v08-tyres`, PR #48, closed 2026-12-23): measured steadier than 0.7 with a test driver, but on Teemu's phone the steering felt unreliable. Test-driver numbers do not predict feel. Code is in that PR's history.
- A real road as a stage (Ouninpohja, 2026-12-28, Teemu dropped it): blind crests threw the car into the forest, and a narrowed road left no choice of line. The test driver showed neither. Code is in PR #57's history (bd874d6).

## Known issues

- v07 frame rate, start-up time and heat are not measured on a real phone yet: the container only has a software GPU.
- Replay verification needs near-identical floating point across browsers: Chromium tested, Safari/iPhone not. Simulated last-digit differences did not change lap times; the server allows 3 ticks.
- Any change to track or physics in `v07/` changes what the server accepts: use a new object name in `worker.mjs` and a new list.
- Many old draft PRs (#27–#33 experiments, RoadLab chain) remain open.
- `sound.on` is always false: `Object.assign` in `v08/sound.mjs` copies the getter's first value, so the co-driver's VOICE never speaks. Found 2026-12-26, fixed only in `v09/`.

## Decisions (Teemu 2026-12-15)

No checkpoints (grass penalises enough); Contact physics feels great; arcade Top 10 of single-lap times.

2026-12-22: long replay links filled the chat and did not work in practice, and pictures drown among about 20 drivers. Hence one shared list that fills by itself when a nickname is saved, and a small banner only for a driver's own best.

## Next

0.9 on Teemu's phone, Salmonsnake Tail, 5.1 min (2026-12-28): 90 FPS, p95 11.1 ms, 0.0 % slow frames at full sharpness 2.50, opened in 2.4 s. Frost Lake, 8.0 min, same day: 90 FPS, p95 11.1 ms, 0.1 % slow, sharpness 2.50, opened in 1.2 s. He found width and camber fine but some jumps dangerous (2026-12-28): jumps lowered from up to 1.8 s to at most about 0.8 s in the air, and a ramp at the road's edge at 613 m of Gravel Ridge, made by a sudden change of camber, is gone (`TWIST` in `widths.mjs`). Next: the shared list for 0.9, which needs the server to re-drive runs with `v09/`.

Teemu ran every `v08/` course at 90 FPS on his phone before the life and night update and asked to spend that headroom on looks, aiming at 60 FPS (2026-12-24). To check on his phone: frame rate by day and night, the look of night stages, whether the notes and the ghost help or distract, sound by ear.

0.8 is released: merging a change to `v08/*.mjs` publishes the game and deploys the list server. Changing a course, its solid scenery or physics breaks the listed replays and belongs in a new version.

v07 on a mid-range Android and an iPhone (both cameras). Safari/iPhone replay determinism check. First deploy of the shared list, then the Share button on a real phone (Discord, WhatsApp).
