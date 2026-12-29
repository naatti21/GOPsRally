// Plays the real page: load, pick, fight with touch, pause, finish. Needs a server at the repo root on 4173.
import { createRequire } from 'node:module'; const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright'); import assert from 'node:assert/strict';
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ALL = [[360, 740, 1], [390, 844, 1], [844, 390, 1], [1280, 720, 0]], only = process.argv[2];
for (const [w, h, t] of ALL.filter(a => !only || a[0] === +only)) {
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: !!t, isMobile: !!t }), p = await c.newPage(), bad = []; p.on('pageerror', e => bad.push(e.message)); p.on('console', m => m.type() === 'error' && bad.push(m.text().slice(0, 300)));
  await p.goto('http://localhost:4173/plush/index.html?debug&q=0'); await p.waitForFunction('window.done', null, { timeout: 60000 });
  await p.click('#cupBtn'); await p.evaluate(() => game.run(.1));
  for (const k of ['bear', 'penguin', 'monkey']) await p.click(`#grid [data-k=${k}]`); assert.equal(await p.textContent('#ready'), 'Fight!');
  const over = await p.evaluate(() => { const W = innerWidth, H = innerHeight; return [...document.querySelectorAll('#pick button, #card')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.left < -1 || r.right > W + 1 || r.top < -1 || r.bottom > H + 1); }).map(e => e.id || e.textContent); }); assert.deepEqual(over, [], `${w}: outside the screen`);
  await p.click('#ready'); await p.evaluate(() => { game.run(3.3); for (const u of game.M.units) if (u.id) u.ai.t = 99; });
  if (t) { const cd = await c.newCDPSession(p), T = (type, pts) => cd.send('Input.dispatchTouchEvent', { type, touchPoints: pts }); const x = w * .25, y = h * .7; await T('touchStart', [{ x, y, id: 1 }]); await T('touchMove', [{ x, y: y - 45, id: 1 }]); const a = await p.evaluate(() => { const u = game.M.units[0], q = [u.x, u.z]; game.run(.4); return [u.x - q[0], u.z - q[1]]; }); h > w ? assert.ok(a[0] > .6, 'up is towards the enemy') : assert.ok(a[1] < -.6, 'up is away');
    const r = await (await p.$('#bAtk')).boundingBox(); await T('touchStart', [{ x, y: y - 45, id: 1 }, { x: r.x + 40, y: r.y + 40, id: 2 }]); assert.ok(await p.evaluate(() => { game.run(.1); return /jab/.test(game.M.units[0].act?.id); }), 'hits while moving'); await T('touchEnd', []); }
  else { await p.keyboard.down('KeyD'); const dx = await p.evaluate(() => { const x = game.M.units[0].x; game.run(.4); return game.M.units[0].x - x; }); assert.ok(dx > .6); await p.keyboard.up('KeyD'); await p.keyboard.press('KeyJ'); assert.ok(await p.evaluate(() => { game.run(.1); return /jab/.test(game.M.units[0].act?.id); })); }
  { // hold a skill and drag: a preview shows, and the move goes where the thumb pointed
    await p.evaluate(() => { const M = game.M, u = M.units[0]; for (const v of M.units) v.ai.t = 99; Object.assign(u, { x: -2, z: 0, act: null, stun: 0, down: 0, dizzy: 0, cdA: 0, cdB: 0 }); M.coin.wait = 99; game.run(.05); });
    const r = await (await p.$('#bB')).boundingBox(), x = r.x + r.width / 2, y = r.y + r.height / 2; await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x - 60, y, { steps: 3 }); await p.evaluate(() => game.run(.05)); assert.ok(await p.evaluate(() => game.preview()?.key === 'b'), 'preview'); await p.mouse.up();
    const d = await p.evaluate(() => { const u = game.M.units[0], q = [u.x, u.z]; game.run(1.1); return [u.x - q[0], u.z - q[1]]; }); h > w ? assert.ok(d[1] < -2 && Math.abs(d[0]) < 1.5, `left on a phone ${d}`) : assert.ok(d[0] < -2 && Math.abs(d[1]) < 1.5, `left ${d}`); }
  t ? await p.tap('.mate[data-u="1"]') : await p.keyboard.press('Digit2'); assert.equal(await p.evaluate(() => { game.run(.1); return game.M.control; }), 1);
  await p.click('#bPause'); assert.ok(await p.isVisible('#resume')); await p.click('#resume');
  await p.evaluate(() => { for (const n of game.snd.names) game.snd.play(n, 1); for (let i = 0; i < 60 && game.mode === 'fight'; i++) { for (const u of game.M.units) if (u.ai.t > 9) u.ai.t = 0; game.run(6, 0); } }); assert.equal(await p.evaluate(() => game.mode), 'end');
  const cut = await p.evaluate(() => { const r = document.querySelector('#end .felt').getBoundingClientRect(); return [r.top, innerHeight - r.bottom]; }); assert.ok(cut[0] >= 0 && cut[1] >= 0, `${w}: end panel cut ${cut}`);
  // aiming with one thumb survives a tap on the other skill
  const two = await p.evaluate(() => { game.go('title'); game.learn(() => game.go('title')); game.run(1); const u = game.M.units[0], A = document.getElementById('bA'), B = document.getElementById('bB'), f = (b, t, id, x, y) => b.dispatchEvent(new PointerEvent(t, { pointerId: id, clientX: x, clientY: y, bubbles: true })); A.setPointerCapture = B.setPointerCapture = () => {}; u.cdA = u.cdB = 0; f(B, 'pointerdown', 7, 100, 100); f(B, 'pointermove', 7, 60, 100); u.cdA = 5; f(A, 'pointerdown', 8, 10, 10); f(A, 'pointerup', 8, 10, 10); const still = game.preview()?.key; f(B, 'pointerup', 7, 60, 100); game.run(.05); return [still, u.act?.id]; }); assert.deepEqual(two, ['b', 'flop']);
  // practice from start to finish
  const steps = await p.evaluate(() => { const g = game, seen = []; g.learn(() => g.go('title')); const M = g.M, u = M.units[0]; g.run(1);
    for (let i = 0; i < 400 && g.lesson; i++) { const L = g.lesson, k = L.i, at = o => { u.x = o.x; u.z = o.z; u.vx = u.vz = 0; }; if (seen.at(-1) !== k) seen.push(k);
      if (k === 0) at({ x: -1.5, z: 1 }); if (k === 1 || k === 2 || k === 3) { if (!u.act && L.toy.down <= 0) { at({ x: L.toy.x - 1.3, z: L.toy.z }); u.yaw = Math.PI / 2; } g.press(k === 2 ? 'a' : 'atk'); }
      if (k === 4) { if (u.hold !== -1 && u.act.t > .4) { at({ x: 0, z: 2.6 }); u.yaw = 0; g.press('atk'); } else if (u.hold === -1 && !L.toy.fallen && L.toy.dizzy > 0) { at({ x: L.toy.x, z: L.toy.z - 1.3 }); g.press('atk'); } }
      if (k === 5) at({ x: 0, z: 1.5 }); if (k === 6) at({ x: 0, z: -7.2 }); if (k === 7 && M.claw.mode === 'play') { M.claw.x = L.toy.x; M.claw.z = L.toy.z; g.press('atk'); } g.run(.15, 0); }
    return [seen.length, g.mode]; }); assert.deepEqual(steps, [9, 'title']);
  assert.deepEqual(bad, []); console.log(`${w}x${h} ok`); await c.close();
}
await b.close();
