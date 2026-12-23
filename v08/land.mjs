// Visual landscape layout: distance field, sections, relief and height.
// Nothing here feeds back into physics. The drivable ribbon keeps the exact
// physics height near the road; hills, ditches and water are added on top of
// it for drawing only, and the renderer lifts the car by the same amount.
import {noise} from "./noise.mjs";
export const HALF=480, CENTER={x:16,z:-8};
const CELL=4, N=HALF*2/CELL+1;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};

export function createLand(surface,theme){
  const {track}=surface, level=theme.lakeLevel;
  // Everything placed by hand is measured the forward way round.
  const forward=s=>track.reverse?(track.lap-s)%track.lap:s;
  // Where a point beside the road is, for places given along the lap.
  const beside=(s,lateral)=>{
    const lap=surface.lap,c=track.centerline(forward((s%lap+lap)%lap)),side=track.reverse?-lateral:lateral;
    return {x:c.x+Math.cos(c.theta)*side,z:c.z-Math.sin(c.theta)*side,theta:track.reverse?c.theta-Math.PI:c.theta};
  };
  const lakes=[...theme.lakes,...(theme.lakeNear??[]).map(({s,lat,...size})=>({...beside(s,lat),...size}))];
  function sectionAt(s){
    for(const p of theme.sections)if(p.from<p.to?s>=p.from&&s<p.to:s>=p.from||s<p.to)return p.name;
    return theme.sections[0].name;
  }
  function fieldAt(x,z,margin=0){
    for(const f of theme.fields){
      const c=Math.cos(f.a),s=Math.sin(f.a),dx=x-f.x,dz=z-f.z;
      if(Math.abs(dx*c-dz*s)<f.w+margin&&Math.abs(dx*s+dz*c)<f.d+margin)return f;
    }
    return null;
  }
  // Positive inside water, metres to the wobbly shoreline (approximate).
  function lakeAt(x,z){
    let best=-1e3;
    for(const l of lakes){
      const dx=(x-l.x)/l.rx,dz=(z-l.z)/l.rz,r=Math.hypot(dx,dz);
      const wobble=.17*(noise(x*.045+7,z*.045)-.5)*2+.05*(noise(x*.16,z*.16)-.5)*2;
      best=Math.max(best,(1+wobble-r)*Math.min(l.rx,l.rz));
    }
    return best;
  }
  // The road is drawn at the physics height out to here.
  const flat=theme.bank?10.1:12.4;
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
    dist[j*N+i]=Math.sqrt(best);along[j*N+i]=forward(rows[at].s);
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
    if(d<flat)return 0;
    // Ploughed snow stands along the road, highest just outside the edge.
    const plough=theme.bank?(1.0+.75*noise(x*.11,z*.11))*smooth(flat,12,d)*(1-.6*smooth(13,17,d)):0;
    const ditch=-.95*Math.exp(-(((d-14.6)/1.45)**2))*smooth(.34,.52,noise(x*.024+3,z*.024+9));
    const field=fieldAt(x,z,5)?.25:1;
    const knoll=(noise(x*.052,z*.052)*2.5-.7)*smooth(16,30,d)*field;
    const far=smooth(44,150,d);
    const hill=far*(noise(x*.0088+1.7,z*.0088)*17+noise(x*.023,z*.023+4)*6-6)*(field*.6+.4);
    const rim=smooth(110,210,d)*14*noise(x*.012+20,z*.012);
    let h=(theme.bank?0:ditch)+knoll+hill+rim;
    const lake=lakeAt(x,z);
    if(lake>-16){
      const t=smooth(-16,1,lake);
      h=h*(1-t)+t*(level-clamp(lake*.10,-.5,2.4));
    }
    return h+plough;
  }
  const hit={};
  const base=(x,z)=>surface.sample(x,z,hit)?.y??0;
  const extra=(x,z)=>Math.max(relief(x,z),lakeAt(x,z)>-14?level-base(x,z):-9);
  const height=(x,z)=>base(x,z)+extra(x,z);
  return {theme,flat,level,beside,fieldAt,lakeAt,distance,nearestS,relief,extra,base,height,section:(x,z)=>sectionAt(nearestS(x,z))};
}
