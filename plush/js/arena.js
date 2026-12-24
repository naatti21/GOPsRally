// The inside of a claw machine in an arcade at night. Everything here is drawn or built in code.
import * as THREE from '../vendor/three.module.min.js';
import { ARENA, CLAW_TOP } from './sim.js';
import { pattern } from './plush.js';
import { IDS } from './toys.js';

const PI = Math.PI;
const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
// points round the glass, t in 0..1, as [x, z, nx, nz]
export function rim(grow = 0, per = 10) {
  const { x, z, corner } = ARENA, hx = x - corner, hz = z - corner, R = corner + grow, out = [];
  for (const [cx, cz, a0] of [[hx, hz, 0], [-hx, hz, PI / 2], [-hx, -hz, PI], [hx, -hz, PI * 1.5]]) for (let i = 0; i <= per; i++) { const a = a0 + i / per * PI / 2; out.push([cx + Math.cos(a) * R, cz + Math.sin(a) * R, Math.cos(a), Math.sin(a)]); }
  return out;
}
const curve = (y, grow, per) => new THREE.CatmullRomCurve3(rim(grow, per).map(([x, z]) => new THREE.Vector3(x, y, z)), true, 'catmullrom', .02);
function shape(grow) { const s = new THREE.Shape(); rim(grow, 16).forEach(([x, z], i) => i ? s.lineTo(x, -z) : s.moveTo(x, -z)); return s; }

function star(g, x, y, r, r2, n = 5, a0 = -PI / 2) { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = a0 + i * PI / n, k = i % 2 ? r2 : r; g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); } g.closePath(); }

export function buildArena(scene, renderer) {
  const A = { group: new THREE.Group(), t: 0, cheer: 0 }, root = A.group; scene.add(root);
  const { x: X, z: Z, chute } = ARENA;

  // ---- what the chrome and glass reflect ----
  const es = new THREE.Scene(); es.background = new THREE.Color('#1c2a30');
  for (const [c, i, x, y, z, w, h] of [['#ffe6bd', 9, 0, 6, 2, 7, 3], ['#ff6a4d', 5, -7, 2, 0, 2, 5], ['#4fd0e0', 5, 7, 2, 0, 2, 5], ['#ffcf5a', 4, 0, 2, -7, 8, 1.2], ['#fff', 3, 3, 4, 7, 2, 3]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, .5), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i) })); m.position.set(x, y, z); m.lookAt(0, 0, 0); es.add(m); }
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(es, .03).texture; scene.environmentIntensity = .55; pm.dispose();

  // ---- arcade hall, out of focus ----
  const hall = canvas(2048, 768, (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#0b1d22'); bg.addColorStop(.55, '#17383d'); bg.addColorStop(.75, '#2b3f3a'); bg.addColorStop(1, '#0d1a1c'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
    let s = 7; const R = () => (s = s * 16807 % 2147483647) / 2147483647;
    const glow = (x, y, r, c, a) => { for (const o of [-w, 0, w]) { const q = g.createRadialGradient(x + o, y, r * .1, x + o, y, r); q.addColorStop(0, c); q.addColorStop(.72, c); q.addColorStop(1, 'transparent'); g.globalAlpha = a; g.fillStyle = q; g.fillRect(x + o - r, y - r, r * 2, r * 2); } g.globalAlpha = 1; };
    const C = ['#ffb84d', '#ff6a4d', '#4fd0c4', '#ffe2a0', '#f7587a', '#7fd8ff'];
    for (let i = 0; i < 16; i++) { const x = i * 128 + R() * 40, y = 300 + R() * 40, c = C[i % 6]; g.globalCompositeOperation = 'source-over'; g.filter = 'blur(10px)'; g.fillStyle = '#0c1719'; g.fillRect(x, y, 90, 330); g.fillStyle = c; g.globalAlpha = .75; g.fillRect(x + 12, y + 30, 66, 70); g.globalAlpha = .5; g.fillRect(x + 6, y - 12, 78, 24); g.globalAlpha = 1; g.filter = 'none'; }
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 120; i++) glow(R() * w, 90 + R() * R() * 430, 8 + R() * 34, C[Math.floor(R() * 6)], .1 + R() * .28);
    for (let i = 0; i < 26; i++) glow(i / 26 * w, 60 + Math.sin(i * 1.7) * 18, 20, '#ffdca0', .5);
  });
  hall.wrapS = THREE.RepeatWrapping; hall.repeat.x = 2;
  const dome = new THREE.Mesh(new THREE.CylinderGeometry(34, 34, 34, 40, 1, true), new THREE.MeshBasicMaterial({ map: hall, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false })); dome.position.y = 1; dome.renderOrder = -5; root.add(dome);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(34, 32).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ toneMapped: false, map: canvas(512, 512, (g, w) => { const q = g.createRadialGradient(w / 2, w / 2, 60, w / 2, w / 2, w / 2); q.addColorStop(0, '#3d2c20'); q.addColorStop(.4, '#1b2624'); q.addColorStop(1, '#0d1a1c'); g.fillStyle = q; g.fillRect(0, 0, w, w); }) })); ground.position.y = -5; root.add(ground);

  // ---- quilted mat ----
  const PX = 110, W = Math.round(X * 2.1 * PX), H = Math.round(Z * 2.1 * PX);
  const mat = canvas(W, H, (g, w, h) => {
    g.fillStyle = '#2c7d86'; g.fillRect(0, 0, w, h); const cx = w / 2, cy = h / 2;
    const quilt = 62; // diamond padding, lit from the upper left
    for (let j = -30; j < 60; j++) for (let i = -30; i < 60; i++) { const x = (i - j) * quilt / 1.0 + cx, y = (i + j) * quilt / 1.0; if (x < -quilt || x > w + quilt || y < -quilt || y > h + quilt) continue; const q = g.createRadialGradient(x - 13, y - 15, 2, x, y, quilt * 1.05); q.addColorStop(0, 'rgba(255,255,255,.17)'); q.addColorStop(.55, 'rgba(255,255,255,.02)'); q.addColorStop(1, 'rgba(0,20,30,.3)'); g.fillStyle = q; g.beginPath(); g.moveTo(x, y - quilt); g.lineTo(x + quilt, y); g.lineTo(x, y + quilt); g.lineTo(x - quilt, y); g.fill(); }
    const patch = (f, fill, dash) => { g.save(); g.shadowColor = 'rgba(0,15,20,.45)'; g.shadowBlur = 14; g.shadowOffsetY = 5; f(1); g.fillStyle = fill; g.fill('evenodd'); g.restore(); if (dash) { g.setLineDash([15, 10]); g.lineWidth = 4; g.strokeStyle = dash; f(.93); g.stroke(); g.setLineDash([]); } };
    // felt ring and star, sewn on
    g.beginPath(); g.arc(cx, cy, 330, 0, PI * 2); g.closePath(); g.moveTo(cx + 285, cy); g.arc(cx, cy, 285, 0, PI * 2, true); g.closePath(); g.save(); g.shadowColor = 'rgba(0,15,20,.4)'; g.shadowBlur = 12; g.shadowOffsetY = 4; g.fillStyle = '#f6e7c6'; g.fill('evenodd'); g.restore(); g.setLineDash([15, 10]); g.lineWidth = 3.5; g.strokeStyle = '#c98f4a'; for (const r of [321, 294]) { g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke(); } g.setLineDash([]);
    patch(k => star(g, cx, cy, 225 * k, 112 * k), '#f3b73e', '#fff3cf');
    for (const [x, c] of [[-1, '#3aa7e8'], [1, '#ea4a42']]) { patch(k => star(g, cx + x * 640, cy - 40, 120 * k, 60 * k), c, '#ffffffcc'); for (const [dx, dy] of [[90, -400], [90, 330]]) patch(k => star(g, cx + x * (640 + dx * .4), cy + dy, 52 * k, 26 * k), c, null); }
    // hazard stripes round the chute
    const u = w / (X * 2.1), hx = (chute.hx + .42) * u, z0 = cy + (chute.z0 - .42) * u; g.save(); g.beginPath(); g.roundRect(cx - hx, z0, hx * 2, h, 26); g.clip(); g.fillStyle = '#ffd13d'; g.fillRect(cx - hx, z0, hx * 2, h); g.strokeStyle = '#26211c'; g.lineWidth = 22; for (let i = -30; i < 40; i++) { g.beginPath(); g.moveTo(cx - hx + i * 46, z0 - 20); g.lineTo(cx - hx + i * 46 - 400, z0 + 380); g.stroke(); } g.restore();
    // fabric grain
    const n = g.getImageData(0, 0, w, h), d = n.data; let s = 9; for (let i = 0; i < d.length; i += 4) { s = s * 16807 % 2147483647; const k = (s / 2147483647 - .5) * 15 + ((i >> 2) % 4 < 2 ? 2 : -2); d[i] += k; d[i + 1] += k; d[i + 2] += k; } g.putImageData(n, 0, 0);
  });
  const fs = shape(.05), hole = new THREE.Path(); hole.moveTo(-chute.hx, -chute.z0); hole.lineTo(-chute.hx, -Z - .0); hole.lineTo(chute.hx, -Z - .0); hole.lineTo(chute.hx, -chute.z0); hole.closePath(); fs.holes.push(hole);
  const fg = new THREE.ShapeGeometry(fs, 1).rotateX(-PI / 2); { const p = fg.attributes.position, uv = fg.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / (X * 2.1) + .5, .5 - p.getZ(i) / (Z * 2.1)); }
  const floor = new THREE.Mesh(fg, new THREE.MeshLambertMaterial({ map: mat })); floor.receiveShadow = true; root.add(floor); A.floor = floor;

  // ---- padded bumper, red body, chrome, bulbs ----
  const red = new THREE.MeshStandardMaterial({ color: '#d6302b', roughness: .32, metalness: .05 }), chrome = new THREE.MeshStandardMaterial({ color: '#e9eef0', roughness: .14, metalness: 1 }), cream = new THREE.MeshStandardMaterial({ color: '#f7e9cb', roughness: .5 });
  const tube = (y, grow, r, m, seg = 8) => { const o = new THREE.Mesh(new THREE.TubeGeometry(curve(y, grow, 10), 140, r, seg, true), m); root.add(o); return o; };
  tube(.12, .16, .24, new THREE.MeshLambertMaterial({ color: '#e8564a' })).receiveShadow = true;
  const band = (y0, y1, g0, g1, m) => { const pts = rim(0, 10), pos = [], idx = [], nor = []; pts.forEach(([x, z, nx, nz]) => { pos.push(x + nx * g0, y0, z + nz * g0, x + nx * g1, y1, z + nz * g1); nor.push(nx, 0, nz, nx, 0, nz); }); const n = pts.length; for (let i = 0; i < n; i++) { const a = i * 2, b = (i + 1) % n * 2; idx.push(a, a + 1, b, b, a + 1, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); const o = new THREE.Mesh(g, m); root.add(o); return o; };
  red.side = THREE.DoubleSide; band(-5, .1, .5, .5, red); { const r = new THREE.Mesh(new THREE.ExtrudeGeometry((() => { const s = shape(.52); s.holes.push(new THREE.Path(rim(.1, 16).map(([x, z]) => new THREE.Vector2(x, -z)))); return s; })(), { depth: .08, bevelEnabled: false }).rotateX(-PI / 2), red); r.position.y = .1; root.add(r); }
  tube(.2, .5, .07, chrome, 6);
  // the roof and the posts on the viewer's side are cut away
  A.cut = new THREE.Plane(new THREE.Vector3(0, 0, -1), -2); renderer.localClippingEnabled = true; const cutChrome = chrome.clone(), cutRed = red.clone(); cutChrome.clippingPlanes = cutRed.clippingPlanes = [A.cut];
  const TOP = 7.3; const lid = []; for (const [y, h, m] of [[TOP, .16, cutChrome], [TOP + .55, .1, cutChrome]]) lid.push(tube(y, .2, h, m, 6)); lid.push(band(TOP, TOP + .55, .2, .2, cutRed));
  const posts = rim(.14, 2).filter((_, i) => i % 3 === 1); for (const [x, z] of posts) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, TOP, 10), cutChrome); p.position.set(x, TOP / 2, z); root.add(p); }
  const bulbGeo = new THREE.SphereGeometry(.085, 8, 6), bulbs = new THREE.InstancedMesh(bulbGeo, new THREE.MeshBasicMaterial({ toneMapped: false }), 80), m4 = new THREE.Matrix4(); const topBulbs = new THREE.InstancedMesh(bulbGeo, new THREE.MeshBasicMaterial({ toneMapped: false, clippingPlanes: [A.cut] }), 80); let n = 0;
  for (const [set, c] of [[bulbs, curve(.26, .34, 10)], [topBulbs, curve(TOP + .28, .3, 10)]]) { n = 0; for (let i = 0; i < 80; i++) { const p = c.getPointAt(i / 80); set.setMatrixAt(n, m4.makeTranslation(p.x, p.y, p.z)); set.setColorAt(n++, new THREE.Color('#ffd27a')); } set.frustumCulled = false; root.add(set); }

  // ---- glass: barely there, but it wobbles and smears where a toy hits it ----
  A.gu = { uT: { value: 0 }, uHit: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 0)) } };
  { const pts = rim(.12, 12), pos = [], uv = [], idx = [], nor = [], n = pts.length, rows = 8; let len = 0; for (let i = 0; i <= n; i++) { const p = pts[i % n], q = pts[(i + n - 1) % n]; if (i) len += Math.hypot(p[0] - q[0], p[1] - q[1]); for (let j = 0; j <= rows; j++) { pos.push(p[0], .1 + j / rows * (TOP - .1), p[1]); nor.push(p[2], 0, p[3]); uv.push(len, j / rows); } } for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) { const a = i * (rows + 1) + j, b = a + rows + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const gm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: A.gu, vertexShader: `varying vec3 vW,vN;varying vec2 vU;uniform vec4 uHit[4];void main(){vec3 p=position;vU=uv;vN=normal;for(int i=0;i<4;i++){float d=distance(p,uHit[i].xyz);p+=normal*uHit[i].w*.3*exp(-d*.9)*sin(d*3.-uHit[i].w*22.);}vW=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: `varying vec3 vW,vN;varying vec2 vU;uniform vec4 uHit[4];void main(){vec3 v=normalize(cameraPosition-vW);float f=pow(1.-abs(dot(v,vN)),3.);float s=smoothstep(.0,.1,sin(vU.x*.75+vU.y*3.4)-.86)+.6*smoothstep(.0,.05,sin(vU.x*.75+vU.y*3.4+.5)-.95);float back=step(0.,-dot(v,vN));float a=.02+f*.16+s*(.05+.05*back);float r=0.;for(int i=0;i<4;i++){float d=distance(vW,uHit[i].xyz);r+=uHit[i].w*smoothstep(.09,.0,abs(d-(1.-uHit[i].w)*2.6));}gl_FragColor=vec4(vec3(.85,.97,1.),min(.7,a+r*.5));}` });
    const o = new THREE.Mesh(g, gm); o.renderOrder = 6; root.add(o); }

  // ---- prize chute ----
  { const root = A.chute = new THREE.Group(); A.group.add(root); const w = chute.hx * 2, d = Z - chute.z0 + .1, cz = (Z + chute.z0) / 2 + .05, dark = canvas(64, 256, (g, a, b) => { const q = g.createLinearGradient(0, 0, 0, b); q.addColorStop(0, '#ff9d2e'); q.addColorStop(.3, '#a33d1a'); q.addColorStop(1, '#130b08'); g.fillStyle = q; g.fillRect(0, 0, a, b); }), m = new THREE.MeshBasicMaterial({ map: dark, side: THREE.BackSide }); const b = new THREE.Mesh(new THREE.BoxGeometry(w, 5, d), m); b.position.set(0, -2.5, cz); root.add(b);
    const acr = new THREE.MeshStandardMaterial({ color: '#ff9a3d', transparent: true, opacity: .34, roughness: .08, side: THREE.DoubleSide, depthWrite: false }), edge = new THREE.MeshBasicMaterial({ color: '#ffb84a', toneMapped: false }), h = ARENA.fence;
    const pane = (pw, x, z, ry) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(pw, h), acr); p.position.set(x, h / 2, z); p.rotation.y = ry; p.renderOrder = 5; root.add(p); const e = new THREE.Mesh(new THREE.BoxGeometry(pw + .06, .07, .07), edge); e.position.set(x, h, z); e.rotation.y = ry; root.add(e); };
    pane(w, 0, chute.z0, 0); pane(d, -chute.hx, cz, PI / 2); pane(d, chute.hx, cz, PI / 2);
    const sign = canvas(512, 128, (g, a, b) => { g.font = '84px Chango, "Baloo 2", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 16; g.lineJoin = 'round'; g.strokeStyle = '#8c1f1a'; g.strokeText('PRIZES', a / 2, b / 2 + 4); g.fillStyle = '#ffe9b8'; g.fillText('PRIZES', a / 2, b / 2 + 4); }); const s = new THREE.Mesh(new THREE.PlaneGeometry(2.5, .62), new THREE.MeshBasicMaterial({ map: sign, transparent: true, toneMapped: false, side: THREE.DoubleSide, depthWrite: false })); s.position.set(0, .42, chute.z0 - .02); s.renderOrder = 7; root.add(s); A.sign = s;
    const glow = new THREE.PointLight('#ff8a2a', 5, 5, 1.6); glow.position.set(0, -.4, cz); root.add(glow); }

  // ---- the claw ----
  { const c = A.claw = new THREE.Group(); root.add(c);
    A.cable = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, 1, 8), new THREE.MeshStandardMaterial({ color: '#2b2f31', roughness: .5 })); root.add(A.cable);
    const hub = new THREE.Mesh(new THREE.SphereGeometry(.34, 20, 14).scale(1, .8, 1), red), cap = new THREE.Mesh(new THREE.CylinderGeometry(.16, .24, .4, 16), chrome); cap.position.y = .34; c.add(hub, cap); A.prongs = [];
    for (let i = 0; i < 3; i++) { const p = new THREE.Group(), pivot = new THREE.Group(); pivot.rotation.y = i / 3 * PI * 2; p.position.set(0, -.08, .26); const pts = [[0, 0], [.42, -.28], [.6, -.8], [.3, -1.28], [.08, -1.36]].map(([z, y]) => new THREE.Vector3(0, y, z)); const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 18, .075, 7), chrome); m.castShadow = true; p.add(m); const tip = new THREE.Mesh(new THREE.SphereGeometry(.1, 10, 8), new THREE.MeshStandardMaterial({ color: '#ffcf4a', roughness: .4 })); tip.position.copy(pts[4]); p.add(tip); pivot.add(p); c.add(pivot); A.prongs.push(p); }
    hub.castShadow = true; A.open = .5;
    A.aim = new THREE.Mesh(new THREE.PlaneGeometry(3, 3).rotateX(-PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uA: { value: 0 }, uLock: { value: 0 }, uT: { value: 0 } }, vertexShader: 'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 v;uniform float uA,uLock,uT;void main(){float r=length(v),a=atan(v.y,v.x);float R=mix(.95,.78,uLock);float ring=smoothstep(.07,.03,abs(r-R))*step(.35,fract(a*1.273+uT*(.4+uLock)));float in_=smoothstep(R,R-.5,r)*.38;float cross=smoothstep(.03,.0,min(abs(v.x),abs(v.y)))*step(r,.3);vec3 c=mix(vec3(1.,.93,.7),vec3(1.,.2,.12),uLock);gl_FragColor=vec4(mix(vec3(0.),c,max(ring,cross)),uA*max(max(ring,cross),in_));}` })); A.aim.position.y = .03; A.aim.renderOrder = 2; root.add(A.aim); }

  // ---- capsules ----
  { const m = new THREE.MeshStandardMaterial({ roughness: .12, metalness: 0, envMapIntensity: 1.6 }); m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <color_fragment>', '#include <color_fragment>\nfloat e=vO.y/.42;float top=smoothstep(.05,.07,e);diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.93,.97,1.),diffuseColor.rgb,.22+.5*smoothstep(.35,.2,length(vO.xz)/.42)),top);diffuseColor.rgb*=1.-.45*smoothstep(.1,.06,abs(e-.02))*(1.-smoothstep(.05,.0,abs(e-.02))*.6);'); };
    A.balls = new THREE.InstancedMesh(new THREE.SphereGeometry(.42, 22, 16), m, 16); const C = ['#ff5a4f', '#ffc531', '#36b8f0', '#ff86b0', '#5fd08a']; for (let i = 0; i < 16; i++) A.balls.setColorAt(i, new THREE.Color(C[i % 5])); A.balls.castShadow = true; A.balls.frustumCulled = false; root.add(A.balls); A.ballQ = Array.from({ length: 16 }, () => new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.random() * 6, Math.random() * 6, 0))); }

  // ---- the other prizes, watching ----
  A.crowdU = { uT: { value: 0 }, uCheer: { value: 0 } }; A.stands = {};
  { const seats = { back: [], left: [], right: [], front: [] }; for (let r = 0; r < 2; r++) { for (let i = 0; i < 9 - r; i++) seats.back.push([(i - (8 - r) / 2) * 1.85, .25 + r * 1.15, -Z - 1.5 - r * 1.35, 0]); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) seats[s < 0 ? 'left' : 'right'].push([s * (X + 1.5 + r * 1.35), .25 + r * 1.15, (i - 2 + r * .4) * 1.85, -s * PI / 2]); }
    const step = new THREE.MeshLambertMaterial({ color: '#8c2a26' });
    for (const side of ['back', 'left', 'right']) { const G = A.stands[side] = new THREE.Group(); root.add(G); for (let r = 0; r < 2; r++) { const L = side === 'back' ? 17.5 : 10.4, b = new THREE.Mesh(new THREE.BoxGeometry(side === 'back' ? L : 1.35, 5.2 + r * 1.15, side === 'back' ? 1.35 : L), step); const o = -(5.2 + r * 1.15) / 2 + .25 + r * 1.15; if (side === 'back') b.position.set(0, o, -Z - 1.5 - r * 1.35); else b.position.set((side === 'left' ? -1 : 1) * (X + 1.5 + r * 1.35), o, 0); G.add(b); }
      IDS.forEach((k, ki) => { const mine = seats[side].filter((_, i) => (i * 5 + side.length * 3) % 8 === ki); if (!mine.length) return; const p = pattern(k, .1);
        for (const [geo, bits] of [[p.skinGeo, 0], [p.bits, 1]]) { const m = new THREE.MeshLambertMaterial({ vertexColors: true }); m.onBeforeCompile = s => { Object.assign(s.uniforms, A.crowdU); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT,uCheer;varying float vH;' + (bits ? 'attribute vec2 aMat;varying float vT;' : '')).replace('#include <begin_vertex>', `vec3 transformed=position;vH=position.y;${bits ? 'vT=aMat.y;' : ''}float ph=instanceMatrix[3].x*3.1+instanceMatrix[3].z*1.7;float j=abs(sin(uT*(4.+uCheer*3.)+ph));transformed.y*=1.+(j-.5)*.05*(1.+uCheer);transformed.y+=j*(.03+uCheer*.55);transformed.x+=sin(uT*2.2+ph)*.07*transformed.y;`); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vH;' + (bits ? 'varying float vT;' : '')).replace('#include <color_fragment>', '#include <color_fragment>\n' + (bits ? 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.95,.75,.3),vT);' : '') + 'diffuseColor.rgb*=.62+.22*vH;'); }; m.customProgramCacheKey = () => 'crowd' + bits;
          const im = new THREE.InstancedMesh(geo, m, mine.length); mine.forEach(([x, y, z, ry], i) => im.setMatrixAt(i, m4.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry + Math.sin(x * 7 + z) * .25, 0)), new THREE.Vector3(1.05, 1.05, 1.05)))); im.frustumCulled = false; G.add(im); } }); } }

  // ---- light ----
  scene.add(new THREE.HemisphereLight('#ffeccc', '#3d6a70', 1.25));
  const key = A.key = new THREE.DirectionalLight('#fff1da', 2.7); key.position.set(-4, 13, 7); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); const sc = key.shadow.camera; sc.left = -10.5; sc.right = 10.5; sc.top = 9; sc.bottom = -9; sc.near = 2; sc.far = 26; key.shadow.bias = -.0006; key.shadow.normalBias = .03; key.shadow.radius = 3; scene.add(key);
  const rimL = new THREE.DirectionalLight('#ff8f6a', .75); rimL.position.set(9, 4, -8); scene.add(rimL); const rimR = new THREE.DirectionalLight('#6ad4ff', .7); rimR.position.set(-9, 4, -7); scene.add(rimR);

  const q = new THREE.Quaternion(), ax = new THREE.Vector3(), v3 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), col = new THREE.Color();
  A.view = (side) => { for (const k in A.stands) A.stands[k].visible = k !== side; side === 'left' ? A.cut.set(new THREE.Vector3(1, 0, 0), -4) : A.cut.set(new THREE.Vector3(0, 0, -1), -2); };
  A.splat = (x, y, z, p) => { const h = A.gu.uHit.value; h.push(h.shift()); h[3].set(x, y, z, Math.min(1, .4 + p * .05)); };
  A.update = (dt, s, k) => {
    A.t += dt; A.crowdU.uT.value = A.t; A.crowdU.uCheer.value += (A.cheer - A.crowdU.uCheer.value) * Math.min(1, dt * 5); A.cheer = Math.max(0, A.cheer - dt * .7);
    for (const h of A.gu.uHit.value) h.w = Math.max(0, h.w - dt * 1.1);
    const hot = s && (s.tilt.mode !== 'idle'), phase = Math.floor(A.t * (hot ? 9 : 3.2)); if (phase !== A.bp) { A.bp = phase; for (let i = 0; i < 80; i++) { const on = (i + phase) % 4 < 2; hot ? col.setRGB(on ? 1.6 : .25, on ? .25 : .05, .05) : col.setRGB(on ? 1.5 : .5, on ? 1.05 : .25, on ? .45 : .08); bulbs.setColorAt(i, col); topBulbs.setColorAt(i, col); } bulbs.instanceColor.needsUpdate = topBulbs.instanceColor.needsUpdate = true; }
    if (!s) return;
    const c = s.claw, L = (a, b) => a + (b - a) * k, x = L(c.px ?? c.x, c.x), y = L(c.py ?? c.y, c.y), z = L(c.pz ?? c.z, c.z);
    const vx = (x - (A.lx ?? x)) / Math.max(dt, .001); A.lx = x; A.sw = (A.sw ?? 0) + (vx * -.05 - (A.sw ?? 0)) * Math.min(1, dt * 5);
    A.claw.position.set(x, y + .62, z); A.claw.rotation.set(0, A.t * .3 * (c.mode === 'idle' || c.mode === 'seek' ? 1 : 0), A.sw);
    A.cable.position.set(x, (y + 1 + 16) / 2, z); A.cable.scale.y = 15 - y;
    const want = c.mode === 'drop' || c.mode === 'lock' ? .75 : c.mode === 'grab' || c.mode === 'lift' || c.mode === 'carry' ? (c.held !== -1 ? .05 : -.18) : c.mode === 'open' ? .8 : .35; A.open += (want - A.open) * Math.min(1, dt * 16); for (const p of A.prongs) p.rotation.x = -A.open;
    const au = A.aim.material.uniforms, on = c.mode === 'seek' ? .75 : c.mode === 'lock' || c.mode === 'drop' ? 1 : 0; au.uA.value += (on - au.uA.value) * Math.min(1, dt * 10); au.uLock.value += ((c.mode === 'seek' ? 0 : 1) - au.uLock.value) * Math.min(1, dt * 12); au.uT.value = A.t; A.aim.position.x = x; A.aim.position.z = z; A.aim.visible = au.uA.value > .02;
    s.balls.forEach((b, i) => { const bx = L(b.px ?? b.x, b.x), by = L(b.py ?? b.y, b.y), bz = L(b.pz ?? b.z, b.z), sp = Math.hypot(b.vx, b.vz); if (sp > .05) { ax.set(b.vz / sp, 0, -b.vx / sp); A.ballQ[i].premultiply(q.setFromAxisAngle(ax, sp / b.r * dt)); } A.balls.setMatrixAt(i, m4.compose(v3.set(bx, by, bz), A.ballQ[i], one)); }); A.balls.instanceMatrix.needsUpdate = true;
  };
  return A;
}
