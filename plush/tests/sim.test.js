import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { createMatch, step, press, pick, tag, start, active, foe, ARENA, BARS } from '../js/sim.js'; import { TOYS, IDS, SKILLS, CUP } from '../js/toys.js'; import { MOVES } from '../js/moves.js';
const run = (s, sec, f) => { for (let i = 0; i < Math.round(sec * 60); i++) { f?.(s, i); step(s); s.events.length = 0; } return s; };
const log = (s, sec, f) => { const L = []; for (let i = 0; i < Math.round(sec * 60); i++) { f?.(s, i); step(s); L.push(...s.events); s.events.length = 0; } return L; };
// two toys facing each other, doing nothing by themselves
const lab = (a, b = 'dino', d = 1.4) => { const s = createMatch({ teams: [[a, 'bear', 'rabbit'], [b, 'bear', 'rabbit']], seed: 3 }); s.phase = 'fight'; for (const u of s.units) u.brain.off = true; const u = active(s, 0), v = active(s, 1); Object.assign(u, { x: -d / 2, z: 0, y: 0, yaw: Math.PI / 2, entering: false }); Object.assign(v, { x: d / 2, z: 0, y: 0, yaw: -Math.PI / 2, entering: false }); s.meter[0] = s.meter[1] = BARS; s.control = 0; run(s, .1); return { s, u, v }; };
const string = (s, u, keys, gap = .2) => { const L = []; for (const k of keys) { press(u, k); L.push(...log(s, gap)); } return L; };

test('every toy has two specials, a finishing move and every cup team is three different toys', () => {
  for (const k of IDS) { for (const x of ['a', 'b']) assert.ok(SKILLS[TOYS[k][x]] && MOVES[TOYS[k][x]], k); assert.equal(SKILLS[TOYS[k].a].cost, 1); assert.equal(SKILLS[TOYS[k].b].cost, 2); assert.ok(TOYS[k].fatal); }
  for (const c of CUP) { assert.equal(new Set(c.team).size, 3); c.team.forEach(k => assert.ok(TOYS[k])); }
});
test('the same seed gives the same fight', () => { const f = () => { const s = run(createMatch({ teams: [['bear', 'rabbit', 'dino'], ['turtle', 'octopus', 'monkey']], seed: 42 }), 40); return JSON.stringify(s.units.map(u => [u.x, u.z, u.hp])); }; assert.equal(f(), f()); });
test('matches end, one toy a side is on the mat, and nobody leaves the glass', () => {
  for (let i = 0; i < 24; i++) { const p = IDS.map((_, j) => IDS[(j * 3 + i) % 8]), s = createMatch({ teams: [p.slice(0, 3), p.slice(3, 6)], seed: i }); let n = 0;
    while (s.phase !== 'done') { step(s); s.events.length = 0; assert.ok(n++ < 60 * 330, 'match did not end'); for (const u of s.units) { assert.ok(Number.isFinite(u.x + u.y + u.z + u.hp)); if (!u.away && !u.leaving && !u.entering && !u.fallen && u.alive && s.phase === 'fight') assert.ok(Math.abs(u.x) < ARENA.x + .3 && Math.abs(u.z) < ARENA.z + .3, `${u.kind} at ${u.x} ${u.z}`); } assert.ok(s.units.filter(u => u.alive && !u.away && !u.leaving && !u.fallen).length <= 2); }
    assert.ok(s.units.filter(u => u.team === 1 - s.winner).every(u => !u.alive || u.last), 'the losers are all torn'); }
});
test('punches run on as a string and a change of button changes the end', () => {
  const ids = L => L.filter(e => e.type === 'act' && e.u === 0).map(e => e.id); let q = lab('bear'); assert.deepEqual(ids(string(q.s, q.u, 'ppp')), ['jab', 'cross', 'hook']); q = lab('bear'); assert.deepEqual(ids(string(q.s, q.u, 'ppk')), ['jab', 'cross', 'round']); q = lab('bear'); assert.deepEqual(ids(string(q.s, q.u, 'pkp')), ['jab', 'shin', 'upper2']);
});
test('what a button gives follows the stick, the distance and the opponent', () => {
  const { s, u, v } = lab('bear'); assert.equal(pick(s, u, 'p'), 'jab'); u.mx = -1; assert.equal(pick(s, u, 'p'), 'upper'); assert.equal(pick(s, u, 'k'), 'sweep'); assert.equal(pick(s, u, 's'), 'flop'); u.mx = 0; assert.equal(pick(s, u, 's'), 'hug'); v.down = 2; assert.equal(pick(s, u, 'g'), 'mount'); assert.equal(pick(s, u, 'p'), 'elbow'); v.down = 0; v.x = 3; assert.equal(pick(s, u, 'p'), 'superman'); assert.equal(pick(s, u, 'k'), 'flykick');
});
test('a block stops punches, a low kick goes under it, a grab goes through it', () => {
  const after = (key, back) => { const { s, u, v } = lab('bear'), hold = () => { v.block = true; u.mx = back ? -1 : 0; }; run(s, .4, hold); const hp = v.hp; press(u, key); run(s, 1.8, hold); return hp - v.hp; };
  assert.equal(after('p'), 0); assert.ok(after('k', true) > 3); assert.ok(after('g') > 8);
});
test('a block at the last moment is a parry and staggers the attacker', () => { const { s, u, v } = lab('bear'); press(u, 'p'); const L = log(s, .5, () => { v.block = !!u.act && u.act.t > .05 || v.block; }); assert.ok(L.some(e => e.type === 'parry')); assert.equal(v.hp, v.max); });
test('blocking everything breaks the guard', () => { const { s, u, v } = lab('elephant'); let broke = false; for (let i = 0; i < 30 && !broke; i++) { v.block = true; u.x = v.x - 1.3; u.z = v.z; u.gas = 100; if (!u.act) start(s, u, 'round'); broke = log(s, .35, () => { v.block = true; }).some(e => e.type === 'guardBreak'); } assert.ok(broke); });
test('a roll goes through a strike', () => { const { s, u, v } = lab('bear'); press(u, 'p'); press(v, 'd'); run(s, .5); assert.equal(v.hp, v.max); });
test('an uppercut throws up, and hits in the air count on', () => { const { s, u, v } = lab('monkey'); u.mx = -1; press(u, 'p'); run(s, .38, () => { u.mx = -1; }); assert.ok(v.launched && v.y > .2); let best = 0; for (let i = 0; i < 12; i++) { if (!u.act && v.y < 1.9) { u.x = v.x - 1.2; u.z = v.z; press(u, 'p'); } run(s, .1); best = Math.max(best, s.combo[0].n); } assert.ok(best >= 2, `${best}`); });
test('the same strike again and again hurts less, and changing brings it back', () => {
  const { s, u, v } = lab('bear'), hit = id => { Object.assign(v, { x: .7, z: 0, y: 0, vx: 0, vz: 0, vy: 0, stun: 0, down: 0, rise: 0, launched: false, ground: true, inv: 0, loose: 0, hp: v.max }); Object.assign(u, { x: -.7, z: 0, vx: 0, vz: 0, act: null, stun: 0, gas: 100 }); s.combo[0].n = 0; s.combo[0].t = 0; const h = v.hp; start(s, u, id); run(s, .3); return h - v.hp; };
  const a = hit('jab'); for (let i = 0; i < 4; i++) hit('jab'); const b = hit('jab'); assert.ok(b < a * .7, `${a} ${b}`); for (const id of ['kick', 'cross', 'shin', 'kick', 'cross', 'shin']) hit(id); assert.ok(hit('jab') > b * 1.2);
});
test('sitting on a toy: punches land, struggling gets it free', () => {
  const go = free => { const { s, u, v } = lab('bear'); v.down = 3; run(s, .05); press(u, 'g'); const hp = v.hp; let t = 0; run(s, 4, (s, i) => { if (u.act?.id === 'mount' && u.hold !== -1) { t++; if (!free && i % 20 === 0) press(u, 'p'); } if (free && i % 8 === 0) press(v, 'p'); }); return [hp - v.hp, t]; }; const [dmg, long] = go(false), [, short] = go(true); assert.ok(dmg > 10, `${dmg}`); assert.ok(short < long, `${short} ${long}`);
});
for (const k of IDS) for (const x of ['a', 'b']) if (!['shellup', 'restuff'].includes(TOYS[k][x])) test(`${TOYS[k].name}: ${SKILLS[TOYS[k][x]].name} hurts, costs its bars and lets go`, () => { const { s, u, v } = lab(k, 'dino', ['dropkick', 'yank', 'stampede', 'spin', 'slide', 'pitch', 'flop', 'headhop'].includes(TOYS[k][x]) ? 3 : 1.4); run(s, .03, () => { u.mx = x === 'b' ? -1 : 0; }); if (x === 'b') u.mx = -1; press(u, 's'); step(s); const left = s.meter[0]; assert.ok(left <= BARS - SKILLS[TOYS[k][x]].cost + .1, `${left}`); u.mx = 0; run(s, 3); assert.ok(v.hp < v.max - 4, `${v.hp}`); assert.equal(v.heldBy, -1); assert.equal(u.hold, -1); });
test('Shell Up throws the attacker back', () => { const { s, u, v } = lab('turtle'); press(u, 's'); run(s, .35); press(v, 'p'); run(s, .6); assert.equal(u.hp, u.max); assert.ok(v.hp < v.max); });
test('Restuff mends the user and the corner', () => { const { s, u } = lab('monkey', 'dino', 6), m = s.units[1]; u.hp = 60; m.hp = 40; u.mx = -1; press(u, 's'); run(s, 2.4); assert.ok(u.hp > 62 && m.hp > 42, `${u.hp} ${m.hp}`); });
test('Inside Out gets out of a string', () => { const { s, u, v } = lab('bear', 'octopus'); press(u, 'p'); run(s, .2); assert.ok(v.stun > 0); v.mx = 1; press(v, 's'); run(s, .15); assert.equal(v.act?.id, 'flip'); });
test('changing places: the rested one gets torn stuffing back, and there is a wait', () => {
  const { s, u } = lab('bear', 'dino', 5); u.hp = 100; u.loose = 30; assert.ok(tag(s, 0, 1)); assert.ok(!tag(s, 0, 2)); run(s, 5); assert.equal(active(s, 0).id, 1); assert.equal(s.control, 1); assert.ok(u.away && u.hp > 105, `${u.hp}`); run(s, 3); assert.ok(tag(s, 0, 0)); assert.ok(!tag(s, 0, 0));
});
test('a torn toy is followed by the next; the last one is finished with one button', () => {
  for (const k of IDS) { const { s, u, v } = lab(k); s.units[4].alive = s.units[5].alive = false; s.units[4].hp = s.units[5].hp = 0; v.hp = 1; press(u, 'p'); run(s, .5); assert.equal(s.phase, 'finish', k); run(s, .3); press(u, 's'); const L = log(s, 12); assert.ok(L.some(e => e.type === 'fatal' && e.name === TOYS[k].fatal), k); assert.ok(L.filter(e => e.type === 'fatalHit').length >= 1, k); assert.equal(s.phase, 'done', k); assert.equal(s.winner, 0); for (const o of s.units) assert.ok(Number.isFinite(o.x + o.y + o.z)); }
  const { s, u, v } = lab('bear'); v.hp = 1; press(u, 'p'); run(s, 4); assert.equal(s.phase, 'fight'); assert.notEqual(foe(s, u).id, v.id);
});
test('nobody finishes it: the match still ends', () => { const { s, u, v } = lab('bear'); s.units[4].alive = s.units[5].alive = false; v.hp = 1; press(u, 'p'); run(s, 16); assert.equal(s.phase, 'done'); });
test('the glass, the chute and the claw all count', () => {
  let q = lab('dino'); Object.assign(q.u, { x: ARENA.x - 2.2 }); Object.assign(q.v, { x: ARENA.x - .9 }); start(q.s, q.u, 'round'); assert.ok(log(q.s, 1.2).some(e => e.type === 'splat'));
  q = lab('dino'); Object.assign(q.v, { x: 0, z: ARENA.chute.z0 - 1.2, y: .4, vz: 11, vy: 1, ground: false, launched: true }); assert.ok(log(q.s, 2).some(e => e.type === 'prize')); run(q.s, 6); assert.ok(!q.v.fallen && q.v.y < .1);
});
test('a better player wins more', () => { let w = 0; for (let i = 0; i < 30; i++) { const p = IDS.map((_, j) => IDS[(j * 3 + i) % 8]), s = createMatch({ teams: [p.slice(0, 3), p.slice(3, 6)], seed: i + 1, skill: [.9, .3] }); while (s.phase !== 'done') { step(s); s.events.length = 0; } if (!s.winner) w++; } assert.ok(w >= 24, `${w}/30`); });
test('everything the page loads is in the folder', () => { for (const f of ['main', 'anim', 'arena', 'fx', 'floor', 'icons', 'plush', 'shapes']) for (const [, m] of readFileSync(new URL(`../js/${f}.js`, import.meta.url), 'utf8').matchAll(/from '(\.[^']+)'/g)) readFileSync(new URL(m, new URL(`../js/${f}.js`, import.meta.url))); });
test('a ball still in the air cannot turn a decided match', () => {
  const { s, u, v } = lab('monkey', 'monkey', 6.4); s.units[1].alive = s.units[2].alive = s.units[4].alive = s.units[5].alive = false; u.hp = 1; v.hp = 5; press(u, 's'); run(s, .25); press(v, 's'); let who = null; run(s, 14, () => { if (s.phase === 'finish') press(u, 's'); if (s.phase !== 'fight') who ??= s.winner; });
  assert.equal(who, 0); assert.equal(s.phase, 'done'); assert.equal(s.winner, 0); assert.ok(u.alive && u.hp > 0); assert.ok(!v.alive);
});
test('a ball that lands after the throw is over wears out like any other move', () => {
  const { s, u, v } = lab('monkey', 'dino', 10), D = []; for (let i = 0; i < 5; i++) { Object.assign(u, { x: -5, z: 0, vx: 0, vz: 0, yaw: Math.PI / 2 }); Object.assign(v, { x: 5, z: 0, vx: 0, vz: 0, stun: 0, down: 0, rise: 0, hp: v.max, loose: 0 }); s.meter[0] = BARS; u.mx = 0; press(u, 's'); const L = log(s, 2.6); assert.ok(L.some(e => e.type === 'hit')); D.push(v.max - v.hp); } assert.ok(D[4] < D[0] * .7, D.join(' '));
});
test('hits in a hold count towards the best string too', () => { const { s, u } = lab('bear'); press(u, 's'); run(s, 2.4); assert.ok(u.done.best >= 4 && s.stats.longest >= 4, `${u.done.best}`); });
test('Inside Out breaks a hug, a throw and a sit, and costs two bars', () => {
  for (const way of ['hug', 'slam', 'mount']) { const { s, u, v } = lab('bear', 'octopus'); if (way === 'mount') { v.down = 3; run(s, .05); } press(u, way === 'hug' ? 's' : 'g'); for (let i = 0; i < 60 && v.heldBy === -1; i++) run(s, 1 / 60); assert.equal(v.heldBy, u.id, way); run(s, .1); press(v, 's'); run(s, .1); assert.equal(v.heldBy, -1, way); assert.equal(u.hold, -1, way); assert.equal(v.act?.id, 'flip', way); assert.ok(s.meter[1] < 1.3, way); const hp = v.hp; run(s, 1); assert.ok(v.hp === hp && Number.isFinite(v.x + v.y), way); }
  const { s, u, v } = lab('bear', 'octopus'); s.meter[1] = 1; press(u, 's'); for (let i = 0; i < 60 && v.heldBy === -1; i++) run(s, 1 / 60); s.meter[1] = 1; press(v, 's'); run(s, .05); assert.equal(v.heldBy, u.id, 'not without the bars');
});
test('holds and throws wear out like strikes', () => {
  for (const key of ['s', 'g']) { const { s, u, v } = lab('bear'), D = []; for (let i = 0; i < 5; i++) { Object.assign(u, { x: -.7, z: 0, vx: 0, vz: 0, yaw: Math.PI / 2, gas: 100, stun: 0 }); Object.assign(v, { x: .7, z: 0, y: 0, vx: 0, vz: 0, vy: 0, stun: 0, down: 0, rise: 0, inv: 0, launched: false, ground: true, hp: v.max, loose: 0 }); s.meter[0] = BARS; press(u, key); run(s, 3); D.push(v.max - v.hp); } assert.ok(D[0] > 10 && D[4] < D[0] * .7, `${key} ${D.join(' ')}`); }
});
test('strikes wear out against armour too', () => {
  const { s, u, v } = lab('monkey', 'elephant'), D = []; for (let i = 0; i < 5; i++) { Object.assign(u, { x: -.7, z: 0, vx: 0, vz: 0, yaw: Math.PI / 2, act: null, stun: 0, down: 0, gas: 100, hp: u.max }); Object.assign(v, { x: .7, z: 0, vx: 0, vz: 0, act: null, hp: v.max, loose: 0 }); start(s, u, 'jab'); start(s, v, 'stampede'); run(s, .18); D.push(v.max - v.hp); run(s, 2.5); } assert.ok(D[0] > 0 && D[4] < D[0] * .7, D.join(' '));
});
