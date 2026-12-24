# PROJECT_STATE: GOPsRally

Updated: 2026-12-22 · Rules: `AGENTS.md`

## What it is

Arcade rally for the phone browser: left / brake / right, automatic throttle, learning the track pays off. Current game: **Gravel Ridge 0.5**, public at https://naatti21.github.io/GOPsRally/v05-showcase/ (Pages serves `main` root).

## Current code

- `pull-up/` is a separate 3D wingsuit game, not part of the rally (Teemu chose the direction 2026-12-24): one self-contained `index.html` built from `src/` with `node pull-up/build.mjs`. It is a first taste, one run; the full game waits for his verdict. Not linked from anywhere; merging makes it public through Pages. Two earlier tries, `ride-or-tide/` and `no-skating/`, were rejected and remain only in the history of PR #50. Real-phone frame rate, Safari and steering feel are untested. `pull-up/README.md` lists files, rules and checks.
- `v08/` adds courses, surfaces and solid scenery on top of 0.7 (Teemu 2026-12-23), a test version that is not released: Gravel Ridge, Rainy Hollow (3.5 km, asphalt, gravel, mud, puddles, 59 m of climb), Frost Lake (3.2 km, snow, ice, 49 m) and Salmonsnake Tail (3.0 km, asphalt and gravel, 51 m; coast, village, rock gallery; own line and art, only the mood of a seaside mountain course as inspiration, never copy a real game's layout or names), each also in reverse, CHASE camera only. One handling, 0.7's CONTACT (`handling.mjs`); TURN++ is gone at Teemu's request. `ground.mjs` holds factors on that gravel handling; gravel is exactly 1 and tested bit for bit against `v07/`. `course.mjs` builds road, land and scenery together, because trees, rocks, buildings, cars, rails and bridge piers stop the car (`solids.mjs`) and so belong to the simulation and to replays: moving a prop changes old replays. Bridges are a second surface layer that answers only when the car's height is given. Records per course and direction stay on the device; no server access. Replay version 3. `v08/README.md` lists files and checks.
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

## Known issues

- v07 frame rate, start-up time and heat are not measured on a real phone yet: the container only has a software GPU.
- Replay verification needs near-identical floating point across browsers: Chromium tested, Safari/iPhone not. Simulated last-digit differences did not change lap times; the server allows 3 ticks.
- Any change to track or physics in `v07/` changes what the server accepts: use a new object name in `worker.mjs` and a new list.
- Many old draft PRs (#27–#33 experiments, RoadLab chain) remain open.

## Decisions (Teemu 2026-12-15)

No checkpoints (grass penalises enough); Contact physics feels great; arcade Top 10 of single-lap times.

2026-12-22: long replay links filled the chat and did not work in practice, and pictures drown among about 20 drivers. Hence one shared list that fills by itself when a nickname is saved, and a small banner only for a driver's own best.

## Next

Teemu runs every `v08/` course at 90 FPS on his phone (2026-12-24) and now tries Salmonsnake Tail and open water, where the car floats and is put back on the road (he liked the hillier land) on his phone: feel, FPS. He found the first courses "generic and boring" and the second round's road profiles much better, but the land too flat and small jumps too often right before bends; both are changed since, and reverse gear now steers like a real car. The shared list for 0.8 is ready in PR 49 (`POST /v08/run`, lists named `course.direction`, same Durable Object as 0.7): merging PR 49 releases the game and deploys the server together. After release, changing a course, its solid scenery or physics breaks the listed replays.

v07 on a mid-range Android and an iPhone (both cameras). Safari/iPhone replay determinism check. First deploy of the shared list, then the Share button on a real phone (Discord, WhatsApp).
