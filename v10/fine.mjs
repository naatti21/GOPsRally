// Finer trees, buildings and cars, all made in code: more shape near the camera
// and textures drawn from the noise the game already has. Nothing here is solid
// or read by the simulation; far trees and shadows stay as in 0.9.
import * as glsl from "./shaders.mjs";
import {createRandom} from "./noise.mjs";
import {createMesh,MAT} from "./mesh.mjs";
import {STRIP} from "./forest.mjs";
import {TAIL} from "./objects.mjs";
const BARK=12, BOARDS=13;
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]], add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const size=a=>Math.hypot(...a), unit=a=>{const d=size(a)||1;return a.map(v=>v/d);};

// --- Trees and buildings -----------------------------------------------------------
// Leaves: small folded sprays set on the crown, so its outline is no longer smooth.
function sprays(verts,seed,count,long,wide,droop){
  const random=createRandom(seed),out=[],faces=[];
  let total=0;
  for(let i=0;i<verts.length;i+=3){
    if(verts[i].m!==MAT.leaf)continue;
    const area=size(cross(sub(verts[i+1].p,verts[i].p),sub(verts[i+2].p,verts[i].p)));
    total+=area;faces.push([total,i]);
  }
  for(let k=0;k<count;k++){
    const at=(k+random())/count*total,[,i]=faces.find(([sum])=>sum>=at)??faces.at(-1),[a,b,c]=[verts[i],verts[i+1],verts[i+2]];
    let u=random(),v=random();if(u+v>1){u=1-u;v=1-v;}
    const p=a.p.map((n,j)=>n+(b.p[j]-n)*u+(c.p[j]-n)*v),n=unit(a.n.map((m,j)=>m*(1-u-v)+b.n[j]*u+c.n[j]*v));
    // Out from the crown and down, or up for the topmost ones.
    const side=unit(cross(n,[random()-.5,1,random()-.5])),tip=unit(add(add(n,[0,-1,0],droop),side,(random()-.5)*1.2));
    const l=long*(.7+random()*.6),w=wide*(.7+random()*.6),root=add(p,n,-.05),end=add(root,tip,l),mid=add(root,tip,l*.45);
    const shade=.80+random()*.42,colour=a.c.map((m,j)=>Math.min(1,(m*(1-u-v)+b.c[j]*u+c.c[j]*v)*shade));
    const left=add(mid,side,w),right=add(mid,side,-w);
    // Two triangles, folded along the middle.
    left[1]-=w*.3;right[1]-=w*.3;
    for(const [x,y,z] of [[root,left,end],[end,right,root]]){
      const face=cross(sub(y,x),sub(z,x)),flip=face[0]*n[0]+face[1]*n[1]+face[2]*n[2]<0,own=unit(add(n,unit(face),flip?-.35:.35));
      for(const q of flip?[x,z,y]:[x,y,z])out.push({p:q,n:own,c:colour,m:MAT.leaf,u:[0,0]});
    }
  }
  return out;
}
const TREES={spruceTall:[74,.66,.16,.55],spruceWide:[70,.64,.17,.55],pine:[58,.46,.16,.05],birchGold:[60,.44,.20,.45],birchGreen:[60,.44,.20,.45],
  birchFrost:[60,.44,.20,.45],rowan:[60,.44,.20,.45]};
const HOUSES=new Set(["cottage","villa","barn","shed","jetty","fence"]);
// Parked cars and service vans: arches, shut lines, pillars, mirrors, hubs, bumpers.
function parkedDetails(){
  const m=createMesh(),dark=[.045,.05,.06],steel=[.66,.68,.72];
  for(const s of [-1,1]){
    for(const z of [-1.3,1.3]){m.paint(dark,"rubber").box(s*.895,.60,z,.05,.40,.86,.80);m.paint(steel,"metal").box(s*.99,.33,z,.03,.30,.30);}
    m.paint(dark,"rubber");for(const z of [.72,-.30,-.98])m.box(s*.885,.76,z,.03,.44,.022);
    m.box(s*.895,.50,0,.04,.08,1.7);m.box(s*1.0,1.06,.80,.22,.13,.10);
    m.paint(steel,"metal");for(const z of [-.14,-.82])m.box(s*.895,.88,z,.03,.035,.15);
    m.paint([1,1,1],"tint").box(s*.735,1.27,-.32,.10,.52,.08);
    m.paint([1,.55,.10],"lamp").box(s*.80,.78,2.09,.10,.14,.07);
  }
  for(const z of [-2.12,2.12]){m.paint(dark,"rubber").box(0,.50,z,1.74,.15,.10);m.paint([.9,.9,.86],"paint").box(0,.63,z*1.005,.46,.11,.05);}
  m.paint(dark,"rubber").box(0,.78,2.09,.78,.15,.06);m.box(0,1.02,1.02,1.5,.03,.04);
  return m.verts;
}
function vanDetails(){
  const m=createMesh(),dark=[.045,.05,.06],steel=[.66,.68,.72];
  for(const s of [-1,1]){
    for(const z of [-1.7,1.9]){m.paint(dark,"rubber").box(s*1.09,.80,z,.05,.34,1.0,.80);m.paint(steel,"metal").box(s*1.18,.38,z,.03,.34,.34);}
    m.paint(dark,"rubber").box(s*1.08,1.0,1.52,.05,.95,.025);m.box(s*1.22,1.62,2.0,.22,.34,.10);m.box(s*.02,1.35,-2.6,.03,1.7,.04);
    m.paint(steel,"metal").box(s*1.08,1.10,1.72,.05,.04,.18);m.box(s*.80,2.36,-.6,.05,.05,3.4);
  }
  m.paint(steel,"metal");for(const z of [-1.9,-.6,.7])m.box(0,2.36,z,1.7,.04,.06);
  m.paint(dark,"rubber").box(0,.95,2.88,1.1,.24,.06);m.box(0,.56,2.94,2.1,.18,.10);
  return m.verts;
}
const MORE={parked:parkedDetails,van:vanDetails};
export function fineProp(name,mesh,low){
  if(MORE[name])return [...mesh.verts,...MORE[name]()];
  const tree=TREES[name];
  if(!tree&&!HOUSES.has(name))return null;
  const birch=/^(birch|rowan)/.test(name);
  // The sprays give the crown its shape, so the light crown of the far trees is enough under them.
  const base=tree&&low||mesh,verts=base.verts.map(v=>v.m!==MAT.matte?v:tree?{...v,m:BARK,c:birch?[.93,.90,.84]:v.c}:{...v,m:BOARDS});
  if(tree)verts.push(...sprays(base.verts,name.length*131+7,...tree));
  return verts;
}

// --- Cars ------------------------------------------------------------------------------
const DARK=[.045,.05,.06],SEAM=[.02,.022,.028],STEEL=[.66,.68,.72],ALLOY=[.80,.81,.84];
export function fineCar(m,id,number=-.88){
  const shell=m.verts.slice(),plain=id==="kettu";
  // Height of the body over a point, so details lie on every shape of car.
  const top=(x,z,below=9)=>{
    let best=-9;
    for(let i=0;i<shell.length;i+=3){
      const a=shell[i].p,b=shell[i+1].p,c=shell[i+2].p,d=(b[0]-a[0])*(c[2]-a[2])-(c[0]-a[0])*(b[2]-a[2]);
      if(Math.abs(d)<1e-7)continue;
      const u=((x-a[0])*(c[2]-a[2])-(c[0]-a[0])*(z-a[2]))/d,v=((b[0]-a[0])*(z-a[2])-(x-a[0])*(b[2]-a[2]))/d;
      if(u<-1e-6||v<-1e-6||u+v>1+1e-6)continue;
      const y=a[1]+(b[1]-a[1])*u+(c[1]-a[1])*v;if(y>best&&y<below)best=y;
    }
    return best;
  };
  const box=(c,mat,...at)=>m.paint(c,mat).box(...at);
  // A strip that follows the body from one point to another.
  const run=(c,mat,x0,z0,x1,z1,w,lift,below)=>{
    const n=8,dx=x1-x0,dz=z1-z0,l=Math.hypot(dx,dz),ox=dz/l*w/2,oz=-dx/l*w/2;
    m.paint(c,mat);
    for(let i=0;i<n;i++){
      const P=(t,s)=>{const x=x0+dx*t+ox*s,z=z0+dz*t+oz*s;return [x,top(x,z,below)+lift,z];};
      const a=P(i/n,-1),b=P(i/n,1),c2=P((i+1)/n,1),d=P((i+1)/n,-1);
      if([a,b,c2,d].some(p=>p[1]<-1))continue;
      const up=cross(sub(b,a),sub(c2,a))[1]>0;
      if(up)m.quad(a,b,c2,d);else m.quad(d,c2,b,a);
    }
  };
  const roof=top(0,number);
  for(const s of [-1,1]){
    // Bonnet: shut lines, pins, louvres and hinges.
    run(SEAM,"rubber",s*1.02,1.30,s*.99,2.62,.030,.030);
    for(const z of [1.42,2.50]){const y=top(s*.90,z);box(STEEL,"metal",s*.90,y+.03,z,.10,.035,.10);box([.9,.12,.06],"rubber",s*.90,y+.045,z,.13,.02,.03);}
    for(let i=0;i<4;i++){const z=1.72+i*.10;box(DARK,"rubber",s*.70,top(s*.70,z)+.018,z,.26,.03,.045);}
    // Window seals and wiper.
    box(DARK,"rubber",s*1.32,.375,-.45,.045,.035,2.9);
    // Side: door shut lines, handle, side repeater, jacking points.
    for(const z of [.86,-.74])box(SEAM,"rubber",s*1.515,-.03,z,.035,.50,.022);
    box(SEAM,"rubber",s*1.50,-.29,.06,.035,.022,1.60);
    box(DARK,"rubber",s*1.525,.12,-.56,.05,.055,.24);box(ALLOY,"metal",s*1.545,.12,-.56,.04,.026,.18);
    box([1,.55,.10],"lamp",s*1.515,.05,1.12,.05,.05,.11);
    for(const z of [-1.02,1.02])box(STEEL,"metal",s*1.58,-.60,z,.06,.07,.10);
    // Side exit vent behind the front wheel.
    for(let i=0;i<3;i++)box(DARK,"rubber",s*1.525,-.12-i*.075,1.03+i*.02,.045,.032,.18);
    // Tail: lamps cut in three with a chrome surround, reflector, bumper corner, hook.
    box(DARK,"rubber",s*1.04,.135,-2.945,.60,.33,.04);
    for(const x of [.87,1.04,1.21])box([1,.12,.06],"brake",s*x,.215,-2.985,.145,.145,.05);
    for(const x of [.92,1.16])box(x<1?[.95,.95,1]:[1,.62,.12],x<1?"glass":"lamp",s*x,.075,-2.985,.20,.075,.05);
    box([.70,.05,.04],"rubber",s*1.12,-.30,-2.975,.30,.05,.03);
    m.paint(STEEL,"metal").tube(s*.62,-.52,-3.10,.115,-.50,.115,8);
    // Mud flap plates and stays.
    box([.95,.93,.86],"rubber",s*1.55,-.66,-3.010,.36,.10,.012);box(STEEL,"metal",s*1.55,-.52,-2.99,.50,.03,.07);
    // Front lamp pods: rims and guards.
    for(const x of [.27,.74]){for(const y of [.06,.12,.18])box(STEEL,"metal",s*x,y,3.055,.34,.010,.012);}
    // Mirror stem and glass edge.
    box(DARK,"rubber",s*1.42,.34,.74,.16,.05,.07);
    // Bolts round each flare.
    for(const z of [-2.2,2.2])for(let i=0;i<7;i++){
      const a=.32+(Math.PI-.64)*i/6;box(ALLOY,"metal",s*1.70,-.40+Math.sin(a)*.925,z+Math.cos(a)*.925,.05,.028,.05);
    }
    // Roof rails with bolts and a bar for the lamps of the crew.
    run(DARK,"rubber",s*.74,-.10,s*.74,-1.05,.045,.028);
    for(const z of [-.2,-.95]){const y=top(s*.74,z);if(y>roof-.3)box(ALLOY,"metal",s*.74,y+.04,z,.07,.03,.07);}
  }
  run(SEAM,"rubber",-1.02,1.30,1.02,1.30,.030,.032);
  // Tow hooks front and rear, wipers, washer jets.
  box([.95,.10,.05],"rubber",.92,-.42,-3.03,.09,.16,.07);box([.95,.10,.05],"rubber",-.80,-.40,3.08,.09,.14,.07);
  for(const x of [-.34,.34]){const y=top(x,1.24);box(DARK,"rubber",x,y+.05,1.17,.62,.022,.035);}
  // Honeycomb in the grille and slats in the diffuser.
  for(let i=-5;i<=5;i++)box(STEEL,"rubber",i*.145,-.09,3.050,.014,.13,.012);
  for(const x of [-.72,-.36,0,.36,.72])box(DARK,"rubber",x,-.50,-2.99,.035,.22,.16);
  // Rear window: heater wires show as thin lines, and a high brake lamp.
  if(plain){
    for(const s of [-1,1])for(let i=0;i<3;i++)box(ALLOY,"metal",s*1.50,1.18-i*.10,-2.46-i*.02,.085,.03,.03);
    for(const s of [-1,1])box(ALLOY,"metal",s*.72,1.06,-2.62,.13,.05,.20);
    box(DARK,"rubber",0,1.045,-2.42,2.90,.035,.05);
  }
  const lid=top(0,-2.3,plain?1:9);
  // Boot lid sides, pins and the fuel cap.
  if(id!=="karhu")for(const s of [-1,1]){
    run(SEAM,"rubber",s*1.04,-2.28,s*1.04,-2.88,.030,.026,.9);
    const y=top(s*.86,-2.74,.9);if(y>-.2){box(STEEL,"metal",s*.86,y+.03,-2.74,.10,.035,.10);box([.9,.12,.06],"rubber",s*.86,y+.045,-2.74,.13,.02,.03);}
  }
  {const y=top(-1.24,-1.72,.95);if(y>-.2){m.paint(DARK,"rubber").box(-1.24,y+.015,-1.72,.27,.04,.27,.9);m.paint(ALLOY,"metal").box(-1.24,y+.045,-1.72,.17,.03,.17,.9);}}
  if(id!=="karhu"){run(SEAM,"rubber",-1.04,-2.30,1.04,-2.30,.028,.024,plain?.9:9);box([1,.12,.06],"brake",0,lid+.04,-2.62,.46,.035,.04);}
  // Roof vent and a second aerial.
  {const z=number+(plain?.55:.48),y=top(0,z);if(y>roof-.08)box(DARK,"rubber",0,y+.02,z,.34,.03,.07);}
  m.paint(DARK).tube(-.62,roof-.02,-.9,.016,roof+.45,.006,4,false,-.62,-1.08);
  return m;
}
export function fineWheel(id,colour,R){
  const m=createMesh(),n=26,W=.27;
  const P=(t,r,x)=>[x,Math.cos(t)*r,Math.sin(t)*r];
  // Every face is turned to look away from the middle of the wheel or along "out".
  const face=(q,out)=>{const u=cross(sub(q[1],q[0]),sub(q[2],q[0]));if(u[0]*out[0]+u[1]*out[1]+u[2]*out[2]<0)q.reverse();q.length===3?m.tri(...q):m.quad(...q);};
  for(let i=0;i<n;i++){
    const a=i/n*Math.PI*2,b=(i+1)/n*Math.PI*2,mid=(a+b)/2,up=P(mid,1,0),low=R*.945,side=[1,0,0];
    m.paint([.05,.05,.06],"rubber");face([P(a,low,-W),P(a,low,W),P(b,low,W),P(b,low,-W)],up);
    // Tread: two staggered rows of slanted blocks and shoulder lugs.
    m.paint([.115,.115,.125],"rubber");
    for(const [x0,x1,shift] of [[-W,-W*.42,.15],[-W*.32,W*.32,-.12],[W*.42,W,.15]]){
      const w=(b-a)*.66,k=(b-a)*shift,A=a+k,B=A+w,t=(b-a)*.18;
      face([P(A,R,x0),P(A+t,R,x1),P(B+t,R,x1),P(B,R,x0)],up);
      face([P(A,low,x0),P(A,R,x0),P(A+t,R,x1),P(A+t,low,x1)],P(A-1.57,1,0));
      face([P(B,low,x0),P(B,R,x0),P(B+t,R,x1),P(B+t,low,x1)],P(B+1.57,1,0));
    }
    const wall=i%13<3?[.62,.62,.60]:[.09,.09,.10];
    m.paint([.085,.085,.095],"rubber");face([P(a,low,W),P(a,R*.86,W+.022),P(b,R*.86,W+.022),P(b,low,W)],side);
    m.paint(wall,"rubber");face([P(a,R*.86,W+.022),P(a,R*.76,W+.024),P(b,R*.76,W+.024),P(b,R*.86,W+.022)],side);
    m.paint([.085,.085,.095],"rubber");face([P(a,R*.76,W+.024),P(a,R*.67,W+.02),P(b,R*.67,W+.02),P(b,R*.76,W+.024)],side);
    face([P(a,low,-W),P(b,low,-W),P(b,R*.62,-W),P(a,R*.62,-W)],[-1,0,0]);face([P(a,R*.62,-W),P(b,R*.62,-W),[-W,0,0]],[-1,0,0]);
    m.paint(colour,"metal");face([P(a,R*.67,W+.02),P(a,R*.59,W-.015),P(b,R*.59,W-.015),P(b,R*.67,W+.02)],side);
    face([P(a,R*.59,W-.015),P(a,R*.56,W-.13),P(b,R*.56,W-.13),P(b,R*.59,W-.015)],P(mid+Math.PI,1,0));
    // Dark well, then the brake disc.
    m.paint([.04,.042,.05],"rubber");face([P(a,R*.56,W-.13),[W-.13,0,0],P(b,R*.56,W-.13)],side);
    m.paint(i%2?[.50,.51,.54]:[.42,.43,.46],"metal");face([P(a,R*.44,W-.10),P(a,R*.20,W-.10),P(b,R*.20,W-.10),P(b,R*.44,W-.10)],side);
  }
  // Caliper, seven split spokes, hub, nuts.
  m.paint([.95,.16,.08],"metal");face([P(.5,R*.50,W-.07),P(1.15,R*.50,W-.07),P(1.15,R*.27,W-.07),P(.5,R*.27,W-.07)],[1,0,0]);
  for(let i=0;i<7;i++){
    const a=i/7*Math.PI*2;m.paint(colour,"metal");
    for(const s of [-1,1]){
      const A=a+s*.10,B=a+s*.17,q=(t,d,r,x)=>P(t+d,r,x);
      face([q(A,-.14,R*.17,W+.015),q(A,.14,R*.17,W+.015),q(B,.045,R*.60,W-.005),q(B,-.045,R*.60,W-.005)],[1,0,0]);
      face([q(A,.14*s,R*.17,W+.015),q(A,.14*s,R*.17,W-.06),q(B,.045*s,R*.60,W-.07),q(B,.045*s,R*.60,W-.005)],P(B+s*1.57,1,0));
    }
    m.paint(ALLOY,"metal");const c=P(a,R*.115,W+.045);face([add(c,P(0,.022,0)),add(c,P(2.09,.022,0)),add(c,P(4.19,.022,0))],[1,0,0]);
  }
  m.paint([1,.36,.05],"metal");
  for(let i=0;i<10;i++){const a=i/10*Math.PI*2,b=(i+1)/10*Math.PI*2;face([P(a,R*.18,W+.02),P(b,R*.18,W+.02),[W+.05,0,0]],[1,0,0]);}
  return m;
}

// --- Object shader of 0.9 with textures ------------------------------------------------
function once(text,from,to){
  if(text.split(from).length!==2)throw Error("0.9 shader has changed near: "+from.slice(0,60));
  return text.replace(from,()=>to);
}
const patch=(text,edits)=>edits.reduce((t,[from,to])=>once(t,from,to),text);
export const fineVS=patch(glsl.objectVS,[
  ["flat out int vM;","flat out int vM; flat out float vSeed;"],
  ["vLocal=aPos;","vLocal=aPos;vSeed=aTurn.w;"],
  ["void main(){\n  int m=",`// The helicopter: 7 hull, 6 what turns on it. aTurn holds its lean forwards and to the right.
vec3 lean(vec3 v){float c=cos(aTurn.z),s=sin(aTurn.z);v.yz=vec2(v.y*c-v.z*s,v.y*s+v.z*c);c=cos(aTurn.w);s=sin(aTurn.w);v.xy=vec2(v.x*c+v.y*s,v.y*c-v.x*s);return v;}
void main(){
  int m=`],
  // Wings bend: the outer half follows the inner one. Beats come in bursts.
  ["if(aTurn.z<.25){p.x=","if(aTurn.z>.75){beat*=.55+.45*smoothstep(-.7,.2,sin(uTime2*1.3+aTurn.w*2.));p.y+=max(0.,side-.42)*sin(uTime2*17.+aTurn.w-1.2)*.55;}if(aTurn.z<.25){p.x="],
  // Legs lift as they swing forwards and the back rocks with the stride.
  ["float low=max(0.,.55*aSpot.w-p.y);","float low=max(0.,.55*aSpot.w-p.y),stride=uTime2*15.+aTurn.w+(p.z>0.?2.4:0.)+(p.x>0.?.7:0.);p.y+=(low*max(0.,cos(stride))*.45+p.z*sin(uTime2*7.5+aTurn.w)*.10)*aTurn.z;"],
  ["  } else if(uMotion==5){",`  } else if(uMotion>=6){
    if(uMotion==6){
      float a=uTime2*31.;bool top=aPos.y>2.98;vec2 hub=vec2(${TAIL[0].toFixed(2)},${TAIL[1].toFixed(2)})*aSpot.w;
      if(top){float c=cos(a),s=sin(a);p.xz=vec2(p.x*c-p.z*s,p.x*s+p.z*c);}
      else{float c=cos(a*2.3),s=sin(a*2.3);vec2 b=p.yz-hub;p.yz=hub+vec2(b.x*c-b.y*s,b.x*s+b.y*c);}
    }
    p.y-=2.*aSpot.w;p=lean(p);p.y+=2.*aSpot.w;
  } else if(uMotion==5){`],
  ["if(uCheer>.5)p.y+=max(0.,sin(uTime2*7.+aTurn.w*3.))*.22;",`if(uCheer>.5){
    // Everyone jumps and waves in their own time.
    float own=fract(aTurn.w*7.31),t=uTime2*(5.6+2.2*own)+aTurn.w*3.;
    p.y+=max(0.,sin(t))*(.06+.20*own);if(aPos.y>1.42&&abs(aPos.x)>.26)p.x+=sin(t*.5+aTurn.w)*.55*(aPos.y-1.42);
  }
  if(uCrowd>.5){p.x+=p.y*sin(uTime2*1.1+aTurn.w*5.)*.030;p.z+=p.y*sin(uTime2*.83+aTurn.w*3.)*.022;}`],
  ["vec3 n=vec3(aNormal.x*aTurn.x+aNormal.z*aTurn.y,aNormal.y,-aNormal.x*aTurn.y+aNormal.z*aTurn.x);","vec3 bent=uMotion>=6?lean(aNormal.xyz):aNormal.xyz,n=vec3(bent.x*aTurn.x+bent.z*aTurn.y,bent.y,-bent.x*aTurn.y+bent.z*aTurn.x);"],
  ["  vC=c;","  if(uCrowd>.5&&m==0)c*=.62+.70*fract(aTurn.w*3.7);\n  vC=c;"],
  ["max(uOpen,smoothstep(1.5","max(uMotion>=6?1.:uOpen,smoothstep(1.5"]
]);
export const fineFS=patch(glsl.objectFS,[
  ["void main(){\n  vec3 n=normalize(vN)",`flat in float vSeed; uniform sampler2D uForest; uniform vec4 uCarRoad; uniform float uLapLength; uniform vec3 uForestLight;
// The forest strip of the road, mirrored in paint and glass.
vec3 around(vec3 r,vec3 sky){
  float flatly=max(.05,length(r.xz));vec2 d=r.xz/flatly;
  float f=dot(d,uCarRoad.xy),side=dot(d,vec2(uCarRoad.y,-uCarRoad.x)),t=${STRIP.wall.toFixed(1)}/max(abs(side),.12);
  float high=r.y/flatly*t+1.;
  vec4 trees=textureLod(uForest,vec2((uCarRoad.z+f*t)/uLapLength,.5+.5*sign(side)*clamp(high/${STRIP.tall.toFixed(1)},0.,1.)),2.);
  vec3 c=trees.rgb/max(trees.a,.004);
  return mix(sky,c*c*uForestLight,trees.a*smoothstep(-.25,.02,r.y));
}
void main(){
  vec3 n=normalize(vN)`],
  ["  // Fresh snow settles",`  if(vM==19){
    // The swept disc: blades smeared by their speed, thicker near the hub.
    bool top=vLocal.y>2.98;vec2 q=top?vLocal.xz:vLocal.yz-vec2(${TAIL[0].toFixed(2)},${TAIL[1].toFixed(2)});float r=length(q)/(top?5.3:.82),a=atan(q.y,q.x);
    float smear=pow(.5+.5*cos(a*(top?4.:2.)),top?5.:2.)*(top?1.3-.6*r:.7),edge=1.-smoothstep(.95,1.,r);
    vec3 dark=mix(vec3(.05,.055,.065),vec3(.75,.62,.30),top?smoothstep(.90,.93,r)*.8:0.);
    frag=vec4(finish(dark*(SUN*.3+ambient(vec3(0,1,0))),vAway),edge*(.05+.42*smear));return;
  }
  // Fresh snow settles`],
  ["  float sun=vShade;",`  float fine=1.-smoothstep(70.,150.,vAway), grain=.5;
  if(uCar<.5&&vM==5){
    // Leaves: clumps with dark gaps between them, then single leaves.
    vec2 q=vec2(vLocal.x*.8+vLocal.z*.6,vLocal.y)+vSeed;
    vec4 a=texture(uNoise,q*.21),b=texture(uNoise,vec2(vLocal.z*.8-vLocal.x*.6,vLocal.y*1.1)*.27+a.r*.05);
    float clump=a.r*.55+b.g*.45,leaf=texture(uNoise,q.yx*.115+b.rg*.04).b;
    grain=mix(.5,clump*.6+leaf*.4,fine);
    albedo*=mix(1.,.42+.72*smoothstep(.22,.62,clump)+.52*(leaf-.35),fine);
    albedo=mix(albedo,albedo*vec3(1.28,1.08,.70),fine*smoothstep(.55,.85,b.r)*.6);
    n=normalize(n+vec3(a.r-.5,b.g-.5,b.r-.5)*1.1*fine);
  }else if(vM==12){
    float round=atan(vLocal.x,vLocal.z);
    if(vC.g>.75){
      // Birch: thin dark dashes across white bark, black and cracked at the foot.
      float dash=texture(uNoise,vec2(round*.10+vSeed,vLocal.y*.62)).g,band=texture(uNoise,vec2(round*.035,vLocal.y*.24+vSeed)).r;
      float foot=smoothstep(1.7,.1,vLocal.y+(band-.5)*2.);
      albedo*=1.-.86*max(smoothstep(.60,.68,dash)*smoothstep(.36,.52,band),foot*.8);
    }else{
      vec4 b=texture(uNoise,vec2(round*.16+vSeed,vLocal.y*.055)),d=texture(uNoise,vec2(round*.33,vLocal.y*.21));
      albedo*=.42+1.15*smoothstep(.28,.72,b.b*.5+d.g*.5);
    }
  }else if(vM==13){
    // Boards: a groove every 24 cm and grain along the wood.
    float along=abs(n.y)>.5?vLocal.x:mix(vLocal.x,vLocal.z,step(.5,abs(n.x))),u=along/.24,e=fwidth(u)+.02;
    float gap=abs(fract(u)-.5)*2.;
    float board=texture(uNoise,vec2(floor(u)*.137+.05,vLocal.y*.05)).r;
    albedo*=(.80+.42*board)*mix(1.,1.-.5*smoothstep(1.-.10-e*2.,1.-.02,gap),1.-smoothstep(.25,.7,e));
    albedo*=.86+.28*texture(uNoise,vec2(along*.55,vLocal.y*.07)).g;
  }else if(vM==14){
    // Stone: layers, pits, dark cracks and lichen on the upper faces.
    vec3 w=vW*.24;vec4 a=texture(uNoise,w.xz+w.y*.35),b=texture(uNoise,vec2(w.x+w.z,w.y*2.1)),e=texture(uNoise,vec2(w.z-w.x,w.y+w.x*.4)*2.6);
    float crack=1.-smoothstep(.0,.035,abs(b.r-.5+.12*(e.g-.5)));
    albedo*=mix(1.,(.62+.52*e.b+.34*b.g)*(1.-.55*crack),fine);
    albedo=mix(albedo,vec3(.20,.24,.09)*(.6+.8*e.g),fine*smoothstep(.35,.85,n.y)*smoothstep(.50,.66,a.r)*.75);
    n=normalize(n+(vec3(a.r,b.g,e.r)-.5)*.75*fine);
  }else if(vM==15){
    // Sawn or round wood: grain along the longest way, knots and grey weather.
    vec2 q=vec2(vLocal.x*.10+vLocal.z*.12,vLocal.y*1.3+vLocal.z*.7);vec4 a=texture(uNoise,q),b=texture(uNoise,vec2(vLocal.y*.12+vSeed,(vLocal.x+vLocal.z)*1.1));
    float line=abs(n.y)>.6?a.g:mix(a.g,b.g,.6);
    albedo*=mix(1.,.55+.90*line,fine);albedo=mix(albedo,vec3(dot(albedo,vec3(.33)))*1.1,.35*a.a*fine);
  }else if(vM==16){
    // Straw: short bright stalks over darker hollows.
    vec4 a=texture(uNoise,vec2(vLocal.x*.35,atan(vLocal.y-.82,vLocal.z)*.9)),b=texture(uNoise,vec2(vLocal.x*1.6+vLocal.y,vLocal.z*1.9-vLocal.y*1.4));
    albedo*=mix(1.,.50+.55*a.g+.50*b.b,fine);n=normalize(n+vec3(b.r-.5,b.g-.5,a.r-.5)*.8*fine);
  }else if(vM==17){
    // Laid stone: courses with staggered joints, each block its own shade.
    float along=abs(n.x)>.6?vLocal.z:vLocal.x,row=floor(vLocal.y/.34);vec2 q=vec2(along/.62+.5*mod(row,2.),vLocal.y/.34),f=abs(fract(q)-.5)*2.,e2=fwidth(q)+.02;
    float joint=max(smoothstep(1.-.10-e2.x*2.,1.-.02,f.x),smoothstep(1.-.16-e2.y*2.,1.-.03,f.y))*step(abs(n.y),.5),seen=1.-smoothstep(.25,.7,max(e2.x,e2.y));
    vec4 a=texture(uNoise,vec2(floor(q.x)*.173+row*.311,.5)),b=texture(uNoise,vec2(along+vLocal.y*.4,vLocal.y)*.41);
    albedo*=(1.-.42*joint*seen)*(1.+(.55*(a.r-.5)+.40*(b.b-.5))*fine);
  }else if(vM==0&&uCar<.5){
    vec4 g=texture(uNoise,vec2(vW.x+vW.y*.5,vW.z-vW.y*.6)*.23);
    albedo*=mix(1.,.66+.38*g.b+.30*g.r,fine);
  }
  float sun=vShade;`],
  ["    albedo=mix(albedo,uDirtC,d);gloss*=1.-d;",`    // Splashes thrown up from the wheels, with hard edges.
    vec4 spot=texture(uNoise,vec2(vLocal.x+vLocal.z,vLocal.y+.6*(vLocal.z-vLocal.x))*.34);
    float splash=smoothstep(.70,.76,spot.b*.55+spot.g*.45+low*.16)*clamp(uDirt*2.4*low,0.,1.)*.8;
    d=clamp(max(d,splash),0.,.9);
    albedo=mix(albedo,uDirtC*(.75+.5*spot.r),d);gloss*=1.-d;
    // Rain stands in drops on paint and glass that face the sky.
    if(uCarRoad.w>.5&&(vM==1||vM==2)){
      vec2 q=vec2(vLocal.x+vLocal.y*.4,vLocal.z+vLocal.y*.7)*1.35;float e=max(fwidth(q.x),fwidth(q.y));
      vec4 drop=texture(uNoise,q);float bead=smoothstep(.50,.58,drop.b),edge=bead*(1.-smoothstep(.58,.74,drop.b)),show=(1.-smoothstep(.006,.022,e))*smoothstep(.1,.7,n.y)*(1.-d);
      albedo*=1.-.20*edge*show;gloss=max(gloss,.9*bead*show);
      n=normalize(n+vec3(drop.r-.5,0.,drop.g-.5)*bead*show*1.3);
    }`],
  ["float through=pow(max(0.,dot(-eye,uSun)),3.)*.5+.16;","float through=pow(max(0.,dot(-eye,uSun)),3.)*.5+.16*(.5+grain);wrap*=.72+.56*grain;"],
  ["c=albedo*.6+sky*(f+.12)","if(uCar>.5)sky=around(r,sky);\n    c=albedo*.6+sky*(f+.12)"],
  ["    c+=gloss*(sky*f+","    if(uCar>.5){sky=around(r,sky);f=.075+.62*pow(1.-max(0.,dot(eye,n)),3.2);}\n    c+=gloss*(sky*f+"]
]);
