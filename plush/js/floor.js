// Everything that tells the player what is about to happen: danger zones, the aim preview, the target,
// the arrow to the coin, the path of a throw and the swipe of a hit.
import * as THREE from '../vendor/three.module.min.js';
import { ARENA, CHUTE, G, aim, dist } from './sim.js';
import { ACTS, throwPlan } from './skills.js';
import { SKILLS } from './toys.js';

const KIND = { cone: 0, line: 1, ring: 2, spot: 3, target: 4, arrow: 5 };
const RED = new THREE.Color(1, .16, .08), BLUE = new THREE.Color(.25, .75, 1), GOLD = new THREE.Color(1, .86, .35), WHITE = new THREE.Color(1, .98, .9);
const VS = 'varying vec2 v,g;uniform float uS;void main(){v=position.xz*uS;g=(modelMatrix*vec4(position,1.)).xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
// v is in metres, +y ahead of the toy. d is the distance to the edge of the shape, negative inside.
const FS = `varying vec2 v,g;uniform float uK,uA,uP,uT,uS;uniform vec2 uQ;uniform vec3 uC;
float box(vec2 p,vec2 b){vec2 d=abs(p)-b;return length(max(d,0.))+min(max(d.x,d.y),0.);}
void main(){if(box(g,vec2(${(ARENA.x - ARENA.corner).toFixed(2)},${(ARENA.z - ARENA.corner).toFixed(2)}))>${ARENA.corner.toFixed(2)})discard;float r=length(v),d,along;
if(uK<.5){float a=atan(abs(v.x),v.y),h=.98;d=max(r-uQ.x,(a-h)*min(r,1.));if(v.y<0.&&a>h)d=max(d,.1);along=r/uQ.x;}
else if(uK<1.5){d=box(v-vec2(0.,uQ.x*.5),vec2(uQ.y*.5,uQ.x*.5)-.12)-.12;along=v.y/uQ.x;}
else if(uK<2.5){d=r-uQ.x;along=r/uQ.x;}
else if(uK<3.5){vec2 q=v-vec2(0.,uQ.y);d=length(q)-uQ.x;along=length(q)/uQ.x;}
else if(uK<4.5){float a=atan(v.y,v.x)+uT*1.6;d=abs(r-uQ.x)-.07;d=max(d,.3-abs(fract(a*.6366)-.5)-.12);along=2.;}
else{vec2 q=v-vec2(0.,uQ.x+.12*sin(uT*7.));float t=max(abs(q.x)*.95+q.y-.55,-q.y-.25);d=max(t,-(abs(q.x)*.95+q.y+.02));along=2.;}
float w=fwidth(d)*.8+.004,in_=1.-smoothstep(-w,w,d);float a;vec3 c=uC;
if(uK>3.5){a=in_;float o=(1.-smoothstep(-w,w,d-.06))-in_;c=mix(c,vec3(.05,.03,.02),o/(o+a+.001));a=max(a,o*.75);}
else{float edge=1.-smoothstep(-w,w,abs(d+.05)-.045);float fill=smoothstep(uP+.02,uP-.02,along);
 float ch=uK>.5&&uK<1.5?smoothstep(.08,.0,abs(fract((v.y-abs(v.x)*.6)*.7-uT*1.6)-.5)-.16)*.35:0.;
 a=in_*(.26+.34*fill+ch*.6);c=mix(c,vec3(1.),edge*.45);a=max(a,edge*.95);}
gl_FragColor=vec4(c,a*uA);
#include <colorspace_fragment>
}`;
const ARC = `varying vec2 v;uniform float uP,uA;uniform vec3 uC;void main(){float r=length(v),a=atan(v.x,v.y)*uA;float h=mix(-1.5,1.9,uP),t=(h-a)/1.7;float body=step(0.,t)*smoothstep(1.,0.,t)*step(abs(a),1.45);float rad=smoothstep(.98,.93,r)*smoothstep(.52+.3*t,.7+.24*t,r);float al=body*rad*(1.-uP*uP);gl_FragColor=vec4(mix(uC,vec3(1.),smoothstep(.75,.95,r)*(1.-t)),al*.95);
#include <colorspace_fragment>
}`;

export class Floor {
  constructor(scene) {
    const plane = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2); { const p = plane.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, 0); }
    this.z = Array.from({ length: 10 }, (_, i) => { const m = new THREE.Mesh(plane, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uK: { value: 0 }, uA: { value: 0 }, uP: { value: 0 }, uT: { value: 0 }, uS: { value: 1 }, uQ: { value: new THREE.Vector2() }, uC: { value: new THREE.Color() } }, vertexShader: VS, fragmentShader: FS })); m.visible = false; m.renderOrder = 2; m.position.y = .045 + i * .002; scene.add(m); return m; });
    this.arcs = Array.from({ length: 8 }, () => { const m = new THREE.Mesh(plane, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uP: { value: 1 }, uA: { value: 1 }, uC: { value: new THREE.Color() } }, vertexShader: 'varying vec2 v;void main(){v=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: ARC })); m.visible = false; m.renderOrder = 9; scene.add(m); return { m, t: 1, sp: 1 }; }); this.ai = 0; this.flipArc = 1;
    this.dots = new THREE.InstancedMesh(new THREE.SphereGeometry(.13, 10, 8), new THREE.MeshBasicMaterial({ toneMapped: false }), 12); this.dots.count = 0; this.dots.frustumCulled = false; this.dots.renderOrder = 9; scene.add(this.dots); this.m4 = new THREE.Matrix4(); this.t = 0; this.n = 0;
  }
  put(kind, x, z, yaw, a, b, colour, p = 1, alpha = 1) {
    if (this.n >= this.z.length) return; const m = this.z[this.n++], u = m.material.uniforms, S = kind === 'line' ? a + .3 : kind === 'spot' ? a + b + .3 : kind === 'arrow' ? a + 1 : a + .4;
    m.visible = true; m.position.x = x; m.position.z = z; m.rotation.y = yaw; m.scale.setScalar(S); u.uS.value = S; u.uK.value = KIND[kind]; u.uQ.value.set(a, b || 0); u.uC.value.copy(colour); u.uP.value = p; u.uA.value = alpha; u.uT.value = this.t;
  }
  swipe(u, heavy, light) { const a = this.arcs[this.ai++ % 8], r = u.def.reach * (heavy ? 1.6 : 1.3) + .25; this.flipArc = -this.flipArc; a.t = 0; a.sp = heavy ? 3.6 : 5; a.u = u; a.m.visible = true; a.m.scale.setScalar(r); a.m.rotation.set(0, u.yaw, light ? 0 : this.flipArc * .22, 'YXZ'); a.y = .75; const f = a.m.material.uniforms; f.uA.value = this.flipArc; f.uC.value.set(u.team ? '#ff9a7a' : '#8fd6ff'); }
  // view: { sel, preview: {key, yaw, d} | null, goal: {x, z} | null }
  update(dt, s, view) {
    this.t += dt; this.n = 0; for (const m of this.z) m.visible = false;
    for (const a of this.arcs) if (a.t < 1) { a.t = Math.min(1, a.t + dt * a.sp); a.m.material.uniforms.uP.value = a.t; a.m.position.set(a.u.rx ?? a.u.x, (a.u.ry ?? 0) + a.y, a.u.rz ?? a.u.z); if (a.t >= 1) a.m.visible = false; }
    this.dots.count = 0; this.chute = false; if (!s || !view) return;
    const me = s.units[view.sel];
    if (me?.alive && s.phase === 'fight') {
      const v = view.preview;
      if (v) { const id = me.def[v.key], [k, a, b] = SKILLS[id].zone; this.put(k, me.rx, me.rz, v.yaw, a, k === 'spot' ? v.d : b, GOLD, 1, 1); }
      else if (me.act?.id === 'carry' && me.hold !== -1) this.path(s, me);
      else if (me.heldBy === -1 && !me.coin) { const t = aim(s, me, 5); if (t) this.put('target', t.rx, t.rz, 0, t.r + .55, 0, t.dizzy > 0 ? GOLD : WHITE, 1, 1); }
      if (view.goal && me.heldBy === -1) { const dx = view.goal.x - me.rx, dz = view.goal.z - me.rz; if (Math.hypot(dx, dz) > 2.4) this.put('arrow', me.rx, me.rz, Math.atan2(dx, dz), 1.45, 0, GOLD, 1, 1); }
    }
    for (const u of s.units) { const a = u.act; if (!a || !SKILLS[a.id] || !ACTS[a.id].wind) continue; const w = ACTS[a.id].wind, fade = a.t < w ? 1 : 1 - (a.t - w) * 5; if (fade <= 0) continue; const [k, q, b] = SKILLS[a.id].zone; if (a.t >= w && k !== 'spot' && k !== 'ring' && k !== 'cone') continue; this.put(k, u.rx, u.rz, u.yaw, q, k === 'spot' ? a.t < w ? a.d ?? 3 : 0 : b, u.team ? RED : BLUE, Math.min(1, a.t / w), fade * (u.team ? 1 : .55)); }
  }
  path(s, u) {
    const p = throwPlan(s, u), T = 2 * p.up / G * 1.06, c = p.d ? GOLD : WHITE; this.chute = !!p.d;
    for (let i = 0; i < 12; i++) { const t = (i + 1 + this.t * 3 % 1) / 12.5 * T; const x = u.rx + Math.sin(p.yaw) * (p.sp * t + .8), z = u.rz + Math.cos(p.yaw) * (p.sp * t + .8); this.dots.setMatrixAt(i, this.m4.makeScale(1, 1, 1).setPosition(x, Math.max(.15, 1.4 + p.up * t - G * t * t / 2), z)); this.dots.setColorAt(i, c); }
    this.dots.count = 12; this.dots.instanceMatrix.needsUpdate = true; this.dots.instanceColor.needsUpdate = true;
  }
}
