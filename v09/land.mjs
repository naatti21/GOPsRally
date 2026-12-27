// Landscape layout: distance to the road, land use, water and the small shapes
// the elevation model is too coarse for. The land itself is the real one and
// belongs to the simulation; what is added here is drawing only, and the
// renderer lifts the car by the same amount.
import {noise} from "./noise.mjs";
import {DRAWN_HALF} from "./tracks.mjs";
const CELL=4;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
// The numbers of the map's land use, see COVER in tools/stage/build.py.
const FIELD=1, MEADOW=2, BOG=3, ROCK=4;

// Neighbouring cells of one kind, as separate patches with a direction of
// their own: that is how a field is ploughed.
function patches(map,kind){
  const step=map.cell,nx=Math.round(map.width/step)+1,nz=Math.round(map.depth/step)+1,done=new Uint8Array(nx*nz),out=[];
  const is=(i,j)=>i>=0&&j>=0&&i<nx&&j<nz&&map.coverAt(map.x+i*step,map.z+j*step)===kind;
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
    if(done[j*nx+i]||!is(i,j))continue;
    const cells=[],todo=[[i,j]];done[j*nx+i]=1;
    while(todo.length){
      const [a,b]=todo.pop();cells.push([map.x+a*step,map.z+b*step]);
      for(const [c,d] of [[a-1,b],[a+1,b],[a,b-1],[a,b+1]])if(is(c,d)&&!done[d*nx+c]){done[d*nx+c]=1;todo.push([c,d]);}
    }
    if(cells.length<6)continue;
    let x=0,z=0,xx=0,xz=0,zz=0;
    for(const c of cells){x+=c[0]/cells.length;z+=c[1]/cells.length;}
    for(const c of cells){const u=c[0]-x,v=c[1]-z;xx+=u*u;xz+=u*v;zz+=v*v;}
    // a turns the field's own long side, v, onto the land.
    const a=.5*Math.atan2(2*xz,zz-xx),c=Math.cos(a),n=Math.sin(a);
    let w=0,d=0;
    for(const p of cells){const u=p[0]-x,v=p[1]-z;w=Math.max(w,Math.abs(u*c-v*n)+step/2);d=Math.max(d,Math.abs(u*n+v*c)+step/2);}
    out.push({x,z,a,w,d,cells,crop:["barley","stubble","meadow"][out.length%3]});
  }
  return out;
}

export function createLand(surface,theme){
  const {track}=surface, map=track.land;
  // The game's landscape was drawn for a wider road. Distances and offsets
  // are given as if this road had the same width.
  const inset=DRAWN_HALF-track.half, reach=track.offsets.at(-1)+inset;
  const area={x:map.x+map.width/2,z:map.z+map.depth/2,w:map.width/2,d:map.depth/2};
  // Everything placed by hand is measured the forward way round.
  const forward=s=>track.reverse?track.lap-s:s;
  const narrow=lateral=>lateral-Math.sign(lateral)*Math.min(Math.abs(lateral)*inset/DRAWN_HALF,inset);
  // Where a point beside the road is, for places given along the stage.
  const beside=(s,lateral)=>{
    const c=track.centerline(clamp(forward(s),0,track.lap)),side=narrow(track.reverse?-lateral:lateral);
    return {x:c.x+Math.cos(c.theta)*side,z:c.z-Math.sin(c.theta)*side,theta:track.reverse?c.theta-Math.PI:c.theta};
  };
  const lakeAt=map.shoreAt;
  // What grows here. Forest has no class on the map, so its trees vary by noise.
  function section(x,z){
    if(lakeAt(x,z)>-9)return "shore";
    const kind=map.coverAt(x,z);
    if(kind===FIELD)return "field";
    if(kind===MEADOW)return "meadow";
    if(kind===BOG)return "bog";
    if(kind===ROCK)return "rock";
    const n=noise(x*.006+3,z*.006+8);
    return n<.40?"birch":n<.60?"spruce":"pine";
  }
  function fieldAt(x,z,margin=0){
    const at=(a,b)=>map.coverAt(a,b)===FIELD;
    return at(x,z)||margin>0&&(at(x-margin,z)||at(x+margin,z)||at(x,z-margin)||at(x,z+margin));
  }
  // The water level here, far below everything when there is no lake near.
  const water=(x,z)=>lakeAt(x,z)>-14?map.levelAt(x,z):-1e3;
  // The road is drawn at the physics height out to here.
  const flat=12.4;
  const rows=surface.rows, count=rows.length, nx=Math.floor(map.width/CELL)+1, nz=Math.floor(map.depth/CELL)+1;
  const dist=new Float32Array(nx*nz);
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
    const x=map.x+i*CELL,z=map.z+j*CELL;
    let best=1e12,at=0;
    for(let k=0;k<count;k+=8){
      const r=rows[k],d=(x-r.x)*(x-r.x)+(z-r.z)*(z-r.z);
      if(d<best){best=d;at=k;}
    }
    for(let k=Math.max(0,at-8),end=Math.min(count-1,at+8);k<=end;k++){
      const r=rows[k],d=(x-r.x)**2+(z-r.z)**2;
      if(d<best)best=d;
    }
    dist[j*nx+i]=Math.sqrt(best)+inset;
  }
  const distance=(x,z)=>{
    const u=clamp((x-map.x)/CELL,0,nx-1.001),v=clamp((z-map.z)/CELL,0,nz-1.001);
    const i=Math.floor(u),j=Math.floor(v),f=u-i,g=v-j,k=j*nx+i;
    return (dist[k]*(1-f)+dist[k+1]*f)*(1-g)+(dist[k+nx]*(1-f)+dist[k+nx+1]*f)*g;
  };
  // Height added to the physics surface, before water flattens it.
  function relief(x,z){
    const d=distance(x,z);
    if(d<flat)return 0;
    const ditch=-.85*Math.exp(-(((d-14.4)/1.35)**2))*smooth(.24,.44,noise(x*.024+3,z*.024+9));
    const knoll=(noise(x*.052,z*.052)*1.3-.5)*smooth(18,34,d)*(fieldAt(x,z)?.2:1);
    let h=ditch+knoll;
    const lake=lakeAt(x,z);
    if(lake>-14){
      // The road runs on a bank where it passes close to the water.
      const t=smooth(-14,1,lake);
      h=h*(1-t)+t*(map.levelAt(x,z)-base(x,z)-clamp(lake*.10,-.5,2.4))*smooth(flat,flat+6.5,d);
    }
    return h;
  }
  const hit={};
  const base=(x,z)=>surface.sample(x,z,hit)?.y??0;
  const extra=(x,z)=>Math.max(relief(x,z),water(x,z)-base(x,z));
  const height=(x,z)=>base(x,z)+extra(x,z);
  // Metres of open water over the lake bed.
  const depth=(x,z)=>lakeAt(x,z)<=0?0:Math.max(0,map.levelAt(x,z)-base(x,z)-relief(x,z));
  // Side roads and yards as lines of points.
  const lanes=track.lanes.map(flat=>Array.from({length:flat.length/2},(_,i)=>[flat[i*2],flat[i*2+1]]));
  const fields=patches(map,FIELD);
  return {theme,area,lanes,fields,flat,depth,reach,inset,narrow,water,clearance:distance,beside,fieldAt,lakeAt,distance,relief,extra,base,height,section};
}
