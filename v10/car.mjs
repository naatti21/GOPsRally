// Four original wide-arch rally cars: Kettu (fox) a hatchback, Susi (wolf) a
// saloon, Ilves (lynx) a small coupe, Karhu (bear) a pickup. They share the
// chassis, so they differ in body, colour and name only. Body space matches the
// physics chassis: +z forward, y=0 at the centre of mass, ground at GROUND.
import {createMesh,mixColor} from "./mesh.mjs";
// The car is drawn a touch larger than its physics box so it reads on a phone.
export const WHEEL_VISUAL=.63, CAR_SCALE=1.12, WHEEL_X=1.47, WHEEL_Z=2.2;
// The body sits a little high, as on a gravel set-up. SEAT lifts the drawn body
// from the simulated centre of mass so that its tyres stand on the simulated road.
export const GROUND=-1.09, SEAT=-CAR_SCALE*GROUND-1.03;
// Axle height at rest, how far a wheel may move from it, and the arch that has
// room for all of it. suspension.mjs keeps the wheels inside these limits.
export const WHEEL_REST=GROUND+WHEEL_VISUAL, BUMP=.23, DROOP=.30;
export const ARCH={y:-.40,inner:.81,outer:.89,from:1.04};
const DARK=[.05,.055,.07],SKY=[.10,.16,.22],STEEL=[.62,.64,.68];

// Half sections: z, then [x,y] for sill, waist, belt, shoulder and deck centre height.
const HULL=[
  [-2.93,[1.22,-.40],[1.38,-.14],[1.40,.14],[1.26,.40],.43],
  [-2.60,[1.36,-.58],[1.50,-.16],[1.51,.17],[1.38,.45],.49],
  [-1.60,[1.40,-.64],[1.53,-.16],[1.53,.18],[1.40,.44],.47],
  [-.30,[1.40,-.66],[1.51,-.18],[1.50,.15],[1.38,.38],.42],
  [.95,[1.40,-.66],[1.51,-.18],[1.50,.13],[1.37,.35],.41],
  [1.70,[1.40,-.62],[1.51,-.18],[1.50,.10],[1.34,.30],.38],
  [2.45,[1.34,-.58],[1.48,-.20],[1.46,.04],[1.27,.21],.29],
  [2.82,[1.24,-.54],[1.40,-.24],[1.38,-.02],[1.18,.12],.19],
  [3.00,[1.08,-.48],[1.25,-.26],[1.22,-.08],[1.02,.03],.09]
];

// The same chassis with another profile: [z, lift of belt, shoulder and deck].
const reshape=lifts=>HULL.map(([z,sill,waist,belt,shoulder,deck],i)=>
  [z,sill,waist,[belt[0],belt[1]+lifts[i]*.5],[shoulder[0],shoulder[1]+lifts[i]],deck+lifts[i]]);
const ring=(y,x0,z0,x1,z1)=>[[-x0,y,z0],[x0,y,z0],[x1,y,z1],[-x1,y,z1]];
// colours: main, second, trim. windows: side glass from the back to the front.
export const BODIES={
  kettu:{colours:[[1,.36,.05],[1,.95,.84],[.075,.115,.21]],hull:HULL,
    base:ring(.36,1.27,-2.18,1.30,1.12),mid:ring(.94,1.08,-1.66,1.05,.20),top:ring(1.06,.92,-1.48,.90,.02),
    windows:[[.13,.38],[.42,.83]],number:-.88},
  susi:{colours:[[.86,.93,1],[.16,.44,.86],[.05,.10,.26]],hull:reshape([.05,.03,-.04,-.01,-.01,-.01,.03,.07,.08]),
    base:ring(.33,1.26,-1.86,1.29,1.10),mid:ring(.86,1.06,-1.10,1.03,.12),top:ring(.97,.92,-.92,.90,-.06),
    windows:[[.24,.50],[.54,.85]],number:-.50},
  ilves:{colours:[[1,.76,.06],[.13,.13,.15],[.07,.07,.09]],hull:reshape([-.17,-.12,.02,.02,.02,.05,.07,-.01,-.09]),
    base:ring(.36,1.22,-2.42,1.28,1.22),mid:ring(1.02,.99,-1.22,1.00,.42),top:ring(1.15,.80,-.98,.82,.20),
    windows:[[.34,.84]],number:-.40},
  karhu:{colours:[[.07,.36,.22],[.96,.88,.66],[.76,.52,.14]],hull:reshape([.10,.10,.12,.10,.08,.12,.17,.17,.14]),
    base:ring(.42,1.30,-.62,1.32,1.24),mid:ring(1.10,1.16,-.50,1.13,.52),top:ring(1.22,1.04,-.40,1.02,.36),
    windows:[[.12,.84]],number:-.02}
};
export function buildCar(id="kettu"){
  const body=BODIES[id],{hull:HULL,base,mid,top,colours:[FOX,CREAM,NAVY]}=body,plain=id==="kettu",roofY=top[0][1];
  const m=createMesh();
  const point=(row,i,side)=>i<4?[row[i+1][0]*side,row[i+1][1],row[0]]:[0,row[5],row[0]];
  for(let k=0;k<HULL.length-1;k++){
    const a=HULL[k],b=HULL[k+1];
    for(const side of [-1,1])for(let i=0;i<4;i++){
      m.paint(i===0?CREAM:FOX,"paint");
      const p=point(a,i,side),q=point(b,i,side),r=point(b,i+1,side),s=point(a,i+1,side);
      if(side>0)m.quad(p,s,r,q);else m.quad(p,q,r,s);
    }
  }
  for(const [row,dir] of [[HULL[0],-1],[HULL.at(-1),1]]){
    m.paint(dir>0?CREAM:FOX,"paint");
    for(const side of [-1,1]){
      const c=[0,-.42,row[0]];
      for(let i=0;i<4;i++){
        const p=point(row,i,side),q=point(row,i+1,side);
        if(side*dir>0)m.tri(c,p,q);else m.tri(c,q,p);
      }
    }
  }
  // Greenhouse: body-coloured frame, glass laid just outside it.
  const wall=(A,B)=>{for(let i=0;i<4;i++){const j=(i+1)%4;m.quad(A[j],A[i],B[i],B[j]);}};
  m.paint(FOX,"paint");wall(base,mid);
  m.paint(CREAM,"paint");wall(mid,top);m.quad(top[3],top[2],top[1],top[0]);
  m.soften(0,34);
  const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  const glass=(i,u0,u1,v0,v1,out)=>{
    const j=(i+1)%4,at=(u,v)=>{const p=lerp(lerp(base[i],base[j],u),lerp(mid[i],mid[j],u),v);return [p[0]+out[0],p[1]+out[1],p[2]+out[2]];};
    m.quad(at(u1,v0),at(u0,v0),at(u0,v1),at(u1,v1));
  };
  m.paint(SKY,"glass");
  glass(2,.045,.955,.10,.95,[0,.012,.016]);
  glass(0,.07,.93,.30,.92,[0,.012,-.016]);
  for(const [i,x] of [[1,.018],[3,-.018]]){
    const flip=i===3?u=>1-u:u=>u;
    for(const [a,b] of body.windows){const u=flip(a),v=flip(b);glass(i,Math.min(u,v),Math.max(u,v),.16,.90,[x,.006,0]);}
  }
  if(plain)m.print("ridge",[-.98,.80,.462],[.98,.80,.462],[.93,.915,.262],[-.93,.915,.262]);
  else {
    const strip=(u,v)=>{const p=lerp(lerp(base[2],base[3],u),lerp(mid[2],mid[3],u),v);return [p[0],p[1]+.02,p[2]+.03];};
    m.print("ridge",strip(.93,.76),strip(.07,.76),strip(.07,.96),strip(.93,.96));
  }
  // Cream blaze up the bonnet with navy edges: the fox's face from above.
  const deck=(x,z,lift)=>{
    let k=0;while(k<HULL.length-2&&HULL[k+1][0]<z)k++;
    const a=HULL[k],b=HULL[k+1],t=(z-a[0])/(b[0]-a[0]);
    const sx=a[4][0]+(b[4][0]-a[4][0])*t,sy=a[4][1]+(b[4][1]-a[4][1])*t,cy=a[5]+(b[5]-a[5])*t;
    return [x,cy+(sy-cy)*Math.abs(x)/sx+lift,z];
  };
  const stripe=(x0a,x1a,za,x0b,x1b,zb,lift)=>{
    const n=6;
    for(let i=0;i<n;i++){
      const t=i/n,u=(i+1)/n,z=za+(zb-za)*t,w=za+(zb-za)*u;
      const f=(a,b,k)=>a+(b-a)*k;
      m.quad(deck(f(x0a,x0b,t),z,lift),deck(f(x0a,x0b,u),w,lift),deck(f(x1a,x1b,u),w,lift),deck(f(x1a,x1b,t),z,lift));
    }
  };
  m.paint(NAVY,"paint");for(const s of [-1,1]){
    if(s>0){stripe(.0,.58,1.16,.0,1.0,2.96,.014);}else stripe(-.58,0,1.16,-1.0,0,2.96,.014);
  }
  m.paint(CREAM,"paint");for(const s of [-1,1]){
    if(s>0)stripe(0,.42,1.16,0,.80,2.98,.026);else stripe(-.42,0,1.16,-.80,0,2.98,.026);
  }
  if(plain)m.print("fox",[-.33,.442,1.52],[.33,.442,1.52],[.33,.40,2.16],[-.33,.40,2.16]);
  else m.print(id+"Face",deck(-.33,1.52,.042),deck(.33,1.52,.042),deck(.33,2.16,.05),deck(-.33,2.16,.05));
  m.paint(DARK,"rubber");
  for(const s of [-1,1])for(const z of [1.36,1.56])m.box(s*.88,plain?.40:deck(.88,z,.02)[1],z,.44,.05,.09);
  // Roof: number, twin ear scoops and aerial.
  {const y=roofY+.015,z=body.number,r=plain?.42:.36;m.print("seven",[-r,y,z-r],[r,y,z-r],[r,y,z+r],[-r,y,z+r]);}
  if(id==="kettu"||id==="ilves")for(const s of [-1,1]){
    m.at(0,roofY-1.06,plain?0:.18);
    m.paint(NAVY,"paint").box(s*.56,1.13,-.16,.40,.17,.46,.72);
    m.paint(DARK,"rubber").box(s*.56,1.13,.075,.29,.10,.03);
    m.at();
  }
  m.paint(DARK).tube(.62,roofY-.02,plain?-1.2:top[0][2]+.1,.018,roofY+.89,.008,4,false,.62,plain?-1.5:top[0][2]-.2);
  for(const s of [-1,1]){
    // Boxed arches, with a dark well painted on the flank behind each tyre.
    for(const z of [-2.2,2.2]){
      const n=10,cy=ARCH.y,flare=ARCH,from=m.verts.length;
      for(let i=0;i<n;i++){
        const a=.05+(Math.PI-.10)*i/n,b=.05+(Math.PI-.10)*(i+1)/n;
        const P=(t,r,x)=>[s*x,cy+Math.sin(t)*r,z+Math.cos(t)*r];
        const face=(p,q,r,t)=>s>0?m.quad(t,r,q,p):m.quad(p,q,r,t);
        m.paint(DARK,"rubber");
        if(s>0)m.tri([s*1.545,cy,z],P(b,flare.inner,1.545),P(a,flare.inner,1.545));else m.tri([s*1.545,cy,z],P(a,flare.inner,1.545),P(b,flare.inner,1.545));
        face(P(b,flare.inner,1.50),P(a,flare.inner,1.50),P(a,flare.inner,1.83),P(b,flare.inner,1.83));
        m.paint(NAVY,"paint");
        face(P(b,flare.inner,1.83),P(a,flare.inner,1.83),P(a,flare.outer,1.80),P(b,flare.outer,1.80));
        m.paint(FOX,"paint");
        face(P(b,flare.outer,1.80),P(a,flare.outer,1.80),P(a,flare.outer+.05,1.30),P(b,flare.outer+.05,1.30));
        // The crown runs in over the bonnet and closes there: under it the tyre has room to rise.
        if(i>0&&i<n-1){
          face(P(b,flare.outer+.05,1.30),P(a,flare.outer+.05,1.30),P(a,flare.outer+.01,flare.from),P(b,flare.outer+.01,flare.from));
          face(P(b,flare.outer+.01,flare.from),P(a,flare.outer+.01,flare.from),P(a,.45,flare.from),P(b,.45,flare.from));
        }
      }
      m.soften(from,40);
    }
    // Flank: navy sweep, door number, name plate, sill skirt, mirror, handle.
    const X=x=>s*x,panel=(name,z0,z1,y0,y1,x0,x1)=>{
      const near=s>0?z0:z1,far=s>0?z1:z0;
      m.print(name,[X(x0),y0,near],[X(x0),y0,far],[X(x1),y1,far],[X(x1),y1,near]);
    };
    panel("seven",-.62,.10,-.17,.16,1.545,1.53);
    panel(id,.18,1.18,-.17,.13,1.545,1.53);
    m.paint(NAVY,"paint").box(X(1.44),-.63,0,.26,.13,2.75);
    m.paint(NAVY,"paint").box(X(1.52),.42,.72,.36,.17,.22);
    m.paint(STEEL,"metal").box(X(1.52),.44,.60,.27,.11,.02);
    m.paint(NAVY,"paint").box(X(1.525),.215,-.35,.03,.05,1.9);
    // Mud flaps.
    m.paint([.92,.14,.08],"rubber").box(X(1.55),-.72,-2.98,.48,.42,.05);
    m.paint([.92,.14,.08],"rubber").box(X(1.55),-.72,1.42,.42,.36,.05);
    // Lamps: a slanted eye each side plus rally pods on the nose.
    m.paint([1,.93,.72],"lamp");
    const L=(x,y,z)=>[X(x),y,z],eye=[L(1.02,-.09,3.02),L(1.36,-.05,2.86),L(1.30,.07,2.80),L(1.0,.02,2.99)];
    if(s>0)m.quad(eye[1],eye[0],eye[3],eye[2]);else m.quad(...eye);
    for(const x of [.27,.74]){
      m.paint(DARK,"rubber");disc(m,X(x),.12,2.93,.225,.14,10);
      m.paint([1,.80,.42],"lamp",p=>Math.hypot(p[0]-X(x),p[1]-.12)<.05?[1,.96,.80]:[.86,.60,.34]);disc(m,X(x),.12,3.03,.165,.05,10);
    }
    m.paint([1,.10,.05],"brake").box(X(1.04),.20,-2.95,.52,.20,.07);
    m.paint([1,.62,.12],"lamp").box(X(1.04),.05,-2.95,.52,.07,.06);
    // Wing: end plates and struts.
    if(plain){
      m.paint(NAVY,"paint").box(X(.72),.74,-2.62,.09,.66,.34);
      m.paint(CREAM,"paint").box(X(1.50),1.06,-2.74,.07,.44,.86);
    }
    m.paint(STEEL,"metal").tube(X(.62),-.52,-3.02,.09,-.52,.09,6);
  }
  if(plain){
    m.paint(FOX,"paint").box(0,1.10,-2.70,2.94,.08,.62);
    m.paint(CREAM,"paint").box(0,1.19,-2.99,2.94,.16,.08);
    m.print("gops",[-1.30,1.147,-2.93],[1.30,1.147,-2.93],[1.30,1.147,-2.44],[-1.30,1.147,-2.44]);
  }else TAILS[id](m,body,deck);
  // Tail: dark rear panel with a name strip and hatch glass surround.
  m.paint(NAVY,"paint").box(0,.10,-2.935,1.54,.42,.03);
  m.print(id,[-.62,.17,-2.957],[.62,.17,-2.957],[.62,.30,-2.957],[-.62,.30,-2.957]);
  if(plain){m.paint(DARK,"rubber");for(const x of [-.5,0,.5])m.box(x,.50,-2.38,.34,.03,.26);}
  // Nose: grille, lower intake, skid plate. Tail: plate, diffuser.
  m.paint(DARK,"rubber").box(0,-.09,3.02,1.62,.15,.05);
  m.paint(DARK,"rubber").box(0,-.33,2.99,1.80,.16,.10);
  m.paint(STEEL,"metal").box(0,-.56,2.62,1.9,.05,.85);
  m.print("plate",[-.30,-.09,-2.957],[.30,-.09,-2.957],[.30,.11,-2.957],[-.30,.11,-2.957]);
  m.paint(DARK,"rubber").box(0,-.42,-2.90,2.1,.24,.14);
  m.paint(DARK,"rubber").box(0,-.60,0,2.6,.10,5.0);
  return m;
}
// What sits behind the cabin of each car.
const TAILS={
  susi(m,{colours:[MAIN,SECOND,TRIM]},deck){
    // A low wing across the boot lid, and a name on the lid.
    for(const s of [-1,1])m.paint(TRIM,"paint").box(s*.86,.60,-2.72,.08,.26,.30);
    m.paint(SECOND,"paint").box(0,.75,-2.76,2.62,.07,.46);
    m.paint(MAIN,"paint").box(0,.81,-2.97,2.62,.10,.06);
    m.print("gops",[-1.0,.79,-2.92],[1.0,.79,-2.92],[1.0,.79,-2.56],[-1.0,.79,-2.56]);
    m.print("susi",deck(-.40,-2.46,.02),deck(.40,-2.46,.02),deck(.40,-2.06,.02),deck(-.40,-2.06,.02));
  },
  ilves(m,{mid,top,colours:[,SECOND]},deck){
    // A lip at the end of the roof and a duck tail where the back ends.
    m.paint(SECOND,"paint").box(0,mid[0][1]+.10,(mid[0][2]+top[0][2])/2-.16,1.74,.06,.42);
    m.paint(SECOND,"paint").box(0,deck(0,-2.8,0)[1]+.06,-2.82,2.30,.13,.24,.86);
    m.paint(DARK,"rubber");for(const x of [-.5,0,.5])m.box(x,deck(0,-2.56,0)[1]+.02,-2.56,.34,.03,.12);
  },
  karhu(m,{colours:[MAIN,SECOND,TRIM]},deck){
    // An open bed with a spare wheel, a roll bar with lamps and a bumper bar.
    const y=deck(0,-1.8,0)[1];
    m.paint(DARK,"rubber").box(0,y+.025,-1.80,2.16,.03,2.06);
    for(const s of [-1,1])m.paint(MAIN,"paint").box(s*1.20,y+.12,-1.80,.24,.30,2.16);
    m.paint(MAIN,"paint").box(0,y+.12,-2.82,2.60,.30,.14);
    m.paint(SECOND,"paint").box(0,y+.285,-2.82,2.62,.05,.18);
    for(const s of [-1,1]){
      m.paint(SECOND,"paint").box(s*1.20,y+.285,-1.80,.27,.05,2.16);
      m.paint(TRIM,"metal").tube(s*1.02,y,-.88,.065,1.36,.065,6);
      m.paint(TRIM,"metal").tube(s*1.02,1.30,-.88,.055,y+.1,.055,6,false,s*1.02,-2.2);
    }
    m.paint(TRIM,"metal").box(0,1.37,-.88,2.17,.12,.12);
    for(const x of [-.72,-.24,.24,.72]){
      m.paint(DARK,"rubber");disc(m,x,1.53,-.76,.17,.14,8);
      m.paint([1,.93,.72],"lamp");disc(m,x,1.53,-.74,.13,.03,8);
      m.paint(DARK,"rubber").box(x,1.53,-.90,.26,.26,.04);
    }
    m.paint(DARK,"rubber").tube(.1,y+.03,-1.75,.62,y+.31,.62,12,true);
    m.paint(SECOND,"metal").tube(.1,y+.31,-1.75,.34,y+.33,.30,10,true);
    for(const s of [-1,1])m.paint(TRIM,"metal").box(s*.52,.02,3.12,.09,.62,.09);
    m.paint(TRIM,"metal").box(0,.32,3.12,1.13,.09,.09);
    m.paint(TRIM,"metal").box(0,-.26,3.12,2.0,.10,.09);
  }
};
function disc(m,x,y,z,r,depth,n){
  for(let i=0;i<n;i++){
    const a=i/n*Math.PI*2,b=(i+1)/n*Math.PI*2;
    const p=[x+Math.cos(a)*r,y+Math.sin(a)*r,z],q=[x+Math.cos(b)*r,y+Math.sin(b)*r,z];
    m.tri([x,y,z],p,q);
    m.quad(q,p,[p[0],p[1],z-depth],[q[0],q[1],z-depth]);
  }
}
export const RIMS={kettu:[1,.95,.84],susi:[.74,.80,.90],ilves:[.95,.95,.97],karhu:[.76,.52,.14]};
// One wheel, axle on x. Drawn mirrored by yaw for the left side.
export function buildWheel(id="kettu"){
  const CREAM=RIMS[id];
  const m=createMesh(),R=WHEEL_VISUAL,n=18,W=.27;
  const P=(t,r,x)=>[x,Math.cos(t)*r,Math.sin(t)*r];
  for(let i=0;i<n;i++){
    const a=i/n*Math.PI*2,b=(i+1)/n*Math.PI*2,tread=i%2?R:R*.965;
    m.paint(i%2?[.10,.10,.11]:[.055,.055,.065],"rubber");
    m.quad(P(a,tread,-W),P(a,tread,W),P(b,tread,W),P(b,tread,-W));
    m.paint([.085,.085,.095],"rubber");
    m.quad(P(a,tread,W),P(a,R*.66,W+.02),P(b,R*.66,W+.02),P(b,tread,W));
    m.quad(P(b,tread,-W),P(b,R*.62,-W),P(a,R*.62,-W),P(a,tread,-W));
    m.paint(CREAM,"metal");
    m.quad(P(a,R*.66,W+.02),P(a,R*.56,W-.02),P(b,R*.56,W-.02),P(b,R*.66,W+.02));
    m.paint([.06,.065,.08],"rubber");
    m.tri(P(a,R*.56,W-.10),[W-.10,0,0],P(b,R*.56,W-.10));
    m.tri(P(b,R*.62,-W),[-W,0,0],P(a,R*.62,-W));
  }
  // Six chunky spokes and a hub nut make the rotation readable.
  m.paint(CREAM,"metal");
  for(let i=0;i<6;i++){
    const a=i/6*Math.PI*2,d=.17;
    m.quad(P(a-d*1.7,R*.14,W),P(a+d*1.7,R*.14,W),P(a+d*.62,R*.60,W-.01),P(a-d*.62,R*.60,W-.01));
  }
  m.paint([1,.36,.05],"metal");
  for(let i=0;i<8;i++){const a=i/8*Math.PI*2,b=(i+1)/8*Math.PI*2;m.tri([W+.05,0,0],P(b,R*.17,W+.01),P(a,R*.17,W+.01));}
  // The rim was laid out seen from inside: turn every triangle to face out.
  for(let i=0;i<m.verts.length;i+=3){
    const t=m.verts[i+1];m.verts[i+1]=m.verts[i+2];m.verts[i+2]=t;
    for(let k=0;k<3;k++)m.verts[i+k].n=m.verts[i+k].n.map(v=>-v);
  }
  return m;
}
