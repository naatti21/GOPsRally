// Every joint is a spring. A pose only says where a joint would like to be, so nothing ever snaps:
// arms overshoot, ears trail behind, bellies wobble after a landing.
// Runs for six toys every frame, so poses are written straight into the target array and nothing is allocated.
import * as THREE from '../vendor/three.module.min.js';

const CH = ['ry', 'rx', 'rz', 'px', 'py', 'pz', 'bx', 'by', 'bz', 'hx', 'hy', 'hz', 'alx', 'aly', 'alz', 'arx', 'ary', 'arz', 'flx', 'frx', 'flz', 'frz',
  'llx', 'llz', 'lrx', 'lrz', 'tx', 'ty', 'nx', 'jaw', 'brow', 'browy', 'tuck', 'eyes', 'puff', 'piv', 'gl', 'gr', 'gk', 'gh'];
const ID = Object.fromEntries(CH.map((c, i) => [c, i])), N = CH.length;
const sin = Math.sin, cos = Math.cos, PI = Math.PI;
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };
// key(t, t0,v0, t1,v1, ...) piecewise smooth value
const leg = (t, a, A, b, B) => A + (B - A) * ease((t - a) / (b - a));
const key = (t, a, A, b, B, c, C, d, D, e, E) => t <= a ? A : t < b ? leg(t, a, A, b, B) : c === undefined ? B : t < c ? leg(t, b, B, c, C) : d === undefined ? C : t < d ? leg(t, c, C, d, D) : e === undefined ? D : t < e ? leg(t, d, D, e, E) : E;

const wave = (t, i) => sin(t * 2.4 + i * 1.1) * .16;
const ARMS = [['armL', 'alx', 'aly', 'alz'], ['armR', 'arx', 'ary', 'arz']], EARS = [['earL', 'tipL', 1], ['earR', 'tipR', -1]], NOSE = ['nose1', 'nose2', 'nose3'], TENT = ['t0', 't1', 't2', 't3'];
const V = new THREE.Vector3();
class Spring2 { constructor(k, c) { this.k = k; this.c = c; this.x = 0; this.z = 0; this.vx = 0; this.vz = 0; }
  step(dt, tx, tz) { this.vx += ((tx - this.x) * this.k - this.vx * this.c) * dt; this.vz += ((tz - this.z) * this.k - this.vz * this.c) * dt; this.x += this.vx * dt; this.z += this.vz * dt; } }

export class Animator {
  constructor(plush) {
    this.p = plush; this.x = new Float32Array(N); this.v = new Float32Array(N); this.t = new Float32Array(N); this.phase = Math.random() * 6; this.time = Math.random() * 10;
    this.ear = new Spring2(150, 7); this.tip = new Spring2(95, 5); this.tail = new Spring2(120, 8); this.sq = 0; this.sqv = 0; this.flat = 0; this.pvx = 0; this.pvz = 0; this.pvy = 0;
    this.blink = 2; this.hit = 0; this.cross = 0; this.flip = 0; this.torn = 0; this.reach = 0; this.spinY = 0; this.x[ID.eyes] = this.t[ID.eyes] = 1; this.stars = 0;
  }
  impulse(k) { this.sqv += k; }
  // m: { speed, vx, vz, vy, yaw, state, act, at (0..1), t (s), held, hp, fury, cheer, len }
  update(dt, m) {
    const steps = Math.max(1, Math.ceil(dt / .017)), h = dt / steps;
    this.time += dt; const T = this.t; T.fill(0); T[ID.eyes] = 1; this.stiff = 230; this.damp = 21;
    this.pose(m, T, dt);
    if (m.act !== 'spin' && this.spinY) { this.x[ID.ry] += this.spinY; this.spinY = 0; }
    for (let i = ID.ry; i <= ID.rx; i++) { while (this.x[i] - T[i] > PI) this.x[i] -= 2 * PI; while (this.x[i] - T[i] < -PI) this.x[i] += 2 * PI; }
    const { x, v } = this, k = this.stiff, c = this.damp;
    for (let s = 0; s < steps; s++) {
      for (let i = 0; i < N; i++) { v[i] += ((T[i] - x[i]) * k - v[i] * c) * h; x[i] += v[i] * h; }
      this.sqv += (-this.sq * 260 - this.sqv * 13) * h; this.sq += this.sqv * h;
    }
    // loose parts trail the motion of the body
    const ax = (m.vx - this.pvx) / Math.max(dt, .004), az = (m.vz - this.pvz) / Math.max(dt, .004), ay = (m.vy - this.pvy) / Math.max(dt, .004);
    this.pvx = m.vx; this.pvz = m.vz; this.pvy = m.vy;
    const sy = sin(m.yaw), cy = cos(m.yaw), lf = clamp((m.vx * sy + m.vz * cy) * .09 + (ax * sy + az * cy) * .008, -1.1, 1.1), ls = clamp((m.vx * cy - m.vz * sy) * .09 + (ax * cy - az * sy) * .008, -1.1, 1.1), lift = clamp(-m.vy * .07 - ay * .002, -.9, .9);
    for (let s = 0; s < steps; s++) { this.ear.step(h, -lf - x[ID.hx] * .4 - v[ID.hx] * .05, ls + v[ID.hy] * .05); this.tip.step(h, -lf * 1.4 - this.ear.vx * .06, ls * 1.3 + this.ear.vz * .05); this.tail.step(h, lift + sin(this.time * 5) * .1, -ls * .6 - v[ID.ry] * .06 - v[ID.by] * .05); }
    this.lift = lift;
    this.hit = Math.max(0, this.hit - dt * 7); this.blink -= dt; if (this.blink < -.11) this.blink = 1.5 + Math.random() * 3.5;
    this.cross += ((m.state === 'out' ? 1 : 0) - this.cross) * Math.min(1, dt * 14);
    this.flat += ((m.state === 'out' ? 1 : 0) - this.flat) * Math.min(1, dt * 5);
    this.flip += ((m.fury > 0 ? 1 : 0) - this.flip) * Math.min(1, dt * 9);
    this.torn += ((1 - m.hp) - this.torn) * Math.min(1, dt * 5);
    this.apply(m);
  }
  pose(m, T, dt) {
    const S = this.p.S, g = S.gait, t = this.time;
    // standing: breathe, bounce like a boxer when fighting
    const br = sin(t * 2.6), oct = g === 'glide';
    (T[ID.alx] = -.55, T[ID.arx] = -.75, T[ID.alz] = .22, T[ID.arz] = -.22, T[ID.flx] = -.75, T[ID.frx] = -.85, T[ID.bx] = .04 + br * .02, T[ID.hx] = -br * .03, T[ID.hy] = sin(t * .7) * .12, T[ID.py] = 0, T[ID.brow] = -.18, T[ID.puff] = br * .012);
    if (oct) { (T[ID.alx] = wave(t, 0), T[ID.arx] = wave(t, 1), T[ID.alz] = .15 + wave(t, 2) * .5, T[ID.arz] = -.15 + wave(t, 3) * .5, T[ID.flx] = 0, T[ID.frx] = 0, T[ID.flz] = .3 + wave(t, 4), T[ID.frz] = -.3 + wave(t, 5), T[ID.llx] = wave(t, 1) * .5, T[ID.lrx] = wave(t, 3) * .5); }
    else if (!m.calm) (T[ID.by] = .34, T[ID.hy] = -.3, T[ID.alx] = -1.05 + br * .05, T[ID.arx] = -1.2 - br * .05, T[ID.alz] = .1, T[ID.arz] = -.12, T[ID.flx] = -1.25, T[ID.frx] = -1.35, T[ID.bx] = .12, T[ID.llx] = -.22, T[ID.lrx] = .24, T[ID.py] = Math.abs(sin(t * 4.2)) * .035);
    if (m.calm) { (T[ID.alx] = 0, T[ID.arx] = 0, T[ID.flx] = -.12, T[ID.frx] = -.12, T[ID.alz] = .08 + br * .03, T[ID.arz] = -.08 - br * .03, T[ID.brow] = .12, T[ID.by] = 0, T[ID.hy] = sin(t * .7) * .12, T[ID.llx] = 0, T[ID.lrx] = 0, T[ID.py] = 0); if (oct) (T[ID.flz] = .2, T[ID.frz] = -.2); }
    if (m.tired) (T[ID.bx] = .5 + sin(t * 9) * .06, T[ID.hx] = .2, T[ID.alx] = -.2, T[ID.arx] = -.2, T[ID.flx] = -.2, T[ID.frx] = -.2, T[ID.brow] = .4, T[ID.puff] = sin(t * 9) * .05);
    const sp = m.speed, run = clamp(sp / 3.2), dir = m.ahead ?? 1; // dir: 1 forwards, -1 backwards
    if (m.ground && run > .06 && m.state === 'free') {
      const rate = g === 'hop' ? 1.75 : g === 'waddle' ? 2.5 : g === 'stomp' ? 1.9 : 2.1; this.phase += sp * dt * rate * (dir < -.3 ? -1 : 1); const p = this.phase, s = sin(p), c = cos(p);
      if (g === 'hop') (T[ID.llx] += -s * .95 * run, T[ID.lrx] += -s * .95 * run, T[ID.py] += Math.max(0, sin(p + .6)) * .28 * run, T[ID.bx] += .22 * run * dir + s * .1, T[ID.hx] += -.16 * run - s * .08, T[ID.alx] += -.2 - s * .5, T[ID.arx] += -.2 - s * .5);
      else if (oct) { (T[ID.py] += Math.abs(s) * .1 * run, T[ID.bx] += .2 * run * dir, T[ID.hx] += -.12 * run, T[ID.llx] += s * .5 * run, T[ID.lrx] += -s * .5 * run, T[ID.alz] += s * .3, T[ID.arz] += s * .3, T[ID.rz] += c * .05); }
      else { const w = g === 'waddle' ? .24 : g === 'stomp' ? .1 : .07; (T[ID.llx] += s * .95 * run, T[ID.lrx] += -s * .95 * run, T[ID.py] += Math.abs(c) * .085 * run, T[ID.rz] += s * w * run, T[ID.bx] += .2 * run * dir, T[ID.hx] += -.14 * run, T[ID.by] += s * .2 * run, T[ID.hy] += -s * .16 * run, T[ID.alx] += -s * .7 * run + .3 * run, T[ID.arx] += s * .7 * run + .3 * run); if (g === 'waddle') (T[ID.alz] += .75 * run, T[ID.arz] += -.35 * run, T[ID.alx] += .4); }
    }
    if (m.cheer) { const j = Math.abs(sin(t * 7 + this.phase)); (T[ID.alx] = -2.7 + sin(t * 14) * .25, T[ID.arx] = -2.7 - sin(t * 14) * .25, T[ID.alz] = .35, T[ID.arz] = -.35, T[ID.flx] = 0, T[ID.frx] = 0, T[ID.py] = j * .35, T[ID.brow] = .3, T[ID.hx] = -.2, T[ID.llz] = .15, T[ID.lrz] = -.15); if (oct) (T[ID.alx] = 0, T[ID.arx] = 0, T[ID.alz] = 1.2, T[ID.arz] = -1.2, T[ID.flz] = .6 + sin(t * 14) * .4, T[ID.frz] = -.6 - sin(t * 14) * .4); this.sq += (j - .5) * .01; return; }
    if (m.state === 'air') (T[ID.alx] = -.4, T[ID.arx] = -.4, T[ID.alz] = 1.5 + sin(t * 22) * .3, T[ID.arz] = -1.5 - sin(t * 22 + 1) * .3, T[ID.llx] = -.5 + sin(t * 17) * .3, T[ID.lrx] = .3 - sin(t * 17) * .3, T[ID.brow] = .4);
    if (m.state === 'tumble') { (T[ID.rx] = -1.45, T[ID.piv] = 1, T[ID.py] = m.ground ? -.3 : 0, T[ID.alx] = -.6, T[ID.arx] = -.6, T[ID.alz] = 1.7 + sin(t * 19) * .4, T[ID.arz] = -1.7 - sin(t * 19 + 1) * .4, T[ID.llx] = -.6 + sin(t * 15) * .4, T[ID.lrx] = -.6 - sin(t * 15) * .4, T[ID.hx] = .3, T[ID.brow] = .55); }
    if (m.state === 'stun') { this.damp = 14; (T[ID.hz] = sin(t * 8) * .38, T[ID.hx] = .2 + cos(t * 8) * .2, T[ID.bz] = sin(t * 8 + .6) * .14, T[ID.alx] = .1, T[ID.arx] = .1, T[ID.alz] = .15, T[ID.arz] = -.15, T[ID.flx] = 0, T[ID.frx] = 0, T[ID.brow] = .5, T[ID.eyes] = .55); }
    if (m.state === 'stuck') { this.stiff = 600; this.damp = 40; (T[ID.alx] = 0, T[ID.arx] = 0, T[ID.alz] = 1.9, T[ID.arz] = -1.9, T[ID.llz] = .7, T[ID.lrz] = -.7, T[ID.flx] = 0, T[ID.frx] = 0, T[ID.brow] = .6, T[ID.by] = 0); }
    if (m.state === 'guard') { this.stiff = 700; this.damp = 40; const j = m.jolt * 1.2; (T[ID.by] = .25, T[ID.alx] = -1.75 + j * .3, T[ID.arx] = -1.85 + j * .3, T[ID.aly] = -.5, T[ID.ary] = .5, T[ID.alz] = 0, T[ID.arz] = 0, T[ID.flx] = -1.15, T[ID.frx] = -1.05, T[ID.bx] = .3 - j * .5, T[ID.hx] = .3, T[ID.hy] = -.2, T[ID.py] = -.07, T[ID.llx] = -.3 - j * .3, T[ID.lrx] = .3, T[ID.brow] = -.5, T[ID.tuck] = g === 'glide' ? .1 : .16); if (oct) (T[ID.aly] = -1.2, T[ID.ary] = 1.2, T[ID.flz] = .3, T[ID.frz] = -.3); if (this.p.kind === 'turtle') T[ID.tuck] = .35; }
    if (m.state === 'reel') { // knocked about: the body folds round the place that was hit
      this.stiff = 520; this.damp = 24; const k = Math.min(1, m.jolt * 1.6 + .25), d = m.side || 1;
      if (m.react === 'high') (T[ID.hx] = -.75 * k, T[ID.hy] = d * .7 * k, T[ID.hz] = d * .3 * k, T[ID.bx] = -.42 * k, T[ID.by] = d * .5 * k, T[ID.alx] = -.3, T[ID.arx] = -.3, T[ID.alz] = .7 * k, T[ID.arz] = -.7 * k, T[ID.flx] = -.3, T[ID.frx] = -.3, T[ID.brow] = .5, T[ID.eyes] = .7, T[ID.llx] = -.3 * k);
      else if (m.react === 'low') (T[ID.bx] = .5 * k, T[ID.hx] = .3, T[ID.bz] = d * .3 * k, T[ID.lrx] = .8 * k, T[ID.llx] = -.2, T[ID.alx] = -.9, T[ID.arx] = -.9, T[ID.alz] = .6, T[ID.arz] = -.6, T[ID.brow] = .5, T[ID.py] = -.06);
      else if (m.react === 'spin') (T[ID.ry] = d * 3.1 * (1 - k), T[ID.hx] = -.5 * k, T[ID.bx] = -.3 * k, T[ID.alz] = 1.3, T[ID.arz] = -1.3, T[ID.alx] = 0, T[ID.arx] = 0, T[ID.brow] = .5, T[ID.eyes] = .6);
      else (T[ID.bx] = .95 * k, T[ID.hx] = .45 * k, T[ID.pz] = -.12 * k, T[ID.alx] = -1.1, T[ID.arx] = -1.1, T[ID.alz] = .3, T[ID.arz] = -.3, T[ID.flx] = -.2, T[ID.frx] = -.2, T[ID.brow] = .55, T[ID.eyes] = .8, T[ID.py] = .05 * k);
    }
    if (m.state === 'lie') { this.stiff = 260; this.damp = 22; (T[ID.rx] = -1.52, T[ID.piv] = 1, T[ID.py] = -.4, T[ID.by] = 0, T[ID.hy] = sin(t * 3) * .25, T[ID.alx] = -.15, T[ID.arx] = -.15, T[ID.alz] = 1.25, T[ID.arz] = -1.25, T[ID.flx] = -.2, T[ID.frx] = -.2, T[ID.llx] = -.25, T[ID.lrx] = -.1, T[ID.llz] = .3, T[ID.lrz] = -.3, T[ID.hx] = .1, T[ID.brow] = .5, T[ID.eyes] = .5); }
    if (m.state === 'rise') { this.stiff = 420; this.damp = 32; (T[ID.rx] = -.35, T[ID.piv] = 1, T[ID.py] = -.22, T[ID.by] = .4, T[ID.bx] = .75, T[ID.hx] = -.2, T[ID.alx] = -.4, T[ID.arx] = .5, T[ID.llx] = -1.3, T[ID.lrx] = .4, T[ID.flx] = -.1, T[ID.frx] = -.1, T[ID.brow] = -.3); }
    if (m.state === 'mounted') { this.stiff = 480; this.damp = 26; const j = m.jolt; (T[ID.rx] = -1.52, T[ID.piv] = 1, T[ID.py] = -.42, T[ID.by] = 0, T[ID.hy] = sin(t * 15) * .3, T[ID.hx] = .1 - j * .6, T[ID.alx] = -1.5 + sin(t * 19) * .5, T[ID.arx] = -1.5 - sin(t * 19) * .5, T[ID.aly] = -.4, T[ID.ary] = .4, T[ID.flx] = -.7, T[ID.frx] = -.7, T[ID.alz] = .3, T[ID.arz] = -.3, T[ID.llx] = -.4 + sin(t * 17) * .4, T[ID.lrx] = -.4 - sin(t * 17) * .4, T[ID.brow] = .55, T[ID.eyes] = .8); }
    if (m.state === 'fly') { this.stiff = 300; this.damp = 22; this.spinY = 0; (T[ID.rx] = -1.2, T[ID.piv] = 1, T[ID.py] = 0, T[ID.by] = sin(t * 11) * .6, T[ID.alz] = 1.7 + sin(t * 23) * .4, T[ID.arz] = -1.7 - sin(t * 23) * .4, T[ID.llx] = sin(t * 19) * .7, T[ID.lrx] = -sin(t * 19) * .7, T[ID.brow] = .6); }
    if (m.state === 'drop') { this.stiff = 420; this.damp = 30; (T[ID.bx] = .2, T[ID.by] = 0, T[ID.alx] = -.3, T[ID.arx] = -2.6, T[ID.alz] = .9, T[ID.arz] = -.3, T[ID.flx] = -.1, T[ID.frx] = 0, T[ID.llx] = -1.1, T[ID.lrx] = .5, T[ID.brow] = -.5); }
    if (m.state === 'held') { (T[ID.alx] = -.5 + sin(t * 24) * .5, T[ID.arx] = -.5 + cos(t * 24) * .5, T[ID.alz] = 1.2, T[ID.arz] = -1.2, T[ID.llx] = sin(t * 21) * .7, T[ID.lrx] = -sin(t * 21) * .7, T[ID.brow] = .6, T[ID.hz] = sin(t * 13) * .15, T[ID.flx] = 0, T[ID.frx] = 0); }
    if (m.state === 'dizzy') { this.damp = 15; (T[ID.hz] = sin(t * 5) * .5, T[ID.hx] = .15 + cos(t * 5) * .28, T[ID.bz] = sin(t * 5 + .7) * .22, T[ID.bx] = cos(t * 5 + .7) * .14, T[ID.px] = sin(t * 5) * .06, T[ID.alx] = .15, T[ID.arx] = .15, T[ID.alz] = .3 + sin(t * 5) * .2, T[ID.arz] = -.3 + sin(t * 5) * .2, T[ID.flx] = 0, T[ID.frx] = 0, T[ID.llx] = sin(t * 5) * .2, T[ID.lrx] = -sin(t * 5) * .2, T[ID.brow] = .6, T[ID.eyes] = .45); }
    if (m.state === 'lifted') { this.stiff = 420; this.damp = 30; (T[ID.rx] = -1.5, T[ID.piv] = 1, T[ID.py] = -.35, T[ID.alx] = -.3 + sin(t * 20) * .5, T[ID.arx] = -.3 - sin(t * 20) * .5, T[ID.alz] = 1.6, T[ID.arz] = -1.6, T[ID.llx] = sin(t * 18) * .6, T[ID.lrx] = -sin(t * 18) * .6, T[ID.hx] = .3, T[ID.brow] = .6, T[ID.flx] = 0, T[ID.frx] = 0); }
    if (m.state === 'claw') { (T[ID.alx] = sin(t * 20) * .8, T[ID.arx] = -sin(t * 20) * .8, T[ID.alz] = 2, T[ID.arz] = -2, T[ID.llx] = sin(t * 17) * .8, T[ID.lrx] = -sin(t * 17) * .8, T[ID.brow] = .6, T[ID.hy] = sin(t * 6) * .5, T[ID.flx] = 0, T[ID.frx] = 0, T[ID.rz] = sin(t * 9) * .12 + (m.wig || 0) * sin(t * 34) * .3); }
    if (m.state === 'out') { this.stiff = 90; this.damp = 13; (T[ID.rx] = -1.5, T[ID.piv] = 1, T[ID.py] = -.44, T[ID.alx] = 0, T[ID.arx] = 0, T[ID.alz] = 1.35, T[ID.arz] = -1.35, T[ID.flx] = 0, T[ID.frx] = 0, T[ID.llz] = .4, T[ID.lrz] = -.4, T[ID.hz] = .3, T[ID.hx] = 0, T[ID.brow] = 0, T[ID.eyes] = .001); return; }
    if (m.coin && !m.act) (T[ID.alx] = -2.85, T[ID.arx] = -2.85, T[ID.alz] = .25, T[ID.arz] = -.25, T[ID.flx] = -.1, T[ID.frx] = -.1), oct && (T[ID.alx] = 0, T[ID.arx] = 0, T[ID.alz] = 2.2, T[ID.arz] = -2.2, T[ID.flz] = .5, T[ID.frz] = -.5);
    if (m.act) this.act(m, T, dt);
  }
  act(m, T, dt) {
    const q = m.at, s = m.t, st = this.p.S.style, oct = st === 'slap'; this.stiff = 950; this.damp = 44; (T[ID.brow] = -.45);
    // w: -1 wound up, 1 fully out. Toys without useful fists lead with the head; the octopus slaps; the penguin has a fish.
    const w = m.w, up = Math.max(0, -w), dn = Math.max(0, w), butt = st === 'butt', big = butt || this.p.kind === 'penguin' ? .5 : .3;
    switch (m.act) {
      case 'jab': case 'cross': { const R = m.act === 'cross', d = R ? 1 : -1;
        if (butt) (T[ID.gh] = .16 * dn, T[ID.pz] = .26 * w, T[ID.bx] = .85 * w, T[ID.hx] = .35 * w - .1, T[ID.by] = d * .3 * w, T[ID.alx] = .5 * w - .5, T[ID.arx] = .5 * w - .5, T[ID.nx] = -1.2 * w, T[ID.jaw] = .3 * up, T[ID.llx] = -.4 * dn, T[ID.lrx] = .5 * dn);
        else if (oct) { (T[ID.by] = d * 1.05 * w, T[ID.bx] = .2 * w, T[ID.pz] = .2 * w); R ? (T[ID.ary] = 1.3 * w, T[ID.arx] = -.7 * w, T[ID.frz] = -.1, T[ID.gr] = .8 * dn) : (T[ID.alx] = -.7 * w, T[ID.aly] = -1.3 * w, T[ID.flz] = .1, T[ID.gl] = .8 * dn); }
        else (T[ID.by] = d * .75 * w, T[ID.hy] = -d * .45 * w, T[ID.bx] = .18 * w, T[ID.pz] = .26 * w, T[ID.llx] = -.45 * dn, T[ID.lrx] = .5 * dn, T[ID.alx] = R ? -.9 : w > 0 ? -1.7 * w : -.5, T[ID.flx] = R ? -1.3 : w > 0 ? -.05 : -1.7, T[ID.arx] = R ? w > 0 ? -1.7 * w : -.4 : -1, T[ID.frx] = R ? w > 0 ? -.05 : -1.7 : -1.4, T[ID.alz] = 0, T[ID.arz] = 0, T[ID.gl] = R ? 0 : .5 * dn, T[ID.gr] = R ? .6 * dn : 0);
        break; }
      case 'hook': case 'backfist': { const B = m.act === 'backfist'; this.stiff = 800;
        if (butt) (T[ID.ry] = B ? key(q, .1, 0, .5, PI * 2) : 0, T[ID.by] = -.9 * up + .9 * dn, T[ID.bx] = .35, T[ID.bz] = .3 * w, T[ID.hy] = -.8 * up + .9 * dn, T[ID.nx] = -1 * dn, T[ID.gh] = .22 * dn, T[ID.pz] = .24 * dn, T[ID.alz] = .8, T[ID.arz] = -.8);
        else (T[ID.ry] = B ? key(q, .06, 0, .46, PI * 2) : 0, T[ID.by] = -.95 * up + 1.15 * dn, T[ID.bx] = .12, T[ID.hy] = -.5 * dn, T[ID.arx] = oct ? 0 : -1.5, T[ID.ary] = B ? -.6 : .9 * dn - .7 * up, T[ID.arz] = oct ? -.2 : -.5 * up, T[ID.frx] = oct ? 0 : -.7, T[ID.gr] = .75 * dn, T[ID.alx] = -1.1, T[ID.flx] = -1.4, T[ID.pz] = .2 * dn, T[ID.lrx] = .5 * dn, T[ID.llx] = -.35);
        break; }
      case 'upper': case 'upper2': this.stiff = 760;
        if (butt) (T[ID.py] = -.2 * up + .22 * dn, T[ID.bx] = .8 * up - .55 * dn, T[ID.hx] = .5 * up - .75 * dn, T[ID.nx] = -.8 * up + 1.6 * dn, T[ID.gh] = .2 * dn, T[ID.pz] = .2 * dn, T[ID.alx] = .4, T[ID.arx] = .4, T[ID.llx] = -.6 * up, T[ID.lrx] = .4);
        else (T[ID.py] = -.22 * up + .24 * dn, T[ID.bx] = .7 * up - .25 * dn, T[ID.by] = -.8 * up + .7 * dn, T[ID.hx] = -.4 * dn, T[ID.arx] = oct ? -.9 * dn : .9 * up - 2.7 * dn, T[ID.frx] = oct ? 0 : -.9 * up - .3 * dn, T[ID.arz] = oct ? -1.6 * dn : -.1, T[ID.frz] = oct ? -1 * dn : 0, T[ID.gr] = .7 * dn, T[ID.alx] = -.6, T[ID.flx] = -1.3, T[ID.pz] = .18 * dn, T[ID.llx] = -.7 * up - .2, T[ID.lrx] = .4); break;
      case 'kick': (T[ID.bx] = .1 * up - .5 * dn, T[ID.by] = .5 * up - .55 * dn, T[ID.hy] = .4 * dn, T[ID.lrx] = .6 * up - 1.65 * dn, T[ID.lrz] = .1, T[ID.gk] = big * dn, T[ID.llx] = .1 * dn, T[ID.py] = .08 * dn, T[ID.pz] = .22 * dn, T[ID.alx] = -.5, T[ID.arx] = .4 * dn - .8, T[ID.alz] = .7, T[ID.arz] = -.6, T[ID.nx] = .5 * dn); break;
      case 'shin': (T[ID.bx] = .3, T[ID.by] = .5 * up - .7 * dn, T[ID.lrx] = .7 * up - .75 * dn, T[ID.lrz] = .35 * dn, T[ID.gk] = big * dn, T[ID.pz] = .16 * dn, T[ID.py] = -.05, T[ID.alx] = -1, T[ID.arx] = -.6, T[ID.alz] = .5, T[ID.arz] = -.6); break;
      case 'round': case 'spinkick': this.stiff = 780; (T[ID.ry] = m.act === 'spinkick' ? key(q, .05, 0, .5, PI * 2) : key(q, .1, 0, .32, .9, .5, -.6, .85, 0), T[ID.bz] = .55 * dn, T[ID.bx] = -.15 * dn + .2 * up, T[ID.lrx] = .5 * up - 1.1 * dn, T[ID.lrz] = -.95 * dn, T[ID.gk] = (big + .15) * dn, T[ID.py] = .16 * dn, T[ID.pz] = .22 * dn, T[ID.alz] = 1.1, T[ID.arz] = -1.1, T[ID.alx] = -.3, T[ID.arx] = -.3, T[ID.hz] = -.35 * dn); break;
      case 'upperkick': this.stiff = 700; (T[ID.bx] = .5 * up - .8 * dn, T[ID.lrx] = .8 * up - 2.7 * dn, T[ID.gk] = .7 * dn, T[ID.py] = -.15 * up + .3 * dn, T[ID.alx] = .4, T[ID.arx] = .4, T[ID.alz] = .9, T[ID.arz] = -.9, T[ID.hx] = -.4 * dn); break;
      case 'sweep': this.stiff = 700; (T[ID.py] = -.3, T[ID.bx] = .75, T[ID.hx] = -.4, T[ID.ry] = key(q, .22, 0, .55, -PI * 2), T[ID.lrz] = -1.25 * dn - .3, T[ID.lrx] = -.35 * dn, T[ID.llx] = -.9, T[ID.gk] = (big + .1) * dn, T[ID.alx] = -.3, T[ID.arx] = .5, T[ID.alz] = .7, T[ID.arz] = -.9, T[ID.tuck] = butt ? .15 : 0); break;
      case 'superman': (T[ID.rx] = .75 * dn, T[ID.piv] = dn, T[ID.py] = .06 * dn, T[ID.bx] = .25, T[ID.by] = -.7 * up + .75 * dn, T[ID.arx] = oct ? 0 : .7 * up - 2.3 * dn, T[ID.frx] = -.9 * up, T[ID.ary] = oct ? 1.3 * dn : 0, T[ID.gr] = .7 * dn, T[ID.alx] = .5 * dn - .8, T[ID.llx] = .9 * dn, T[ID.lrx] = -.5 * up + .5 * dn, T[ID.hx] = -.6 * dn, T[ID.gh] = butt ? .2 * dn : 0, T[ID.nx] = -1.4 * dn); break;
      case 'flykick': (T[ID.rx] = -.55 * dn, T[ID.piv] = dn, T[ID.py] = .05, T[ID.bx] = -.1, T[ID.by] = -.5 * dn, T[ID.lrx] = -.9 * up - 1.05 * dn, T[ID.llx] = -.9 * up + .2 * dn - .7, T[ID.gk] = (big + .2) * dn, T[ID.alz] = 1, T[ID.arz] = -1, T[ID.alx] = .3, T[ID.arx] = .3, T[ID.hx] = .4 * dn); break;
      case 'elbow': (T[ID.bx] = -.3 * up + .95 * dn, T[ID.py] = -.18 * dn, T[ID.arx] = -2.8 * up - .9 * dn, T[ID.frx] = -1.9, T[ID.alx] = -1.8 * up - .5 * dn, T[ID.gr] = .5 * dn, T[ID.llx] = -.8 * dn, T[ID.lrx] = .5 * dn, T[ID.hx] = .2); break;
      case 'windup': (T[ID.by] = -1.35, T[ID.arx] = 1.2, T[ID.arz] = -1, T[ID.bx] = -.2, T[ID.llx] = -1.1, T[ID.alx] = -1.4, T[ID.py] = .06, T[ID.hy] = 1); break;
      case 'grab': (T[ID.bx] = .1 * up + .42 * dn, T[ID.by] = 0, T[ID.alx] = -1.45, T[ID.arx] = -1.45, T[ID.alz] = 1 * up, T[ID.arz] = -1 * up, T[ID.aly] = -.35 * dn, T[ID.ary] = .35 * dn, T[ID.flx] = -.1, T[ID.frx] = -.1, T[ID.pz] = .25 * dn, T[ID.llx] = -.5 * dn, T[ID.lrx] = .4, T[ID.gl] = .25 * dn, T[ID.gr] = .25 * dn, T[ID.jaw] = .4); break;
      case 'slam': s < .62 ? ((T[ID.alx] = -2.95, T[ID.arx] = -2.95, T[ID.alz] = .18, T[ID.arz] = -.18, T[ID.flx] = -.1, T[ID.frx] = -.1, T[ID.by] = 0, T[ID.hx] = -.2, T[ID.bx] = s < .3 ? .3 : -.15, T[ID.py] = s < .22 ? -.15 : .05, T[ID.brow] = -.6), oct && (T[ID.alx] = 0, T[ID.arx] = 0, T[ID.alz] = 2.2, T[ID.arz] = -2.2, T[ID.flz] = .5, T[ID.frz] = -.5)) : (T[ID.alx] = -.9, T[ID.arx] = -.9, T[ID.bx] = .95, T[ID.by] = 0, T[ID.hx] = 0, T[ID.py] = -.12, T[ID.flx] = 0, T[ID.frx] = 0, T[ID.llx] = -.5, T[ID.lrx] = .4); break;
      case 'suplex': s < .26 ? (T[ID.alx] = -1.4, T[ID.arx] = -1.4, T[ID.aly] = -.4, T[ID.ary] = .4, T[ID.bx] = .4, T[ID.by] = 0, T[ID.py] = -.18) : (T[ID.rx] = key(s, .26, 0, .64, -1.15, .95, -.9, 1.15, 0), T[ID.piv] = .4, T[ID.bx] = -.75, T[ID.hx] = -.5, T[ID.by] = 0, T[ID.alx] = -2.2, T[ID.arx] = -2.2, T[ID.aly] = -.3, T[ID.ary] = .3, T[ID.llx] = .1, T[ID.lrx] = .1, T[ID.py] = -.05); break;
      case 'mount': { const p = m.pound; m.pull >= 0 ? (T[ID.py] = -.1, T[ID.bx] = m.pull < .4 ? .85 : -.5, T[ID.hx] = m.pull < .4 ? .2 : -.4, T[ID.alx] = m.pull < .4 ? -1.1 : -2.2, T[ID.arx] = m.pull < .4 ? -1.1 : -2.2, T[ID.llx] = -1.25, T[ID.lrx] = -1.25, T[ID.llz] = .55, T[ID.lrz] = -.55, T[ID.by] = 0, T[ID.flx] = -.2, T[ID.frx] = -.2, T[ID.gl] = .3, T[ID.gr] = .3) : (T[ID.py] = -.12, T[ID.llx] = -1.25, T[ID.lrx] = -1.25, T[ID.llz] = .55, T[ID.lrz] = -.55, T[ID.bx] = p < .09 ? -.1 : p < .2 ? .75 : .3, T[ID.by] = (m.side > 0 ? 1 : -1) * (p < .09 ? -.5 : p < .2 ? .5 : 0), T[ID.alx] = m.side > 0 ? -1.3 : p < .09 ? -2.9 : p < .2 ? -.9 : -1.6, T[ID.arx] = m.side > 0 ? p < .09 ? -2.9 : p < .2 ? -.9 : -1.6 : -1.3, T[ID.flx] = -.5, T[ID.frx] = -.5, T[ID.gl] = m.side > 0 ? 0 : .5, T[ID.gr] = m.side > 0 ? .5 : 0, T[ID.jaw] = butt ? .3 : 0); break; }
      case 'whirl': (T[ID.by] = m.lean * -.8, T[ID.bz] = m.lean * -.4, T[ID.bx] = .15, T[ID.alx] = -1.6, T[ID.arx] = -1.6, T[ID.aly] = -m.lean * .8, T[ID.ary] = -m.lean * .8, T[ID.nx] = -1.2, T[ID.py] = -.05, T[ID.llz] = .25, T[ID.lrz] = -.25, T[ID.brow] = -.6); break;
      case 'dodge': { const r = key(q, 0, 0, 1, PI * 2); this.stiff = 1500; this.damp = 75; (T[ID.rx] = r, T[ID.piv] = 1, T[ID.py] = -.12, T[ID.tuck] = sin(q * PI) * .5, T[ID.llx] = -1.2, T[ID.lrx] = -1.2, T[ID.alx] = -1.2, T[ID.arx] = -1.2); break; }
      case 'hug': m.hold ? (T[ID.alx] = -1.45, T[ID.arx] = -1.45, T[ID.aly] = -.55, T[ID.ary] = .55, T[ID.alz] = 0, T[ID.arz] = 0, T[ID.flx] = -.3, T[ID.frx] = -.3, T[ID.bx] = -.12 - .12 * sin(s * 21), T[ID.hx] = .15, T[ID.brow] = -.6, T[ID.rz] = sin(s * 9) * .08)
        : q < .3 ? (T[ID.alx] = -1.5, T[ID.arx] = -1.5, T[ID.alz] = .9, T[ID.arz] = -.9, T[ID.flx] = 0, T[ID.frx] = 0, T[ID.bx] = .25) : (T[ID.alx] = -2.2, T[ID.arx] = -2.2, T[ID.bx] = .5, T[ID.flx] = 0, T[ID.frx] = 0, T[ID.brow] = 0); break;
      case 'flop': m.ground ? (s < .3 ? (T[ID.bx] = .5, T[ID.llx] = -.7, T[ID.lrx] = -.7, T[ID.py] = -.12, T[ID.alx] = .8, T[ID.arx] = .8) : (T[ID.rx] = 1.4, T[ID.piv] = 1, T[ID.py] = -.26, T[ID.alx] = -.2, T[ID.arx] = -.2, T[ID.alz] = 1.6, T[ID.arz] = -1.6, T[ID.hx] = -.6, T[ID.llz] = .4, T[ID.lrz] = -.4))
        : (T[ID.rx] = key(s, .25, -.2, .75, 1.4), T[ID.piv] = 1, T[ID.py] = 0, T[ID.alx] = -.3, T[ID.arx] = -.3, T[ID.alz] = 1.7, T[ID.arz] = -1.7, T[ID.llz] = .5, T[ID.lrz] = -.5, T[ID.hx] = -.5, T[ID.brow] = .2); break;
      case 'dropkick': s < .17 ? (T[ID.bx] = .45, T[ID.llx] = -.9, T[ID.lrx] = -.9, T[ID.py] = -.12) : s < .62 && !m.ground ? (T[ID.rx] = -1.35, T[ID.piv] = 1, T[ID.py] = .1, T[ID.llx] = -.35, T[ID.lrx] = -.35, T[ID.alx] = .3, T[ID.arx] = .3, T[ID.alz] = .9, T[ID.arz] = -.9, T[ID.hx] = .7, T[ID.gk] = .45) : (T[ID.rx] = key(s, .6, -1.2, .95, 0), T[ID.piv] = 1, T[ID.py] = 0); break;
      case 'headhop': (T[ID.llx] = -.9, T[ID.lrx] = -.9, T[ID.bx] = .3, T[ID.alz] = 1.4, T[ID.arz] = -1.4, T[ID.brow] = .1); break;
      case 'yank': { const w = s < .2 ? -1 : 1; (T[ID.bx] = w < 0 ? -.4 : .35, T[ID.hx] = w < 0 ? -.5 : -.12, T[ID.nx] = w < 0 ? 1.1 : -1, T[ID.alx] = .4, T[ID.arx] = .4, T[ID.alz] = .5, T[ID.arz] = -.5); if (m.got) (T[ID.bx] = -.3, T[ID.hx] = -.25); break; }
      case 'stampede': { const p = s * 26; s < .32 ? (T[ID.bx] = .55, T[ID.hx] = .2, T[ID.llx] = sin(s * 40) * .6, T[ID.nx] = .7, T[ID.py] = -.05) : (T[ID.bx] = .7, T[ID.hx] = -.35, T[ID.llx] = sin(p) * 1.2, T[ID.lrx] = -sin(p) * 1.2, T[ID.py] = Math.abs(cos(p)) * .1, T[ID.alx] = 1, T[ID.arx] = 1, T[ID.nx] = -1.3, T[ID.rz] = sin(p) * .06); break; }
      case 'shellup': (T[ID.tuck] = s < 1.55 ? 1 : 0, T[ID.bx] = .12, T[ID.py] = -.05, T[ID.eyes] = .3); break;
      case 'spin': s < .28 ? (T[ID.tuck] = .8, T[ID.rx] = -1.2, T[ID.py] = -.1, T[ID.piv] = 1) : (this.spinY += dt * 24, (T[ID.tuck] = 1, T[ID.rx] = -1.57, T[ID.py] = -.12, T[ID.piv] = 1, T[ID.eyes] = .3)); break;
      case 'chomp': m.hold ? (T[ID.jaw] = .25, T[ID.hy] = sin(s * 21) * .75, T[ID.by] = sin(s * 21) * .4, T[ID.bx] = .1, T[ID.hx] = -.1, T[ID.brow] = -.6, T[ID.ty] = -sin(s * 21) * .8, T[ID.alz] = .6, T[ID.arz] = -.6) : (T[ID.jaw] = s < .3 ? .95 : .1, T[ID.hx] = s < .16 ? -.5 : .1, T[ID.bx] = s < .16 ? -.2 : .5, T[ID.alx] = -1, T[ID.arx] = -1); break;
      case 'tail': { this.stiff = 900; this.damp = 48; (T[ID.ry] = key(s, 0, 0, .18, -.7, .5, PI * 2, .72, PI * 2), T[ID.bx] = .35, T[ID.tx] = .1, T[ID.ty] = key(s, 0, 0, .18, .5, .4, -.7, .72, 0), T[ID.alz] = .9, T[ID.arz] = -.9); break; }
      case 'slapstorm': { const p = s * 24; (T[ID.aly] = -1.1 + sin(p) * .9, T[ID.ary] = 1.1 + sin(p) * .9, T[ID.alx] = -.3, T[ID.arx] = -.3, T[ID.flz] = -.2, T[ID.frz] = .2, T[ID.gl] = .6, T[ID.gr] = .6, T[ID.by] = sin(p) * .45, T[ID.bx] = .25, T[ID.hy] = -sin(p) * .3); break; }
      case 'flip': (T[ID.rx] = key(q, 0, 0, .9, -PI * 2), T[ID.piv] = 1, T[ID.py] = .2 * sin(q * PI), T[ID.alz] = 1.4, T[ID.arz] = -1.4); this.stiff = 1100; this.damp = 60; break;
      case 'fish': (T[ID.arx] = key(s, 0, -.6, .2, .9, .3, .9, .42, -2.4, .75, -1), T[ID.arz] = key(s, 0, -.2, .2, -1.1, .42, .2), T[ID.by] = key(s, 0, 0, .22, -.9, .42, .9, .75, 0), T[ID.bx] = key(s, 0, 0, .22, .25, .42, -.25, .75, 0), T[ID.frx] = 0, T[ID.py] = key(s, .3, 0, .42, .15, .7, 0), T[ID.alz] = .9); break;
      case 'slide': s < .16 ? (T[ID.bx] = -.3, T[ID.alx] = -2.4, T[ID.arx] = -2.4, T[ID.py] = .1) : (T[ID.rx] = 1.42, T[ID.piv] = 1, T[ID.py] = -.24, T[ID.hx] = -.85, T[ID.alx] = .9, T[ID.arx] = .9, T[ID.alz] = 1, T[ID.arz] = -1, T[ID.llx] = .3, T[ID.lrx] = .3, T[ID.rz] = sin(s * 11) * .08); break;
      case 'pitch': (T[ID.arx] = key(s, 0, -.5, .2, 1.4, .24, 1.4, .34, -2.1, .6, -.6), T[ID.frx] = key(s, 0, -.8, .2, -1.6, .34, 0), T[ID.by] = key(s, 0, 0, .2, -.95, .34, .8, .6, 0), T[ID.alx] = -1.4, T[ID.llx] = key(s, 0, 0, .18, -1, .32, 0), T[ID.bx] = key(s, .2, -.15, .34, .45, .6, 0), T[ID.arz] = -.3); break;
      case 'restuff': { const p = s * 18; (T[ID.alx] = -1.35 + sin(p) * .4, T[ID.arx] = -1.35 - sin(p) * .4, T[ID.aly] = -.35, T[ID.ary] = .35, T[ID.alz] = 0, T[ID.arz] = 0, T[ID.flx] = 0, T[ID.frx] = 0, T[ID.bx] = .35, T[ID.brow] = .2, T[ID.hx] = .1); break; }
    }
  }
  apply(m) {
    const b = this.p.bone, r = this.p.rest, x = this.x, g = i => x[ID[i]], U = this.p.U;
    const hp = clamp(m.hp), thin = 1 - (1 - hp) * .1, fl = this.flat, sq = clamp(this.sq + g('puff'), -.55, .5), sy = (1 + sq) * (1 - fl * .1), sx = 1 / Math.sqrt(Math.max(.3, 1 + sq));
    b.root.position.set(g('px'), g('py'), g('pz')); b.root.rotation.set(g('rx'), g('ry') + this.spinY, g('rz'), 'YXZ'); b.root.scale.set(sx, sy, sx);
    const pv = g('piv'); if (Math.abs(pv) > .004) { V.set(0, .6, 0).applyEuler(b.root.rotation); b.root.position.x -= V.x * pv; b.root.position.y += (.6 - V.y) * pv; b.root.position.z -= V.z * pv; }
    b.body.rotation.set(g('bx'), g('by'), g('bz'), 'YXZ');
    // an emptied toy is flat: front to back it has nothing left in it
    b.body.scale.set(thin * (1 + fl * .12), 1, thin * (1 - fl * .62));
    b.head.rotation.set(g('hx'), g('hy'), g('hz'), 'YXZ');
    const tuck = clamp(g('tuck')), lim = 1 - tuck * .82;
    b.head.position.copy(r.head).multiplyScalar(1 - tuck * .45); b.head.scale.setScalar(1 - tuck * (this.p.kind === 'turtle' ? .72 : .1) + g('gh'));
    for (let q = 0; q < 2; q++) { const L = ARMS[q], n = L[0], i = L[1], j = L[2], k = L[3]; b[n].rotation.set(g(i), g(j), g(k), 'ZXY'); b[n].scale.setScalar(lim); }
    b.foreL.rotation.set(g('flx'), 0, g('flz')); b.foreR.rotation.set(g('frx'), 0, g('frz'));
    b.legL.rotation.set(g('llx'), 0, g('llz')); b.legR.rotation.set(g('lrx'), 0, g('lrz')); b.legL.scale.setScalar(lim); b.legR.scale.setScalar(lim * (1 + g('gk'))); b.foreL.scale.setScalar(1 + g('gl')); b.foreR.scale.setScalar(1 + g('gr'));
    if (b.earL) for (let q = 0; q < 2; q++) { const n = EARS[q][0], t = EARS[q][1], s = EARS[q][2]; b[n].rotation.set(this.ear.x * .8, b.tipL ? 0 : this.ear.z * .3 + s * this.ear.x * .5, -this.ear.z * .7 + (b.tipL ? 0 : s * this.lift * .25)); if (b[t]) b[t].rotation.set(this.tip.x * .9, 0, -this.tip.z * .9 - s * .12); }
    if (b.tail) { b.tail.rotation.set(this.tail.x * .7 + g('tx'), this.tail.z + g('ty'), 0); if (b.tail2) b.tail2.rotation.set(this.tail.x * .9, this.tail.z * 1.2 + g('ty') * .8, 0); }
    if (b.t0) for (let i = 0; i < 4; i++) { const w = this.time * 2.4 + i * 1.7, k = clamp(m.speed / 4); b[TENT[i]].rotation.set(sin(w + this.phase) * (.08 + .4 * k) + this.lift * .6, sin(w * .8) * .15, (i % 2 ? -1 : 1) * (this.lift * .5 + (m.act === 'flip' ? 1 : 0))); }
    if (b.nose1) {
      const w = sin(this.time * 2.2) * .1 + this.ear.x * .4, n = g('nx');
      for (let i = 0; i < 3; i++) { const k = NOSE[i]; b[k].position.copy(r[k]); b[k].rotation.set(n * .55 + w, this.ear.z * .3, 0); }
      this.reach += ((m.len || 0) - this.reach) * .6;
      if (this.reach > .3) { b.nose1.rotation.set(-.9, 0, 0); b.nose2.rotation.set(0, 0, 0); b.nose3.rotation.set(0, 0, 0); const d = this.reach / this.p.S.scale; const len = Math.hypot(r.nose2.y, r.nose2.z), dir = d * .5; b.nose2.position.set(0, r.nose2.y / len * dir, r.nose2.z / len * dir); b.nose3.position.set(0, r.nose3.y / len * dir * .3, r.nose3.z / len * dir + dir * .45); }
    }
    if (b.jaw) b.jaw.rotation.x = Math.max(-.05, g('jaw')) + .03;
    const br = g('brow'); b.browL.rotation.z = br; b.browR.rotation.z = -br; b.browL.position.y = r.browL.y + (br > 0 ? .02 : -.015); b.browR.position.y = r.browR.y + (br > 0 ? .02 : -.015);
    const bl = this.blink < 0 ? .12 : 1, open = Math.max(.001, clamp(g('eyes'), .05, 1.1) * bl * (1 - this.cross)); b.eyes.scale.set(this.cross > .9 ? .001 : 1, open, this.cross > .9 ? .001 : 1); b.cross.scale.setScalar(Math.max(.001, this.cross));
    if (b.mouth2) { const f = this.flip > .5; b.mouth.scale.setScalar(f ? .001 : 1); b.mouth2.scale.setScalar(f ? 1 : .001); }
    U.uFlip.value = this.flip; U.uHit.value = this.hit * .14; U.uTorn.value = this.torn < .08 ? -1 : .1 + this.torn * .2; U.uSag.value = this.torn * .55 + fl * .5;
    U.uBlow.value.set(-this.ear.z * .6, -.3 + this.lift * .5, this.ear.x * .8);
  }
}
