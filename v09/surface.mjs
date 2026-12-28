import {ROAD_HALF,place} from "./widths.mjs";
import {createTerrain} from "./terrain.mjs";
// RoadLab row strips, with shoulders and grass sharing the exact boundary vertices.
// Every vertex is rounded once to the precision uploaded to WebGL.
export {ROAD_HALF};
export const SHOULDER = 12;
export const GRASS_EDGE = 52;
export const STRAIGHT = 320;
export const RADIUS = 70;
export const CREST_S = 175;
export const LAP = 2 * STRAIGHT + 2 * Math.PI * RADIUS;
export const FINISH_S = 34;
const LIMIT = 8000;
// How far below a deck something may be and still count as standing on it.
const DECK_DEPTH = 1.2;
const STEP = .8;
const CELL = 16;
const offsets = [-52,-38,-26,-18,-14,-12,-9.5,-3.6,0,3.6,9.5,12,14,18,26,38,52];
const palette = [
  [.22,.36,.24], [.224,.365,.242], [.23,.38,.25], [.24,.385,.255], [.25,.39,.26],
  [.43,.36,.28], [.65,.54,.40], [.58,.47,.34], [.63,.52,.38], [.67,.56,.42], [.43,.36,.28],
  [.25,.39,.26], [.24,.385,.255], [.23,.38,.25], [.224,.365,.242], [.22,.36,.24]
];
const grass = [.22,.36,.24];
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const smooth = (n) => { const t = clamp(n,0,1); return t*t*(3-2*t); };
const wrapDistance = (s, lap) => ((s % lap) + lap) % lap;

export function centerline(distance) {
  const s = wrapDistance(distance,LAP);
  const arc = Math.PI * RADIUS;
  if (s < STRAIGHT) return {x:-RADIUS,z:s-STRAIGHT/2,theta:0,curve:0};
  if (s < STRAIGHT + arc) {
    const angle = (s - STRAIGHT) / RADIUS;
    return {x:-RADIUS*Math.cos(angle),z:STRAIGHT/2+RADIUS*Math.sin(angle),theta:angle,curve:1/RADIUS};
  }
  if (s < 2*STRAIGHT+arc) return {x:RADIUS,z:STRAIGHT/2-(s-STRAIGHT-arc),theta:Math.PI,curve:0};
  const angle=(s-2*STRAIGHT-arc)/RADIUS;
  return {x:RADIUS*Math.cos(angle),z:-STRAIGHT/2-RADIUS*Math.sin(angle),theta:Math.PI+angle,curve:1/RADIUS};
}

function relief(s) {
  // The narrow real crest and broad rise/fall use RoadLab's Gaussian profile.
  const arc = Math.PI * RADIUS;
  const north = s - STRAIGHT;
  const bankWeight = smooth(north/60) * smooth((arc-north)/60);
  const crest = 5.8 * Math.exp(-(((s-CREST_S)/35)**2)) * smooth(s/35) * smooth((STRAIGHT-s)/35);
  const southbound = s - STRAIGHT - arc;
  const rise = 3.9 * Math.exp(-(((southbound-150)/62)**2)) *
    smooth(southbound/45)*smooth((STRAIGHT-southbound)/45);
  return {height:crest+rise+4.6*bankWeight,bank:-.235*bankWeight};
}

function rowAt(s,track,terrain) {
  const {x,z,theta,curve} = track.centerline(s);
  const {height,bank,crown=0} = track.relief(s);
  const {left,right} = track.width?.(s) ?? {left:ROAD_HALF,right:ROAD_HALF};
  const dx = Math.cos(theta), dz = -Math.sin(theta);
  const deck = Boolean(track.bridges?.some(([from,to])=>s>=from&&s<=to));
  // lateral counts as on an even road; across is in metres.
  const vertices = track.offsets.map(lateral => {
    const d = Math.abs(lateral), side = Math.sign(lateral), half = side<0 ? left : right;
    const out = d-SHOULDER, edgeAt = SHOULDER+half-ROAD_HALF, beyond = track.offsets.at(-1)-SHOULDER;
    // Inside a tight bend the strip ends before the middle of the bend, where it would fold.
    const room = curve*side>0 ? Math.min(1,(.93/Math.abs(curve)-edgeAt)/beyond) : 1;
    const across = out>0 ? side*(edgeAt+out*room) : place(lateral,half);
    let y = height + bank*across - crown*Math.abs(across);
    if (out > 0) {
      const shoulder = edgeAt, slope = bank*side-crown, edge = height+slope*shoulder;
      if (terrain) {
        // Ease from the shoulder to the land that surrounds the course.
        const t=smooth(out/(track.offsets.at(-1)-SHOULDER));
        y=(edge+slope*out*room*(1-t))*(1-t)+terrain.height(x+dx*across,z+dz*across)*t;
      } else {
        // On the descending side shorten the tail enough to end at zero
        // without overshooting below the flat infield.
        const span=track.offsets.at(-1)-SHOULDER;
        const run=slope<0 ? Math.min(span,Math.max(2,2.9*edge/-slope)) : span;
        const t=clamp(out/run,0,1);
        // Hermite to the surrounding flat ground, matching the shoulder slope.
        y = (1-t)**2 * ((1+2*t)*edge+t*run*slope);
      }
    }
    return {x:Math.fround(x+dx*across),y:Math.fround(y),z:Math.fround(z+dz*across),lateral};
  });
  return {s,x,z,theta,curve,bank,height,left,right,vertices,deck};
}

const roadLab = {lap:LAP,finish:FINISH_S,step:STEP,offsets,centerline,relief};

export function createSurface(track=roadLab) {
  const {lap,finish,step}=track;
  const widths=track.offsets;
  const wrap=s=>wrapDistance(s,lap);
  const count = Math.ceil(lap/step);
  const terrain = track.rolling ? createTerrain(track) : null;
  const rows = Array.from({length:count}, (_,i) => rowAt(i*lap/count,track,terrain));
  const colors=widths.slice(1).map((right,i)=>{
    const mid=(right+widths[i])/2;
    const reference=mid*(Math.abs(mid)>SHOULDER ? GRASS_EDGE/widths.at(-1) : 1);
    return palette[offsets.findIndex(n=>n>reference)-1];
  });
  // Bridges are a second layer over the land: only as wide as the road.
  const decks = rows.filter(row=>row.deck);
  const triangles = [];
  const grid = new Map();

  function triangle(a,b,c,band,row,next) {
    const ux = b.x-a.x, uz = b.z-a.z, vx = c.x-a.x, vz = c.z-a.z;
    const det = ux*vz-uz*vx;
    const gx = ((b.y-a.y)*vz-(c.y-a.y)*uz)/det;
    const gz = (ux*(c.y-a.y)-vx*(b.y-a.y))/det;
    const normalScale = 1/Math.hypot(gx,1,gz);
    const onGravel=widths[band]>=-ROAD_HALF && widths[band+1]<=ROAD_HALF;
    const stripe = row && row.s>=finish-1.6 && row.s<finish+1.6 && onGravel;
    let color=stripe ? ((band+Math.floor((row.s-finish+1.6)/1.6))%2 ? [.90,.87,.74] : [.19,.22,.20])
      : row ? colors[band] : grass;
    if (track!==roadLab && onGravel && !stripe && row) {
      // Static variation in the terrain material gives the gravel optical flow.
      const shade=1+.025*Math.sin(row.s*.49+band*.88)+.024*Math.sin(row.s*.17);
      color=color.map(value=>value*shade);
    }
    const t = {a,b,c,ux,uz,vx,vz,inv:1/det,gx,gz,nx:-gx*normalScale,ny:normalScale,nz:-gz*normalScale,
      band,row,next,color,deck:Boolean(row&&(row.deck||next.deck))};
    triangles.push(t);
    if (!row) return t;
    for (let x=Math.floor(Math.min(a.x,b.x,c.x)/CELL);x<=Math.floor(Math.max(a.x,b.x,c.x)/CELL);x++) {
      for (let z=Math.floor(Math.min(a.z,b.z,c.z)/CELL);z<=Math.floor(Math.max(a.z,b.z,c.z)/CELL);z++) {
        const key = x*2048+z;
        if (!grid.has(key)) grid.set(key,[]);
        grid.get(key).push(t);
      }
    }
    return t;
  }

  // The exterior and the infield use the same flat rendered floor.
  // The ribbon terminates at y=0 and never dips below the floor.
  const a={x:-LIMIT,y:0,z:-LIMIT}, b={x:LIMIT,y:0,z:-LIMIT};
  const c={x:LIMIT,y:0,z:LIMIT}, d={x:-LIMIT,y:0,z:LIMIT};
  triangle(a,c,b,-1,null,null);
  triangle(a,d,c,-1,null,null);

  for (let i=0;i<rows.length;i++) {
    const row=rows[i], next=rows[(i+1)%rows.length];
    const deck=row.deck||next.deck;
    for (let band=0;band<widths.length-1;band++) {
      if(deck&&(widths[band]<-SHOULDER||widths[band+1]>SHOULDER))continue;
      const a=row.vertices[band], b=row.vertices[band+1];
      const c=next.vertices[band+1], d=next.vertices[band];
      triangle(a,c,b,band,row,next);
      triangle(a,d,c,band,row,next);
    }
  }

  function fill(out,t,x,z,u,v) {
    const dx=x-t.a.x, dz=z-t.a.z;
    const nextWeight = t.c === t.row.vertices[t.band+1] ? u : u+v;
    out.x=x; out.z=z; out.y=t.a.y+dx*t.gx+dz*t.gz;
    out.nx=t.nx; out.ny=t.ny; out.nz=t.nz;
    out.gx=t.gx; out.gz=t.gz;
    out.lateral=t.a.lateral*(1-u-v)+t.b.lateral*u+t.c.lateral*v;
    out.s=wrap(t.row.s+nextWeight*lap/count);
    out.bank=t.row.bank+(t.next.bank-t.row.bank)*nextWeight;
    out.curve=t.row.curve;
    out.theta=t.row.theta;
    out.deck=t.deck;
    out.material=Math.abs(out.lateral)<=ROAD_HALF ? "road" :
      Math.abs(out.lateral)<=SHOULDER ? "shoulder" : "grass";
    return out;
  }
  // from: the height of whatever is asking. A bridge deck counts only for
  // something that is on or above it; without a height the land answers.
  function sample(x,z,out={},from=-Infinity) {
    const bin = grid.get(Math.floor(x/CELL)*2048+Math.floor(z/CELL));
    let best=null, bestU=0, bestV=0, nearest=Infinity;
    if (bin) for (const t of bin) {
      const dx=x-t.a.x, dz=z-t.a.z;
      const u=(dx*t.vz-dz*t.vx)*t.inv;
      const v=(t.ux*dz-t.uz*dx)*t.inv;
      if (u < -1e-7 || v < -1e-7 || u+v > 1+1e-7) continue;
      if (!decks.length) return fill(out,t,x,z,u,v);
      if (t.deck) {
        if (from < t.a.y+dx*t.gx+dz*t.gz-DECK_DEPTH) continue;
        return fill(out,t,x,z,u,v);
      }
      // Where two banks of the course meet, the nearer road decides.
      const lateral=Math.abs(t.a.lateral*(1-u-v)+t.b.lateral*u+t.c.lateral*v);
      if (lateral<nearest) {nearest=lateral;best=t;bestU=u;bestV=v;}
    }
    if (best) return fill(out,best,x,z,bestU,bestV);
    if (Math.abs(x)>LIMIT || Math.abs(z)>LIMIT) return null;
    Object.assign(out,{x,z,y:0,nx:0,ny:1,nz:0,gx:0,gz:0,lateral:Infinity,s:null,bank:0,curve:0,theta:0,deck:false,material:"grass"});
    if (terrain) {
      terrain.slope(x,z,out);
      const scale=1/Math.hypot(out.gx,1,out.gz);
      out.nx=-out.gx*scale;out.ny=scale;out.nz=-out.gz*scale;
    }
    return out;
  }

  // The kind of ground at a place on the lap. Courses without a map are gravel.
  const groundAt=track.ground ? (s,lateral)=>s==null ? "gravel" : track.ground.groundAt(s,lateral) : ()=>"gravel";

  function sampleRoad(s,lateral=0) {
    if (Math.abs(lateral)>widths.at(-1)) throw new RangeError("Lateral sample outside the ribbon");
    const phase=wrap(s)*count/lap;
    const i=Math.floor(phase), f=phase-i;
    const a=rows[i], b=rows[(i+1)%count];
    const nextBand=widths.findIndex(n=>n>lateral);
    const band=nextBand<0 ? widths.length-2 : nextBand-1;
    const t=(lateral-widths[band])/(widths[band+1]-widths[band]);
    const p=a.vertices[band], q=a.vertices[band+1], r=b.vertices[band+1], u=b.vertices[band];
    const blend = key => t>=f ? p[key]*(1-t)+q[key]*(t-f)+r[key]*f
      : p[key]*(1-f)+u[key]*(f-t)+r[key]*t;
    const hit=sample(blend("x"),blend("z"),{},blend("y"));
    const {theta}=track.centerline(wrap(s));
    const fx=Math.sin(theta), fz=Math.cos(theta), rx=fz, rz=-fx;
    const unit=(x,y,z)=>{const m=Math.hypot(x,y,z);return [x/m,y/m,z/m];};
    return {...hit,theta,
      normal:[hit.nx,hit.ny,hit.nz], tangent:unit(fx,hit.gx*fx+hit.gz*fz,fz),
      lateralDirection:unit(rx,hit.gx*rx+hit.gz*rz,rz)};
  }
  return {track,terrain,decks,solids:null,rows,triangles,sample,sampleRoad,groundAt,lap,finish};
}
