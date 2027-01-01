// The arrow on the mat that shows where to go, and the swipe a strike leaves in the air.
import * as THREE from '../vendor/three.module.min.js';

const ARROW = `varying vec2 v;uniform float uT;void main(){vec2 q=v*2.2-vec2(0.,1.2+.12*sin(uT*7.));float t=max(abs(q.x)*.95+q.y-.55,-q.y-.25);float d=max(t,-(abs(q.x)*.95+q.y+.02)),w=fwidth(d)*.8+.004,a=1.-smoothstep(-w,w,d),o=(1.-smoothstep(-w,w,d-.06))-a;gl_FragColor=vec4(mix(vec3(1.,.86,.35),vec3(.05,.03,.02),o/(o+a+.001)),max(a,o*.75));
#include <colorspace_fragment>
}`;
const ARC = `varying vec2 v;uniform float uP,uA;uniform vec3 uC;void main(){float r=length(v),a=atan(v.x,v.y)*uA;float h=mix(-1.5,1.9,uP),t=(h-a)/1.7;float body=step(0.,t)*smoothstep(1.,0.,t)*step(abs(a),1.45);float rad=smoothstep(.98,.93,r)*smoothstep(.52+.3*t,.7+.24*t,r);float al=body*rad*(1.-uP*uP);gl_FragColor=vec4(mix(uC,vec3(1.),smoothstep(.75,.95,r)*(1.-t)),al*.8);
#include <colorspace_fragment>
}`, VS = 'varying vec2 v;void main(){v=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
// how the arc of each strike lies: height, tilt forward, tilt sideways, size
const TILT = { hook: [.95, 0, .1, 1.5], backfist: [1.05, 0, -.1, 1.55], round: [1, 0, .5, 1.8], spinkick: [1, 0, .5, 1.85], sweep: [.2, 0, 0, 1.9], upper: [.95, 0, 1.45, 1.5], upper2: [.95, 0, 1.45, 1.5], kick: [.7, 0, 1.2, 1.6], shin: [.35, 0, .5, 1.5], tail: [.6, 0, .1, 2.2], fish: [1, 0, .9, 2.1], slapstorm: [.8, 0, .4, 1.6], superman: [1.1, 0, 1.3, 1.4], flykick: [.8, 0, 1, 1.6], elbow: [.7, 0, 1.4, 1.5] };

export class Floor {
  constructor(scene) {
    const plane = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), mat = (u, f) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: u, vertexShader: VS, fragmentShader: f });
    this.arrow = new THREE.Mesh(plane, mat({ uT: { value: 0 } }, ARROW)); this.arrow.visible = false; this.arrow.position.y = .05; this.arrow.scale.setScalar(2.2); this.arrow.renderOrder = 2; scene.add(this.arrow);
    this.arcs = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(plane, mat({ uP: { value: 1 }, uA: { value: 1 }, uC: { value: new THREE.Color() } }, ARC)); m.visible = false; m.renderOrder = 9; scene.add(m); return { m, t: 1, sp: 1, y: 0, u: null }; }); this.i = 0; this.flip = 1; this.t = 0;
  }
  swipe(u, id, heavy) {
    const T = TILT[id]; if (!T) return; const a = this.arcs[this.i++ % 6]; this.flip = id === 'slapstorm' ? -this.flip : 1; a.t = 0; a.sp = heavy ? 3.4 : 5; a.u = u; a.y = T[0]; a.m.visible = true; a.m.scale.setScalar(T[3] + u.def.reach); a.m.rotation.set(T[1], u.yaw, T[2] * this.flip, 'YXZ');
    const f = a.m.material.uniforms; f.uA.value = this.flip; f.uC.value.set(u.fury > 0 ? '#8fd0ff' : u.team ? '#ff9a7a' : '#8fd6ff');
  }
  update(dt, me, at) {
    this.t += dt; for (const a of this.arcs) if (a.t < 1) { a.t = Math.min(1, a.t + dt * a.sp); a.m.material.uniforms.uP.value = a.t; a.m.position.set(a.u.rx ?? a.u.x, (a.u.ry ?? 0) + a.y, a.u.rz ?? a.u.z); if (a.t >= 1) a.m.visible = false; }
    const A = this.arrow; A.visible = !!at && !!me; if (!A.visible) return; const dx = at.x - me.rx, dz = at.z - me.rz; if (Math.hypot(dx, dz) < 1.8) { A.visible = false; return; } A.position.x = me.rx; A.position.z = me.rz; A.rotation.y = Math.atan2(dx, dz); A.material.uniforms.uT.value = this.t;
  }
}
