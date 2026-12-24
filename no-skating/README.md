# No Skating

A one-thumb arcade game for phone and desktop browsers. Skating is forbidden in space, so you do it anyway: roll round small grumpy planets, fly from one to the next and stay ahead of the guard. Requested by Teemu on 2026-12-24. Name, code, art, music and sound are original and generated in code; the only outside files are two fonts under the SIL Open Font License (`fonts/`).

`index.html` is the whole game in one file and loads nothing from the network. **Edit `src/`, then run `node no-skating/build.mjs`**; a test fails if the two differ.

| File | What it holds |
| --- | --- |
| `src/sim.mjs` | Gravity, riding, flight, tricks, scoring, planets, boards, the guard and the demo rider. No drawing, no clock; a seed repeats a run |
| `src/levels.mjs` | Six districts of four levels, their seeds and score targets |
| `src/gfx.mjs` | Two-ink halftone print look in plain WebGL 2: shaders output ink coverage, not colour |
| `src/rider.mjs` | The skater, posed every frame |
| `src/audio.mjs` | Six synthesised songs and all sounds |
| `src/main.mjs`, `page.html`, `style.css` | Input, camera, scene, screens, saving, resolution control |
| `tools/tune.mjs` | Plays levels with bots over many seeds and prints fair seeds and targets |

## Rules worth knowing

- Hold: grip the planet and speed up; in the air a hold pulls you down. Let go: fly along the dotted line. Swipe or arrow keys: tricks in the air; up on the ground is a jump.
- Each district adds one kind of planet: rings to grind, gum that bounces, fast ice, soda to swim through, spinning planets and wormholes. The last level of each adds tickets from the guard; 6-4 is the finale.
- Three stars per level: finish, find all three spray cans (kept between tries), beat the score. Stars unlock five more boards. Endless is open from the start.
- Progress is in `localStorage` under `no-skating-1`, on that device only.
- Changing the physics or the planet generator changes every level: rerun `tools/tune.mjs` and update `TUNED`.

## Checks

```
node --test no-skating/tests/*.test.mjs
ROADS_PLAYWRIGHT_MODULE=... CHROMIUM_PATH=... node no-skating/tests/browser.mjs   # or one size at a time: 0 to 4
```

`index.html#still` stops the loop so that a script can step it through `window.__ns`.

Not checked yet: frame rate and heat on a real phone, Safari, how the control feels, and how hard the levels are for people. Difficulty was set with bots only.
