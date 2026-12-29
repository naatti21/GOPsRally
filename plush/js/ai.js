// Computer players. `skill` 0..1 sets how fast they react, how often they dodge and how well they time skills.
import { DT, press, dist, foes, able, ARENA, CHUTE, wrap } from './sim.js';
import { ACTS, wounded } from './skills.js';

const WINDUP = { hug: 1, flop: 1, dropkick: 1, stampede: 1, chomp: 1, tail: 1, fish: 1, slide: 1, spin: 1, heavy: 1, yank: 1 };
const go = (u, dx, dz, k = 1) => { const n = Math.hypot(dx, dz) || 1; u.mx = dx / n * k; u.mz = dz / n * k; };

// Steer round the bumpers and the chute instead of into them.
function to(u, x, z, k = 1) {
  let dx = x - u.x, dz = z - u.z; const n = Math.hypot(dx, dz) || 1; dx /= n; dz /= n;
  for (const p of [...ARENA.bumpers, { x: 0, z: 7.6, r: 2.1 }]) {
    const px = p.x - u.x, pz = p.z - u.z, along = px * dx + pz * dz, side = px * dz - pz * dx, need = p.r + u.r + .35;
    if (along > 0 && along < Math.min(n, 3.6) && Math.abs(side) < need) { const s = (side > 0 ? -1 : 1) * (1 - Math.abs(side) / need) * 1.5; const ox = dx; dx += dz * s; dz -= ox * s; break; }
  }
  go(u, dx, dz, k);
}
const toChute = u => Math.hypot(CHUTE.x - u.x, CHUTE.z - u.z);

export function think(s, u) {
  const A = u.ai, k = s.skill[u.team], R = s.rand; A.t -= DT;
  if (u.heldBy === 'claw') { if (R() < (.9 + k * 2) * DT) press(u, 'atk'); return; }
  if (A.t > 0) { steer(s, u); return; }
  A.t = .3 - k * .2 + R() * .1;
  const F = foes(s, u); if (!F.length) { u.mx = u.mz = 0; return; }

  // who to go for: near, weak, dizzy or holding the coin, and not already swarmed
  let best = null, bs = 1e9;
  for (const v of F) {
    let c = dist(u, v) + v.hp / v.max * (1 + k * 2.5) + (v.id === A.target ? -1.2 : 0);
    if (v.heldBy !== -1 || v.y > 2) c += 5;
    if (v.coin) c -= 3 + 4 * k; if (v.dizzy > 0) c -= 3 * k + 1; if (v.hold !== -1) c -= 4 * k;
    if (v.brace) c += 3 * k; if (v.down > 0) c += 1.5;
    for (const m of s.units) if (m !== u && m.team === u.team && m.alive && m.ai.target === v.id) c += v.coin ? .3 : 1.3;
    if (c < bs) { bs = c; best = v; }
  }
  A.target = best.id; A.mode = 'fight';
  A.side = A.side && R() < .9 ? A.side : R() < .5 ? -1 : 1;

  // get out from under a claw that is not ours
  const c = s.claw; A.flee = null;
  if (c.team !== u.team && (c.mode === 'lock' || c.mode === 'drop' || c.mode === 'seek' && c.t > 1.4 || c.mode === 'play') && Math.hypot(u.x - c.x, u.z - c.z) < (c.mode === 'play' ? 2.6 : 2) && R() < .2 + k * .55) { A.flee = c; if (c.mode === 'lock' && R() < k * .4) press(u, 'dodge'); }
  // roll away from a big move aimed at us
  for (const v of F) if (v.act && WINDUP[v.act.id] && v.act.t < .3 && dist(u, v) < 3.4 && Math.abs(wrap(Math.atan2(u.x - v.x, u.z - v.z) - v.yaw)) < .6 && u.cdDodge <= 0 && R() < k * .34) {
    const side = R() < .5 ? 1 : -1; go(u, Math.cos(v.yaw) * side, -Math.sin(v.yaw) * side); press(u, 'dodge'); A.t = .3; return;
  }
  if (u.coin || u.act?.id === 'carry') { steer(s, u); return; }

  // one toy per team runs for a free coin: whoever is closest among those the computer moves
  const coin = s.coin;
  if (coin.mode === 'floor' && coin.last !== u.id || coin.mode === 'floor' && coin.t > .8) {
    let run = null, rd = 1e9; for (const m of s.units) if (m.team === u.team && m.alive && m.id !== s.control && m.heldBy === -1 && m.dizzy <= 0) { const d = Math.hypot(m.x - coin.x, m.z - coin.z) / m.def.speed; if (d < rd) { rd = d; run = m; } }
    if (run === u && R() < .45 + k * .55) { A.mode = 'coin'; steer(s, u); return; }
  }
  // hurt: go for loose stuffing that is closer than the enemy
  if (u.hp < u.max * .6 && s.fluff.length && R() < .4 + k * .5) {
    let fb = null, fd = 5.5; for (const f of s.fluff) { const d = Math.hypot(f.x - u.x, f.z - u.z); if (d < fd && !(Math.abs(f.x) < ARENA.chute.hx + .4 && f.z > ARENA.chute.z0 - .4)) { fd = d; fb = f; } }
    if (fb) { A.mode = 'fluff'; A.fx = fb.x; A.fz = fb.z; }
  }
  // do not waste a skill on a toy that can simply be picked up
  if ((able(u) || u.kind === 'octopus') && !(best.dizzy > .6 && dist(u, best) < 5)) {
    const want = R() < .3 + k * .6;
    if (want && u.cdB <= 0 && worth(s, u, u.def.b, best, k, F)) press(u, 'b');
    else if (want && u.cdA <= 0 && worth(s, u, u.def.a, best, k, F)) press(u, 'a');
  }
  steer(s, u);
}

function steer(s, u) {
  const A = u.ai, v = s.units[A.target]; if (!v) return;
  const k = s.skill[u.team], sl = ARENA.slot;
  if (u.act?.id === 'carry') {
    // to the chute if it is near enough, otherwise at the closest bumper
    const cd = toChute(u), t = u.act.t; if (cd < 11) { to(u, CHUTE.x, CHUTE.z - 1.5); if (cd < 6 && t > .45) { go(u, CHUTE.x - u.x, CHUTE.z - u.z); press(u, 'atk'); } else if (t > 2.7) press(u, 'atk'); }
    else { const p = [...ARENA.bumpers].sort((a, b) => dist(u, a) - dist(u, b))[0]; go(u, p.x - u.x, p.z - u.z); if (dist(u, p) < 4.5 && t > .5 || t > 2.6) press(u, 'atk'); }
    return;
  }
  if (A.flee) { const f = A.flee; go(u, (u.x - f.x || .1) * 1 + (u.z - f.z) * .5 * A.side, (u.z - f.z || .1) - (u.x - f.x) * .5 * A.side); if (f.mode === 'grab' || f.mode === 'idle' || f.mode === 'lift') A.flee = null; return; }
  if (u.coin) {
    to(u, sl.x, sl.z); const d = dist(u, sl);
    if (d < 5.5 && d > 2 && s.rand() < k * .05) press(u, 'atk');
    else for (const f of s.units) if (f.team !== u.team && f.alive && dist(u, f) < 2 && s.rand() < k * .03) { const m = s.units.find(m => m.team === u.team && m !== u && m.alive && dist(m, sl) < d - 1); if (m) { go(u, m.x - u.x, m.z - u.z); press(u, 'atk'); } else if (u.cdDodge <= 0) press(u, 'dodge'); break; }
    return;
  }
  if (A.mode === 'coin') { if (s.coin.mode !== 'floor') A.mode = 'fight'; else { to(u, s.coin.x, s.coin.z); return; } }
  if (A.mode === 'fluff') { to(u, A.fx, A.fz); if (Math.hypot(A.fx - u.x, A.fz - u.z) < .3) A.mode = 'fight'; return; }
  let dx = v.x - u.x, dz = v.z - u.z; const d = Math.hypot(dx, dz), gap = d - v.r - u.r;
  // walk round the chute, never into its fence
  const ch = ARENA.chute;
  if (Math.abs(u.x) < ch.hx + 1.6 && u.z > ch.z0 - 1.2 && Math.sign(u.x) !== Math.sign(v.x)) { go(u, dx * .5, -1.5); return; }
  if (v.dizzy > .4 && v.heldBy === -1) { if (gap > .5) to(u, v.x, v.z); else { u.mx = u.mz = 0; if (s.rand() < .1 + k * .4) press(u, 'atk'); } return; }
  if (v.brace > 0 && k > .3 && gap < 1.2) { go(u, -dz * A.side - dx * .4, dx * A.side - dz * .4, .6); return; }
  if (u.hold !== -1) { if (toChute(u) < 8 && s.rand() < k) go(u, CHUTE.x - u.x, CHUTE.z - u.z); else go(u, Math.sign(u.x) || 1, 0); return; }
  const shy = u.kind === 'monkey' && v.hp > 25 && u.hp < u.max * .8 ? 3.2 : 0;
  if (shy && gap < shy) { go(u, -dx + dz * A.side * .8, -dz - dx * A.side * .8, .9); if (gap < .7) press(u, 'atk'); return; }
  if (gap > 3) to(u, v.x, v.z);
  else if (gap > .45) { const w = gap > 1.6 ? .35 : 0; go(u, dx - dz * A.side * w, dz + dx * A.side * w); }
  else if (u.cool > 0) { u.cool -= DT; go(u, -dz * A.side - dx * .5, dx * A.side - dz * .5, .7); }
  else u.mx = u.mz = 0;
  if (gap < .8 && v.invuln <= 0 && !(u.cool > 0)) {
    press(u, 'atk');
    if (u.act?.id === 'heavy') u.cool = .35 + (1 - k) * 1.1 + s.rand() * .3;
  }
}

function worth(s, u, id, v, k, F) {
  const d = dist(u, v), up = v.invuln <= 0 && v.down <= 0, crowd = r => F.filter(f => dist(u, f) < r + f.r && f.down <= 0).length;
  switch (id) {
    case 'hug': case 'chomp': return d < 2.6 && up && !v.brace;
    case 'flop': return crowd(3.2) >= 2 || d > 2.4 && d < 4.8 && v.stun > 0 || crowd(3) >= 1 && F.length < 3;
    case 'dropkick': return d > 1.2 && d < 5 && up && !v.brace;
    case 'headhop': return d < 5.5 && (F.length > 1 || v.hp < 20);
    case 'yank': return d > 2.4 && d < 6.2 && up;
    case 'stampede': return d > 1.8 && d < 6.5 && up;
    case 'shellup': return u.hp < u.max * .85 && F.some(f => dist(u, f) < 2.6 && (f.act || f.ai.target === u.id));
    case 'spin': return d < 5.5 && !v.brace;
    case 'tail': return crowd(2.1) >= (s.rand() < .5 ? 2 : 1);
    case 'slapstorm': return d < 2.2 && up && !v.brace;
    case 'flip': return u.stun > .25 || u.heldBy !== -1 || d < 3 && u.hp < u.max * .7;
    case 'fish': return d < 2.4 && up && !v.brace;
    case 'slide': return d > 1.5 && d < 7;
    case 'pitch': return d > 1.8 && d < 11 && !v.brace && v.down <= 0;
    case 'restuff': { const p = wounded(s, u); return !!p && p.hp < p.max * (.45 + .2 * k); }
  }
  return true;
}
