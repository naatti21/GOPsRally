# Pull Up

A 3D wingsuit game for phone and desktop browsers on one six-kilometre mountain: from a summit between rock needles, through the clouds into a canyon, over a forest and out to a lake. Requested by Teemu on 2026-12-24; after a first taste he asked for free flight, ring flying and other modes, a river that runs the right way and better graphics. Name, code, landscape, art and sound are original and generated in code; the only outside file is a font under the SIL Open Font License (`fonts/`).

| Mode | Rules |
| --- | --- |
| The Line | Within 14 metres of something the line grows and the multiplier climbs to 9. It is banked a second after you fly clear; a crash loses it and restarts the section |
| Gates | Five ring courses against the clock. A miss costs three seconds, a crash goes back to the last ring. Medals, splits and the ghost of your best flight |
| Nerve | Clear air drains the meter, flying close fills it. One crash ends the run; the lake leads back to the summit and each trip drains faster |
| Free flight | An engine (Boost button or Space), any direction, no end, 18 gold rings to find |

`index.html` is the whole game in one file and loads nothing from the network. **Edit `src/`, then run `node pull-up/build.mjs`**; a test fails if the two differ.

| File | What it holds |
| --- | --- |
| `src/world.mjs` | The mountain: height field, erosion, baked shadows, trees, village, and the river: a carved bed whose water level only ever falls. The same seed gives the same mountain |
| `src/sim.mjs` | Flight, near misses, scoring, crashes, arches and bridges, and the pilot that flies the partner and the tests. No drawing, no clock |
| `src/courses.mjs` | Rings, medal times and gold rings. **Written by `tools/courses.mjs`: run it after any change to the mountain or the flight**, then build |
| `src/gfx.mjs` | WebGL 2 renderer: terrain levels of detail, haze and cloud layer, lake, river, trees with cast shadows, bloom and speed blur |
| `src/audio.mjs` | Synthesised wind, rock rush, music and effects |
| `src/main.mjs`, `page.html`, `style.css` | Input, camera, screens, saving, resolution control |

## Rules worth knowing

- Drag anywhere (or arrow keys / WASD) to steer. Diving buys speed, pulling up spends it. "Up climbs / Up dives" swaps the vertical direction.
- High above the ground the suit sinks faster, so letting go brings you back towards the mountain.
- On The Line the partner with orange smoke shows a safe way down.
- Records are in `localStorage` under `pull-up-1` (ghosts under `pull-up-1-ghost-N`), on that device only.
- Medal times come from a test pilot, not from people.

## Checks

```
node --test pull-up/tests/*.test.mjs
ROADS_PLAYWRIGHT_MODULE=... CHROMIUM_PATH=... node pull-up/tests/browser.mjs   # or one part at a time: 0 to 4, then line or modes
```

Untested: frame rate and loading time on a real phone, Safari, how the steering feels and how the sound is heard.
