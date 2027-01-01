// Turns a sewing pattern (shapes.js) into a skinned mesh with real pile: shells of fur grown from one surface.
import * as THREE from '../vendor/three.module.min.js';
import { SHAPES } from './shapes.js';

let CELL = .052;
export const shared = { uShells: { value: 10 }, uSolid: { value: 0 } };
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
function blob(b, x, y, z) {
  const p = b.p;
  if (b.t === 'e') {
    const dx = x - p[0], dy = y - p[1], dz = z - p[2], a = dx / p[3], c = dy / p[4], d = dz / p[5];
    const k0 = Math.sqrt(a * a + c * c + d * d); if (k0 < 1e-4) return -Math.min(p[3], p[4], p[5]);
    const a2 = a / p[3], c2 = c / p[4], d2 = d / p[5], k1 = Math.sqrt(a2 * a2 + c2 * c2 + d2 * d2);
    return k0 * (k0 - 1) / k1;
  }
  const bx = p[3] - p[0], by = p[4] - p[1], bz = p[5] - p[2], px = x - p[0], py = y - p[1], pz = z - p[2];
  const h = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)));
  return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - (p[6] + (p[7] - p[6]) * h);
}
const field = (B, x, y, z) => { let d = 9; for (const b of B) d = smin(d, blob(b, x, y, z), b.k + .001); return d; };
function normalAt(B, x, y, z, out) {
  const h = .006; let nx = field(B, x + h, y, z) - field(B, x - h, y, z), ny = field(B, x, y + h, z) - field(B, x, y - h, z), nz = field(B, x, y, z + h) - field(B, x, y, z - h);
  const l = Math.hypot(nx, ny, nz) || 1; out[0] = nx / l; out[1] = ny / l; out[2] = nz / l; return out;
}
// Front surface at (x, y), found by walking in from +z.
const surfaceZ = (B, x, y) => { let z = 1.2; for (let i = 0; i < 60; i++) { const d = field(B, x, y, z); if (d < .002) break; z -= d * .8; if (z < -1) break; } return z; };

function surfaceNets(B) {
  const lo = [9, 9, 9], hi = [-9, -9, -9];
  for (const b of B) {
    const p = b.p, pts = b.t === 'e' ? [[p[0] - p[3], p[1] - p[4], p[2] - p[5]], [p[0] + p[3], p[1] + p[4], p[2] + p[5]]] : [0, 3].flatMap((o, i) => [-1, 1].map(s => [p[o] + s * p[6 + i], p[o + 1] + s * p[6 + i], p[o + 2] + s * p[6 + i]]));
    for (const q of pts) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], q[a]); hi[a] = Math.max(hi[a], q[a]); }
  }
  const pad = CELL * 2.2, n = [0, 1, 2].map(a => Math.ceil((hi[a] - lo[a] + 2 * pad) / CELL) + 1), o = lo.map(v => v - pad);
  const [nx, ny, nz] = n, F = new Float32Array(nx * ny * nz), at = (i, j, k) => i + nx * (j + ny * k);
  // coarse pass first: skip cells that are far from the surface
  const S = 4;
  for (let k = 0; k < nz; k += S) for (let j = 0; j < ny; j += S) for (let i = 0; i < nx; i += S) {
    const m = (S - 1) / 2, d = field(B, o[0] + (i + m) * CELL, o[1] + (j + m) * CELL, o[2] + (k + m) * CELL), far = Math.abs(d) > CELL * S * 1.35;
    for (let c = k; c < Math.min(k + S, nz); c++) for (let b = j; b < Math.min(j + S, ny); b++) for (let a = i; a < Math.min(i + S, nx); a++) F[at(a, b, c)] = far ? d : field(B, o[0] + a * CELL, o[1] + b * CELL, o[2] + c * CELL);
  }
  const id = new Int32Array(F.length).fill(-1), P = [], I = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0, x = 0, y = 0, z = 0, c = 0; const v = [];
    for (let q = 0; q < 8; q++) { const f = F[at(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]; v.push(f); if (f < 0) m++; }
    if (m === 0 || m === 8) continue;
    for (let a = 0; a < 8; a++) for (const bit of [1, 2, 4]) { if (a & bit) continue; const b = a | bit; if (v[a] < 0 === v[b] < 0) continue; const t = v[a] / (v[a] - v[b]); x += (a & 1) + (bit === 1 ? t : 0); y += (a >> 1 & 1) + (bit === 2 ? t : 0); z += (a >> 2) + (bit === 4 ? t : 0); c++; }
    id[at(i, j, k)] = P.length / 3; P.push(o[0] + (i + x / c) * CELL, o[1] + (j + y / c) * CELL, o[2] + (k + z / c) * CELL);
  }
  const quad = (a, b, c, d, flip) => flip ? I.push(a, c, b, a, d, c) : I.push(a, b, c, a, c, d);
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const f = F[at(i, j, k)] < 0;
    if (f !== F[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !f);
    if (f !== F[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !f);
    if (f !== F[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !f);
  }
  return { P, I };
}

const lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const inEll = (q, x, y, z) => Math.hypot((x - q[0]) / q[3], (y - q[1]) / q[4], (z - q[2]) / q[5]);

// Hard and felt bits, welded into one mesh. gloss 0..1, team 1 = takes the team colour.
class Bits {
  constructor(names) { this.names = names; this.pos = []; this.nor = []; this.col = []; this.mat = []; this.skin = []; this.idx = []; }
  add(geo, bone, colour, { gloss = 0, team = 0, m } = {}) {
    const g = geo, base = this.pos.length / 3, c = lin(colour), b = this.names.indexOf(bone);
    if (m) g.applyMatrix4(m);
    const P = g.attributes.position, N = g.attributes.normal;
    for (let i = 0; i < P.count; i++) { this.pos.push(P.getX(i), P.getY(i), P.getZ(i)); this.nor.push(N.getX(i), N.getY(i), N.getZ(i)); this.col.push(...c); this.mat.push(gloss, team); this.skin.push(b, 0, 0, 0); }
    if (g.index) for (const i of g.index.array) this.idx.push(base + i); else for (let i = 0; i < P.count; i++) this.idx.push(base + i);
  }
  build() {
    const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n);
    g.setAttribute('position', f(this.pos, 3)); g.setAttribute('normal', f(this.nor, 3)); g.setAttribute('color', f(this.col, 3)); g.setAttribute('aMat', f(this.mat, 2));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.skin, 4)); g.setAttribute('skinWeight', f(this.skin.map((_, i) => i % 4 ? 0 : 1), 4)); g.setIndex(this.idx); return g;
  }
}
const M = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));

const cache = new Map();
export function pattern(kind, cell = .052) {
  const id = kind + cell; if (cache.has(id)) return cache.get(id); CELL = cell;
  const S = SHAPES[kind], B = S.blobs, bones = { ...S.bones };
  const [ex, ey, er] = S.eye;
  Object.assign(bones, { eyes: ['head', 0, ey, .25], cross: ['head', 0, ey, .25], browL: ['head', ex, ey + .12, .3], browR: ['head', -ex, ey + .12, .3], mouth: ['head', 0, .9, .3], mouth2: ['head', 0, .9, .3] });
  const names = Object.keys(bones), at = b => names.indexOf(b);
  const { P, I } = surfaceNets(B), n = P.length / 3;
  const nor = new Float32Array(P.length), col = new Float32Array(P.length), col2 = new Float32Array(P.length), fur = new Float32Array(n), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  const pal = S.palette.map(lin), pal2 = (S.palette2 ?? S.palette).map(lin), N = [0, 0, 0], tmp = new Float32Array(names.length);
  for (let i = 0; i < n; i++) {
    let x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
    for (let q = 0; q < 2; q++) { const d = field(B, x, y, z); normalAt(B, x, y, z, N); x -= N[0] * d; y -= N[1] * d; z -= N[2] * d; }
    P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; nor.set(N, i * 3);
    let dm = 9, cb = 0; const ds = B.map(b => { const d = blob(b, x, y, z); if (d < dm) { dm = d; cb = b.c; } return d; });
    tmp.fill(0); B.forEach((b, j) => { tmp[at(b.bone)] = Math.max(tmp[at(b.bone)], Math.exp(-(ds[j] - dm) * 20)); });
    const top = [...tmp.keys()].sort((a, b) => tmp[b] - tmp[a]).slice(0, 4); let sum = 0; for (const t of top) sum += tmp[t];
    top.forEach((t, j) => { si[i * 4 + j] = t; sw[i * 4 + j] = tmp[t] / sum; });
    let c = [...pal[cb]], c2 = [...pal2[cb]], f = 1;
    for (const d of S.paint) { const k = inEll(d.p, x, y, z), w = 1 - Math.min(1, Math.max(0, (k - .9) / .16)); if (w > 0) { for (let a = 0; a < 3; a++) { c[a] += (pal[d.c][a] - c[a]) * w; c2[a] += (pal2[d.c][a] - c2[a]) * w; } f += (d.fur - f) * w; } }
    // keep the pile short round the eyes
    const de = Math.min(Math.hypot(x - ex, y - ey), Math.hypot(x + ex, y - ey)); if (z > 0 && de < er * 2.4) f *= .3 + .7 * Math.max(0, (de / er - 1) / 1.4);
    if (S.mouth && z > 0) { const dmth = Math.hypot(x - S.mouth[0], (y - S.mouth[1]) * 1.4); if (dmth < .13) f *= .35; }
    col.set(c, i * 3); col2.set(c2, i * 3); fur[i] = f;
  }
  const make = G => { const g = new G(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('color2', new THREE.BufferAttribute(col2, 3)); g.setAttribute('aFur', new THREE.BufferAttribute(fur, 1)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setIndex(I); return g; };
  const out = { S, bones, names, skinGeo: make(THREE.BufferGeometry), furGeo: make(THREE.InstancedBufferGeometry), bits: hardBits(S, B, names).build(), tris: I.length / 3 };
  out.furGeo.instanceCount = shared.uShells.value;
  cache.set(id, out); return out;
}

function hardBits(S, B, names) {
  const b = new Bits(names), [ex, ey, er] = S.eye, sph = (r, w = 14, h = 10) => new THREE.SphereGeometry(r, w, h);
  for (const s of [1, -1]) {
    const z = surfaceZ(B, s * ex, ey);
    b.add(sph(er, 18, 14), 'eyes', '#17110f', { gloss: 1, m: M(s * ex, ey, z + er * .25, 0, 0, 0, 1, 1.12, .75) });
    b.add(sph(er * .3, 8, 6), 'eyes', '#ffffff', { gloss: .6, m: M(s * ex + er * .3, ey + er * .45, z + er * .92, 0, 0, 0, 1, 1, .5) });
    // embroidered cross for a toy that is out
    for (const a of [1, -1]) b.add(new THREE.CapsuleGeometry(er * .28, er * 2, 3, 6), 'cross', '#2a1a17', { m: M(s * ex, ey, z + er * .35, 0, 0, a * Math.PI / 4) });
    b.add(new THREE.CapsuleGeometry(er * .3, er * 1.5, 3, 8), s > 0 ? 'browL' : 'browR', S.palette2 ? '#7d2440' : S.palette[2] === '#ffffff' ? '#a08a72' : new THREE.Color(S.palette[0]).multiplyScalar(.38).getStyle(), { m: M(s * ex * 1.02, ey + er * 2, surfaceZ(B, s * ex, ey + er * 2) + .035, 0, 0, Math.PI / 2 + s * .1) });
  }
  if (S.nose) { const [x, y, rx, ry, c] = S.nose; b.add(sph(1, 16, 12), 'head', c, { gloss: .75, m: M(x, y, surfaceZ(B, x, y) + .01, 0, 0, 0, rx, ry, .04) }); }
  const stitch = (m, bone) => {
    if (!m) return; const [x, y, w, k] = m, pts = [];
    for (let i = -8; i <= 8; i++) { const t = i / 8, dy = k === 'u' ? t * t * w * .55 : k === 'n' ? -t * t * w * .6 : -Math.abs(Math.sin(t * Math.PI)) * w * .45 + .01; pts.push(new THREE.Vector3(x + t * w, y + dy, surfaceZ(B, x + t * w, y + dy) + .024)); }
    b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, .0115, 6), bone, '#2a1a17');
  };
  stitch(S.mouth, 'mouth'); stitch(S.mouth2, 'mouth2');
  if (S.beak) { b.add(sph(1, 16, 10), 'head', '#f7a62b', { m: M(0, 1.1, .4, .12, 0, 0, .115, .055, .16) }); b.add(sph(1, 14, 8), 'head', '#d9822b', { m: M(0, 1.065, .39, .2, 0, 0, .09, .035, .12) }); }
  if (S.fish) {
    const F = (g, c, m, o) => b.add(g, 'fish', c, { m: M(-.7, .3, .22, 1.2, 0, 0).multiply(m), ...o });
    F(sph(1, 18, 12), '#7fc4d6', M(0, 0, .28, 0, 0, 0, .1, .19, .36)); F(sph(1, 14, 10), '#e8f4f2', M(0, -.05, .3, 0, 0, 0, .085, .13, .3));
    F(sph(1, 12, 8), '#3f8fae', M(0, .1, -.12, .7, 0, 0, .035, .1, .2)); F(sph(1, 12, 8), '#3f8fae', M(0, -.08, -.12, -.7, 0, 0, .035, .1, .2)); F(sph(1, 12, 8), '#3f8fae', M(0, .2, .25, -.4, 0, 0, .03, .1, .15));
    for (const s of [1, -1]) F(sph(.035, 10, 8), '#17110f', M(s * .085, .05, .48), { gloss: 1 });
  }
  if (S.spikes) for (const [y, z, r, bone] of [[1.44, -.02, .1, 'head'], [1.3, -.24, .1, 'head'], [.86, -.28, .11, 'body'], [.62, -.36, .11, 'body'], [.56, -.62, .09, 'tail'], [.46, -.86, .07, 'tail2'], [.42, -1.02, .05, 'tail2']]) b.add(new THREE.ConeGeometry(r, r * 2.1, 4, 1).rotateY(0), bone, '#2f9c95', { m: M(0, y + r * .5, z - r * .2, -.55 - (1.4 - y) * .4, 0, 0, .5, 1, 1) });
  if (S.pouch) { b.add(sph(1, 16, 12), 'body', '#e9584c', { m: M(.25, .4, .1, 0, 0, -.2, .1, .13, .13) }); for (const [x, y, z] of [[.27, .52, .1], [.22, .53, .14], [.27, .5, .17], [.3, .51, .05]]) b.add(sph(.055, 8, 6), 'body', '#fffaf0', { m: M(x, y, z) }); b.add(new THREE.TorusGeometry(.3, .018, 6, 28), 'body', '#e9584c', { m: M(0, .62, 0, Math.PI / 2, .62, 0, 1, .92, 1) }); }
  // team scarf, knotted at the side; the octopus gets a headband
  const oct = !!S.palette2, turtle = S.palette[1] === '#8d5a2f', peng = S.beak, y = oct ? .62 : turtle ? .86 : peng ? .97 : .8, r = oct ? .36 : turtle ? .19 : peng ? .33 : .27, zc = turtle ? .08 : 0;
  b.add(new THREE.TorusGeometry(r, .062, 10, 36), 'body', '#ffffff', { team: 1, m: M(0, y, zc, Math.PI / 2, 0, 0, 1, .95, 1.15) });
  const kx = r * .62, kz = zc + r * .82; b.add(sph(1, 12, 10), 'body', '#ffffff', { team: 1, m: M(kx, y - .01, kz, 0, 0, 0, .075, .07, .06) });
  for (const [a, l] of [[.25, .13], [-.2, .11]]) b.add(new THREE.BoxGeometry(.1, l * 2, .03, 1, 3, 1), 'body', '#ffffff', { team: 1, m: M(kx + a * .28, y - l - .02, kz + .035, -.12, .5, a) });
  // the sewn-in label every toy has
  b.add(new THREE.BoxGeometry(.012, .1, .13), 'body', '#fffaf0', { m: M(-.26, .3, -.24, 0, .8, .2) });
  return b;
}

// ---- materials ----
const NOISE = `
float h13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z);}`;

function plushMaterial(U, shell) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.FrontSide });
  if (shell) m.alphaToCoverage = true;
  m.defines = shell ? { SHELL: 1 } : {};
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, shared);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute float aFur; attribute vec3 color2; uniform float uLen,uFlip,uSag,uShells,uTorn; uniform vec3 uBlow; varying vec3 vRest; varying float vL; varying float vF; ${NOISE}`)
      .replace('#include <color_vertex>', '#include <color_vertex>\n vColor=mix(vColor,color2,uFlip);')
      .replace('#include <begin_vertex>', `vec3 transformed=position; vRest=position; vF=aFur;
      #ifdef SHELL
        vL=(float(gl_InstanceID)+1.)/uShells;
      #else
        vL=0.;
      #endif
      float dent=vn(position*7.)*.075+.02;
      transformed-=normal*uSag*dent;
      float torn=smoothstep(.0,.12,uTorn-vn(position*5.1+4.));
      transformed+=normal*uLen*mix(aFur,1.45,torn)*vL+uBlow*vL*vL*uLen;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform float uTorn,uHit,uSolid; uniform vec3 uRim; varying vec3 vRest; varying float vL; varying float vF; ${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float torn=smoothstep(.0,.05,uTorn-vn(vRest*5.1+4.));
      float seam=abs(vRest.x); float groove=smoothstep(.035,.004,seam)*(1.-torn);
      float tone=vn(vRest*9.)*.5+vn(vRest*31.)*.5;
      diffuseColor.rgb*=.86+.28*tone;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.93,.9,.84),torn);
      #ifdef SHELL
        vec3 q=mat3(.80,.36,-.48,-.60,.48,-.64,0.,.80,.60)*vRest*54.+sin(vRest.yzx*21.)*1.1+sin(vRest.zxy*47.)*.35; vec3 cell=floor(q); float h=h13(cell);
        vec3 off=vec3(h13(cell+7.),h13(cell+13.),h13(cell+29.))-.5;
        float tuft=vn(vRest*vec3(30.,17.,30.)+sin(vRest.zxy*9.));
        float d=length(fract(q)-.5-off*.35);
        float tall=(.45+.55*h)*(1.-groove*.9)*(.75+.25*tone);
        float w=mix(.62,.2,vL/tall);
        float fw=max(fwidth(d),.02);
        float far=smoothstep(.28,.85,length(fwidth(vRest))*54.);
        float a=mix(smoothstep(w+fw,w-fw,d)*step(vL,tall),1.-smoothstep(.0,.2,vL-.22-.55*tuft),far);
        if(a<mix(.12,.5,uSolid))discard;
        diffuseColor.a=max(a,uSolid);
      #endif
      #ifdef SHELL
        diffuseColor.rgb*=mix(1.,.66+.6*tuft,far*.85);
      #endif
      diffuseColor.rgb*=mix(.55,1.06,pow(vL,.7));
      float dash=step(.5,fract((vRest.y+vRest.z*.6)*13.));
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.35,smoothstep(.012,.006,seam)*dash*(1.-torn)*.8);`)
      .replace('#include <opaque_fragment>', `
      float ndv=saturate(dot(normal,normalize(vViewPosition)));
      outgoingLight+=diffuseColor.rgb*pow(1.-ndv,2.2)*uRim*(.3+.5*vL);
      outgoingLight=mix(outgoingLight,vec3(1.6,1.5,1.35),uHit);
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => shell ? 'plush-shell' : 'plush-skin';
  return m;
}
function bitsMaterial(U) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aMat; varying vec2 vMat; varying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMat=aMat; vP=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vMat; varying vec3 vP; uniform vec3 uTeam; uniform float uHit;${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb=mix(diffuseColor.rgb,uTeam*(.72+.28*step(.5,fract(atan(vP.x,vP.z)*3.5+vP.y*0.))),vMat.y);
        diffuseColor.rgb*=mix(.82+.3*vn(vP*70.),1.,vMat.x);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.95,.12,vMat.x);')
      .replace('#include <opaque_fragment>', 'outgoingLight=mix(outgoingLight,vec3(1.6,1.5,1.35),uHit*.7);\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'plush-bits';
  return m;
}

// One toy on stage.
export class Plush {
  constructor(kind, team = 0, colour = '#19b5a5') {
    const p = pattern(kind); this.kind = kind; this.p = p; this.S = p.S;
    this.U = { uLen: { value: p.S.fur }, uFlip: { value: 0 }, uSag: { value: 0 }, uTorn: { value: -1 }, uBlow: { value: new THREE.Vector3(0, -.25, 0) }, uHit: { value: 0 }, uRim: { value: new THREE.Color('#ffd9b0').multiplyScalar(.55) }, uTeam: { value: new THREE.Color(colour) } };
    this.bone = {}; this.rest = {}; const list = [];
    for (const n of p.names) { const [parent, x, y, z] = p.bones[n], b = new THREE.Bone(); b.name = n; this.bone[n] = b; list.push(b); const q = parent ? p.bones[parent] : [0, 0, 0, 0]; b.position.set(x - q[1], y - q[2], z - q[3]); this.rest[n] = b.position.clone(); if (parent) this.bone[parent].add(b); }
    this.group = new THREE.Group(); this.group.scale.setScalar(p.S.scale); this.group.add(this.bone.root);
    const inv = p.names.map(n => new THREE.Matrix4().makeTranslation(-p.bones[n][1], -p.bones[n][2], -p.bones[n][3]));
    this.skeleton = new THREE.Skeleton(list, inv);
    const add = (g, m, cast) => { const s = new THREE.SkinnedMesh(g, m); s.bind(this.skeleton, new THREE.Matrix4()); s.frustumCulled = false; s.castShadow = cast; s.receiveShadow = true; this.group.add(s); return s; };
    this.skin = add(p.skinGeo, plushMaterial(this.U, false), true);
    this.fur = add(p.furGeo, plushMaterial(this.U, true), false);
    this.bits = add(p.bits, bitsMaterial(this.U), true);
    this.bone.cross.scale.setScalar(.001); if (this.bone.mouth2) this.bone.mouth2.scale.setScalar(.001);
  }
  dispose() { this.skeleton.dispose(); for (const m of [this.skin, this.fur, this.bits]) m.material.dispose(); }
}
export function setShells(n) { shared.uShells.value = n; for (const p of cache.values()) p.furGeo.instanceCount = n; }
