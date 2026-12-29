// The fight itself. No drawing, no clock, no DOM: step(s) moves it by 1/60 s.
import { TOYS, SKILLS } from './toys.js';
import { ACTS } from './skills.js';
import { think } from './ai.js';

export const DT = 1 / 60;
export const G = 24;
// Rounded rectangle of glass. The prize chute is a hole behind a low fence, midway along the +z side;
// the coin slot is opposite. Bumpers throw back whatever is thrown at them.
export const ARENA = { x: 12.6, z: 8.8, corner: 3.6, chute: { z0: 6.4, z1: 8.8, hx: 1.9 }, fence: .8,
  slot: { x: 0, z: -8, r: 1.5 }, bumpers: [[-5, -3.6], [5, -3.6], [-6.6, 2.6], [6.6, 2.6]].map(([x, z]) => ({ x, z, r: .95 })) };
ARENA.obstacles = [...ARENA.bumpers, { x: 0, z: 7.6, r: 2.1 }]; // what the computer players walk round
export const CHUTE = { x: 0, z: 7.5 };
export const COIN_R = .5;
export const CLAW_TOP = 6.4;
export const OVERTIME = 90;
const TOUGH = 1.3;
export const LOOSE = 14, BALLS = 20;

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function createMatch({ teams, seed = 1, skill = [1, 1], power = [1, 1], wins = 2 }) {
  const s = { rand: rng(seed), t: 0, phase: 'ready', phaseT: 0, round: 1, score: [0, 0], need: wins, winner: -1,
    skill, power, units: [], balls: [], fluff: [], events: [], control: -1, stats: { prizes: 0, clawed: 0, escapes: 0, coins: 0, dizzy: 0, lifts: 0, bumps: 0 } };
  teams.forEach((team, t) => team.forEach((kind, i) => s.units.push(newUnit(s, kind, t, i))));
  resetRound(s);
  return s;
}

function newUnit(s, kind, team, slot) {
  const def = TOYS[kind];
  return { id: team * 3 + slot, kind, def, team, slot, r: def.r, mass: def.mass, max: Math.round(def.hp * TOUGH),
    done: { dmg: 0, ko: 0, heal: 0 }, ai: { t: 0, wait: 0, target: -1 } };
}

export function resetRound(s) {
  s.phase = 'ready'; s.phaseT = 0; s.time = 0; s.fluff.length = 0; s.loser = -1; s.lastKo = -1;
  for (const u of s.units) {
    const side = u.team ? 1 : -1;
    Object.assign(u, { hp: u.max, x: side * (7.6 + (u.slot === 1 ? -.9 : 0)), y: 0, z: [-3.6, 0, 3.6][u.slot], vx: 0, vy: 0, vz: 0,
      yaw: -side * Math.PI / 2, alive: true, fallen: false, act: null, stun: 0, down: 0, invuln: 0, brace: 0, fury: 0, dr: 0, leak: 0,
      cdA: 2.5, cdB: 4.5, cdDodge: 0, combo: 0, comboT: 0, heldBy: -1, hold: -1, thrown: null, wiggle: 0, ground: true, wob: 0, wobT: 0, dizzy: 0, firm: 0, coin: false, aimYaw: null,
      mx: 0, mz: 0, buf: { atk: 0, a: 0, b: 0, dodge: 0 } });
    u.lastHit = null; u.stuck = 0; u.bounced = false; u.ai.t = 0; u.cool = 0; u.ai.wait = s.rand() * .4;
  }
  s.balls = [];
  for (let i = 0; i < LOOSE; i++) {
    const a = i / LOOSE * Math.PI * 2 + s.rand() * .3;
    s.balls.push({ id: i, r: .42, x: Math.cos(a) * 10.2, y: .42, z: clamp(Math.sin(a) * 7.2, -7.2, 4.6), vx: 0, vy: 0, vz: 0, hot: 0, by: -1, hue: i % 5, live: true, ttl: 0 });
  }
  for (let i = LOOSE; i < BALLS; i++) s.balls.push({ id: i, r: .42, x: 0, y: -9, z: 0, vx: 0, vy: 0, vz: 0, hot: 0, by: -1, hue: i % 5, live: false, ttl: 0 });
  s.claw = { mode: 'idle', t: 0, wait: 0, x: 0, y: CLAW_TOP, z: -2, tx: 0, tz: 0, held: -1, team: -1 };
  s.coin = { mode: 'wait', t: 0, wait: 6, x: 0, y: -9, z: 0, vx: 0, vy: 0, vz: 0, by: -1, last: -1 };
  s.clawIn = { x: 0, z: 0, drop: false }; s.aiIn = { x: 0, z: 0, drop: false };
  s.tilt = { mode: 'idle', t: 0, wait: 34, dx: 0, dz: 0, k: 0 };
}

export const press = (u, key) => { u.buf[key] = .22; };
export const emit = (s, type, o) => { s.events.push({ type, ...o }); };
export const foes = (s, u) => s.units.filter(v => v.team !== u.team && v.alive);
export const able = u => u.alive && !u.act && u.stun <= 0 && u.down <= 0 && u.dizzy <= 0 && u.heldBy === -1;
// What the main button does right now.
export function mainAction(s, u) {
  if (s.claw.mode === 'play' && s.claw.team === u.team && s.control === u.id) return 'drop';
  if (u.act?.id === 'carry') return 'throw';
  if (u.coin) return 'pass';
  return liftable(s, u) ? 'lift' : 'hit';
}
export function liftable(s, u) {
  let best = null, bd = 1;
  for (const v of s.units) if (v.team !== u.team && v.alive && v.dizzy > .15 && v.heldBy === -1 && v.y < .6) { const d = dist(u, v) - u.r - v.r; if (d < bd) { bd = d; best = v; } }
  return best;
}

// Nearest enemy, preferring the one the stick (or the nose) points at.
export function aim(s, u, range, wide = 1.2) {
  let best = null, score = 1e9;
  const moving = Math.hypot(u.mx, u.mz) > .3, face = moving ? Math.atan2(u.mx, u.mz) : u.yaw;
  for (const v of s.units) {
    if (v.team === u.team || !v.alive || v.heldBy !== -1 && v.heldBy !== 'claw' || v.y > 3) continue;
    const d = dist(u, v) - v.r; if (d > range) continue;
    const off = Math.abs(wrap(Math.atan2(v.x - u.x, v.z - u.z) - face));
    const c = d + off * wide + (v.down > 0 ? 1.2 : 0);
    if (c < score) { score = c; best = v; }
  }
  return best;
}
export function face(u, v) { u.yaw = Math.atan2(v.x - u.x, v.z - u.z); }
export function faceStick(u) { if (Math.hypot(u.mx, u.mz) > .3) u.yaw = Math.atan2(u.mx, u.mz); }
export const fx = u => Math.sin(u.yaw), fz = u => Math.cos(u.yaw);

export function release(s, u) {
  if (u.hold === -1) return null;
  const v = s.units[u.hold]; u.hold = -1; v.heldBy = -1; v.y = Math.max(v.y, .05);
  return v;
}
export function endAct(s, u) {
  const a = u.act; if (!a) return;
  u.act = null; release(s, u); u.brace = 0;
  if (ACTS[a.id].end) ACTS[a.id].end(s, u, a);
}
export function startAct(s, u, id, extra) {
  endAct(s, u);
  u.act = { id, t: 0, p: 0, dur: ACTS[id].dur / (ACTS[id].paced ? u.def.pace : 1), hits: new Map(), ...extra };
  ACTS[id].start?.(s, u, u.act);
  if (u.aimYaw !== null) { if (id === u.def.a || id === u.def.b) { u.yaw = u.aimYaw; u.act.manual = true; if (u.act.d != null && u.aimD != null) u.act.d = u.aimD; } u.aimYaw = null; }
  emit(s, 'act', { id, u: u.id });
}
export const passed = (a, t) => a.t >= t && a.p < t;

// Land a hit. o: dmg, kb (speed), up (speed), stun (s), dx, dz (direction), heavy
export function hurt(s, by, v, o) {
  if (!v.alive || s.phase === 'ready') return false;
  if (v.invuln > 0) {
    // rolled right through it: the attacker loses their balance
    if (by && v.act?.id === 'dodge' && !v.act.slip) { v.act.slip = true; wobble(s, by, 38); v.cdDodge = Math.min(v.cdDodge, .3); emit(s, 'dodged', { u: v.id, by: by.id, x: v.x, y: v.y + 1.6, z: v.z }); }
    return false;
  }
  let { dmg, kb = 0, up = 0, stun = 0, dx = 0, dz = 0 } = o;
  const n = Math.hypot(dx, dz) || 1; dx /= n; dz /= n;
  if (by) dmg *= by.def.power * (by.fury > 0 ? 1.25 : 1) * s.power[by.team];
  if (v.brace > 0 && !o.glass) {
    dmg *= .15;
    emit(s, 'block', { x: v.x, y: v.y + .7, z: v.z, u: v.id });
    if (by && o.melee) {
      by.vx = -dx * 8; by.vz = -dz * 8; endAct(s, by); by.stun = Math.max(by.stun, .55);
      damage(s, v, by, 7);
      emit(s, 'hit', { x: by.x, y: by.y + .7, z: by.z, power: 1, u: by.id, by: v.id, dx: -dx, dz: -dz });
    }
    damage(s, by, v, dmg); return true;
  }
  const armor = v.act && ACTS[v.act.id].armor && !o.pierce;
  if (armor) { dmg *= .7; kb *= .15; up = 0; stun = 0; }
  if (v.heldBy !== -1) { kb = 0; up = 0; stun = 0; }
  stun /= 1 + v.dr;
  if (stun > 0) v.dr = Math.min(2, v.dr + stun * 1.1);
  if (stun > 0 || up > 3) endAct(s, v);
  const m = Math.sqrt(v.mass);
  if (kb) { v.vx = dx * kb / m; v.vz = dz * kb / m; }
  if (up) { v.vy = Math.max(v.vy, up / m); v.ground = false; if (up > 3) v.down = .55; }
  v.stun = Math.max(v.stun, stun); if (by) v.lastHit = { id: by.id, t: s.t };
  emit(s, 'hit', { x: v.x - dx * v.r * .7, y: v.y + .75, z: v.z - dz * v.r * .7, power: o.heavy ? 2 : dmg > 6 ? 1 : 0, u: v.id, by: by ? by.id : -1, dx, dz, up });
  if (v.coin && (stun > .1 || up || kb > 5)) dropCoin(s, v);
  damage(s, by, v, dmg); wobble(s, v, dmg * WOBBLE / Math.pow(v.mass, .35));
  return true;
}
const WOBBLE = 1.55;
// Hits shake a toy's balance. At 100 it is dizzy: it cannot act, and anyone can pick it up.
export function wobble(s, v, n) {
  if (!v.alive || v.dizzy > 0 || v.firm > 0 || v.heldBy !== -1 || v.brace > 0 || v.fury > 0) return;
  v.wob += n; v.wobT = 1.6;
  if (v.wob >= 100) { v.wob = 0; endAct(s, v); if (v.coin) dropCoin(s, v); v.dizzy = 3; s.stats.dizzy++; emit(s, 'dizzy', { u: v.id, x: v.x, y: v.y + 1.6, z: v.z }); }
}
export function damage(s, by, v, dmg) {
  if (!v.alive) return;
  dmg = Math.min(dmg, v.hp); v.hp -= dmg; v.leak += dmg;
  if (by && by.team !== v.team) by.done.dmg += dmg;
  while (v.leak >= 16) { v.leak -= 16; puff(s, v); }
  if (v.hp <= .01) knockOut(s, by, v, false);
}
function puff(s, v, n = 1) {
  while (n--) {
    if (s.fluff.length > 40) s.fluff.shift();
    const a = s.rand() * 6.283, k = 1.5 + s.rand() * 2.5;
    s.fluff.push({ x: v.x, y: v.y + .8, z: v.z, vx: Math.sin(a) * k, vy: 4 + s.rand() * 3, vz: Math.cos(a) * k, t: 0, spin: s.rand() * 6 });
  }
}
function knockOut(s, by, v, prize) {
  if (v.coin) dropCoin(s, v);
  endAct(s, v); v.alive = false; v.dizzy = 0; v.wob = 0; v.hp = 0; v.stun = 0; v.brace = 0; v.fury = 0;
  if (v.heldBy !== -1 && v.heldBy !== 'claw') { s.units[v.heldBy].hold = -1; v.heldBy = -1; }
  if (by) by.done.ko++;
  s.lastKo = v.id;
  if (!prize) puff(s, v, 3);
  emit(s, prize ? 'prize' : 'ko', { u: v.id, by: by ? by.id : -1, x: v.x, y: v.y, z: v.z });
}
export function heal(s, by, v, n) {
  const g = Math.min(n, v.max - v.hp); if (g <= 0) return 0;
  v.hp += g; if (by) by.done.heal += g;
  emit(s, 'heal', { u: v.id, n: g, x: v.x, y: v.y + .8, z: v.z }); return g;
}

const inChute = (x, z, pad = 0) => Math.abs(x) < ARENA.chute.hx + pad && z > ARENA.chute.z0 - pad;

// Keep a round thing inside the glass. Returns the speed it met the glass with.
function glass(o, r, bounce) {
  const hx = ARENA.x - ARENA.corner, hz = ARENA.z - ARENA.corner, R = ARENA.corner - r;
  const cx = clamp(o.x, -hx, hx), cz = clamp(o.z, -hz, hz), dx = o.x - cx, dz = o.z - cz, d = Math.hypot(dx, dz);
  if (d <= R) return 0;
  const nx = dx / d, nz = dz / d; o.x = cx + nx * R; o.z = cz + nz * R; o.nx = nx; o.nz = nz;
  const v = o.vx * nx + o.vz * nz;
  if (v > 0) { o.vx -= nx * v * (1 + bounce); o.vz -= nz * v * (1 + bounce); }
  return Math.max(0, v);
}
// The low fence round the chute: a box nothing on the floor can enter. Returns impact speed.
function fence(o, r) {
  const c = ARENA.chute, px = c.hx + r - Math.abs(o.x), pz = o.z + r - c.z0;
  if (px <= 0 || pz <= 0) return 0;
  let v;
  if (px < pz) { const sx = Math.sign(o.x) || 1; o.x = sx * (c.hx + r); v = -o.vx * sx; if (v > 0) o.vx += sx * v * 1.3; }
  else { o.z = c.z0 - r; v = o.vz; if (v > 0) o.vz -= v * 1.3; }
  return Math.max(0, v);
}

function stepUnit(s, u) {
  const dt = DT, b = u.buf;
  for (const k in b) if (b[k] > 0) b[k] -= dt;
  u.cdA = Math.max(0, u.cdA - dt); u.cdB = Math.max(0, u.cdB - dt); u.cdDodge = Math.max(0, u.cdDodge - dt);
  u.invuln = Math.max(0, u.invuln - dt); u.fury = Math.max(0, u.fury - dt); u.dr = Math.max(0, u.dr - dt * .3);
  u.firm = Math.max(0, u.firm - dt); if (u.dizzy > 0 && u.heldBy === -1 && (u.dizzy -= dt) <= 0) { u.dizzy = 0; u.firm = 4; }
  if (u.wobT > 0) u.wobT -= dt; else u.wob = Math.max(0, u.wob - 14 * dt);
  if (u.comboT > 0 && (u.comboT -= dt) <= 0) u.combo = 0;
  if (u.fallen) { u.vy -= G * dt; u.y = Math.max(-8, u.y + u.vy * dt); u.x += u.vx * dt; u.z += u.vz * dt; return; }
  if (u.heldBy !== -1) {
    if (u.heldBy === 'claw') for (const k of ['atk', 'a', 'b', 'dodge']) if (b[k] > .2) { b[k] = 0; u.wiggle += .062; emit(s, 'wiggle', { u: u.id }); }
    // the octopus can flip itself out of any grip
    if (u.alive && u.kind === 'octopus' && b.b > 0 && u.cdB <= 0 && u.heldBy !== 'claw') { const h = s.units[u.heldBy]; endAct(s, h); u.cdB = SKILLS.flip.cd; startAct(s, u, 'flip'); }
    return;
  }
  if (u.stun > 0) u.stun -= dt;
  if (u.alive && s.phase === 'fight') {
    if (u.kind === 'octopus' && b.b > 0 && u.cdB <= 0 && u.act?.id !== 'flip' && (u.stun > 0 || u.down > 0 || u.dizzy > 0)) { u.stun = 0; u.down = 0; u.dizzy = 0; if (u.coin) dropCoin(s, u); b.b = 0; u.cdB = SKILLS.flip.cd; startAct(s, u, 'flip'); }
    else if (able(u) && u.ground) {
      if (b.dodge > 0 && u.cdDodge <= 0) { b.dodge = 0; u.cdDodge = 1.7; startAct(s, u, 'dodge'); }
      else if (u.coin) { if (b.atk > 0) { b.atk = 0; throwCoin(s, u); } }
      else if (b.a > 0 && u.cdA <= 0) { b.a = 0; if (ACTS[u.def.a].can?.(s, u) !== false) { u.cdA = SKILLS[u.def.a].cd; startAct(s, u, u.def.a); } }
      else if (b.b > 0 && u.cdB <= 0) { b.b = 0; if (ACTS[u.def.b].can?.(s, u) !== false) { u.cdB = SKILLS[u.def.b].cd; startAct(s, u, u.def.b); } }
      else if (b.atk > .12 && liftable(s, u)) { b.atk = 0; startAct(s, u, 'carry', { v: liftable(s, u).id }); }
      else if (b.atk > 0) { b.atk = 0; const n = u.combo; u.combo = (n + 1) % 3; u.comboT = 1.1; startAct(s, u, ['jab1', 'jab2', 'heavy'][n]); }
    } else if (u.act && b.dodge > 0 && u.cdDodge <= 0 && ACTS[u.act.id].cancel && u.ground) { b.dodge = 0; u.cdDodge = 1.7; startAct(s, u, 'dodge'); }
  }
  let act = u.act, drive = 0;
  if (act) {
    act.p = act.t; act.t += dt * (act.t < (ACTS[act.id].wind ?? 0) ? .62 : 1); // wind-ups run slow, so they can be read
    ACTS[act.id].tick?.(s, u, act);
    if (u.act === act && act.t >= act.dur) endAct(s, u);
    act = u.act;
  }
  // walking
  if (u.ground) {
    const steer = act ? ACTS[act.id].move ?? 0 : 1;
    if (u.alive && u.stun <= 0 && u.down <= 0 && u.dizzy <= 0 && s.phase !== 'ready' && steer > 0) {
      const top = u.def.speed * 1.12 * steer * (u.coin ? .86 : 1) * (u.fury > 0 ? 1.25 : 1), tx = u.mx * top, tz = u.mz * top, k = 1 - Math.exp(-dt * 11);
      u.vx += (tx - u.vx) * k; u.vz += (tz - u.vz) * k; drive = 1;
      if (Math.hypot(u.mx, u.mz) > .15 && !(act && ACTS[act.id].lock)) u.yaw += wrap(Math.atan2(u.mx, u.mz) - u.yaw) * (1 - Math.exp(-dt * 13));
    } else if (!(act && ACTS[act.id].glide)) { const k = Math.exp(-dt * (u.alive ? 5 : 3.2)); u.vx *= k; u.vz *= k; }
  }
  if (s.tilt.k > 0 && u.ground) { const f = s.tilt.k * (drive ? 27 : 9) * dt; u.vx += s.tilt.dx * f; u.vz += s.tilt.dz * f; }
  if (!u.ground || u.vy > 0) { if (!(act && ACTS[act.id].float)) u.vy -= G * dt; u.y += u.vy * dt; }
  u.x += u.vx * dt; u.z += u.vz * dt;

  // glass
  const pre = Math.hypot(u.vx, u.vz), hit = glass(u, u.r, act?.id === 'spin' ? 1 : .35);
  if (act?.id === 'spin' && hit > 1) { u.yaw = Math.atan2(u.vx, u.vz); emit(s, 'clack', { x: u.x, y: .4, z: u.z }); }
  else if (hit > 6.5 && u.alive && !drive && u.invuln <= 0 && !(act && ACTS[act.id].armor)) {
    emit(s, 'splat', { u: u.id, x: u.x + u.nx * u.r, y: u.y + .7, z: u.z + u.nz * u.r, nx: u.nx, nz: u.nz, power: hit });
    u.stuck = .28; u.yaw = Math.atan2(-u.nx, -u.nz);
    const by = u.thrown ? s.units[u.thrown.by] : null;
    u.thrown = null; hurt(s, by, u, { dmg: 5 + (hit - 6.5) * .7, stun: .5, glass: true });
  } else if (hit > 4) emit(s, 'clack', { x: u.x, y: u.y + .6, z: u.z });
  if (u.stuck > 0) { u.stuck -= dt; u.vx = u.vz = 0; u.vy = Math.max(u.vy, -1); }

  // bumpers
  if (u.y < 1.3) for (let i = 0; i < ARENA.bumpers.length; i++) {
    const p = ARENA.bumpers[i];    const dx = u.x - p.x, dz = u.z - p.z, d = Math.hypot(dx, dz) || .01, need = p.r + u.r * .85; if (d >= need) continue;
    const nx = dx / d, nz = dz / d, v = -(u.vx * nx + u.vz * nz); u.x = p.x + nx * need; u.z = p.z + nz * need; if (v <= 0) continue;
    if (act?.id === 'spin') { u.vx += nx * v * 2; u.vz += nz * v * 2; u.yaw = Math.atan2(u.vx, u.vz); emit(s, 'bump', { i, u: u.id, x: p.x, z: p.z }); }
    else if (v > 5.5 && u.alive && !drive && !(act && ACTS[act.id].glide)) {
      s.stats.bumps++; const by = u.thrown ? s.units[u.thrown.by] : null; emit(s, 'bump', { i, u: u.id, x: p.x, z: p.z }); u.invuln = 0;
      hurt(s, by, u, { dmg: 13, stun: .3, glass: true, heavy: true }); u.vx = nx * 11 - nz * u.vz * .2; u.vz = nz * 11 + nx * u.vx * .1; u.vy = Math.max(u.vy, 4.5); u.ground = false; u.down = .5; if (u.thrown) u.thrown.t = 0;
    } else { u.vx += nx * v; u.vz += nz * v; }
  }
  // chute
  if (inChute(u.x, u.z) && u.y < ARENA.fence) fall(s, u);
  else if (u.y < ARENA.fence && !u.fallen) {
    const f = fence(u, u.r * .8);
    // hit the fence hard enough and you tip over it
    if (f > 9 && u.alive && !drive && !(act && ACTS[act.id].armor)) { u.vy = 7.2; u.ground = false; u.down = .5; u.vx = 0; u.vz = 3.4; if (Math.abs(u.x) > ARENA.chute.hx) { u.vx = -Math.sign(u.x) * 4; u.vz = 0; } emit(s, 'tip', { u: u.id }); }
  }
  // floor
  if (!u.fallen && u.y <= 0) {
    if (!u.ground) {
      const v = -u.vy;
      emit(s, 'land', { u: u.id, x: u.x, z: u.z, power: v });
      if (u.down > 0 && v > 5 && !u.bounced) { u.vy = v * .32; u.bounced = true; u.y = .001; }
      else { u.vy = 0; u.y = 0; u.ground = true; u.bounced = false; u.thrown = null; }
    } else { u.y = 0; u.vy = 0; }
  } else if (u.y > 0) u.ground = false;
  if (u.down > 0 && u.ground) { u.down -= dt; if (u.down <= 0) { u.invuln = Math.max(u.invuln, .45); u.down = 0; } }
  if (u.thrown) {
    u.thrown.t += dt; if (u.thrown.t > 1.4) u.thrown = null;
    else if (pre > 4) for (const v of s.units) if (v !== u && v.alive && v.team === u.team && !u.thrown.hit && v.heldBy === -1 && dist(u, v) < u.r + v.r + .1 && Math.abs(u.y - v.y) < 1.2) {
      u.thrown.hit = true; const by = s.units[u.thrown.by];
      hurt(s, by, v, { dmg: 9, kb: 7, up: 4, stun: .4, dx: u.vx, dz: u.vz, heavy: true }); u.vx *= .3; u.vz *= .3; break;
    }
  }
}
function fall(s, u) {
  if (u.fallen) return;
  const by = u.thrown ? s.units[u.thrown.by] : u.lastHit && s.t - u.lastHit.t < 3 ? s.units[u.lastHit.id] : null;
  u.fallen = true; u.ground = false; u.vx *= .15; u.vz *= .15; u.vy = Math.min(u.vy, -2);
  if (u.alive) { s.stats.prizes++; knockOut(s, by, u, true); }
}

function separate(s) {
  const U = s.units;
  for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) {
    const a = U[i], b = U[j];
    if (a.fallen || b.fallen || a.heldBy !== -1 || b.heldBy !== -1 || !a.alive || !b.alive) continue;
    if (a.act && ACTS[a.act.id].pass || b.act && ACTS[b.act.id].pass) continue;
    if (Math.abs(a.y - b.y) > 1) continue;
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || .01, need = (a.r + b.r) * .92;
    if (d >= need) continue;
    const push = (need - d) * .5, wa = b.mass / (a.mass + b.mass), nx = dx / d, nz = dz / d;
    a.x -= nx * push * wa * 1.6; a.z -= nz * push * wa * 1.6; b.x += nx * push * (1 - wa) * 1.6; b.z += nz * push * (1 - wa) * 1.6;
  }
}

function stepBalls(s) {
  const B = s.balls, dt = DT;
  for (const b of B) {
    if (!b.live) continue;
    if (b.ttl > 0 && (b.ttl -= dt) <= 0) { b.live = false; b.y = -9; emit(s, 'pop', { x: b.x, y: .4, z: b.z }); continue; }
    if (b.hot > 0) b.hot -= dt;
    if (!(b.hot > 0 && b.flat)) b.vy -= G * dt;
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    if (inChute(b.x, b.z) && b.y < ARENA.fence) { if (b.y < -5) { b.x = (s.rand() - .5) * 14; b.z = -3; b.y = 6; b.vx = b.vz = 0; b.vy = 0; } continue; }
    if (b.y <= b.r) { b.y = b.r; if (b.vy < -2) { emit(s, 'tock', { x: b.x, z: b.z, power: -b.vy }); b.vy *= -.5; } else b.vy = 0; const k = Math.exp(-dt * .9); b.vx *= k; b.vz *= k; if (s.tilt.k > 0) { b.vx += s.tilt.dx * s.tilt.k * 11 * dt; b.vz += s.tilt.dz * s.tilt.k * 11 * dt; } }
    const g = glass(b, b.r, .7); if (g > 3) { emit(s, 'clack', { x: b.x, y: b.y, z: b.z }); b.flat = false; }
    if (b.y < ARENA.fence) fence(b, b.r);
    for (let i = 0; i < ARENA.bumpers.length; i++) { const p = ARENA.bumpers[i], dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz) || .01, need = p.r + b.r; if (d < need && b.y < 1.3) { const nx = dx / d, nz = dz / d, v = -(b.vx * nx + b.vz * nz); b.x = p.x + nx * need; b.z = p.z + nz * need; if (v > 0) { const k = v > 1.5 ? v + Math.max(v, 8) : v; b.vx += nx * k; b.vz += nz * k; b.flat = false; if (v > 1.5) emit(s, 'bump', { i, u: -1, x: p.x, z: p.z }); } } }
    for (const u of s.units) {
      if (u.fallen || u.heldBy !== -1) continue;
      const dx = b.x - u.x, dz = b.z - u.z, d = Math.hypot(dx, dz) || .01, need = u.r * .9 + b.r;
      if (d > need || Math.abs(b.y - u.y - .5) > 1.1) continue;
      const nx = dx / d, nz = dz / d, sp = Math.hypot(b.vx, b.vz);
      if (b.hot > 0 && b.by !== -1 && s.units[b.by].team !== u.team && sp > 5 && u.alive) {
        const by = s.units[b.by];
        if (hurt(s, by, u, { dmg: b.dmg, kb: b.dmg * .55, stun: b.dmg > 8 ? .45 : .15, dx: b.vx, dz: b.vz, heavy: b.dmg > 8 })) { b.hot = 0; b.flat = false; b.vx *= -.35; b.vz *= -.35; b.vy = 4; continue; }
      }
      if (b.hot > 0 && b.by === u.id) continue;
      if (!u.alive) continue;
      b.x = u.x + nx * need; b.z = u.z + nz * need;
      const rel = (b.vx - u.vx) * nx + (b.vz - u.vz) * nz;
      if (rel < 0) { b.vx -= nx * rel * 1.5; b.vz -= nz * rel * 1.5; }
    }
  }
  for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
    const a = B[i], b = B[j]; if (!a.live || !b.live) continue;
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d2 = dx * dx + dy * dy + dz * dz, R = a.r + b.r;
    if (d2 >= R * R || d2 === 0) continue;
    const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, nz = dz / d, p = (R - d) / 2;
    a.x -= nx * p; a.y -= ny * p; a.z -= nz * p; b.x += nx * p; b.y += ny * p; b.z += nz * p;
    const v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny + (b.vz - a.vz) * nz;
    if (v < 0) { const k = v * .85; a.vx += nx * k; a.vy += ny * k; a.vz += nz * k; b.vx -= nx * k; b.vy -= ny * k; b.vz -= nz * k; if (v < -3) emit(s, 'clack', { x: a.x, y: a.y, z: a.z }); }
  }
}
// Send balls in front of a swing flying.
export function batBalls(s, u, range, speed) {
  for (const b of s.balls) {
    if (!b.live || b.y > 1.6) continue;
    const dx = b.x - u.x, dz = b.z - u.z, d = Math.hypot(dx, dz);
    if (d > range + b.r || (dx * fx(u) + dz * fz(u)) / (d || 1) < .35) continue;
    const t = aim(s, u, 9), ax = t ? t.x - b.x : fx(u), az = t ? t.z - b.z : fz(u), n = Math.hypot(ax, az) || 1;
    b.vx = ax / n * speed; b.vz = az / n * speed; b.vy = 2.5; b.hot = 1; b.by = u.id; b.dmg = 5; b.flat = false;
    emit(s, 'clack', { x: b.x, y: b.y, z: b.z });
  }
}

function stepFluff(s) {
  const dt = DT, F = s.fluff;
  for (let i = F.length - 1; i >= 0; i--) {
    const f = F[i]; f.t += dt;
    f.vy -= 14 * dt; f.vx *= .985; f.vz *= .985; f.vy *= .985;
    f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt;
    glass(f, .3, .2);
    if (inChute(f.x, f.z)) { if (f.y < -4) F.splice(i, 1); continue; }
    if (f.y < .24) { f.y = .24; f.vy = Math.abs(f.vy) > 1.5 ? -f.vy * .3 : 0; f.vx *= .9; f.vz *= .9; }
    if (f.t > 11) { F.splice(i, 1); continue; }
    if (f.t < .7) continue;
    for (const u of s.units) if (u.alive && u.heldBy === -1 && u.down <= 0 && u.hp < u.max - 1 && Math.hypot(u.x - f.x, u.z - f.z) < u.r + .4 && Math.abs(u.y - f.y) < 1.4) {
      heal(s, null, u, 7); F.splice(i, 1); break;
    }
  }
}

const go = (c, m) => { c.mode = m; c.t = 0; };
const toward = (c, x, z, sp) => { const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz), k = Math.min(1, sp * DT / (d || 1)); c.x += dx * k; c.z += dz * k; return d; };
function stepClaw(s) {
  const c = s.claw, dt = DT, late = s.time > OVERTIME; c.t += dt;
  if (c.mode === 'play') {
    // a coin buys this: the team steers and picks the moment
    let I = s.clawIn; if (!(c.team === 0 && s.control >= 0)) I = aiClaw(s, c);
    c.vx = (c.vx ?? 0) + (I.x * 9.5 - (c.vx ?? 0)) * Math.min(1, dt * 7); c.vz = (c.vz ?? 0) + (I.z * 9.5 - (c.vz ?? 0)) * Math.min(1, dt * 7);
    c.x = clamp(c.x + c.vx * dt, -11.3, 11.3); c.z = clamp(c.z + c.vz * dt, -7.6, 5.2);
    c.y += (4.1 - c.y) * Math.min(1, dt * 4);
    if (I.drop && c.t > .5 || c.t > PLAY) { I.drop = false; go(c, 'lock'); c.t = .5; emit(s, 'clawLock', { x: c.x, z: c.z }); }
    if (s.phase !== 'fight') { c.team = -1; go(c, 'rest'); }
  } else if (c.mode === 'idle') {
    c.wait -= dt;
    if (late && c.wait <= 0 && s.phase === 'fight') { const L = s.units.filter(u => u.alive); c.prey = L[Math.floor(s.rand() * L.length)].id; go(c, 'seek'); emit(s, 'clawStart', { u: c.prey }); }
  } else if (c.mode === 'seek') {
    const p = s.units[c.prey]; if (p.alive && p.heldBy === -1) { c.tx = clamp(p.x, -11.3, 11.3); c.tz = clamp(p.z, -7.6, 5.2); }
    toward(c, c.tx, c.tz, 6.5);
    if (c.t > (late ? 1.6 : 2.4)) { go(c, 'lock'); emit(s, 'clawLock', { x: c.x, z: c.z }); }
  } else if (c.mode === 'lock') { if (c.t > (late ? .55 : .8)) { go(c, 'drop'); emit(s, 'clawDrop', {}); } }
  else if (c.mode === 'drop') {
    c.y = Math.max(1.35, Math.min(c.y, CLAW_TOP - 34 * c.t * c.t));
    if (c.y <= 1.35) {
      let best = null, bd = 1.45;
      for (const u of s.units) if (u.alive && u.team !== c.team && u.heldBy === -1 && u.invuln <= 0 && u.y < 2.2) { const d = Math.hypot(u.x - c.x, u.z - c.z); if (d < bd) { bd = d; best = u; } }
      emit(s, 'clawHit', { x: c.x, z: c.z, u: best ? best.id : -1 });
      for (const u of s.units) if (u !== best && u.alive && u.team !== c.team) { const d = Math.hypot(u.x - c.x, u.z - c.z); if (d < 1.7) hurt(s, null, u, { dmg: 6, kb: 6, up: 3.5, stun: .3, dx: u.x - c.x, dz: u.z - c.z }); }
      if (best) { endAct(s, best); best.heldBy = 'claw'; best.wiggle = 0; best.stun = 0; best.dizzy = 0; if (best.coin) dropCoin(s, best); if (best.hold !== -1) release(s, best); best.down = 0; best.brace = 0; best.thrown = null; c.held = best.id; s.stats.clawed++; }
      go(c, 'grab');
    }
  } else if (c.mode === 'grab') { if (c.t > .35) go(c, 'lift'); }
  else if (c.mode === 'lift') { c.y = Math.min(CLAW_TOP - 1.3, 1.35 + c.t * 3.6); if (c.y >= CLAW_TOP - 1.3) go(c, c.held === -1 ? 'rest' : 'carry'); }
  else if (c.mode === 'carry') { if (toward(c, CHUTE.x, CHUTE.z, 6.2) < .1) go(c, 'open'); }
  else if (c.mode === 'open') { if (c.t > .3 && c.held !== -1) dropPrey(s, false); if (c.t > .8) go(c, 'rest'); }
  else if (c.mode === 'rest') { c.y = Math.min(CLAW_TOP, c.y + 3 * dt); if (c.t > .8) { c.wait = late ? 2.5 : 1; c.team = -1; c.vx = c.vz = 0; go(c, 'idle'); } }
  if (c.held !== -1) {
    const u = s.units[c.held];
    u.x = c.x; u.z = c.z; u.y = c.y - 1.35; u.vx = u.vz = u.vy = 0; u.ground = false;
    u.wiggle += dt * .05 * u.mass;
    if (u.alive && u.wiggle >= 1) { s.stats.escapes++; dropPrey(s, true); emit(s, 'slip', { u: u.id }); go(c, 'rest'); }
  }
}
export const PLAY = 7;
function aiClaw(s, c) {
  const I = s.aiIn, k = s.skill[c.team]; I.x = I.z = 0; I.drop = false; let best = null, bs = 1e9;
  for (const u of s.units) if (u.alive && u.team !== c.team && u.heldBy === -1) { const w = Math.hypot(u.x - c.x, u.z - c.z) - (u.dizzy > 0 ? 6 : 0) + Math.hypot(u.vx, u.vz) * .5 + (u.id === c.prey ? -1.5 : 0); if (w < bs) { bs = w; best = u; } }
  if (!best) return I; c.prey = best.id;
  const lead = .62 * k, dx = best.x + best.vx * lead - c.x, dz = best.z + best.vz * lead - c.z, d = Math.hypot(dx, dz), sp = Math.min(1, d / 1.6) * (.6 + .4 * k);
  I.x = dx / (d || 1) * sp; I.z = dz / (d || 1) * sp; I.drop = c.t > 1.2 && d < .75 - k * .25 && s.rand() < .06 + k * .06; return I;
}

// ---- the coin ----
export function dropCoin(s, u) {
  const c = s.coin; if (!u.coin) return; u.coin = false; const a = s.rand() * 6.283;
  Object.assign(c, { mode: 'floor', t: 0, x: u.x, y: u.y + 1.6, z: u.z, vx: Math.sin(a) * 4, vy: 6, vz: Math.cos(a) * 4, last: u.id, by: -1 }); emit(s, 'coinDrop', { u: u.id });
}
function throwCoin(s, u) {
  const c = s.coin; faceStick(u); let ang = u.yaw, sp = 12.5, best = .75;
  // towards the slot or a friend, if one is roughly where the toy looks
  for (const t of [{ x: ARENA.slot.x, z: ARENA.slot.z, d: 8 }, ...s.units.filter(v => v.team === u.team && v !== u && v.alive).map(v => ({ x: v.x + v.vx * .4, z: v.z + v.vz * .4, d: 12 }))]) { const a = Math.atan2(t.x - u.x, t.z - u.z), off = Math.abs(wrap(a - u.yaw)), d = Math.hypot(t.x - u.x, t.z - u.z); if (off < best && d < t.d) { best = off; ang = a; sp = Math.max(6, Math.min(14, d / .62)); } }
  u.coin = false; u.yaw = ang; Object.assign(c, { mode: 'floor', t: 0, x: u.x + Math.sin(ang) * .8, y: u.y + 1.5, z: u.z + Math.cos(ang) * .8, vx: Math.sin(ang) * sp, vy: 5, vz: Math.cos(ang) * sp, last: u.id, by: -1, air: true });
  startAct(s, u, 'lob'); emit(s, 'throw', { u: u.id });
}
function stepCoin(s) {
  const c = s.coin, dt = DT; c.t += dt;
  if (c.mode === 'wait') {
    if (s.phase === 'fight' && s.claw.mode === 'idle' && s.time < OVERTIME - 8 && (c.wait -= dt) <= 0) { Object.assign(c, { mode: 'floor', t: 0, x: (s.rand() - .5) * 9, y: 9, z: (s.rand() - .5) * 5, vx: 0, vy: 0, vz: 0, last: -1, by: -1 }); emit(s, 'coin', { x: c.x, z: c.z }); }
    return;
  }
  if (c.mode === 'held') {
    const u = s.units[c.by]; c.x = u.x; c.y = u.y + 1.95 * (.75 + u.r * .45); c.z = u.z;
    if (Math.hypot(u.x - ARENA.slot.x, u.z - ARENA.slot.z) < ARENA.slot.r && u.y < .5) insert(s, u);
    return;
  }
  c.vy -= G * .8 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; glass(c, COIN_R, .5);
  if (c.last >= 0 && c.air && Math.abs(c.x) < 1.3 && c.z < ARENA.slot.z + .9) return insert(s, s.units[c.last]);
  if (c.y < .5) { c.y = .5; if (c.vy < -3) { c.vy *= -.45; emit(s, 'tink', {}); } else c.vy = 0; c.vx *= .94; c.vz *= .94; c.air = c.air && c.t < 1; }
  if (c.y < ARENA.fence) { fence(c, COIN_R); }
  if (inChute(c.x, c.z)) { c.z = ARENA.chute.z0 - 1; c.vz = -4; c.vy = 4; }
  for (const p of ARENA.bumpers) { const dx = c.x - p.x, dz = c.z - p.z, d = Math.hypot(dx, dz) || .01; if (d < p.r + COIN_R) { c.x = p.x + dx / d * (p.r + COIN_R); c.z = p.z + dz / d * (p.r + COIN_R); c.vx = dx / d * 5; c.vz = dz / d * 5; } }
  for (const u of s.units) if (able(u) && !(u.id === c.last && c.t < .7) && c.y < u.y + 2.2 && Math.hypot(u.x - c.x, u.z - c.z) < u.r + COIN_R + .15) { c.mode = 'held'; c.by = u.id; u.coin = true; emit(s, 'coinTake', { u: u.id }); break; }
}
function insert(s, u) {
  u.coin = false; Object.assign(s.coin, { mode: 'wait', wait: 9, y: -9, by: -1 }); s.stats.coins++; u.done.coins = (u.done.coins || 0) + 1;
  const c = s.claw; if (c.held !== -1) dropPrey(s, true); // whoever the overtime claw was carrying is let go
  c.mode = 'play'; c.t = 0; c.team = u.team; c.vx = c.vz = 0; c.prey = -1; s.clawIn.x = s.clawIn.z = 0; s.clawIn.drop = false; emit(s, 'coinIn', { u: u.id, team: u.team });
}
function dropPrey(s) {
  const c = s.claw, u = s.units[c.held]; c.held = -1; u.heldBy = -1; u.vy = 0; u.ground = false; u.down = .25; u.wiggle = 0;
}

function stepTilt(s) {
  const t = s.tilt; t.t += DT;
  if (t.mode === 'idle') { t.wait -= DT; if (t.wait <= 0 && s.phase === 'fight') { t.mode = 'warn'; t.t = 0; const a = [0, Math.PI, Math.PI / 2 * 3][Math.floor(s.rand() * 3)]; t.dx = Math.cos(a); t.dz = Math.sin(a); emit(s, 'tiltWarn', { dx: t.dx, dz: t.dz }); } }
  else if (t.mode === 'warn') { if (t.t > 1.3) { t.mode = 'on'; t.t = 0; emit(s, 'tilt', { dx: t.dx, dz: t.dz }); } }
  else { t.k = Math.min(1, t.t * 3, (3 - t.t) * 2); if (t.t > 3) { t.k = 0; t.mode = 'idle'; t.wait = 30 + s.rand() * 12; } }
}

export function step(s) {
  s.t += DT; s.phaseT += DT;
  if (s.phase === 'ready' && s.phaseT > 3) { s.phase = 'fight'; s.phaseT = 0; emit(s, 'fight', {}); }
  if (s.phase === 'fight') {
    s.time += DT;
    if (s.time > OVERTIME && s.time - DT <= OVERTIME) emit(s, 'overtime', {});
    if (s.time > OVERTIME + 15) for (const u of s.units) if (u.alive && s.phase === 'fight') damage(s, null, u, (1 + (s.time - OVERTIME - 15) * .12) * DT);
    for (const u of s.units) if (u.alive && (u.id !== s.control || s.claw.mode === 'play' && s.claw.team === u.team)) think(s, u);
  } else if (s.phase === 'over' || s.phase === 'done') for (const u of s.units) { u.mx = u.mz = 0; }
  for (const u of s.units) stepUnit(s, u);
  separate(s);
  for (const u of s.units) if (!u.fallen && u.heldBy !== 'claw') glass(u, u.r * .6, 0); // carried or shoved toys stay inside too
  stepBalls(s); stepFluff(s); stepCoin(s); stepClaw(s); stepTilt(s);
  if (s.phase === 'fight') {
    const a = s.units.some(u => u.team === 0 && u.alive), b = s.units.some(u => u.team === 1 && u.alive);
    if (!a || !b) {
      const w = a ? 0 : b ? 1 : s.units[s.lastKo].team; // both gone at once: the last one standing takes it
      s.score[w]++; s.roundWinner = w; s.phase = 'over'; s.phaseT = 0;
      if (s.score[w] >= s.need) s.winner = w;
      emit(s, 'round', { team: w, match: s.winner !== -1 });
    }
  } else if (s.phase === 'over' && s.phaseT > 4.2) {
    if (s.winner !== -1) { s.phase = 'done'; s.phaseT = 0; emit(s, 'done', { team: s.winner }); }
    else { s.round++; resetRound(s); emit(s, 'reset', {}); }
  }
}
