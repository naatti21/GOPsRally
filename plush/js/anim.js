// Every joint is a spring. A pose only says where a joint would like to be, so nothing ever snaps:
// arms overshoot, ears trail behind, bellies wobble after a landing.
import * as THREE from '../vendor/three.module.min.js';

const CH = ['ry', 'rx', 'rz', 'px', 'py', 'pz', 'bx', 'by', 'bz', 'hx', 'hy', 'hz', 'alx', 'aly', 'alz', 'arx', 'ary', 'arz', 'flx', 'frx', 'flz', 'frz',
  'llx', 'llz', 'lrx', 'lrz', 'tx', 'ty', 'nx', 'jaw', 'brow', 'browy', 'tuck', 'eyes', 'puff', 'piv', 'gl', 'gr', 'gk', 'gh'];
const ID = Object.fromEntries(CH.map((c, i) => [c, i])), N = CH.length;
const sin = Math.sin, cos = Math.cos, PI = Math.PI;
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };
// key(t, t0,v0, t1,v1, ...) piecewise smooth value
const key = (t, ...k) => { if (t <= k[0]) return k[1]; for (let i = 2; i < k.length; i += 2) if (t < k[i]) return k[i - 1] + (k[i + 1] - k[i - 1]) * ease((t - k[i - 2]) / (k[i] - k[i - 2])); return k[k.length - 1]; };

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
    for (const i of [ID.ry, ID.rx]) { while (this.x[i] - T[i] > PI) this.x[i] -= 2 * PI; while (this.x[i] - T[i] < -PI) this.x[i] += 2 * PI; }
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
    const S = this.p.S, g = S.gait, t = this.time, set = (o) => { for (const k in o) T[ID[k]] = o[k]; }, add = (o) => { for (const k in o) T[ID[k]] += o[k]; };
    // standing: breathe, bounce like a boxer when fighting
    const br = sin(t * 2.6), oct = g === 'glide';
    set({ alx: -.55, arx: -.75, alz: .22, arz: -.22, flx: -.75, frx: -.85, bx: .04 + br * .02, hx: -br * .03, hy: sin(t * .7) * .12, py: 0, brow: -.18, puff: br * .012 });
    if (oct) { const w = i => sin(t * 2.4 + i * 1.1) * .16; set({ alx: w(0), arx: w(1), alz: .15 + w(2) * .5, arz: -.15 + w(3) * .5, flx: 0, frx: 0, flz: .3 + w(4), frz: -.3 + w(5), llx: w(1) * .5, lrx: w(3) * .5 }); }
    if (m.calm) { set({ alx: 0, arx: 0, flx: -.12, frx: -.12, alz: .08 + br * .03, arz: -.08 - br * .03, brow: .12 }); if (oct) set({ flz: .2, frz: -.2 }); }
    const sp = m.speed, run = clamp(sp / 3.2);
    if (m.ground && run > .06 && m.state === 'free') {
      const rate = g === 'hop' ? 1.75 : g === 'waddle' ? 2.5 : g === 'stomp' ? 1.9 : 2.1; this.phase += sp * dt * rate; const p = this.phase, s = sin(p), c = cos(p);
      if (g === 'hop') add({ llx: -s * .95 * run, lrx: -s * .95 * run, py: Math.max(0, sin(p + .6)) * .28 * run, bx: .22 * run + s * .1, hx: -.16 * run - s * .08, alx: -.2 - s * .5, arx: -.2 - s * .5 });
      else if (oct) { add({ py: Math.abs(s) * .1 * run, bx: .2 * run, hx: -.12 * run, llx: s * .5 * run, lrx: -s * .5 * run, alz: s * .3, arz: s * .3, rz: c * .05 }); }
      else { const w = g === 'waddle' ? .24 : g === 'stomp' ? .1 : .07; add({ llx: s * .95 * run, lrx: -s * .95 * run, py: Math.abs(c) * .085 * run, rz: s * w * run, bx: .2 * run, hx: -.14 * run, by: s * .2 * run, hy: -s * .16 * run, alx: -s * .7 * run + .3 * run, arx: s * .7 * run + .3 * run }); if (g === 'waddle') add({ alz: .75 * run, arz: -.35 * run, alx: .4, }); }
    }
    if (m.cheer) { const j = Math.abs(sin(t * 7 + this.phase)); set({ alx: -2.7 + sin(t * 14) * .25, arx: -2.7 - sin(t * 14) * .25, alz: .35, arz: -.35, flx: 0, frx: 0, py: j * .35, brow: .3, hx: -.2, llz: .15, lrz: -.15 }); if (oct) set({ alx: 0, arx: 0, alz: 1.2, arz: -1.2, flz: .6 + sin(t * 14) * .4, frz: -.6 - sin(t * 14) * .4 }); this.sq += (j - .5) * .01; return; }
    if (m.state === 'air') set({ alx: -.4, arx: -.4, alz: 1.5 + sin(t * 22) * .3, arz: -1.5 - sin(t * 22 + 1) * .3, llx: -.5 + sin(t * 17) * .3, lrx: .3 - sin(t * 17) * .3, brow: .4 });
    if (m.state === 'tumble') { set({ rx: -1.45, piv: 1, py: m.ground ? -.3 : 0, alx: -.6, arx: -.6, alz: 1.7 + sin(t * 19) * .4, arz: -1.7 - sin(t * 19 + 1) * .4, llx: -.6 + sin(t * 15) * .4, lrx: -.6 - sin(t * 15) * .4, hx: .3, brow: .55 }); }
    if (m.state === 'stun') { this.damp = 14; set({ hz: sin(t * 8) * .38, hx: .2 + cos(t * 8) * .2, bz: sin(t * 8 + .6) * .14, alx: .1, arx: .1, alz: .15, arz: -.15, flx: 0, frx: 0, brow: .5, eyes: .55 }); }
    if (m.state === 'stuck') { this.stiff = 600; this.damp = 40; set({ alx: 0, arx: 0, alz: 1.9, arz: -1.9, llz: .7, lrz: -.7, flx: 0, frx: 0, brow: .6 }); }
    if (m.state === 'held') { set({ alx: -.5 + sin(t * 24) * .5, arx: -.5 + cos(t * 24) * .5, alz: 1.2, arz: -1.2, llx: sin(t * 21) * .7, lrx: -sin(t * 21) * .7, brow: .6, hz: sin(t * 13) * .15, flx: 0, frx: 0 }); }
    if (m.state === 'dizzy') { this.damp = 15; set({ hz: sin(t * 5) * .5, hx: .15 + cos(t * 5) * .28, bz: sin(t * 5 + .7) * .22, bx: cos(t * 5 + .7) * .14, px: sin(t * 5) * .06, alx: .15, arx: .15, alz: .3 + sin(t * 5) * .2, arz: -.3 + sin(t * 5) * .2, flx: 0, frx: 0, llx: sin(t * 5) * .2, lrx: -sin(t * 5) * .2, brow: .6, eyes: .45 }); }
    if (m.state === 'lifted') { this.stiff = 420; this.damp = 30; set({ rx: -1.5, piv: 1, py: -.35, alx: -.3 + sin(t * 20) * .5, arx: -.3 - sin(t * 20) * .5, alz: 1.6, arz: -1.6, llx: sin(t * 18) * .6, lrx: -sin(t * 18) * .6, hx: .3, brow: .6, flx: 0, frx: 0 }); }
    if (m.state === 'claw') { set({ alx: sin(t * 20) * .8, arx: -sin(t * 20) * .8, alz: 2, arz: -2, llx: sin(t * 17) * .8, lrx: -sin(t * 17) * .8, brow: .6, hy: sin(t * 6) * .5, flx: 0, frx: 0, rz: sin(t * 9) * .12 + (m.wig || 0) * sin(t * 34) * .3 }); }
    if (m.state === 'out') { this.stiff = 90; this.damp = 13; set({ rx: -1.5, piv: 1, py: -.44, alx: 0, arx: 0, alz: 1.35, arz: -1.35, flx: 0, frx: 0, llz: .4, lrz: -.4, hz: .3, hx: 0, brow: 0, eyes: .001 }); return; }
    if (m.coin && !m.act) set({ alx: -2.85, arx: -2.85, alz: .25, arz: -.25, flx: -.1, frx: -.1, ...(oct ? { alx: 0, arx: 0, alz: 2.2, arz: -2.2, flz: .5, frz: -.5 } : {}) });
    if (m.act) this.act(m, T, set, dt);
  }
  act(m, T, set, dt) {
    const q = m.at, s = m.t, st = this.p.S.style, oct = st === 'slap'; this.stiff = 950; this.damp = 44; set({ brow: -.45 });
    const right = m.act === 'jab2';
    switch (m.act) {
      case 'jab1': case 'jab2': {
        const w = key(q, 0, 0, .22, -.6, .42, 1, .62, .85, 1, 0), d = right ? 1 : -1; // d: which side leads
        if (st === 'kick') { const L = right ? 'llx' : 'lrx'; set({ [L]: -1.75 * Math.max(0, w) + .5 * Math.max(0, -w), bx: -.35 * Math.max(0, w), py: .1 * Math.max(0, w), by: d * .35 * w, alz: .8, arz: -.8, gk: .4 * Math.max(0, w), pz: .1 * w }); }
        else if (st === 'butt') set({ gh: .14 * Math.max(0, w), pz: .22 * w, bx: .85 * w, hx: .35 * w, by: d * .3 * w, alx: .5 * w - .5, arx: .5 * w - .5, nx: -1.1 * w, jaw: .3 * Math.max(0, -w) });
        else if (oct) { set({ by: -d * 1.05 * w, bx: .2 * w, pz: .15 * w }); right ? set({ alx: -.7 * w, aly: -1.3 * w, flz: .1, gl: .7 * Math.max(0, w) }) : set({ ary: 1.3 * w, arx: -.7 * w, frz: -.1, gr: .7 * Math.max(0, w) }); }
        else { const arm = right ? ['alx', 'flx', 'alz'] : ['arx', 'frx', 'arz']; set({ by: -d * .65 * w, hy: d * .4 * w, bx: .2 * w, [arm[0]]: w > 0 ? -1.75 * w : -.2 - w, [arm[1]]: w > 0 ? -.1 : -1.6, [arm[2]]: 0, pz: .24 * w, [right ? 'gl' : 'gr']: .55 * Math.max(0, w) }); }
        break; }
      case 'heavy': {
        const w = key(q, 0, 0, .3, -1, .48, 1, .68, .9, 1, 0), up = Math.max(0, -w), dn = Math.max(0, w);
        if (st === 'kick') set({ ry: key(q, .12, 0, .6, PI * 2), lrx: -.4 * dn, lrz: -1.5 * dn, gk: .5 * dn, py: .25 * dn, bz: .3 * dn, alz: 1.2, arz: -1.2 });
        else if (st === 'butt') set({ bx: -.55 * up + .95 * dn, hx: -.5 * up + .5 * dn, py: .25 * dn * (1 - q), nx: 1.2 * up - 1.5 * dn, jaw: .7 * up, alx: .7, arx: .7, alz: .6, arz: -.6, gh: .22 * dn, pz: .3 * dn });
        else if (oct) set({ gl: .9 * dn, gr: .9 * dn, pz: .2 * dn, aly: 1.2 * up - 1.6 * dn, ary: -1.2 * up + 1.6 * dn, bx: -.3 * up + .3 * dn, py: .15 * dn });
        else if (st === 'fish') set({ arx: -2.9 * up - .9 * dn, by: .5 * up - .8 * dn, bx: -.2 * up + .4 * dn, frx: -.2, arz: -.2, py: .2 * up });
        else set({ alx: -2.9 * up - 1.05 * dn, arx: -2.9 * up - 1.05 * dn, flx: -.3 * up, frx: -.3 * up, bx: -.35 * up + .6 * dn, hx: -.2 * up + .1 * dn, py: .22 * up, gl: .6 * dn, gr: .6 * dn, pz: .2 * dn });
        break; }
      case 'carry': m.hold ? set({ alx: -2.95, arx: -2.95, alz: .18, arz: -.18, flx: -.1, frx: -.1, hx: -.12, bx: -.08, brow: -.5, rz: sin(s * 11) * .04, ...(oct ? { alx: 0, arx: 0, alz: 2.2, arz: -2.2, flz: .5, frz: -.5 } : {}) }) : s < .2 ? set({ bx: .7, alx: -1.2, arx: -1.2, py: -.1 }) : set({ alx: -1.1, arx: -1.1, bx: .55, flx: 0, frx: 0, pz: .15 }); break;
      case 'lob': set({ arx: key(q, 0, -2.6, .4, -1, 1, -.6), by: key(q, 0, -.4, .4, .5, 1, 0), bx: .25 }); break;
      case 'dodge': { const r = key(q, 0, 0, 1, PI * 2); this.stiff = 1500; this.damp = 75; set({ rx: r, piv: 1, py: -.12, tuck: sin(q * PI) * .5, llx: -1.2, lrx: -1.2, alx: -1.2, arx: -1.2 }); break; }
      case 'hug': m.hold ? set({ alx: -1.45, arx: -1.45, aly: -.55, ary: .55, alz: 0, arz: 0, flx: -.3, frx: -.3, bx: -.12 - .12 * sin(s * 21), hx: .15, brow: -.6, rz: sin(s * 9) * .08 })
        : q < .3 ? set({ alx: -1.5, arx: -1.5, alz: .9, arz: -.9, flx: 0, frx: 0, bx: .25 }) : set({ alx: -2.2, arx: -2.2, bx: .5, flx: 0, frx: 0, brow: 0 }); break;
      case 'flop': m.ground ? (s < .3 ? set({ bx: .5, llx: -.7, lrx: -.7, py: -.12, alx: .8, arx: .8 }) : set({ rx: 1.4, piv: 1, py: -.26, alx: -.2, arx: -.2, alz: 1.6, arz: -1.6, hx: -.6, llz: .4, lrz: -.4 }))
        : set({ rx: key(s, .25, -.2, .75, 1.4), piv: 1, py: 0, alx: -.3, arx: -.3, alz: 1.7, arz: -1.7, llz: .5, lrz: -.5, hx: -.5, brow: .2 }); break;
      case 'dropkick': s < .17 ? set({ bx: .45, llx: -.9, lrx: -.9, py: -.12 }) : s < .62 && !m.ground ? set({ rx: -1.35, piv: 1, py: .1, llx: -.35, lrx: -.35, alx: .3, arx: .3, alz: .9, arz: -.9, hx: .7, gk: .45 }) : set({ rx: key(s, .6, -1.2, .95, 0), piv: 1, py: 0 }); break;
      case 'headhop': set({ llx: -.9, lrx: -.9, bx: .3, alz: 1.4, arz: -1.4, brow: .1 }); break;
      case 'yank': { const w = s < .2 ? -1 : 1; set({ bx: w < 0 ? -.4 : .35, hx: w < 0 ? -.5 : -.12, nx: w < 0 ? 1.1 : -1, alx: .4, arx: .4, alz: .5, arz: -.5 }); if (m.got) set({ bx: -.3, hx: -.25 }); break; }
      case 'stampede': { const p = s * 26; s < .32 ? set({ bx: .55, hx: .2, llx: sin(s * 40) * .6, nx: .7, py: -.05 }) : set({ bx: .7, hx: -.35, llx: sin(p) * 1.2, lrx: -sin(p) * 1.2, py: Math.abs(cos(p)) * .1, alx: 1, arx: 1, nx: -1.3, rz: sin(p) * .06 }); break; }
      case 'shellup': set({ tuck: s < 1.55 ? 1 : 0, bx: .12, py: -.05, eyes: .3 }); break;
      case 'spin': s < .28 ? set({ tuck: .8, rx: -1.2, py: -.1, piv: 1 }) : (this.spinY += dt * 24, set({ tuck: 1, rx: -1.57, py: -.12, piv: 1, eyes: .3 })); break;
      case 'chomp': m.hold ? set({ jaw: .25, hy: sin(s * 21) * .75, by: sin(s * 21) * .4, bx: .1, hx: -.1, brow: -.6, ty: -sin(s * 21) * .8, alz: .6, arz: -.6 }) : set({ jaw: s < .3 ? .95 : .1, hx: s < .16 ? -.5 : .1, bx: s < .16 ? -.2 : .5, alx: -1, arx: -1 }); break;
      case 'tail': { this.stiff = 900; this.damp = 48; set({ ry: key(s, 0, 0, .18, -.7, .5, PI * 2, .72, PI * 2), bx: .35, tx: .1, ty: key(s, 0, 0, .18, .5, .4, -.7, .72, 0), alz: .9, arz: -.9 }); break; }
      case 'slapstorm': { const p = s * 24; set({ aly: -1.1 + sin(p) * .9, ary: 1.1 + sin(p) * .9, alx: -.3, arx: -.3, flz: -.2, frz: .2, gl: .6, gr: .6, by: sin(p) * .45, bx: .25, hy: -sin(p) * .3 }); break; }
      case 'flip': set({ rx: key(q, 0, 0, .9, -PI * 2), piv: 1, py: .2 * sin(q * PI), alz: 1.4, arz: -1.4 }); this.stiff = 1100; this.damp = 60; break;
      case 'fish': set({ arx: key(s, 0, -.6, .2, .9, .3, .9, .42, -2.4, .75, -1), arz: key(s, 0, -.2, .2, -1.1, .42, .2), by: key(s, 0, 0, .22, -.9, .42, .9, .75, 0), bx: key(s, 0, 0, .22, .25, .42, -.25, .75, 0), frx: 0, py: key(s, .3, 0, .42, .15, .7, 0), alz: .9 }); break;
      case 'slide': s < .16 ? set({ bx: -.3, alx: -2.4, arx: -2.4, py: .1 }) : set({ rx: 1.42, piv: 1, py: -.24, hx: -.85, alx: .9, arx: .9, alz: 1, arz: -1, llx: .3, lrx: .3, rz: sin(s * 11) * .08 }); break;
      case 'pitch': set({ arx: key(s, 0, -.5, .2, 1.4, .24, 1.4, .34, -2.1, .6, -.6), frx: key(s, 0, -.8, .2, -1.6, .34, 0), by: key(s, 0, 0, .2, -.95, .34, .8, .6, 0), alx: -1.4, llx: key(s, 0, 0, .18, -1, .32, 0), bx: key(s, .2, -.15, .34, .45, .6, 0), arz: -.3 }); break;
      case 'restuff': { const p = s * 18; set({ alx: -1.35 + sin(p) * .4, arx: -1.35 - sin(p) * .4, aly: -.35, ary: .35, alz: 0, arz: 0, flx: 0, frx: 0, bx: .35, brow: .2, hx: .1 }); break; }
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
    const lp = [['armL', 'alx', 'aly', 'alz'], ['armR', 'arx', 'ary', 'arz']]; for (const [n, i, j, k] of lp) { b[n].rotation.set(g(i), g(j), g(k), 'ZXY'); b[n].scale.setScalar(lim); }
    b.foreL.rotation.set(g('flx'), 0, g('flz')); b.foreR.rotation.set(g('frx'), 0, g('frz'));
    b.legL.rotation.set(g('llx'), 0, g('llz')); b.legR.rotation.set(g('lrx'), 0, g('lrz')); b.legL.scale.setScalar(lim); b.legR.scale.setScalar(lim * (1 + g('gk'))); b.foreL.scale.setScalar(1 + g('gl')); b.foreR.scale.setScalar(1 + g('gr'));
    if (b.earL) for (const [n, t, s] of [['earL', 'tipL', 1], ['earR', 'tipR', -1]]) { b[n].rotation.set(this.ear.x * .8, b.tipL ? 0 : this.ear.z * .3 + s * this.ear.x * .5, -this.ear.z * .7 + (b.tipL ? 0 : s * this.lift * .25)); if (b[t]) b[t].rotation.set(this.tip.x * .9, 0, -this.tip.z * .9 - s * .12); }
    if (b.tail) { b.tail.rotation.set(this.tail.x * .7 + g('tx'), this.tail.z + g('ty'), 0); if (b.tail2) b.tail2.rotation.set(this.tail.x * .9, this.tail.z * 1.2 + g('ty') * .8, 0); }
    if (b.t0) for (let i = 0; i < 4; i++) { const w = this.time * 2.4 + i * 1.7, k = clamp(m.speed / 4); b['t' + i].rotation.set(sin(w + this.phase) * (.08 + .4 * k) + this.lift * .6, sin(w * .8) * .15, (i % 2 ? -1 : 1) * (this.lift * .5 + (m.act === 'flip' ? 1 : 0))); }
    if (b.nose1) {
      const w = sin(this.time * 2.2) * .1 + this.ear.x * .4, n = g('nx');
      for (const k of ['nose1', 'nose2', 'nose3']) { b[k].position.copy(r[k]); b[k].rotation.set(n * .55 + w, this.ear.z * .3, 0); }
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
