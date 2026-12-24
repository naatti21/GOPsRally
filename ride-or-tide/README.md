# Ride or Tide

An arcade surf game for phone and desktop browsers: carve one breaking wave for 75 seconds, fly off the lip, spin, flip, open the wingsuit, sit in the tube. Requested by Teemu on 2026-12-24 as a separate game in the spirit of 1980s attitude sports games. Name, code, art, music and sound are original and generated in code; the only outside files are two fonts under the SIL Open Font License (`fonts/`).

`index.html` is the whole game in one file. It loads nothing from the network. **Edit `src/`, then run `node ride-or-tide/build.mjs`**; a test fails if the two differ.

| File | What it holds |
| --- | --- |
| `src/wave.mjs` | The wave as one static sheet in its own frame, blended between a mellow and a hollow shape. Physics and GPU read the same table |
| `src/sim.mjs` | Spots, riding, flight, tube, scoring, obstacles, goals and the demo rider. No drawing, no clock; a seed repeats a run |
| `src/shaders.mjs`, `src/gfx.mjs` | Water, sky, spray, wake, meshes, textures (plain WebGL 2) |
| `src/rider.mjs` | Figure and wings, posed every frame |
| `src/audio.mjs` | Synthesised water and music |
| `src/main.mjs`, `page.html`, `style.css` | Input, camera, screens, resolution control |

## Rules worth knowing

- Left climbs, right drops, the middle button stalls. In the air left and right spin, a tap flips, a hold opens the wings.
- Tricks add to a base and raise the multiplier (at most ×10). The time to link the next one shrinks as it grows. A wipeout keeps the base and loses the multiplier.
- Flight is possible only where the lip has not thrown yet, so on hollow waves the rider has to run further ahead.
- The resolution drops when frames take too long and returns slowly. It never goes above 2.6 megapixels.

## Checks

```
node --test ride-or-tide/tests/*.test.mjs
ROADS_PLAYWRIGHT_MODULE=... CHROMIUM_PATH=... node ride-or-tide/tests/browser.mjs   # touch, keys, 360, 390, 800x360, 1280
```

`index.html#still` stops the loop so that a script can step it through `window.__tide`.

Not checked yet: frame rate and heat on a real phone, Safari, and how the steering feels under real thumbs. The container has only a software GPU.
