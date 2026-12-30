// Plays the real page: load, pick, all of practice with real touches or keys, a fight, tag, pause, finishing move, end. Needs a server at the repo root on 4173.
import { createRequire } from 'node:module'; const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright'); import assert from 'node:assert/strict';
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ALL = [[360, 740, 1], [390, 844, 1], [844, 390, 1], [1280, 720, 0]], only = process.argv[2];
for (const [w, h, t] of ALL.filter(a => !only || a[0] === +only)) {
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: !!t, isMobile: !!t }), p = await c.newPage(), bad = []; p.on('pageerror', e => bad.push(e.message)); p.on('console', m => m.type() === 'error' && bad.push(m.text().slice(0, 300)));
  await p.goto('http://localhost:4173/plush/index.html?debug&q=0'); await p.waitForFunction('window.done', null, { timeout: 60000 });
  // nothing sits outside the screen, nothing that you press covers something else that you press
  const check = async (sel, name) => assert.deepEqual(await p.evaluate(sel => { const W = innerWidth, H = innerHeight, L = [...document.querySelectorAll(sel)].map(e => [e.id || e.className || e.textContent, e.getBoundingClientRect(), e]).filter(e => e[1].width), out = []; for (const [n, r, e] of L) { if (r.left < -1 || r.right > W + 1 || r.top < -1 || r.bottom > H + 1) out.push(`${n} off screen`); if (!e.disabled && Math.min(r.width, r.height) < 43.5) out.push(`${n} small`); } for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const A = L[i][1], B = L[j][1], round = L[i][2].className.includes('act') && L[j][2].className.includes('act'); if (round ? Math.hypot(A.x + A.width / 2 - B.x - B.width / 2, A.y + A.height / 2 - B.y - B.height / 2) < (A.width + B.width) / 2 - 1 : A.left < B.right - 1 && B.left < A.right - 1 && A.top < B.bottom - 1 && B.top < A.bottom - 1) out.push(`${L[i][0]} on ${L[j][0]}`); } return out; }, sel), [], `${w} ${name}`);
  await check('#title button', 'title'); await p.click('#cupBtn'); await p.evaluate(() => game.run(.1));
  for (const k of ['bear', 'penguin', 'monkey']) { await p.click(`#grid [data-k=${k}]`); } assert.equal(await p.textContent('#ready'), 'Fight!'); await check('#ready, #grid button, #slots button, #card', 'pick');

  const cd = t ? await c.newCDPSession(p) : null, touch = (type, pts) => cd.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id })) });
  const mid = {}, pads = async () => { for (const k of ['bP', 'bK', 'bG', 'bS', 'bBlock']) mid[k] = await p.evaluate(k => { const r = document.getElementById(k).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, k); };
  const run = s => p.evaluate(s => game.run(s, 0), s), KEY = { bP: 'KeyJ', bK: 'KeyK', bG: 'KeyL', bS: 'KeyU', bBlock: 'KeyI' }, X = Math.min(90, w * .2), Y = h - 90; let thumb = null;
  const push = async (dx, dy) => { if (t) { if (!thumb) await touch('touchStart', [[X, Y, 1]]); thumb = [X + dx * 50, Y + dy * 50, 1]; await touch('touchMove', [thumb]); } else { await letgo(); for (const [k, on] of [['KeyA', dx < -.4], ['KeyD', dx > .4], ['KeyW', dy < -.4], ['KeyS', dy > .4]]) if (on) await p.keyboard.down(k); } };
  const letgo = async () => { if (t) { if (thumb) { await p.waitForTimeout(240); await touch('touchEnd', []); } thumb = null; } else for (const k of ['KeyA', 'KeyD', 'KeyW', 'KeyS']) await p.keyboard.up(k); };
  const down = async k => t ? touch(thumb ? 'touchMove' : 'touchStart', thumb ? [thumb, [...mid[k], 2]] : [[...mid[k], 2]]) : p.keyboard.down(KEY[k]), up = async k => t ? touch(thumb ? 'touchMove' : 'touchEnd', thumb ? [thumb] : []) : p.keyboard.up(KEY[k]);
  const press = async k => { if (t && thumb) { await p.evaluate(k => { const b = document.getElementById(k); b.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 77, bubbles: true })); b.dispatchEvent(new PointerEvent('pointerup', { pointerId: 77, bubbles: true })); }, k); } else { await down(k); await up(k); } };
  // where the opponent is as the player sees it on the screen
  const see = () => p.evaluate(() => { const u = game.me, v = game.foe, a = game.cv.a, x = v.x - u.x, z = v.z - u.z, d = Math.hypot(x, z); return { d, sx: (x * Math.cos(a) - z * Math.sin(a)) / d, sy: (x * Math.sin(a) + z * Math.cos(a)) / d, act: u.act?.id, t: u.act ? u.act.t / u.act.dur : 0, down: v.down > 0 && v.ground, air: v.launched, i: game.lesson?.i ?? -1, mode: game.mode, free: !u.act && !u.stun && u.down <= 0 && u.rise <= 0 }; });
  const near = async (want = 1.45) => { for (let i = 0; i < 60; i++) { const s = await see(); if (s.d < want) break; await push(s.sx, s.sy); await run(.08); } await letgo(); };

  await p.click('#ready'); await run(2.6); await pads(); assert.equal((await see()).i, 0, 'practice comes first'); await check('.act, #bPause, #us .mate, #lesson, #skip', 'practice'.replace('x', '')).catch(e => { if (!/on skip|lesson on/.test(e.message)) throw e; });
  const seen = []; for (let i = 0; i < 260; i++) {
    const s = await see(); if (s.i < 0 || s.mode !== 'fight') break; if (seen.at(-1) !== s.i) seen.push(s.i); const L = s.i;
    if (L === 0) { const d0 = s.d; await push(s.sx, s.sy); await run(.35); assert.ok((await see()).d < d0, `${w}: the stick walks the way you see it`); await push(-s.sy, s.sx); await run(.9); await letgo(); }
    else if (L === 1) { await near(); for (let k = 0; k < 3; k++) { await press('bP'); await run(.2); } await run(.8); }
    else if (L === 2) { await near(); await press('bP'); await run(.2); await press('bP'); await run(.2); await press('bK'); await run(1); }
    else if (L === 3) { await near(1.35); const q = await see(); await push(-q.sx, -q.sy); await press('bP'); await run(.1); await letgo(); await run(.45); await near(1.6); for (let k = 0; k < 4; k++) { await press('bP'); await run(.12); } await run(.6); }
    else if (L === 4) { await down('bBlock'); await run(1); if ((await see()).i !== 4) await up('bBlock'); }
    else if (L === 5) { await near(1.3); await press('bG'); await run(1.6); }
    else if (L === 6) { if (s.act === 'mount') { await press('bP'); await run(.2); } else if (s.down) { await near(1.2); await press('bG'); await run(.5); } else { await near(1.3); await press('bG'); await run(1.2); } }
    else if (L === 7) { if (s.act === 'mount') { await press('bG'); await run(1.2); } else if (t) { await touch('touchStart', [[X, Y, 1]]); await touch('touchMove', [[X + 48, Y, 1]]); await touch('touchEnd', []); await run(.6); } else { await p.keyboard.press('Space'); await run(.6); } }
    else if (L === 8) { await near(1.5); await press('bS'); await run(1); } else if (L === 9) { await run(.5); t ? await p.tap('#us .mate') : await p.keyboard.press('Digit1'); await run(.6); } else await run(.6);
  }
  assert.deepEqual(seen, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], `${w}: practice with ${t ? 'touches' : 'keys'}`);

  // the cup fight follows by itself
  await letgo(); await run(2.6); assert.ok(await p.evaluate(() => game.mode === 'fight' && !game.lesson && game.foe.def.name === 'Waddle')); await check('.act, #bPause, #us .mate', 'fight');
  if (t) { await p.evaluate(() => { game.foe.brain.off = true; }); await push(0, -1); await down('bP'); assert.ok(await p.evaluate(() => { game.run(.12, 0); return game.me.act; }), 'hits while moving'); await run(.7); assert.ok(await p.evaluate(() => game.me.act?.n > 1 || game.me.act?.id !== 'jab'), 'holding goes on with the string'); await up('bP'); await letgo(); }
  if (t) { // a finger that vanished without a word must not lock the stick
    const f = (n, id, x, y) => p.evaluate(([n, id, x, y]) => document.getElementById('pad').dispatchEvent(new PointerEvent(n, { pointerId: id, clientX: x, clientY: y, bubbles: true })), [n, id, x, y]); await f('pointerdown', 41, 60, 300); await p.waitForTimeout(300); await f('pointerdown', 42, 60, 300); await f('pointermove', 42, 60, 250); assert.ok(await p.evaluate(() => game.stick.y < -.5), 'a new thumb takes over'); await f('pointerup', 42, 60, 250); assert.equal(await p.evaluate(() => game.stick.y), 0); }
  await p.evaluate(() => { game.M.tagT[0] = 0; for (const u of game.M.units) if (u.team) u.brain.off = true; game.run(1.5, 0); }); const was = await p.evaluate(() => game.me.id); t ? await p.tap('#us .mate') : await p.keyboard.press('Digit1'); await run(.8); assert.notEqual(await p.evaluate(() => game.me.id), was, 'tag');
  await p.click('#bPause'); assert.ok(await p.isVisible('#resume')); await p.click('#resume');
  // the last one sees stars: the orange button plays the finishing move
  const fin = await p.evaluate(async () => { for (const n of game.snd.names) game.snd.play(n, 1); const M = game.M, seen = []; game.run(1, 0); for (const u of M.units) if (u.team && u !== game.foe) { u.alive = false; u.hp = 0; } for (let i = 0; i < 200 && M.phase !== 'finish'; i++) { const u = game.me, v = game.foe; v.brain.off = true; v.hp = Math.min(v.hp, 3); v.block = false; if (!u.act && v.down <= 0) { u.x = v.x - 1.3; u.z = v.z; u.yaw = Math.PI / 2; } game.press('p'); game.run(.1, 0); } seen.push(M.phase, document.querySelector('#bS em').textContent); game.run(.6, 0); game.press('s'); for (let i = 0; i < 20 && M.phase !== 'fatal'; i++) game.run(.1, 0); seen.push(M.phase, document.body.classList.contains('fatal')); for (let i = 0; i < 40 && game.mode === 'fight'; i++) game.run(.5, 0); seen.push(game.mode); return seen; });
  assert.deepEqual(fin, ['finish', 'Finish!', 'fatal', true, 'end']);
  const cut = await p.evaluate(() => { const r = document.querySelector('#end .felt').getBoundingClientRect(); return [r.top, innerHeight - r.bottom]; }); assert.ok(cut[0] >= 0 && cut[1] >= 0, `${w}: end panel cut ${cut}`); await check('#end button', 'end');
  // matches in a row leave nothing behind on the graphics card
  const [g1, g2] = await p.evaluate(() => { const go = () => { game.begin(); game.run(3); game.run(.1); return game.info(); }; go(); go(); const a = go(); go(); go(); return [a, go()]; }); assert.ok(g2.geos <= g1.geos + 2 && g2.tex <= g1.tex + 2, JSON.stringify([g1, g2]));
  assert.deepEqual(bad, []); console.log(`${w}x${h} ok, ${g1.calls} draw calls, ${g1.tris} triangles`); await c.close();
}
await b.close();
