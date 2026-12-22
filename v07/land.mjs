// Visual landscape layout: distance field, sections, relief and height.
// Nothing here feeds back into physics. The drivable ribbon keeps the exact
// physics height near the road; hills, ditches and water are added on top of
// it for drawing only, and the renderer lifts the car by the same amount.
export const HALF=480, CENTER={x:16,z:-8}, LAKE_LEVEL=-1.15;
const CELL=4, N=HALF*2/CELL+1;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};

export function createRandom(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}
function hash(x,y){
  let h=Math.imul(x,374761393)+Math.imul(y,668265263)|0;
  h=Math.imul(h^h>>>13,1274126177);
  return ((h^h>>>16)>>>0)/4294967296;
}
// Smooth value noise in 0..1.
export function noise(x,y){
  const i=Math.floor(x),j=Math.floor(y),fx=x-i,fy=y-j;
  const u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy);
  const a=hash(i,j),b=hash(i+1,j),c=hash(i,j+1),d=hash(i+1,j+1);
  return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v;
}

// Course sections, in metres along the lap. Each has its own ground colours,
// woodland and props so a driver knows the place at a glance.
export const SECTIONS=[
  {name:"farm",from:2120,to:335},
  {name:"birch",from:335,to:640},
  {name:"spruce",from:640,to:935},
  {name:"village",from:935,to:1190},
  {name:"lake",from:1190,to:1545},
  {name:"ridge",from:1545,to:1800},
  {name:"hay",from:1800,to:2120}
];
export function sectionAt(s){
  for(const p of SECTIONS)if(p.from<p.to?s>=p.from&&s<p.to:s>=p.from||s<p.to)return p.name;
  return "farm";
}

// Cultivated fields: centre, half size, turn in radians and crop.
export const FIELDS=[
  {x:-350,z:-112,w:63,d:62,a:.03,crop:"barley"},
  {x:-352,z:35,w:66,d:68,a:-.04,crop:"stubble"},
  {x:-182,z:-92,w:50,d:52,a:.05,crop:"stubble"},
  {x:-178,z:52,w:54,d:66,a:-.03,crop:"barley"},
  {x:360,z:172,w:62,d:62,a:.08,crop:"meadow"},
  {x:-52,z:-172,w:62,d:42,a:-.12,crop:"stubble"},
  {x:10,z:-352,w:72,d:42,a:-.16,crop:"barley"},
  {x:-150,z:-368,w:56,d:44,a:.04,crop:"stubble"}
];
export function fieldAt(x,z,margin=0){
  for(const f of FIELDS){
    const c=Math.cos(f.a),s=Math.sin(f.a),dx=x-f.x,dz=z-f.z;
    if(Math.abs(dx*c-dz*s)<f.w+margin&&Math.abs(dx*s+dz*c)<f.d+margin)return f;
  }
  return null;
}
const LAKES=[{x:228,z:-42,rx:74,rz:62},{x:60,z:150,rx:46,rz:34}];
// Positive inside water, metres to the wobbly shoreline (approximate).
export function lakeAt(x,z){
  let best=-1e3;
  for(const l of LAKES){
    const dx=(x-l.x)/l.rx,dz=(z-l.z)/l.rz,r=Math.hypot(dx,dz);
    const wobble=.17*(noise(x*.045+7,z*.045)-.5)*2+.05*(noise(x*.16,z*.16)-.5)*2;
    best=Math.max(best,(1+wobble-r)*Math.min(l.rx,l.rz));
  }
  return best;
}

export function createLand(surface){
  const rows=surface.rows, count=rows.length;
  const dist=new Float32Array(N*N), along=new Float32Array(N*N);
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
    const x=CENTER.x-HALF+i*CELL,z=CENTER.z-HALF+j*CELL;
    let best=1e12,at=0;
    for(let k=0;k<count;k+=5){
      const r=rows[k],d=(x-r.x)*(x-r.x)+(z-r.z)*(z-r.z);
      if(d<best){best=d;at=k;}
    }
    const mid=at;
    for(let k=mid-5;k<=mid+5;k++){
      const r=rows[(k+count)%count],d=(x-r.x)**2+(z-r.z)**2;
      if(d<best){best=d;at=(k+count)%count;}
    }
    dist[j*N+i]=Math.sqrt(best);along[j*N+i]=rows[at].s;
  }
  function distance(x,z){
    const u=clamp((x-CENTER.x+HALF)/CELL,0,N-1.001),v=clamp((z-CENTER.z+HALF)/CELL,0,N-1.001);
    const i=Math.floor(u),j=Math.floor(v),f=u-i,g=v-j,k=j*N+i;
    return (dist[k]*(1-f)+dist[k+1]*f)*(1-g)+(dist[k+N]*(1-f)+dist[k+N+1]*f)*g;
  }
  function nearestS(x,z){
    const i=clamp(Math.round((x-CENTER.x+HALF)/CELL),0,N-1),j=clamp(Math.round((z-CENTER.z+HALF)/CELL),0,N-1);
    return along[j*N+i];
  }
  // Height added to the physics surface, before water flattens it.
  function relief(x,z){
    const d=distance(x,z);
    if(d<12.4)return 0;
    const ditch=-.95*Math.exp(-(((d-14.6)/1.45)**2))*smooth(.34,.52,noise(x*.024+3,z*.024+9));
    const field=fieldAt(x,z,5)?.25:1;
    const knoll=(noise(x*.052,z*.052)*2.5-.7)*smooth(16,30,d)*field;
    const far=smooth(44,150,d);
    const hill=far*(noise(x*.0088+1.7,z*.0088)*17+noise(x*.023,z*.023+4)*6-6)*(field*.6+.4);
    const rim=smooth(110,210,d)*14*noise(x*.012+20,z*.012);
    let h=ditch+knoll+hill+rim;
    const lake=lakeAt(x,z);
    if(lake>-16){
      const t=smooth(-16,1,lake);
      h=h*(1-t)+t*(LAKE_LEVEL-clamp(lake*.10,-.5,2.4));
    }
    return h;
  }
  const hit={};
  const base=(x,z)=>surface.sample(x,z,hit)?.y??0;
  const extra=(x,z)=>Math.max(relief(x,z),lakeAt(x,z)>-14?LAKE_LEVEL-base(x,z):-9);
  const height=(x,z)=>base(x,z)+extra(x,z);
  return {distance,nearestS,relief,extra,base,height,section:(x,z)=>sectionAt(nearestS(x,z))};
}
