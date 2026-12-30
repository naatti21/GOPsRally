// The fight itself: one toy against one, the other two in the corner. No drawing, no clock, no DOM.
// step(s) moves it by 1/60 s. Toys walk freely in every direction and always face each other.
import { TOYS, SKILLS } from './toys.js';
import { MOVES } from './moves.js';
import { think } from './ai.js';

export const DT = 1 / 60, G = 24;
// Rounded rectangle of glass. The prize chute is a hole behind a low fence, midway along the +z side.
export const ARENA = { x: 12.6, z: 8.8, corner: 3.6, chute: { z0: 6.4, z1: 8.8, hx: 1.9 }, fence: .8,
  bumpers: [[-5, -3.6], [5, -3.6], [-6.6, 2.6], [6.6, 2.6]].map(([x, z]) => ({ x, z, r: .95 })) };
export const CLAW_TOP = 6.4, BALLS = 20, LATE = 180, TAG = 6, BARS = 3;

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const fx = u => Math.sin(u.yaw), fz = u => Math.cos(u.yaw);
export const face = (u, v) => Math.atan2(v.x - u.x, v.z - u.z);
export const emit = (s, type, o) => { s.events.push({ type, ...o }); };
export const active = (s, t) => s.units[s.on[t]];
export const foe = (s, u) => s.units[s.on[1 - u.team]];

export function createMatch({ teams, seed = 1, skill = [1, 1], power = [1, 1] }) {
  const s = { rand: rng(seed), t: 0, time: 0, phase: 'ready', phaseT: 0, winner: -1, on: [0, 3], skill, power, control: -1, events: [], units: [], balls: [], fluff: [],
    worn: [{}, {}], meter: [1, 1], tagT: [0, 0], next: [0, 0], combo: [{ n: 0, dmg: 0, t: 0, wall: false }, { n: 0, dmg: 0, t: 0, wall: false }],
    claw: { mode: 'idle', t: 0, x: 0, y: CLAW_TOP, z: -2, held: -1, team: -1 }, tilt: { mode: 'idle', t: 0, k: 0, dx: 0, dz: 0 }, coin: { mode: 'wait' },
    stats: { hits: 0, blocks: 0, parries: 0, throws: 0, breaks: 0, mounts: 0, splats: 0, tags: 0, specials: 0, launches: 0, longest: 0, fatals: 0, falls: 0 } };
  for (let i = 0; i < BALLS; i++) s.balls.push({ live: false, x: 0, y: -9, z: 0, vx: 0, vy: 0, vz: 0, r: .42, by: -1, t: 0 });
  teams.forEach((T, team) => T.forEach((kind, slot) => s.units.push(unit(kind, team, slot))));
  for (const u of s.units) { const on = s.on[u.team] === u.id; u.away = !on; u.x = u.team ? 2.6 : -2.6; u.z = 0; u.yaw = u.team ? -Math.PI / 2 : Math.PI / 2; }
  return s;
}
function unit(kind, team, slot) {
  const def = TOYS[kind];
  return { id: team * 3 + slot, kind, def, team, slot, r: def.r, mass: def.mass, max: def.hp, hp: def.hp, loose: 0, gas: 100, gasT: 0, winded: 0,
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, mx: 0, mz: 0, ground: true, alive: true, away: false, leaving: 0, entering: false, fallen: 0,
    act: null, buf: { p: 0, k: 0, g: 0, s: 0, d: 0 }, block: false, guard: false, guardT: 0, bstun: 0, stun: 0, react: 'high', down: 0, rise: 0, dizzy: 0, inv: 0, stuck: 0, launched: false, juggle: 0,
    hold: -1, grip: 1, heldBy: -1, esc: 0, fury: 0, leak: 0, wob: 0, dodgeT: 0, brain: { t: 0, block: 0, seen: null }, done: { dmg: 0, ko: 0, heal: 0, best: 0 } };
}

export const press = (u, key, t = .24) => { u.buf[key] = t; };
export const passed = (a, t) => a.t >= t && a.p < t;
// free to start something
export const can = u => u.alive && !u.away && !u.act && u.stun <= 0 && u.bstun <= 0 && u.down <= 0 && u.rise <= 0 && u.dizzy <= 0 && u.ground && u.heldBy === -1 && u.stuck <= 0 && !u.entering && !u.fallen;
export const lying = u => u.down > 0 && u.ground && u.heldBy === -1;
// where the stick points: -1 straight away from the opponent .. 1 straight at it
export function lean(s, u) { const v = foe(s, u), n = Math.hypot(u.mx, u.mz); if (n < .35) return 0; return (u.mx * (v.x - u.x) + u.mz * (v.z - u.z)) / (n * (dist(u, v) || 1)); }

// Which move a button means right now. The buttons on the screen show the same answer.
export function pick(s, u, key) {
  const v = foe(s, u), d = dist(u, v), back = lean(s, u) < -.45;
  if (key === 's') return back ? u.def.b : u.def.a;
  if (key === 'g') return lying(v) && d < 2 ? 'mount' : 'grab';
  if (lying(v) && d < 2.1) return 'elbow';
  if (back) return key === 'p' ? 'upper' : 'sweep';
  if (d > 2.7 && d < 6.5) return key === 'p' ? 'superman' : 'flykick';
  return key === 'p' ? 'jab' : 'kick';
}

export function release(s, u) { if (u.hold === -1) return null; const v = s.units[u.hold]; u.hold = -1; v.heldBy = -1; v.y = Math.max(0, v.y); return v; }
export function endAct(s, u) { const a = u.act; if (!a) return; u.act = null; const v = release(s, u); if (v && v.alive) { v.down = Math.max(v.down, .3); v.ground = v.y <= 0; } MOVES[a.id].end?.(s, u, a); }
export function start(s, u, id, extra) {
  if (u.act) endAct(s, u);
  const m = MOVES[id]; u.guard = false; u.act = { id, t: 0, p: 0, wind: (m.wind ?? 0) / u.def.pace, live: m.live ?? 0, dur: (m.wind ?? 0) / u.def.pace + m.dur - (m.wind ?? 0), hit: false, n: 0, ...extra };
  if (m.cost) spend(u, m.cost); if (u.winded > 0) u.act.wind *= 1.35;
  const v = foe(s, u); if (!m.free) u.yaw = face(u, v);
  m.start?.(s, u, u.act); emit(s, 'act', { id, u: u.id });
}
export function spend(u, n) { u.gas -= n; u.gasT = .55; if (u.gas <= 0) { u.gas = 0; if (u.winded <= 0) u.winded = 2.2; } }
function special(s, u, id) {
  const c = SKILLS[id].cost; if (s.meter[u.team] < c - .001) { emit(s, 'empty', { u: u.id }); return false; }
  s.meter[u.team] -= c; s.stats.specials++; start(s, u, id); emit(s, 'special', { id, u: u.id }); return true;
}

export function damage(s, by, v, n, loose = .4) {
  if (!v.alive) return 0; n = Math.min(n, v.hp);
  if (s.phase === 'finish' || s.phase === 'fatal') return 0;
  v.hp -= n; v.loose = Math.min(v.max - v.hp, v.loose + n * loose); v.leak += n;
  if (by) { by.done.dmg += n; const c = s.combo[by.team]; c.dmg += n; s.meter[by.team] = Math.min(BARS, s.meter[by.team] + n * .0085); }
  s.meter[v.team] = Math.min(BARS, s.meter[v.team] + n * .006);
  while (v.leak >= 15) { v.leak -= 15; puff(s, v); }
  if (v.hp <= .01) knockOut(s, by, v);
  return n;
}
export function puff(s, v, n = 1, k0 = 1) {
  while (n--) { if (s.fluff.length > 40) s.fluff.shift(); const a = s.rand() * 6.283, k = (1.5 + s.rand() * 2.5) * k0; s.fluff.push({ x: v.x, y: v.y + .8, z: v.z, vx: Math.sin(a) * k, vy: 4 + s.rand() * 3, vz: Math.cos(a) * k, t: 0, spin: s.rand() * 6 }); }
}
function knockOut(s, by, v) {
  const left = s.units.filter(o => o.team === v.team && o.alive && o !== v);
  if (by) by.done.ko++;
  // the last toy standing is not down yet: the winner gets one chance to finish in style
  if (!left.length) {
    v.hp = 0; v.loose = 0; endAct(s, v); s.phase = 'finish'; s.phaseT = 0; s.winner = 1 - v.team; v.last = true; if (v.heldBy !== -1) endAct(s, s.units[v.heldBy]);
    for (const u of s.units) { u.block = u.guard = false; for (const k in u.buf) u.buf[k] = 0; } emit(s, 'finish', { u: v.id, by: s.on[1 - v.team] }); return;
  }
  out(s, v); s.next[v.team] = 1.7; emit(s, 'ko', { u: v.id, by: by ? by.id : -1, x: v.x, y: v.y, z: v.z });
  const w = foe(s, v); if (w.alive) { const g = Math.min(w.max * .1, w.max - w.hp); w.hp += g; w.loose = Math.min(w.loose, w.max - w.hp); }
}
export function out(s, v) { if (v.heldBy !== -1) { const h = s.units[v.heldBy]; v.heldBy = -1; h.hold = -1; endAct(s, h); } endAct(s, v); v.alive = false; v.hp = 0; v.loose = 0; v.stun = v.dizzy = v.down = v.rise = 0; v.guard = false; v.inv = 9; puff(s, v, 4); s.fell = v.id; s.claw.mode = 'idle'; s.claw.t = 0; }

// one more hit in the string, for every way of hitting
export function tally(s, u) { const C = s.combo[u.team]; C.n++; C.t = 1.1; s.stats.hits++; if (C.n > s.stats.longest) s.stats.longest = C.n; if (C.n > u.done.best) u.done.best = C.n; }

// ---- the same strike over and over wears out: it hurts less each time, until something else has been thrown in between ----
export function wear(s, u, id) { const W = s.worn[u.team]; if (!id) return 1; const w = W[id] || 0; for (const k in W) W[k] *= .8; W[id] = Math.min(4, (W[id] || 0) + 1); if (w > 1.5) emit(s, 'worn', { u: u.id }); return 1 - Math.min(3, w) * .16; }

// ---- landing a strike. Returns 'hit', 'block', 'parry' or null ----
const SCALE = [1, 1, .92, .84, .74, .64, .55, .47, .4, .34];
export function strike(s, u, v, m, from = u.act?.id) {
  if (!v.alive || v.away || v.entering || v.fallen || v.heldBy !== -1 && v.heldBy !== u.id) return null;
  // once it is decided, nothing still in the air may change it: only the winner strikes, and not during the finishing move
  if (s.phase !== 'fight' && !(s.phase === 'finish' && u.team === s.winner)) return null;
  if (v.inv > 0) { if (v.act?.id === 'dodge' && !v.act.slip) { v.act.slip = true; s.meter[v.team] = Math.min(BARS, s.meter[v.team] + .15); emit(s, 'dodged', { u: v.id, by: u.id, x: v.x, y: v.y + 1.6, z: v.z }); } return null; }
  const low = m.h === 'low', flat = v.down > 0 && v.ground; if (flat && !m.otg) return null;
  let dx = v.x - u.x, dz = v.z - u.z; { const n = Math.hypot(dx, dz) || 1; dx /= n; dz /= n; } if (m.along) { dx = fx(u); dz = fz(u); }
  const at = { x: v.x - dx * v.r * .7, y: v.y + (low ? .3 : m.h === 'high' ? 1.05 : .7), z: v.z - dz * v.r * .7 }, C = s.combo[u.team];
  if (v.act?.id === 'shellup' && v.act.t < 1.35 && !m.pierce) { v.act.done = true; u.vx = -dx * 9; u.vz = -dz * 9; const w = strike; endAct(s, u); emit(s, 'block', { ...at, u: v.id, hard: true }); w(s, v, u, SHELL); return 'parry'; }
  if (v.guard && v.ground && !low && !m.pierce) {
    if (v.guardT < .11 && !m.shot) { // caught at the last moment
      s.stats.parries++; s.meter[v.team] = Math.min(BARS, s.meter[v.team] + .3); endAct(s, u); u.stun = .62; u.react = 'high'; u.vx = -dx * 4; u.vz = -dz * 4; v.guardT = .2; emit(s, 'parry', { ...at, u: v.id, by: u.id }); return 'parry';
    }
    s.stats.blocks++; spend(v, m.guard ?? m.dmg * 1.3); v.bstun = .2 + (m.dmg > 9 ? .08 : 0); v.vx = dx * (2.5 + (m.push ?? 2) * .35) / Math.sqrt(v.mass); v.vz = dz * (2.5 + (m.push ?? 2) * .35) / Math.sqrt(v.mass);
    emit(s, 'block', { ...at, u: v.id }); s.meter[v.team] = Math.min(BARS, s.meter[v.team] + .04);
    if (v.gas <= 0) { v.guard = false; v.bstun = 0; v.dizzy = 1.5; s.stats.breaks++; emit(s, 'guardBreak', { ...at, u: v.id }); }
    return 'block';
  }
  const counter = v.act && !MOVES[v.act.id].free && v.act.t < v.act.wind, air = !v.ground || v.launched;
  let dmg = m.dmg * u.def.power * s.power[u.team] * (u.fury > 0 ? 1.2 : 1) * (u.winded > 0 ? .7 : 1) * (counter ? 1.2 : 1) * (s.time > LATE ? 1.5 : 1);
  { const a = u.act; dmg *= a && a.id === from ? a.worn ??= wear(s, u, from) : wear(s, u, from); } // once for each use, not for each of its hits
  if (v.act && MOVES[v.act.id].armor && !m.pierce) { damage(s, u, v, dmg * .5); emit(s, 'hit', { ...at, u: v.id, by: u.id, power: 0, dx, dz, armor: true, n: 0 }); return 'hit'; }
  tally(s, u);
  dmg *= SCALE[Math.min(SCALE.length - 1, C.n - 1)];
  endAct(s, v); v.guard = false; v.dizzy = 0; const M = Math.sqrt(v.mass), push = m.push ?? 2;
  v.react = m.spin ? 'spin' : low ? 'low' : m.h === 'high' ? 'high' : 'mid'; v.side = -v.side || 1; v.rise = 0;
  if (flat) { v.down = Math.max(v.down, .5); v.vy = 2.5; v.ground = false; v.launched = true; v.vx = dx * push * .3; v.vz = dz * push * .3; }
  else if (air) { // a juggle: every hit lifts a little less
    v.juggle++; v.vy = Math.max(m.up ?? 0, 6.6 - v.juggle * .85) / Math.pow(v.mass, .25); v.vx = dx * push * .45 / M; v.vz = dz * push * .45 / M; v.launched = true; v.ground = false; v.down = .8;
    if (m.slam) { v.vy = -9; }
  } else {
    v.vx = dx * push / M; v.vz = dz * push / M; v.stun = (m.stun ?? .35) + (counter ? .12 : 0);
    if (m.up) { v.vy = m.up / Math.pow(v.mass, .3); v.ground = false; v.launched = true; v.juggle = 0; v.down = m.kd ?? .8; v.stun = 0; if (m.up > 7) s.stats.launches++; }
    if (m.daze) { v.stun = 0; v.dizzy = m.daze; }
  }
  emit(s, 'hit', { ...at, u: v.id, by: u.id, power: dmg > 9 ? 2 : dmg > 6 ? 1 : 0, dx, dz, up: m.up ?? 0, counter, air, n: C.n, h: m.h });
  damage(s, u, v, dmg); return 'hit';
}
const SHELL = { dmg: 15, h: 'mid', push: 9, up: 5, kd: .8, pierce: true, along: false };

// is v in front of u, close enough, and at a height the move can reach
export function inReach(u, v, m, extra = 0) {
  const d = dist(u, v), off = Math.abs(wrap(face(u, v) - u.yaw));
  return d < m.reach + u.def.reach + extra && (off < (m.arc ?? .5) || d < .7) && v.y < (m.tall ?? 2.4) && v.y > -.5;
}

// ---- walls ----
const inChute = (x, z) => Math.abs(x) < ARENA.chute.hx && z > ARENA.chute.z0;
export function glass(o, r, bounce) {
  const hx = ARENA.x - ARENA.corner, hz = ARENA.z - ARENA.corner, R = ARENA.corner - r, cx = clamp(o.x, -hx, hx), cz = clamp(o.z, -hz, hz), dx = o.x - cx, dz = o.z - cz, d = Math.hypot(dx, dz);
  if (d <= R) return 0; const nx = dx / d, nz = dz / d; o.x = cx + nx * R; o.z = cz + nz * R; o.nx = nx; o.nz = nz;
  const v = o.vx * nx + o.vz * nz; if (v > 0) { o.vx -= nx * v * (1 + bounce); o.vz -= nz * v * (1 + bounce); } return Math.max(0, v);
}
function fence(o, r) {
  const c = ARENA.chute, px = c.hx + r - Math.abs(o.x), pz = o.z + r - c.z0; if (px <= 0 || pz <= 0) return 0; let v;
  if (px < pz) { const sx = Math.sign(o.x) || 1; o.x = sx * (c.hx + r); v = -o.vx * sx; if (v > 0) o.vx += sx * v * 1.3; } else { o.z = c.z0 - r; v = o.vz; if (v > 0) o.vz -= v * 1.3; } return Math.max(0, v);
}

// Inside Out gets its owner out of a string and out of a hold
function flipOut(s, u) {
  if (!u.alive || u.def.b !== 'flip' || u.buf.s <= 0 || s.phase !== 'fight' || s.meter[u.team] < 2) return false; u.buf.s = 0;
  if (u.heldBy !== -1) { const h = s.units[u.heldBy]; release(s, h); endAct(s, h); u.y = Math.max(0, u.y); } u.stun = u.dizzy = u.down = u.rise = 0; u.launched = false; u.pose = null; special(s, u, 'flip'); return true;
}

// ---- one toy ----
function stepUnit(s, u) {
  const dt = DT, b = u.buf, v = foe(s, u);
  for (const k in b) if (b[k] > 0) b[k] -= dt;
  if (u.away) { if (u.alive && u.loose > 0) { const g = Math.min(u.loose, 5 * dt); u.loose -= g; u.hp += g; } u.gas = Math.min(100, u.gas + 30 * dt); return; }
  u.inv = Math.max(0, u.inv - dt); u.fury = Math.max(0, u.fury - dt); u.winded = Math.max(0, u.winded - dt); u.dodgeT = Math.max(0, u.dodgeT - dt);
  if (u.gasT > 0) u.gasT -= dt; else u.gas = Math.min(100, u.gas + (u.guard ? 9 : 27) * dt);
  if (u.leaving > 0) { u.vy += 10 * dt; u.y += u.vy * dt; if ((u.leaving -= dt) <= 0) { u.away = true; u.leaving = 0; u.y = 0; u.ground = true; } return; }
  if (u.fallen > 0) { // down the prize chute, and back in through the roof
    u.vy -= G * dt; u.y += u.vy * dt; if ((u.fallen -= dt) <= 0) { u.fallen = 0; damage(s, null, u, Math.min(28, u.hp - 1)); enter(s, u, 0, 2.5); } return;
  }
  if (u.heldBy !== -1) { // struggle: every press counts, and a grab in time slips a throw
    if (flipOut(s, u)) return;
    if (b.g > 0) u.tech = true;
    for (const k in b) if (b[k] > .2) { b[k] = 0; u.esc += .13; emit(s, 'wiggle', { u: u.id }); } return;
  }
  const fight = s.phase === 'fight' || s.phase === 'finish' && !u.last;
  if (u.stun > 0) u.stun -= dt; if (u.bstun > 0) u.bstun -= dt;
  if (u.stuck > 0) { u.stuck -= dt; u.vx = u.vz = 0; u.vy = Math.max(u.vy, -1.5); if (u.stuck <= 0) { u.vx = -u.nx * 1.5; u.vz = -u.nz * 1.5; } }
  if (u.dizzy > 0 && !u.last) u.dizzy -= dt;
  if (u.down > 0 && u.ground) { u.down -= dt; if (u.down <= 0) { u.down = 0; u.rise = .34; u.inv = Math.max(u.inv, .5); u.launched = false; u.juggle = 0; } }
  else if (u.rise > 0) u.rise -= dt;
  if (u.last && u.dizzy <= 0 && u.ground && u.down <= 0 && s.phase === 'finish') u.dizzy = 9;

  // a flip out of anything, for those who can pay
  if (u.stun > 0 || u.launched || u.dizzy > 0) flipOut(s, u);

  if (u.alive && fight) {
    u.guard = u.block && (can(u) || u.bstun > 0) && s.phase === 'fight'; u.guardT = u.guard ? u.guardT + dt : u.brain.dull ? .2 : 0;
    if (can(u) && !(u.guard && b.g <= 0 && b.d <= 0)) {
      if (b.d > 0 && u.dodgeT <= 0 && u.gas > 8) { b.d = 0; u.guard = false; u.dodgeT = .75; start(s, u, 'dodge'); }
      else if (b.s > 0) { b.s = 0; if (s.phase === 'finish') fatal(s, u); else special(s, u, pick(s, u, 's')); }
      else if (b.g > 0) { b.g = 0; start(s, u, pick(s, u, 'g')); }
      else if (b.p > 0) { b.p = 0; start(s, u, pick(s, u, 'p')); }
      else if (b.k > 0) { b.k = 0; start(s, u, pick(s, u, 'k')); }
    }
  } else u.guard = false;

  let a = u.act;
  if (a) {
    const m = MOVES[a.id]; a.p = a.t; a.t += dt;
    if (m.tick) m.tick(s, u, a, v); else swing(s, u, a, v, m);
    a = u.act; if (a && a.t >= a.dur) { endAct(s, u); a = null; }
  }
  // feet
  const m = a ? MOVES[a.id] : null; let drive = false;
  if (u.ground && u.heldBy === -1) {
    if (!a && u.alive && (can(u) || u.guard && u.bstun <= 0) && s.phase !== 'ready') {
      const d = dist(u, v) || 1, n = Math.hypot(u.mx, u.mz), to = n ? (u.mx * (v.x - u.x) + u.mz * (v.z - u.z)) / d : 0;
      const top = u.def.speed * (u.guard ? .34 : (to > .3 ? d > 4 ? 1.12 : .86 : to < -.3 ? .68 : .78)) * (u.fury > 0 ? 1.2 : 1) * (u.winded > 0 ? .75 : 1), k = 1 - Math.exp(-dt * 12);
      u.vx += (u.mx * top - u.vx) * k; u.vz += (u.mz * top - u.vz) * k; drive = true;
    } else if (!(m && m.glide)) { const k = Math.exp(-dt * (u.stun > 0 || u.bstun > 0 ? 5.5 : 7)); u.vx *= k; u.vz *= k; }
  }
  // always square up to the opponent
  if (u.alive && !u.last && u.ground && u.stun <= 0 && u.down <= 0 && v && !v.away) { const w = wrap(face(u, v) - u.yaw), r = a ? (m.free || a.t > a.wind ? 0 : m.track ?? 5) : 14; u.yaw += w * (1 - Math.exp(-dt * r)); }
  if (!u.ground || u.vy > 0) { if (!(m && m.float)) u.vy -= G * dt * (u.launched ? .82 : 1); u.y += u.vy * dt; }
  u.x += u.vx * dt; u.z += u.vz * dt;

  const hurtNow = !drive && (u.stun > 0 || u.launched || u.last && u.vx * u.vx + u.vz * u.vz > 30), C = s.combo[1 - u.team];
  const hit = glass(u, u.r, a?.id === 'spin' ? 1 : .3);
  if (a?.id === 'spin' && hit > 1) { u.yaw = Math.atan2(u.vx, u.vz); emit(s, 'clack', { x: u.x, y: .4, z: u.z }); a.again = true; }
  else if (hit > 5 && hurtNow && !C.wall) {
    C.wall = true; s.stats.splats++; emit(s, 'splat', { u: u.id, x: u.x + u.nx * u.r, y: u.y + .7, z: u.z + u.nz * u.r, nx: u.nx, nz: u.nz, power: hit });
    u.yaw = Math.atan2(-u.nx, -u.nz); u.launched = false; u.down = 0; u.stuck = .42; u.stun = 1.05; u.react = 'mid'; damage(s, v, u, 6 * (s.power[1 - u.team]));
  }
  if (u.y < 1.3) for (let i = 0; i < ARENA.bumpers.length; i++) {
    const p = ARENA.bumpers[i], dx = u.x - p.x, dz = u.z - p.z, d = Math.hypot(dx, dz) || .01, need = p.r + u.r * .85; if (d >= need) continue;
    const nx = dx / d, nz = dz / d, w = -(u.vx * nx + u.vz * nz); u.x = p.x + nx * need; u.z = p.z + nz * need; if (w <= 0) continue;
    if (a?.id === 'spin') { u.vx += nx * w * 2; u.vz += nz * w * 2; u.yaw = Math.atan2(u.vx, u.vz); a.again = true; emit(s, 'bump', { i, u: u.id, x: p.x, z: p.z }); }
    else if (w > 4.5 && hurtNow && !C.wall) { C.wall = true; emit(s, 'bump', { i, u: u.id, x: p.x, z: p.z }); damage(s, v, u, 6); if (!u.alive) continue; u.vx = nx * 7; u.vz = nz * 7; u.vy = 7.5; u.ground = false; u.launched = true; u.stun = 0; u.down = .8; }
    else { u.vx += nx * w; u.vz += nz * w; }
  }
  if (u.y < ARENA.fence) {
    const f = fence(u, u.r * .8); if (f > 7 && u.launched && u.alive && !u.last && !C.wall) { C.wall = true; s.stats.falls++; u.z = 7.6; u.x = clamp(u.x, -1.2, 1.2); u.vx = u.vz = 0; u.vy = -1; u.fallen = 1.1; u.launched = false; u.down = 0; u.ground = false; emit(s, 'prize', { u: u.id }); return; }
  } else if (inChute(u.x, u.z) && u.y < 1.2 && !u.entering) { u.z = ARENA.chute.z0 - u.r; }

  if (u.y <= 0) {
    if (!u.ground) {
      const w = -u.vy; emit(s, 'land', { u: u.id, x: u.x, z: u.z, power: w });
      if (u.entering) land(s, u);
      if (u.launched && w > 6 && !u.bounced) { u.vy = w * .3; u.bounced = true; u.y = .001; }
      else { u.vy = 0; u.y = 0; u.ground = true; u.bounced = false; if (u.launched) { u.launched = false; u.juggle = 0; u.vx *= .5; u.vz *= .5; } }
    } else { u.y = 0; u.vy = 0; }
  } else u.ground = false;
}

// the usual strike: wind up, step in, connect, and run on into the next one if a button waits
function swing(s, u, a, v, m) {
  if (a.t < a.wind) { const d = dist(u, v), want = Math.min(m.step ?? 4, Math.max(0, (d - (m.reach + u.def.reach) * .74) / Math.max(.05, a.wind - a.t + .03))); u.vx = fx(u) * want; u.vz = fz(u) * want; if (m.hop && passed(a, a.wind * .35)) { u.vy = m.hop; u.ground = false; } }
  else if (m.hop && !u.ground) { const k = m.step * .7; u.vx = fx(u) * k; u.vz = fz(u) * k; }
  if (passed(a, a.wind)) emit(s, 'swing', { u: u.id, id: a.id, heavy: m.dmg > 9 });
  if (!a.hit && a.t >= a.wind && a.t < a.wind + m.live && inReach(u, v, m)) { a.res = strike(s, u, v, m); if (a.res) { a.hit = true; if (u.act !== a) return; } }
  // strings: the next button, or a special, takes over
  if (a.t > a.wind + m.live + .02 && a.t < a.dur) {
    const b = u.buf; if (b.s > 0 && a.res === 'hit' && s.phase === 'fight') { b.s = 0; const id = pick(s, u, 's'); if (s.meter[u.team] >= SKILLS[id].cost) { special(s, u, id); return; } emit(s, 'empty', { u: u.id }); }
    for (const k in m.chain) if (b[k] > 0) { b[k] = 0; start(s, u, m.chain[k]); return; }
  }
}

// ---- changing places ----
export const canTag = (s, t, i) => { const v = s.units[i], u = active(s, t); return s.phase === 'fight' && v && v.team === t && v.alive && v.away && s.tagT[t] <= 0 && u.alive && (can(u) || u.guard); };
export function tag(s, t, i) {
  if (!canTag(s, t, i)) return false; const u = active(s, t), v = s.units[i];
  u.guard = false; u.leaving = .5; u.vy = 9; u.ground = false; u.vx = u.vz = 0; s.on[t] = i; s.tagT[t] = TAG; s.stats.tags++; if (s.control === u.id) s.control = i;
  v.mx = u.mx; v.mz = u.mz; enter(s, v, u.x, u.z); emit(s, 'tag', { u: i, from: u.id, team: t }); return true;
}
function enter(s, v, x, z) { Object.assign(v, { away: false, entering: true, x, z, y: 6.5, vx: 0, vz: 0, vy: -7, ground: false, act: null, stun: 0, down: 0, rise: 0, dizzy: 0, launched: false, juggle: 0, stuck: 0, bstun: 0, inv: 0, guard: false, heldBy: -1, hold: -1 }); const f = foe(s, v); if (f) v.yaw = face(v, f); }
const DROP = { dmg: 6, h: 'mid', push: 5, up: 4.5, kd: .6, guard: 10 };
function land(s, u) { u.entering = false; u.inv = .1; const v = foe(s, u); emit(s, 'slam', { x: u.x, z: u.z, r: 1.6, u: u.id }); if (v && s.phase === 'fight' && dist(u, v) < 1.9 && v.ground) strike(s, u, v, DROP); }

function fatal(s, u) { const v = foe(s, u); if (s.phase !== 'finish' || dist(u, v) > 8) return; s.phase = 'fatal'; s.phaseT = 0; s.stats.fatals++; v.dizzy = 0; v.stun = 0; v.vx = v.vz = 0; v.y = 0; v.ground = true; start(s, u, 'fatal', { x: v.x, z: v.z }); emit(s, 'fatal', { u: u.id, v: v.id, name: u.def.fatal }); }

function bodies(s) {
  const a = active(s, 0), b = active(s, 1); if (a.away || b.away || a.entering || b.entering || a.heldBy !== -1 || b.heldBy !== -1 || a.fallen || b.fallen || !a.alive || !b.alive || Math.abs(a.y - b.y) > 1 || a.act && MOVES[a.act.id].pass || b.act && MOVES[b.act.id].pass) return;
  const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || .01, need = (a.r + b.r) * (a.down > 0 || b.down > 0 ? .8 : .96); if (d >= need) return;
  const push = (need - d) * .8, wa = b.mass / (a.mass + b.mass), nx = dx / d, nz = dz / d; a.x -= nx * push * wa; a.z -= nz * push * wa; b.x += nx * push * (1 - wa); b.z += nz * push * (1 - wa);
}
export function shoot(s, u, o) { const b = s.balls.find(q => !q.live) || s.balls[0]; Object.assign(b, { live: true, by: u.id, t: 0, x: u.x + fx(u) * .8, y: u.y + .95, z: u.z + fz(u) * .8, vx: fx(u) * o.sp, vy: 0, vz: fz(u) * o.sp, m: o, from: u.act?.id, spent: false }); return b; }
function stepBalls(s) {
  for (const b of s.balls) { if (!b.live) continue; b.t += DT; if (b.spent) b.vy -= G * DT; b.x += b.vx * DT; b.y += b.vy * DT; b.z += b.vz * DT;
    if (b.y < b.r) { b.y = b.r; b.vy = Math.abs(b.vy) * .55; b.vx *= .93; b.vz *= .93; } if (glass(b, b.r, .5) > 2) { b.spent = true; emit(s, 'clack', { x: b.x, y: b.y, z: b.z }); }
    if (!b.spent) { const u = s.units[b.by], v = foe(s, u); if (Math.hypot(b.x - v.x, b.z - v.z) < v.r + b.r && Math.abs(b.y - v.y - .7) < 1) { if (b.m.show) { b.spent = true; b.m.show(s, u, v); } else { const r = strike(s, u, v, b.m, b.from); if (r) b.spent = true; } if (b.spent) { b.vx *= -.3; b.vz *= -.3; b.vy = 5; } } }
    if (b.t > 2.2) { b.live = false; b.y = -9; emit(s, 'pop', { x: b.x, y: .4, z: b.z }); } }
}
function stepFluff(s) {
  const F = s.fluff, dt = DT; for (let i = F.length - 1; i >= 0; i--) { const f = F[i]; f.t += dt; f.vy -= 14 * dt; f.vx *= .985; f.vz *= .985; f.vy *= .985; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; glass(f, .3, .2);
    if (inChute(f.x, f.z)) { if (f.y < -4) F.splice(i, 1); continue; } if (f.y < .24) { f.y = .24; f.vy = Math.abs(f.vy) > 1.5 ? -f.vy * .3 : 0; f.vx *= .9; f.vz *= .9; } if (f.t > 9) F.splice(i, 1); }
}
// the claw clears the mat: it picks up whoever is out of stuffing
function stepClaw(s) {
  const c = s.claw, dt = DT; c.t += dt; const v = s.fell != null ? s.units[s.fell] : null;
  if (c.mode === 'idle') { if (v && !v.away && c.t > .5) { c.mode = 'seek'; c.t = 0; } else c.y += (CLAW_TOP - c.y) * dt * 3; }
  else if (c.mode === 'seek') { const k = Math.min(1, dt * 9); c.x += (v.x - c.x) * k; c.z += (v.z - c.z) * k; if (c.t > .4) c.y += (1.35 - c.y) * Math.min(1, dt * 11); if (c.t > .85) { c.mode = 'lift'; c.t = 0; c.held = v.id; emit(s, 'clawHit', { u: v.id, x: c.x, z: c.z }); } }
  else if (c.mode === 'lift') { c.y += 9 * dt * Math.min(1, c.t * 3); v.x = c.x; v.z = c.z; v.y = c.y - 1.35; v.ground = false; if (c.y > 9.5) { v.away = true; v.y = 0; c.held = -1; s.fell = null; c.mode = 'idle'; c.t = 0; c.y = CLAW_TOP + 3; } }
}

function mind(s, u) { if (u.last) u.mx = u.mz = 0; else if (u.id !== s.control && u.alive) think(s, u); }
export function step(s) {
  s.t += DT; s.phaseT += DT; const a = active(s, 0), b = active(s, 1);
  if (s.phase === 'ready') { if (s.phaseT > 2.4) { s.phase = 'fight'; s.phaseT = 0; emit(s, 'fight', {}); } }
  else if (s.phase === 'fight') {
    s.time += DT; if (s.time > LATE && !s.late) { s.late = true; emit(s, 'late', {}); }
    for (let t = 0; t < 2; t++) { s.tagT[t] = Math.max(0, s.tagT[t] - DT); if (s.next[t] > 0 && (s.next[t] -= DT) <= 0) { const u = active(s, t), n = s.units.find(o => o.team === t && o.alive && o.id > u.id) || s.units.find(o => o.team === t && o.alive); s.on[t] = n.id; if (s.control === u.id) s.control = n.id; const w = foe(s, n), k = w.x > 0 ? -1 : 1; enter(s, n, clamp(w.x + k * 4, -8, 8), clamp(w.z, -4, 3)); emit(s, 'next', { u: n.id, team: t }); } }
  } else if (s.phase === 'finish') { if (s.phaseT > 6) fall(s); }
  else if (s.phase === 'over' && s.phaseT > 2.8) { s.phase = 'done'; s.phaseT = 0; emit(s, 'done', { team: s.winner }); }
  if (s.phase === 'fight' || s.phase === 'finish') { mind(s, a); mind(s, b); }
  for (const u of s.units) if (s.fell !== u.id || s.claw.held !== u.id) stepUnit(s, u);
  bodies(s); stepBalls(s); stepFluff(s); stepClaw(s);
  for (let t = 0; t < 2; t++) { const C = s.combo[t], v = active(s, 1 - t); if (v.stun > 0 || v.launched || v.dizzy > 0 || v.heldBy !== -1 || v.stuck > 0) C.t = Math.max(C.t, .25); else if (C.n) C.t = Math.min(C.t, .25); if (C.t > 0 && (C.t -= DT) <= 0) { if (C.n > 1) emit(s, 'combo', { team: t, n: C.n, dmg: C.dmg }); C.n = 0; C.dmg = 0; C.wall = false; } }
}
export function fall(s) { const v = active(s, 1 - s.winner); s.phase = 'over'; s.phaseT = 0; v.last = false; v.dizzy = 0; out(s, v); s.fell = null; emit(s, 'ko', { u: v.id, by: s.on[s.winner], x: v.x, y: v.y, z: v.z, last: true }); emit(s, 'match', { team: s.winner }); }

