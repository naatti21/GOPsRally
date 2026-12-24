# Pull Up

A 3D wingsuit run for phone and desktop browsers: one six-kilometre flight from a summit, between rock needles, through the clouds into a canyon, over a forest and out to a lake. The closer you fly to rock, trees and snow, the more it is worth. Requested by Teemu on 2026-12-24 as a first taste; the full game is made only if he likes it. Name, code, landscape, art and sound are original and generated in code; the only outside file is a font under the SIL Open Font License (`fonts/`).

`index.html` is the whole game in one file and loads nothing from the network. **Edit `src/`, then run `node pull-up/build.mjs`**; a test fails if the two differ.

| File | What it holds |
| --- | --- |
| `src/world.mjs` | The mountain: height field, erosion, baked shadows, trees, sections. The same seed gives the same mountain |
| `src/sim.mjs` | Flight, near misses, scoring, crashes, arches and bridges, and the pilot that flies the partner and the tests. No drawing, no clock |
| `src/gfx.mjs` | WebGL 2 renderer: terrain levels of detail, haze and cloud layer, water, trees, bloom and speed blur |
| `src/audio.mjs` | Synthesised wind, rock rush, music and effects |
| `src/main.mjs`, `page.html`, `style.css` | Input, camera, screens, saving, resolution control |

## Rules worth knowing

- Drag anywhere (or arrow keys / WASD) to steer. Diving buys speed, pulling up spends it. "Up climbs / Up dives" swaps the vertical direction.
- Within 14 metres of something the line grows and the multiplier climbs to 9. The line is banked a second after you fly clear; a crash loses it and restarts the section.
- High above the ground the suit sinks faster, so letting go brings you back towards the mountain.
- The partner with orange smoke shows a safe way down.
- The best score is in `localStorage` under `pull-up-1`, on that device only.

## Checks

```
node --test pull-up/tests/*.test.mjs
ROADS_PLAYWRIGHT_MODULE=... CHROMIUM_PATH=... node pull-up/tests/browser.mjs   # or one size at a time: 0 to 4
```

Untested: frame rate and loading time on a real phone, Safari, how the steering feels and how the sound is heard.
