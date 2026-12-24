// Computer players. `skill` 0..1 sets how fast they react, how often they dodge and how well they time skills.
import { DT, press, dist, foes, able, ARENA, wrap } from './sim.js';
import { ACTS, wounded } from './skills.js';

const WINDUP = { hug: 1, flop: 1, dropkick: 1, stampede: 1, chomp: 1, tail: 1, fish: 1, slide: 1, spin: 1, heavy: 1, yank: 1 };
const go = (u, dx, dz, k = 1) => { const n = Math.hypot(dx, dz) || 1; u.mx = dx / n * k; u.mz = dz / n * k; };

export function think(s, u) {
  const A = u.ai, k = s.skill[u.team], R = s.rand; A.t -= DT;
  if (u.heldBy === 'claw') { if (R() < (1.6 + k * 3.2) * DT) press(u, 'atk'); return; }
  if (A.t > 0) { steer(s, u); return; }
  A.t = .3 - k * .2 + R() * .1;
  const F = foes(s, u); if (!F.length) { u.mx = u.mz = 0; return; }

  // pick a target: near, weak, and not already swarmed
  let best = null, bs = 1e9;
  for (const v of F) {
    let c = dist(u, v) + v.hp / v.max * (1 + k * 2.5) + (v.id === A.target ? -1.2 : 0);
    if (v.heldBy !== -1 || v.y > 2) c += 5;
    if (v.brace) c += 3 * k; if (v.down > 0) c += 1.5;
    for (const m of s.units) if (m !== u && m.team === u.team && m.alive && m.ai.target === v.id) c += 1.1;
    if (c < bs) { bs = c; best = v; }
  }
  A.target = best.id; A.mode = 'fight';
  A.side = A.side && R() < .9 ? A.side : R() < .5 ? -1 : 1;

  // get out from under the claw
  const c = s.claw; A.flee = null;
  if ((c.mode === 'lock' || c.mode === 'drop' || c.mode === 'seek' && c.t > 1.4) && Math.hypot(u.x - c.x, u.z - c.z) < 1.9 && R() < .25 + k * .65) { A.flee = c; if (c.mode === 'lock' && R() < k * .5) press(u, 'dodge'); }
  // roll away from a big move aimed at us
  for (const v of F) if (v.act && WINDUP[v.act.id] && v.act.t < .3 && dist(u, v) < 3.4 && Math.abs(wrap(Math.atan2(u.x - v.x, u.z - v.z) - v.yaw)) < .6 && u.cdDodge <= 0 && R() < k * .38) {
    const side = R() < .5 ? 1 : -1; go(u, Math.cos(v.yaw) * side, -Math.sin(v.yaw) * side); press(u, 'dodge'); A.t = .3; return;
  }
  // hurt: go for loose stuffing that is closer than the enemy
  if (u.hp < u.max * .6 && s.fluff.length && R() < .4 + k * .5) {
    let fb = null, fd = 4.5; for (const f of s.fluff) { const d = Math.hypot(f.x - u.x, f.z - u.z); if (d < fd && Math.abs(f.x) < 8 && !(Math.abs(f.x) < ARENA.chute.hx + .4 && f.z > ARENA.chute.z0 - .4)) { fd = d; fb = f; } }
    if (fb) { A.mode = 'fluff'; A.fx = fb.x; A.fz = fb.z; }
  }
  if (able(u) || u.kind === 'octopus') {
    const want = R() < .35 + k * .6;
    if (want && u.cdB <= 0 && worth(s, u, u.def.b, best, k, F)) press(u, 'b');
    else if (want && u.cdA <= 0 && worth(s, u, u.def.a, best, k, F)) press(u, 'a');
  }
  steer(s, u);
}

function steer(s, u) {
  const A = u.ai, v = s.units[A.target]; if (!v) return;
  const k = s.skill[u.team];
  if (A.flee) { go(u, u.x - A.flee.x || .1, u.z - A.flee.z || .1); if (s.claw.mode === 'grab' || s.claw.mode === 'idle') A.flee = null; return; }
  if (A.mode === 'fluff') { go(u, A.fx - u.x, A.fz - u.z); if (Math.hypot(A.fx - u.x, A.fz - u.z) < .3) A.mode = 'fight'; return; }
  let dx = v.x - u.x, dz = v.z - u.z; const d = Math.hypot(dx, dz), gap = d - v.r - u.r;
  // walk round the chute, never into its fence
  const ch = ARENA.chute;
  if (Math.abs(u.x) < ch.hx + 1.6 && u.z > ch.z0 - 1.2 && Math.sign(u.x) !== Math.sign(v.x)) { go(u, dx * .5, -1.5); return; }
  if (v.brace > 0 && k > .3 && gap < 1.2) { go(u, -dz * A.side - dx * .4, dx * A.side - dz * .4, .6); return; }
  // throwers aim for the chute
  if (u.hold !== -1) { const cx = -u.x, cz = 4.8 - u.z, cd = Math.hypot(cx, cz); if (cd < 5.5 && s.rand() < k) go(u, cx, cz); else go(u, Math.sign(u.x) || 1, 0); return; }
  const shy = u.kind === 'monkey' && v.hp > 25 && u.hp < u.max * .8 ? 3.2 : 0;
  if (shy && gap < shy) { go(u, -dx + dz * A.side * .8, -dz - dx * A.side * .8, .9); if (gap < .7) press(u, 'atk'); return; }
  if (gap > .45) { const w = gap > 1.6 ? .35 : 0; go(u, dx - dz * A.side * w, dz + dx * A.side * w); }
  else if (u.cool > 0) { u.cool -= DT; go(u, -dz * A.side - dx * .3, dx * A.side - dz * .3, .55); }
  else u.mx = u.mz = 0;
  if (gap < .8 && v.invuln <= 0 && !(u.cool > 0)) {
    press(u, 'atk');
    if (u.act?.id === 'heavy') u.cool = (1 - k) * 1.1 + s.rand() * .25;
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
