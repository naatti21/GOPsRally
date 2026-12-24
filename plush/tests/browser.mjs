// Plays the real page: load, pick, fight with touch, pause, finish. Needs a server at the repo root on 4173.
import { createRequire } from 'node:module'; const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright'); import assert from 'node:assert/strict';
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const [w, h, t] of [[360, 740, 1], [390, 844, 1], [844, 390, 1], [1280, 720, 0]]) {
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: !!t, isMobile: !!t }), p = await c.newPage(), bad = []; p.on('pageerror', e => bad.push(e.message)); p.on('console', m => m.type() === 'error' && bad.push(m.text().slice(0, 300)));
  await p.goto('http://localhost:4173/plush/index.html?debug&q=0'); await p.waitForFunction('window.done', null, { timeout: 60000 });
  await p.click('#cupBtn'); await p.evaluate(() => game.run(.1));
  for (const k of ['bear', 'penguin', 'monkey']) await p.click(`#grid [data-k=${k}]`); assert.equal(await p.textContent('#ready'), 'Fight!');
  const over = await p.evaluate(() => { const W = innerWidth, H = innerHeight; return [...document.querySelectorAll('#pick button, #card')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.left < -1 || r.right > W + 1 || r.top < -1 || r.bottom > H + 1); }).map(e => e.id || e.textContent); }); assert.deepEqual(over, [], `${w}: outside the screen`);
  await p.click('#ready'); await p.evaluate(() => { game.run(3.3); for (const u of game.M.units) if (u.id) u.ai.t = 99; });
  if (t) { const cd = await c.newCDPSession(p), T = (type, pts) => cd.send('Input.dispatchTouchEvent', { type, touchPoints: pts }); const x = w * .25, y = h * .7; await T('touchStart', [{ x, y, id: 1 }]); await T('touchMove', [{ x, y: y - 45, id: 1 }]); const a = await p.evaluate(() => { const u = game.M.units[0], q = [u.x, u.z]; game.run(.4); return [u.x - q[0], u.z - q[1]]; }); h > w ? assert.ok(a[0] > .6, 'up is towards the enemy') : assert.ok(a[1] < -.6, 'up is away');
    const r = await (await p.$('#bAtk')).boundingBox(); await T('touchStart', [{ x, y: y - 45, id: 1 }, { x: r.x + 40, y: r.y + 40, id: 2 }]); assert.ok(await p.evaluate(() => { game.run(.1); return /jab/.test(game.M.units[0].act?.id); }), 'hits while moving'); await T('touchEnd', []); }
  else { await p.keyboard.down('KeyD'); const dx = await p.evaluate(() => { const x = game.M.units[0].x; game.run(.4); return game.M.units[0].x - x; }); assert.ok(dx > .6); await p.keyboard.up('KeyD'); await p.keyboard.press('KeyJ'); assert.ok(await p.evaluate(() => { game.run(.1); return /jab/.test(game.M.units[0].act?.id); })); }
  t ? await p.tap('.mate[data-u="1"]') : await p.keyboard.press('Digit2'); assert.equal(await p.evaluate(() => { game.run(.1); return game.M.control; }), 1);
  await p.click('#bPause'); assert.ok(await p.isVisible('#resume')); await p.click('#resume');
  await p.evaluate(() => { for (const n of game.snd.names) game.snd.play(n, 1); for (let i = 0; i < 60 && game.mode === 'fight'; i++) { for (const u of game.M.units) if (u.ai.t > 9) u.ai.t = 0; game.run(6, 0); } }); assert.equal(await p.evaluate(() => game.mode), 'end');
  const cut = await p.evaluate(() => { const r = document.querySelector('#end .felt').getBoundingClientRect(); return [r.top, innerHeight - r.bottom]; }); assert.ok(cut[0] >= 0 && cut[1] >= 0, `${w}: end panel cut ${cut}`);
  assert.deepEqual(bad, []); console.log(`${w}x${h} ok`); await c.close();
}
await b.close();
