// The computer's hands: it presses the same buttons as a player and sees the same things, a little late.
import { MOVES } from './moves.js';
import { SKILLS } from './toys.js';
import { dist, foe, press, can, lying, canTag, tag, ARENA, BARS } from './sim.js';

const LONG = { dropkick: 6, yank: 5.6, stampede: 7, spin: 7, slide: 6, pitch: 11, flop: 5.5, headhop: 5 };
const STRINGS = [['p', 'p', 'p'], ['p', 'p', 'k'], ['p', 'k', 'p'], ['k', 'k'], ['k', 'p'], ['p', 'p'], ['p', 'k', 'k']];

// walk: f towards the opponent (minus is away), side round it
let tx = 0, tz = 0;
function go(u, f, side) { u.mx = tx * f - tz * side; u.mz = tz * f + tx * side; const n = Math.hypot(u.mx, u.mz); if (n > 1) { u.mx /= n; u.mz /= n; } }

export function think(s, u) {
  const B = u.brain, k = s.skill[u.team], v = foe(s, u), R = s.rand, dt = 1 / 60, d = dist(u, v);
  if (B.off === 'led') return; // practice moves it
  if (B.off) { u.mx = u.mz = 0; return; }
  tx = (v.x - u.x) / (d || 1); tz = (v.z - u.z) / (d || 1);
  if (s.phase === 'finish') { go(u, d > 1.8 ? 1 : 0, 0); B.fin = (B.fin ?? .9 + R() * 1.5) - dt; if (B.fin < 0) { B.fin = 9; press(u, R() < .35 + k * .6 ? 's' : 'p'); } return; }
  if (!v.alive || v.away || v.entering || v.fallen) { go(u, d < 4 ? -.6 : 0, .4); u.block = false; return; }
  // held or sat upon: struggle
  if (u.heldBy !== -1) { B.t -= dt; if (B.t <= 0) { const h = s.units[u.heldBy].act; press(u, h?.tech && h.t < .2 && R() < k * .55 ? 'g' : 'p'); B.t = .32 - k * .17 + R() * .1; } return; }
  // on top: pound, then pull
  if (u.act?.id === 'mount') { B.t -= dt; if (B.t <= 0 && u.hold !== -1) { press(u, v.esc > .55 && u.act.hits > 1 || u.gas < 20 ? 'g' : 'p'); B.t = .3 + (1 - k) * .3 * R(); } return; }

  // see a strike start, and answer it after a human moment
  const a = v.act; if (a && a !== B.seen && !MOVES[a.id].free) { B.seen = a; const M = B.mem ??= {}, known = Math.min(1, (M[a.id] || 0) / 2.5); for (const q in M) M[q] *= .86; M[a.id] = (M[a.id] || 0) + 1; const sure = .14 + k * .5 + known * (.12 + k * .34); B.ans = R() < sure && d < 4.2 ? (MOVES[a.id].h === 'low' || a.id === 'grab' || a.id === 'hug' || a.id === 'chomp' ? R() < .25 + k * .4 + known * .25 ? a.id === 'grab' && R() < .55 ? 'p' : 'd' : '' : R() < .16 ? 'd' : 'b') : ''; B.ansT = .19 - k * .13 + R() * .05; }
  if (B.ans && (B.ansT -= dt) <= 0) { if (B.ans === 'p') { go(u, 0, 0); press(u, 'p'); B.str = STRINGS[R() * 3 | 0]; B.at = 1; } else if (B.ans === 'b') { B.block = .34 + R() * .3; B.dull = R() > .04 + k * .16; } else { const q = R() < .5 ? 1 : -1; go(u, -.3, q); press(u, 'd'); B.t = Math.max(B.t, .1); } B.ans = ''; }
  // getting up with somebody waiting: keep the guard up
  if (u.rise > 0 && d < 2.6) { if (!B.up) { B.up = true; if (R() < .1 + k * .75) { B.block = .5 + R() * .35; B.dull = true; } } } else if (u.rise <= 0) B.up = false;
  if (B.block > 0) { B.block -= dt; if (u.bstun > 0 && R() < .3 + k * .7) B.block = Math.max(B.block, .16 + k * .1); if (a && a.t > (a.wind || 0) + a.live && !MOVES[a.id].chain) B.block = Math.min(B.block, .1 - k * .08); u.block = true; go(u, -.2, 0); if (B.block <= 0) { u.block = false; if (R() < .3 + k * .5) { B.t = 0; } } return; } u.block = false;

  // run the string on while it lands
  if (u.act) { const w = u.act; if (B.str && B.at < B.str.length && w.t > w.wind && (w.res === 'hit' || w.res === 'block' && R() < .06 || !w.hit && R() < .02)) { if (R() < .1 + k * .35) press(u, B.str[B.at++]); } if (w.res === 'hit' && s.meter[u.team] >= 1 && !B.saved && R() < .012 + k * .03) { press(u, 's'); u.mx = u.mz = 0; } return; }

  // tired or badly torn: change places
  B.tagT = (B.tagT ?? 1) - dt; if (B.tagT <= 0) { B.tagT = .7; if (u.hp < u.max * (.22 + k * .16) || u.loose > 32 && R() < .3) { let m = null; for (const o of s.units) if (o.team === u.team && o.alive && o.away && o.hp > (m ? m.hp : u.hp + 25)) m = o; if (m && d > 2 && R() < .2 + k * .5 && canTag(s, u.team, m.id)) { tag(s, u.team, m.id); return; } } }

  B.t -= dt; B.side = (B.side ?? 1); if (R() < dt * .7) B.side = -B.side;
  const edge = Math.abs(u.x) > ARENA.x - 2.4 || Math.abs(u.z) > ARENA.z - 2.6;
  // juggle, or jump on a chance
  const open = v.launched && v.y > .3 || v.stun > .2 || v.dizzy > .3 || v.stuck > 0 || v.act && v.act.t > v.act.wind + .12 && v.act.dur - v.act.t > .16;
  if (can(u) && open && R() < .04 + k * k * .5 && v.inv <= 0) {
    if (v.launched && d < 2.3 && v.vy < 3) { go(u, 1, 0); B.str = STRINGS[R() < .5 ? 0 : 1]; press(u, 'p'); B.at = 1; B.t = .4; return; }
    if (d < 2.4) { if (v.dizzy > .5 && s.meter[u.team] >= 2 && R() < .5) { const back = SKILLS[u.def.b].cost <= s.meter[u.team] && u.def.b !== 'restuff' && R() < .5; go(u, back ? -1 : 0, 0); press(u, 's'); } else if (v.stun > .4 || v.dizzy > .4) { go(u, -1, 0); press(u, 'p'); } else go(u, 0, 0), press(u, R() < .6 ? 'p' : 'k'); B.str = STRINGS[R() * STRINGS.length | 0]; B.at = 1; B.t = .5; return; }
    go(u, 1, 0); return;
  }
  if (lying(v) && d < 2.6 && v.down > .25 && can(u) && R() < .02 + k * .09) { go(u, 1, 0); if (d < 1.9) press(u, u.gas > 35 && R() < .55 ? 'g' : 'p'); return; }

  if (B.t <= 0) { // choose what to do next
    B.t = .12 + (1 - k) * (.3 + .8 * R()) + R() * .25; B.str = null; const r = R(), full = s.meter[u.team], tired = u.gas < 26 || u.winded > 0;
    B.mode = tired ? 'back' : 'in';
    if (tired) return;
    const A = LONG[u.def.a], Z = LONG[u.def.b];
    if (full >= 2 && u.def.b === 'restuff' && u.hp < u.max * .6 && d > 4) { go(u, -1, 0); press(u, 's'); return; }
    if (full >= 1 && A && d > 2.4 && d < A && r < .12 + k * .24) { go(u, 0, 0); press(u, 's'); return; }
    if (full >= 2 && Z && d > 2 && d < Z && r < .3 + k * .2 && r > .12) { go(u, -1, 0); press(u, 's'); return; }
    if (full >= 1 && d < 2 && !A && r < .1 + k * .2) { go(u, 0, 0); press(u, 's'); return; }
    if (full >= 2.6 && d < 2.2 && u.def.b === 'flip' && u.fury <= 0) { go(u, -1, 0); press(u, 's'); return; }
    if (d > 2.9 && d < 5 && r > .72 - k * .1) { go(u, 1, 0); press(u, R() < .5 ? 'p' : 'k'); return; }
    if (d < 2.1) {
      B.str = STRINGS[R() * STRINGS.length | 0]; B.at = 1; const q = R();
      if (v.guard || q < .24) { q < .07 + k * .03 && !v.guard ? (go(u, -1, 0), press(u, 'k')) : (go(u, R() < .4 ? -1 : 1, 0), press(u, 'g')); B.str = null; }
      else if (q < .34) { go(u, -1, 0); press(u, R() < .5 ? 'p' : 'k'); B.str = null; } else if (q < .84) { go(u, 0, 0); press(u, B.str[0]); } else B.mode = 'back';
      return;
    }
  }
  const want = B.mode === 'back' ? 3.8 : 1.6; go(u, d > want + .2 ? (edge && B.mode === 'back' ? .2 : 1) : d < want - .5 ? -.7 : 0, B.side * (d < 5 ? .55 : .15));
}
