// What every move does. dur = length in seconds; move = share of walking speed kept;
// armor = cannot be interrupted; pass = no body collisions; glide = no floor friction; lock = keeps facing.
import { DT, ARENA, CHUTE, LOOSE, G, aim, face, faceStick, fx, fz, hurt, heal, release, endAct, emit, dist, passed, batBalls, foes } from './sim.js';

const near = (s, u, reach, arc, f) => {
  for (const v of s.units) {
    if (v.team === u.team || !v.alive || v.heldBy !== -1) continue;
    const dx = v.x - u.x, dz = v.z - u.z, d = Math.hypot(dx, dz);
    if (d - v.r > reach || Math.abs(v.y - u.y) > 1.5) continue;
    if (d > .2 && (dx * fx(u) + dz * fz(u)) / d < arc) continue;
    f(v, dx, dz, d);
  }
};
const swing = (at, reachK, dmg, o, lunge) => ({
  start(s, u) { const t = aim(s, u, 2.6); if (t) face(u, t); else faceStick(u); const gap = t ? dist(u, t) - t.r - u.r : 1; const k = lunge * Math.max(.1, Math.min(1, gap)); u.vx = fx(u) * k; u.vz = fz(u) * k; },
  tick(s, u, a) {
    if (!passed(a, a.dur * at)) return;
    emit(s, 'swing', { u: u.id, heavy: !!o.heavy });
    near(s, u, u.def.reach * reachK, .25, (v, dx, dz) => hurt(s, u, v, { dmg, dx, dz, melee: true, ...o }));
    batBalls(s, u, u.def.reach * reachK, o.heavy ? 13 : 9);
  },
});
// carry a held toy in front, `h` up
const carry = (s, u, h, gap = .8) => { const v = s.units[u.hold]; v.x = u.x + fx(u) * (u.r + v.r) * gap; v.z = u.z + fz(u) * (u.r + v.r) * gap; v.y = h; v.yaw = u.yaw + Math.PI; v.vx = v.vz = v.vy = 0; return v; };
const grab = (s, u, v) => { if (v.brace > 0) { hurt(s, u, v, { dmg: 1, melee: true, dx: v.x - u.x, dz: v.z - u.z }); return false; } endAct(s, v); u.hold = v.id; v.heldBy = u.id; v.stun = 0; v.down = 0; v.thrown = null; emit(s, 'grab', { u: u.id, v: v.id }); return true; };
// where to throw: over the chute fence if it is close, otherwise where the stick points
const plan = { yaw: 0, d: 0, up: 8.2, sp: 14 };
const throwYaw = (s, u) => {
  const cx = CHUTE.x - u.x, cz = CHUTE.z - u.z, d = Math.hypot(cx, cz), T = plan;
  const stick = Math.hypot(u.mx, u.mz) > .3, want = stick ? Math.atan2(u.mx, u.mz) : u.yaw, chute = Math.atan2(cx, cz);
  let off = Math.abs(want - chute) % (2 * Math.PI); if (off > Math.PI) off = 2 * Math.PI - off;
  if (d < 7 && off < .7) { T.yaw = chute; T.d = d; } else { T.yaw = want; T.d = 0; } return T;
};
// what the main button's throw would do right now, for the dotted path
export const throwPlan = (s, u) => { const t = throwYaw(s, u); t.sp = t.d ? Math.min(14, (t.d - 1) / (16.4 / G) + .5) : 14; return t; };
const toss = (s, u, sp, up, dmg) => {
  const v = release(s, u); if (!v) return;
  const t = throwYaw(s, u); u.yaw = t.yaw;
  if (t.d) { const time = 2 * up / G; sp = Math.min(sp, Math.hypot(CHUTE.x - v.x, CHUTE.z - v.z) / time + .5); }
  v.x = u.x + fx(u) * (u.r + v.r) * .8; v.z = u.z + fz(u) * (u.r + v.r) * .8; v.y = Math.max(v.y, .6);
  const dodge = v.invuln; v.invuln = 0;
  hurt(s, u, v, { dmg, dx: fx(u), dz: fz(u), kb: .1, heavy: true });
  v.invuln = dodge;
  v.vx = fx(u) * sp; v.vz = fz(u) * sp; v.vy = up; v.ground = false; v.down = .55; v.thrown = { by: u.id, t: 0 };
  emit(s, 'toss', { u: u.id, v: v.id });
};

export const ACTS = {
  jab1: { dur: .3, paced: true, move: .25, lock: true, cancel: true, ...swing(.38, 1, 4, { kb: 2.2, stun: .16 }, 5.5) },
  jab2: { dur: .3, paced: true, move: .25, lock: true, cancel: true, ...swing(.38, 1, 4, { kb: 2.2, stun: .16 }, 5.5) },
  heavy: { wind: .2, dur: .52, paced: true, move: .1, lock: true, ...swing(.45, 1.15, 8, { kb: 7.5, up: 2.4, stun: .35, heavy: true }, 7) },
  // a dizzy toy goes up overhead; the main button throws it
  carry: { dur: 3.4, move: .72,
    start(s, u, a) { const v = s.units[a.v]; if (!grab(s, u, v)) { a.dur = .1; return; } v.dizzy = 3; s.stats.lifts++; emit(s, 'lift', { u: u.id, v: v.id }); },
    tick(s, u, a) {
      if (u.hold === -1) { if (!a.done) endAct(s, u); else if (a.t > a.done + .3) endAct(s, u); return; }
      const v = s.units[u.hold], k = Math.min(1, a.t / .28), e = k * k * (3 - 2 * k), side = (1 - e) * (u.r + v.r) * .9;
      v.x = u.x + fx(u) * side; v.z = u.z + fz(u) * side; v.y = e * 1.38 * (.7 + u.r * .55); v.yaw = u.yaw + Math.PI / 2; v.vx = v.vy = v.vz = 0;
      if (a.t > .3 && u.buf.atk > 0) { u.buf.atk = 0; faceStick(u); v.dizzy = 0; v.firm = 2; a.done = a.t; a.dur = a.t + .4; toss(s, u, 14, 8.2, 6); }
      else if (a.t > 3.3) { release(s, u); v.dizzy = 0; v.firm = 3; v.invuln = .5; v.vy = 3; }
    }, end(s, u, a) { const v = s.units[a.v]; if (v.heldBy === -1 && !a.done) { v.dizzy = 0; v.firm = 2.5; } } },
  lob: { dur: .35, move: .4, lock: true },
  dodge: { dur: .36, pass: true, glide: true, lock: true, start(s, u) { faceStick(u); u.invuln = .3; const k = u.def.speed * 2; u.vx = fx(u) * k; u.vz = fz(u) * k; }, end(s, u) { u.vx *= .45; u.vz *= .45; } },

  hug: { wind: .16, dur: 2.1, move: .2, lock: true,
    start(s, u) { const t = aim(s, u, 3.2); if (t) face(u, t); else faceStick(u); },
    tick(s, u, a) {
      if (a.t < .4 && u.hold === -1 && !a.got) {
        if (passed(a, .16)) { u.vx = fx(u) * 9; u.vz = fz(u) * 9; }
        if (a.t > .16) near(s, u, u.r + .55, .2, v => { if (u.hold === -1 && v.invuln <= 0 && !a.got && grab(s, u, v)) { a.got = true; a.t0 = a.t; u.vx = u.vz = 0; } });
      }
      if (!a.got) { if (a.t > .55) endAct(s, u); return; }
      if (u.hold === -1) { if (a.t > a.t0 + 1.55) endAct(s, u); return; }
      const v = carry(s, u, .35, .72);
      for (const k of [.25, .55, .85]) if (passed(a, a.t0 + k)) { hurt(s, u, v, { dmg: 5, dx: fx(u), dz: fz(u) }); emit(s, 'squeeze', { u: u.id, v: v.id }); if (u.act !== a) return; }
      if (u.hold !== -1 && passed(a, a.t0 + 1.2)) toss(s, u, 11.5, 8.2, 5);
    } },
  flop: { wind: .22, dur: 1.3, armor: true, pass: true, glide: true, lock: true,
    start(s, u, a) { const t = aim(s, u, 5.5); if (t) face(u, t); else faceStick(u); a.d = t ? Math.min(5, dist(u, t)) : 3; },
    tick(s, u, a) {
      if (a.t < .22) { u.vx *= .8; u.vz *= .8; }
      if (passed(a, .22)) { u.vy = 9.6; u.ground = false; const T = 2 * 9.6 / G; u.vx = fx(u) * a.d / T; u.vz = fz(u) * a.d / T; a.up = true; }
      if (a.up && !a.landed && a.t > .4 && u.ground) {
        a.landed = true; a.dur = a.t + .4; u.vx = u.vz = 0; emit(s, 'slam', { x: u.x, z: u.z, r: 2.3 });
        near(s, u, 2.1, -2, (v, dx, dz) => hurt(s, u, v, { dmg: 15, kb: 7, up: 6.5, stun: .4, dx, dz, heavy: true }));
      }
    } },

  dropkick: { wind: .16, dur: .95, pass: true, glide: true, lock: true, float: false,
    start(s, u) { const t = aim(s, u, 6.5); if (t) face(u, t); else faceStick(u); },
    tick(s, u, a) {
      if (a.t < .16) { u.vx = -fx(u) * 1.5; u.vz = -fz(u) * 1.5; }
      if (passed(a, .16)) { u.vx = fx(u) * 14.5; u.vz = fz(u) * 14.5; u.vy = 4.6; u.ground = false; }
      if (a.t > .16 && a.t < .62 && !a.hit) near(s, u, u.r + .35, -.2, (v, dx, dz) => {
        if (a.hit || !hurt(s, u, v, { dmg: 14, kb: 12.5, up: 5, stun: .45, dx: fx(u), dz: fz(u), melee: true, heavy: true })) return;
        a.hit = true; v.thrown = { by: u.id, t: 0 }; if (u.act === a) { u.vx *= -.3; u.vz *= -.3; u.vy = 5.5; }
      });
      if (u.ground && a.t > .5) { u.vx *= .85; u.vz *= .85; }
    } },
  headhop: { dur: 2.2, armor: true, pass: true, glide: true, lock: true, float: true,
    can: (s, u) => !!aim(s, u, 6.5),
    start(s, u, a) { a.n = 0; a.seen = new Set(); hopTo(s, u, a); },
    tick(s, u, a) {
      const T = .4;
      a.h += DT; const v = a.to; const k = Math.min(1, a.h / T);
      if (!v) { u.vy -= G * DT; u.vx *= .97; u.vz *= .97; if (u.ground) endAct(s, u); return; }
      const ty = v.alive ? v.y + 1.15 : 0;
      u.x = a.x + (v.x - a.x) * k; u.z = a.z + (v.z - a.z) * k; u.y = a.y + (ty - a.y) * k + 4 * 1.35 * k * (1 - k); u.vy = 0; u.vx = u.vz = 0; u.ground = false;
      if (k >= 1) {
        hurt(s, u, v, { dmg: 7.5, stun: .75, kb: 1, dx: fx(u), dz: fz(u), heavy: true }); emit(s, 'bonk', { u: v.id, x: v.x, y: v.y + 1.4, z: v.z });
        a.seen.add(v.id); a.n++; hopTo(s, u, a);
        if (!a.to) { u.vy = 6; u.vx = fx(u) * 4; u.vz = fz(u) * 4; a.dur = a.t + 1; }
      }
    } },

  yank: { wind: .2, dur: .95, lock: true, move: .1,
    start(s, u, a) { const t = aim(s, u, 6.6, 2); if (t) face(u, t); else faceStick(u); a.len = 0; },
    tick(s, u, a) {
      if (a.t < .2) return;
      if (a.got == null && a.t < .5) {
        a.len = (a.t - .2) / .3 * 6.6;
        let best = null, bd = 99;
        for (const v of s.units) { if (v.team === u.team || !v.alive || v.heldBy !== -1 || v.invuln > 0) continue; const dx = v.x - u.x, dz = v.z - u.z, f = dx * fx(u) + dz * fz(u), side = Math.abs(dx * fz(u) - dz * fx(u)); if (f > 0 && f - v.r < a.len && side < v.r + .35 && f < bd && v.y < 1.4) { bd = f; best = v; } }
        if (best) {
          a.got = best.id; a.t0 = a.t;
          if (best.brace > 0) hurt(s, u, best, { dmg: 5 });
          else if (hurt(s, u, best, { dmg: 8, stun: .8, dx: -fx(u), dz: -fz(u), kb: .1, pierce: true, heavy: true })) { const pull = Math.max(0, bd - u.r - best.r - .1); best.vx = -fx(u) * pull * 5.6; best.vz = -fz(u) * pull * 5.6; best.vy = 2.5; best.ground = false; best.down = 0; }
        }
      } else if (a.got != null) { const v = s.units[a.got]; a.len = Math.min(a.len, dist(u, v)); if (a.t > a.t0 + .3) a.len *= .8; }
      else a.len *= .82;
    } },
  stampede: { wind: .32, dur: 1.45, armor: true, pass: true, glide: true, lock: true,
    start(s, u) { const t = aim(s, u, 8); if (t) face(u, t); else faceStick(u); },
    tick(s, u, a) {
      if (a.t < .32) { u.vx *= .8; u.vz *= .8; return; }
      if (Math.hypot(u.mx, u.mz) > .3) { let d = Math.atan2(u.mx, u.mz) - u.yaw; while (d > Math.PI) d -= 6.2832; while (d < -Math.PI) d += 6.2832; u.yaw += Math.max(-1.6 * DT, Math.min(1.6 * DT, d)); }
      const sp = a.t < 1.25 ? 9.8 : 5; u.vx = fx(u) * sp; u.vz = fz(u) * sp;
      if (a.t % .12 < DT) emit(s, 'stomp', { x: u.x, z: u.z });
      near(s, u, u.r + .3, .1, (v, dx, dz, d) => {
        const n = a.hits.get(v.id) || 0;
        if (!n) { if (!hurt(s, u, v, { dmg: 9, kb: 0, stun: .5, dx: fx(u), dz: fz(u), melee: true, heavy: true })) return; a.hits.set(v.id, 1); if (u.act !== a) return; }
        if (v.brace > 0 || v.invuln > 0) return;
        const k = u.r + v.r; v.x = u.x + dx / (d || 1) * k; v.z = u.z + dz / (d || 1) * k; v.vx = u.vx * 1.12; v.vz = u.vz * 1.12; v.stun = Math.max(v.stun, .2); v.thrown = { by: u.id, t: .4 };
      });
      const w = Math.abs(u.x) > ARENA.x - u.r - .25 || Math.abs(u.z) > ARENA.z - u.r - .25;
      if (w && a.t > .4) { emit(s, 'slam', { x: u.x, z: u.z, r: 1.4 }); a.dur = Math.min(a.dur, a.t + .25); }
    } },

  shellup: { dur: 1.7, armor: true, lock: true, tick(s, u, a) { u.brace = a.t > .06 && a.t < 1.55 ? 1 : 0; } },
  spin: { wind: .3, dur: 2.1, armor: true, pass: true, glide: true, lock: true,
    start(s, u) { const t = aim(s, u, 9); if (t) face(u, t); else faceStick(u); },
    tick(s, u, a) {
      if (a.t < .3) { u.vx *= .7; u.vz *= .7; return; }
      if (passed(a, .3)) { u.vx = fx(u) * 11; u.vz = fz(u) * 11; }
      const v0 = Math.hypot(u.vx, u.vz) || 1, sp = a.t < 1.8 ? 11 : 6;
      const st = Math.hypot(u.mx, u.mz) > .3 ? 5 * DT : 0; u.vx = u.vx / v0 * sp + u.mx * st * sp * .3; u.vz = u.vz / v0 * sp + u.mz * st * sp * .3; u.yaw = Math.atan2(u.vx, u.vz);
      near(s, u, u.r + .25, -2, (v, dx, dz) => { if (a.t - (a.hits.get(v.id) ?? -9) < .6) return; a.hits.set(v.id, a.t); if (hurt(s, u, v, { dmg: 10, kb: 7, up: 4.2, stun: .3, dx: dx + u.vx * .1, dz: dz + u.vz * .1, heavy: true })) { const l = Math.hypot(dx, dz) || 1, d = (u.vx * dx + u.vz * dz) / l; if (d > 0) { u.vx -= dx / l * d * 1.6; u.vz -= dz / l * d * 1.6; } } });
    } },

  chomp: { wind: .15, dur: 1.7, move: .3, lock: true,
    start(s, u) { const t = aim(s, u, 3.4); if (t) face(u, t); else faceStick(u); },
    tick(s, u, a) {
      if (!a.got) {
        if (passed(a, .15)) { u.vx = fx(u) * 10; u.vz = fz(u) * 10; }
        if (a.t > .15 && a.t < .4) near(s, u, u.r + .6, .2, v => { if (!a.got && v.invuln <= 0 && grab(s, u, v)) { a.got = true; a.t0 = a.t; u.vx = u.vz = 0; } });
        if (a.t > .55 && !a.got) endAct(s, u); return;
      }
      if (u.hold === -1) { if (a.t > a.t0 + 1.15) endAct(s, u); return; }
      const v = carry(s, u, .55, .85), sw = Math.sin((a.t - a.t0) * 21) * .55; v.x += fz(u) * sw; v.z -= fx(u) * sw; v.yaw += sw;
      for (const k of [.15, .33, .51, .69]) if (passed(a, a.t0 + k)) { hurt(s, u, v, { dmg: 4, dx: fz(u) * sw, dz: -fx(u) * sw }); if (u.act !== a) return; }
      if (u.hold !== -1 && passed(a, a.t0 + .85)) toss(s, u, 9.5, 7.4, 4);
    } },
  tail: { wind: .3, dur: .72, armor: true, move: .15, lock: true, tick(s, u, a) {
    if (!passed(a, .3)) return; emit(s, 'whoosh', { x: u.x, z: u.z, r: 2.5 });
    near(s, u, 2.3, -2, (v, dx, dz) => hurt(s, u, v, { dmg: 13, kb: 10, up: 4, stun: .4, dx, dz, melee: true, heavy: true }));
    for (const b of s.balls) { const d = dist(u, b); if (b.live && d < 2.7) { b.vx = (b.x - u.x) / d * 13; b.vz = (b.z - u.z) / d * 13; b.vy = 2; b.hot = 1; b.by = u.id; b.dmg = 5; } }
  } },

  slapstorm: { wind: .15, dur: 1.35, move: .45, lock: true,
    start(s, u) { const t = aim(s, u, 3); if (t) face(u, t); else faceStick(u); },
    tick(s, u, a) {
      if (a.t < .15) return; const n = Math.floor((a.t - .15) / .13); if (n === a.n || n > 8) return; a.n = n;
      const t = aim(s, u, 2.4); if (t && !a.manual) face(u, t);
      emit(s, 'swing', { u: u.id, light: true });
      near(s, u, 1.85, .1, (v, dx, dz) => hurt(s, u, v, n === 8 ? { dmg: 6, kb: 8, up: 3.2, stun: .4, dx, dz, melee: true, heavy: true } : { dmg: 2.6, kb: 1, stun: .22, dx, dz, melee: true }));
    } },
  flip: { dur: .55, armor: true, move: .3,
    start(s, u) { u.invuln = .35; u.fury = 6.5; if (u.ground) { u.vy = 5; u.ground = false; } },
    tick(s, u, a) { if (passed(a, .2)) { emit(s, 'flip', { u: u.id, x: u.x, y: u.y + .7, z: u.z }); near(s, u, 1.9, -2, (v, dx, dz) => hurt(s, u, v, { dmg: 6, kb: 8, up: 3.4, stun: .3, dx, dz, heavy: true })); } } },

  fish: { wind: .34, dur: .75, move: .2, lock: true,
    start(s, u) { const t = aim(s, u, 3.2); if (t) face(u, t); else faceStick(u); },
    tick(s, u, a) {
      if (passed(a, .22)) { const t = aim(s, u, 3.2), k = t ? Math.min(9, Math.max(1, (dist(u, t) - u.r - t.r) * 7)) : 5; u.vx = fx(u) * k; u.vz = fz(u) * k; }
      if (!passed(a, .34)) return;
      emit(s, 'swing', { u: u.id, heavy: true });
      near(s, u, 1.9, .1, (v, dx, dz) => { if (hurt(s, u, v, { dmg: 13, kb: 6.5, up: 11, stun: .3, dx, dz, melee: true, heavy: true })) { v.thrown = { by: u.id, t: 0 }; emit(s, 'fishslap', { x: v.x, y: v.y + .8, z: v.z }); } });
      batBalls(s, u, 2.1, 17);
    } },
  slide: { wind: .16, dur: 1.25, armor: true, pass: true, glide: true, lock: true,
    start(s, u) { const t = aim(s, u, 8); if (t) face(u, t); else faceStick(u); },
    tick(s, u, a) {
      if (a.t < .16) return;
      if (Math.hypot(u.mx, u.mz) > .3) { let d = Math.atan2(u.mx, u.mz) - u.yaw; while (d > Math.PI) d -= 6.2832; while (d < -Math.PI) d += 6.2832; u.yaw += Math.max(-3 * DT, Math.min(3 * DT, d)); }
      const sp = 10.5 * Math.min(1, (1.35 - a.t) * 2.2); u.vx = fx(u) * sp; u.vz = fz(u) * sp;
      near(s, u, u.r + .3, -.4, (v, dx, dz) => { if (a.hits.has(v.id)) return; if (hurt(s, u, v, { dmg: 10, kb: 6, up: 6.5, stun: .3, dx: dx + u.vx * .2, dz: dz + u.vz * .2, heavy: true })) a.hits.set(v.id, 1); });
    } },

  pitch: { wind: .27, dur: .6, move: .2, lock: true,
    start(s, u) { const t = aim(s, u, 14, 3); if (t) face(u, t); else faceStick(u); },
    tick(s, u, a) {
      if (!passed(a, .27)) return;
      const b = s.balls.find(b => !b.live) ?? s.balls[LOOSE + Math.floor(s.rand() * 6)];
      const t = aim(s, u, 14, 3), sp = 17;
      if (t && !a.manual) { const lead = dist(u, t) / sp * .8; u.yaw = Math.atan2(t.x + t.vx * lead - u.x, t.z + t.vz * lead - u.z); }
      Object.assign(b, { live: true, x: u.x + fx(u) * .9, y: .95, z: u.z + fz(u) * .9, vx: fx(u) * sp, vz: fz(u) * sp, vy: 0, hot: 1.2, by: u.id, dmg: 11.5, flat: true, ttl: 5 });
      emit(s, 'throw', { u: u.id });
    } },
  restuff: { dur: 1.9, move: 0, lock: true,
    can: (s, u) => !!patient(s, u),
    start(s, u, a) { a.to = patient(s, u).id; },
    tick(s, u, a) {
      const v = s.units[a.to]; if (!v.alive) return endAct(s, u);
      if (v !== u) {
        const d = dist(u, v), need = u.r + v.r + .15; face(u, v);
        if (d > need + .12 && !a.t0) { const k = Math.min(10, (d - need) * 12); u.vx = fx(u) * k; u.vz = fz(u) * k; if (a.t > .9) return endAct(s, u); return; }
      }
      if (!a.t0) a.t0 = a.t;
      if (v !== u) { u.vx = v.vx; u.vz = v.vz; }
      for (const k of [.25, .5, .75]) if (passed(a, a.t0 + k)) heal(s, u, v, 15);
      if (a.t > a.t0 + .9) endAct(s, u);
    } },
};
function patient(s, u) {
  let best = null, w = .92;
  for (const v of s.units) if (v.team === u.team && v.alive && v.heldBy === -1 && dist(u, v) < 7.5) { const k = v.hp / v.max + (v === u ? .1 : 0); if (k < w) { w = k; best = v; } }
  return best;
}
export const wounded = patient;
function hopTo(s, u, a) {
  a.to = null; a.h = 0; a.x = u.x; a.y = u.y; a.z = u.z;
  if (a.n >= 3) return;
  let bd = 6.5; for (const v of foes(s, u)) { if (v.heldBy !== -1 || a.seen.has(v.id)) continue; const d = dist(u, v); if (d < bd) { bd = d; a.to = v; } }
  if (a.to) face(u, a.to);
}
