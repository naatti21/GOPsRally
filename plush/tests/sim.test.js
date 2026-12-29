import test from 'node:test'; import assert from 'node:assert/strict';
import { createMatch, step, press, ARENA, mainAction } from '../js/sim.js'; import { TOYS, IDS, SKILLS, CUP } from '../js/toys.js'; import { ACTS } from '../js/skills.js';
const run = (s, sec, f) => { for (let i = 0; i < sec * 60; i++) { f?.(s, i); step(s); s.events.length = 0; } return s; };
// a fight with everyone standing still, so one move can be looked at alone
const lab = (a, b = 'penguin') => { const s = createMatch({ teams: [[a, 'bear', 'bear'], [b, 'bear', 'bear']], seed: 3 }); s.phase = 'fight'; for (const u of s.units) { u.ai.t = 1e9; u.cdA = u.cdB = 0; u.invuln = 0; } s.balls.forEach(x => { x.live = false; }); s.claw.wait = s.tilt.wait = s.coin.wait = 1e9; const [u, , , v] = s.units; Object.assign(u, { x: -1, z: -1, yaw: Math.PI / 2 }); Object.assign(v, { x: .6, z: -1 }); s.units.filter(w => w !== u && w !== v).forEach((w, i) => { w.x = w.team ? 9 : -9; w.z = -3 + (i % 2) * 4; }); return { s, u, v }; };

test('every toy has two known skills and every cup team is three different toys', () => {
  for (const k of IDS) for (const x of ['a', 'b']) assert.ok(SKILLS[TOYS[k][x]] && ACTS[TOYS[k][x]], k);
  for (const c of CUP) { assert.equal(new Set(c.team).size, 3); c.team.forEach(k => assert.ok(TOYS[k])); }
});
test('the same seed gives the same fight', () => {
  const f = () => { const s = run(createMatch({ teams: [['bear', 'rabbit', 'dino'], ['turtle', 'octopus', 'monkey']], seed: 42 }), 30); return JSON.stringify(s.units.map(u => [u.x, u.y, u.z, u.hp])); };
  assert.equal(f(), f());
});
test('fights end, and nobody alive leaves the glass or stands in the chute', () => {
  for (let i = 0; i < 24; i++) { const p = IDS.map((_, j) => IDS[(j * 3 + i) % 8]), s = createMatch({ teams: [p.slice(0, 3), p.slice(3, 6)], seed: i, wins: 1 }); let n = 0;
    while (s.phase !== 'over') { step(s); s.events.length = 0; assert.ok(n++ < 60 * 160, 'fight did not end'); for (const u of s.units) { assert.ok(Number.isFinite(u.x + u.y + u.z + u.hp)); if (u.fallen) continue; assert.ok(Math.abs(u.x) < ARENA.x + .01 && Math.abs(u.z) < ARENA.z + .01, u.kind); if (u.y < .5 && u.heldBy === -1) assert.ok(!(Math.abs(u.x) < ARENA.chute.hx - .1 && u.z > ARENA.chute.z0 + .1), 'in chute'); } } }
});
for (const k of IDS) for (const x of ['a', 'b']) if (!['shellup', 'restuff'].includes(TOYS[k][x])) test(`${TOYS[k].name}: ${SKILLS[TOYS[k][x]].name} hurts an enemy in reach`, () => {
  const { s, u, v } = lab(k), hp = v.hp; press(u, x); run(s, 2.6); assert.ok(v.hp < hp - 4, `${hp} -> ${v.hp}`); assert.equal(v.heldBy, -1);
});
test('Shell Up blocks and hurts the attacker', () => { const { s, u, v } = lab('turtle'); press(u, 'a'); run(s, .3); v.yaw = -Math.PI / 2; const a = u.hp, b = v.hp; press(v, 'atk'); run(s, .5); assert.ok(u.hp > a - 1.5); assert.ok(v.hp < b); });
test('Restuff patches a friend', () => { const { s, u } = lab('monkey'); const m = s.units[1]; m.hp = 40; Object.assign(m, { x: -4, z: -1 }); press(u, 'b'); run(s, 2.2); assert.ok(m.hp > 75, String(m.hp)); });
test('Inside Out breaks a hug', () => { const { s, u, v } = lab('bear', 'octopus'); press(u, 'a'); run(s, .7); assert.equal(v.heldBy, u.id); press(v, 'b'); run(s, .1); assert.equal(v.heldBy, -1); });
test('a throw towards the chute makes a prize', () => { const { s, u, v } = lab('bear'); Object.assign(u, { x: 0, z: 0, yaw: 0 }); Object.assign(v, { x: 0, z: 1.6 }); press(u, 'a'); run(s, 3.5); assert.ok(v.fallen); assert.equal(s.stats.prizes, 1); assert.equal(u.done.ko, 1); });
test('a steered claw takes a toy that stands still, and mashing gets it free', () => {
  for (const mash of [false, true]) { const { s, u } = lab('rabbit'); s.control = 0; s.claw.mode = 'play'; s.claw.team = 1; for (const w of s.units) if (w !== u) w.invuln = 99; for (const w of s.units) if (w !== u && !w.team) w.x = -11; let held = false; run(s, 12, (s, i) => { if (u.heldBy === 'claw') { held = true; if (mash && i % 10 === 0) press(u, 'atk'); } else u.buf.atk = 0; }); assert.ok(held); assert.equal(u.fallen, !mash); }
});
test('coin: walk over it, carry it to the slot, steer the claw onto an enemy', () => {
  const { s, u, v } = lab('dino'); s.control = 0; Object.assign(s.coin, { mode: 'floor', x: -1, z: -2.4, y: .5, last: -1 }); u.mz = -1; run(s, .5); assert.ok(u.coin); assert.equal(mainAction(s, u), 'pass');
  run(s, 3, () => { u.mx = -u.x; u.mz = -1; }); assert.equal(s.stats.coins, 1); assert.equal(s.claw.mode, 'play'); assert.equal(s.claw.team, 0); assert.equal(mainAction(s, u), 'drop');
  run(s, 3, () => { if (s.claw.mode !== 'play') return; const dx = v.x - s.claw.x, dz = v.z - s.claw.z; s.clawIn.x = dx; s.clawIn.z = dz; const n = Math.hypot(dx, dz); if (n > 1) { s.clawIn.x /= n; s.clawIn.z /= n; } if (n < .3 && s.claw.t > .6) s.clawIn.drop = true; }); assert.equal(v.heldBy, 'claw'); run(s, 5); assert.ok(v.fallen);
});
test('paying while the claw carries a toy lets that toy go', () => {
  const { s, u, v } = lab('dino'); Object.assign(s.claw, { mode: 'carry', held: v.id, x: 5, y: 5, z: 0 }); v.heldBy = 'claw'; u.coin = true; Object.assign(s.coin, { mode: 'held', by: u.id }); Object.assign(u, { x: 0, z: -7.5 }); run(s, .1);
  assert.equal(s.claw.mode, 'play'); assert.equal(s.claw.held, -1); assert.equal(v.heldBy, -1); run(s, 1.5); assert.ok(v.y < .1);
});
test('a hard hit makes the carrier drop the coin, and the coin can be passed', () => {
  const { s, u, v } = lab('dino'); v.coin = true; Object.assign(s.coin, { mode: 'held', by: v.id }); press(u, 'b'); run(s, 1); assert.ok(!v.coin);
  const q = lab('bear'), m = q.s.units[1]; Object.assign(q.v, { x: 9, z: 4 }); Object.assign(m, { x: 3, z: -1 }); q.u.coin = true; Object.assign(q.s.coin, { mode: 'held', by: 0 }); press(q.u, 'atk'); run(q.s, 1.5); assert.ok(m.coin && !q.u.coin);
});
test('a dizzy toy can be lifted and thrown over the fence', () => {
  const { s, u, v } = lab('monkey', 'elephant'); Object.assign(u, { x: 0, z: 2, yaw: 0 }); Object.assign(v, { x: 0, z: 3.1, dizzy: 3 }); assert.equal(mainAction(s, u), 'lift'); press(u, 'atk'); run(s, .6); assert.equal(v.heldBy, u.id); assert.ok(v.y > 1); assert.equal(mainAction(s, u), 'throw'); press(u, 'atk'); run(s, 1.5); assert.ok(v.fallen);
});
test('a bumper throws a flying toy back', () => { const { s, u, v } = lab('bear'); const p = ARENA.bumpers[1], hp = v.hp; Object.assign(v, { x: p.x - 2.5, z: p.z, vx: 13, vy: 3, y: .3, ground: false, down: .5, thrown: { by: u.id, t: 0 } }); run(s, .5); assert.ok(v.hp < hp - 5); assert.ok(v.x < p.x - 1.5); });
test('rolling through a hit shakes the attacker', () => { const { s, u, v } = lab('bear'); v.yaw = -Math.PI / 2; press(v, 'atk'); run(s, .08); press(u, 'dodge'); u.mz = 0; u.mx = 1; run(s, .3); assert.ok(v.wob > 20, String(v.wob)); });
test('a skill follows the direction the player drew', () => { const { s, u, v } = lab('rabbit'); u.aimYaw = Math.PI; press(u, 'a'); run(s, .7); assert.ok(u.z < -3 && Math.abs(u.x + 1) < .3); assert.equal(v.hp, v.max); });
test('enemies cannot be hurt before the round starts', () => { const s = createMatch({ teams: [['bear', 'bear', 'bear'], ['dino', 'dino', 'dino']] }); s.units[0].x = 4; press(s.units[0], 'atk'); run(s, 1); assert.ok(s.units.every(u => u.hp === u.max)); });
