// Signs, fences and flags the car runs through break into pieces. Drawing only:
// the car feels nothing, so times and replays are the same with or without it.
import {STRIDE,MAT} from "./mesh.mjs";

// half: half width along the prop's own x axis; cut: centres of the pieces as
// [x,y]; stuff: which splinters fly and which sound it makes.
const row=(xs,ys)=>ys.flatMap(y=>xs.map(x=>[x,y]));
const PANEL=[[-.62,.45],[.62,.45],[-.55,1.75],[.05,1.55],[.62,1.80],[-.35,1.05],[.42,1.02]];
const BANNER=[[-2.9,.3],[2.9,.3],[-2.1,1.0],[-.8,.7],[-.5,1.3],[.9,1.1],[1.9,.8]];
export const BREAKABLE={
  board:{half:.85,cut:PANEL,stuff:"wood"},boardLeft:{half:.85,cut:PANEL,stuff:"wood"},
  fence:{half:1.6,cut:[[-1.5,.4],[1.5,.4],[-.9,1.05],[.8,1.05],[-.4,.62],[1.0,.62]],stuff:"wood"},
  bannerA:{half:2.9,cut:BANNER,stuff:"cloth"},bannerB:{half:2.9,cut:BANNER,stuff:"cloth"},
  tape:{half:2,cut:[[-2,.4],[-1.1,1],[0,1],[1.3,1]],stuff:"cloth"},
  marker:{half:.1,cut:[[0,.3],[0,.95]],stuff:"wood"},
  flagFox:{half:.4,cut:[[0,1.0],[.5,2.4],[.5,4.2]],stuff:"cloth"},flagSun:{half:.4,cut:[[0,1.0],[.5,2.4],[.5,4.2]],stuff:"cloth"},
  tyres:{half:.5,cut:row([0],[.2,.62,1.04]),stuff:"rubber"}
};
// These bend instead: the plant is pressed flat and throws leaves.
export const SOFT={shrub:"green",shrubRed:"gold",shrubFrost:"snow",heather:"green",lavender:"petal",agave:"green",crop:"straw",reeds:"straw"};

const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const blend=(a,b,t)=>({p:mix(a.p,b.p,t),n:a.n,c:mix(a.c,b.c,t),m:a.m,u:mix(a.u,b.u,t)});
// Keeps the part of a triangle nearer to one centre than to every other one.
function clip(polygon,own,centres){
  for(const other of centres){
    if(other===own||!polygon.length)continue;
    const nx=other[0]-own[0],ny=other[1]-own[1],at=(nx*(own[0]+other[0])+ny*(own[1]+other[1]))/2;
    const side=v=>v.p[0]*nx+v.p[1]*ny-at,out=[];
    polygon.forEach((a,i)=>{
      const b=polygon[(i+1)%polygon.length],da=side(a),db=side(b);
      if(da<=0)out.push(a);
      if(da<0!==db<0&&Math.abs(da-db)>1e-9)out.push(blend(a,b,da/(da-db)));
    });
    polygon=out;
  }
  return polygon;
}
export function shatter(verts,centres){
  return centres.map(own=>{
    const out=[];
    for(let i=0;i<verts.length;i+=3){
      const polygon=clip([verts[i],verts[i+1],verts[i+2]],own,centres);
      for(let k=2;k<polygon.length;k++)out.push(polygon[0],polygon[k-1],polygon[k]);
    }
    if(!out.length)return null;
    const low=[1e9,1e9,1e9],high=[-1e9,-1e9,-1e9];
    for(const {p} of out)for(let k=0;k<3;k++){low[k]=Math.min(low[k],p[k]);high[k]=Math.max(high[k],p[k]);}
    const middle=low.map((v,k)=>(v+high[k])/2),size=low.map((v,k)=>high[k]-v);
    // Cloth stops waving once it is torn off.
    return {middle,size,flat:size.indexOf(Math.min(...size)),
      verts:out.map(v=>({...v,p:v.p.map((n,k)=>n-middle[k]),m:v.m===MAT.cloth?MAT.print:v.m}))};
  }).filter(Boolean);
}

const PIECES=84, ROOM=132, CELL=8;
const key=(i,j)=>(i+512)*4096+j+512;
export function createWreck(kinds){
  const cuts={};
  for(const [type,{cut}] of Object.entries(BREAKABLE))cuts[type]=shatter(kinds[type].mesh.verts,cut);
  const buffer=new ArrayBuffer(PIECES*ROOM*STRIDE), floats=new Float32Array(buffer), bytes=new Int8Array(buffer),
    colours=new Uint8Array(buffer), prints=new Uint16Array(buffer);
  const pieces=Array.from({length:PIECES},()=>({live:false,rest:true,part:null,x:0,y:0,z:0,vx:0,vy:0,vz:0,
    q:[0,0,0,1],wx:0,wy:0,wz:0,scale:1,age:0,floor:0}));
  const events=[], broken=[];
  let cells=new Map(),floorAt=()=>0,next=0,used=0,moving=0,seed=7919;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);

  // lists: what the course planted. floor(x,z): the height pieces land on.
  function load(lists,floor){
    cells=new Map();floorAt=floor;broken.length=0;clear();
    for(const type of [...Object.keys(BREAKABLE),...Object.keys(SOFT)])for(const item of lists[type]??[]){
      const half=(BREAKABLE[type]?.half??.35)*item.scale,k=key(Math.floor(item.x/CELL),Math.floor(item.z/CELL));
      if(!cells.has(k))cells.set(k,[]);
      cells.get(k).push({type,item,half,down:false});
    }
  }
  function clear(){for(const piece of pieces){piece.live=false;piece.rest=true;}floats.fill(0);next=used=0;}
  // Everything stands again, for a new race. Returns what has to be redrawn.
  function mend(){
    const all=broken.splice(0);
    for(const o of all)o.down=false;
    clear();
    return all;
  }
  function touches(o,x,z,fx,fz){
    const c=Math.cos(o.item.angle),s=Math.sin(o.item.angle),steps=Math.max(1,Math.ceil(o.half/.6));
    for(let k=-steps;k<=steps;k++){
      const along=k/steps*o.half,dx=o.item.x+c*along-x,dz=o.item.z-s*along-z;
      if(Math.abs(dx*fx+dz*fz)<2.45&&Math.abs(dx*fz-dz*fx)<1.28)return true;
    }
    return false;
  }
  // Returns the props knocked down on this step, usually none.
  const fresh=[];
  function hit(state,y){
    fresh.length=0;
    if(state.speed<1.2)return fresh;
    const fx=Math.sin(state.theta),fz=Math.cos(state.theta),i=Math.floor(state.x/CELL),j=Math.floor(state.z/CELL);
    for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
      const cell=cells.get(key(i+a,j+b));
      if(!cell)continue;
      for(const o of cell){
        // The car flies over low things and drives over what stands below a bridge.
        if(o.down||y-o.item.y>1.9||y-o.item.y<-3||!touches(o,state.x,state.z,fx,fz))continue;
        o.down=true;broken.push(o);fresh.push(o);
        if(BREAKABLE[o.type])burst(o,state);
      }
    }
    return fresh;
  }
  function burst({type,item},state){
    const c=Math.cos(item.angle),s=Math.sin(item.angle),power=Math.min(1,state.speed/38);
    for(const part of cuts[type]){
      const piece=pieces[next],[x,y,z]=part.middle.map(v=>v*item.scale),index=next;
      next=(next+1)%PIECES;used=Math.max(used,index+1);
      const wx=item.x+x*c+z*s,wz=item.z-x*s+z*c,away=random()*.35+.45,side=(random()-.5)*7*power;
      const across=Math.sign((wx-state.x)*state.vz-(wz-state.z)*state.vx)||1,n=state.speed||1;
      Object.assign(piece,{live:true,rest:false,part,x:wx,y:item.y+y,z:wz,age:0,scale:item.scale,
        vx:state.vx*away+(state.vz/n*across*3*power+side*.5),vz:state.vz*away+(-state.vx/n*across*3*power+side*.5),
        vy:1.5+power*(3.5+random()*6.5),wx:(random()-.5)*22*power,wy:(random()-.5)*14*power,wz:(random()-.5)*22*power});
      piece.q=[0,Math.sin(item.angle/2),0,Math.cos(item.angle/2)];
      stamp(index,part);
    }
    events.push(BREAKABLE[type].stuff);
  }
  // Colours and prints never change while a piece flies; the rest is dead space.
  function stamp(index,{verts}){
    for(let i=0;i<ROOM;i++){
      const o=(index*ROOM+i)*STRIDE,v=verts[i];
      floats.fill(0,o/4,o/4+3);
      if(!v)continue;
      for(let k=0;k<3;k++)colours[o+16+k]=Math.max(0,Math.min(255,Math.round(v.c[k]*255)));
      colours[o+15]=v.m;colours[o+19]=255;
      prints[o/2+10]=Math.round(v.u[0]*65535);prints[o/2+11]=Math.round(v.u[1]*65535);
    }
  }
  function spin(piece,dt){
    const {q,wx,wy,wz}=piece,h=dt/2,[x,y,z,w]=q;
    q[0]=x+h*(wx*w+wy*z-wz*y);q[1]=y+h*(wy*w+wz*x-wx*z);q[2]=z+h*(wz*w+wx*y-wy*x);q[3]=w-h*(wx*x+wy*y+wz*z);
    const d=Math.hypot(...q)||1;for(let k=0;k<4;k++)q[k]/=d;
  }
  // Where the thin side of the piece points, in world space.
  function normal(piece,out){
    const [x,y,z,w]=piece.q,k=piece.part.flat;
    if(k===0){out[0]=1-2*(y*y+z*z);out[1]=2*(x*y+z*w);out[2]=2*(x*z-y*w);}
    else if(k===1){out[0]=2*(x*y-z*w);out[1]=1-2*(x*x+z*z);out[2]=2*(y*z+x*w);}
    else{out[0]=2*(x*z+y*w);out[1]=2*(y*z-x*w);out[2]=1-2*(x*x+y*y);}
    return out;
  }
  const up=[0,1,0];
  function step(dt){
    moving=0;
    for(let i=0;i<used;i++){
      const piece=pieces[i];
      if(piece.rest)continue;
      moving++;piece.age+=dt;
      piece.vy-=17*dt;
      const drag=Math.max(0,1-dt*.5);piece.vx*=drag;piece.vz*=drag;
      piece.x+=piece.vx*dt;piece.y+=piece.vy*dt;piece.z+=piece.vz*dt;
      spin(piece,dt);
      const {size,flat}=piece.part;
      if(piece.vy>0&&piece.age<.5)continue;
      piece.floor=floorAt(piece.x,piece.z);
      normal(piece,up);
      // Thickness of the piece over the ground as it lies now.
      const tilt=Math.min(1,Math.abs(up[1])),wide=(size[0]+size[1]+size[2]-size[flat])*.25*piece.scale;
      const reach=.03+size[flat]*.5*piece.scale*tilt+wide*Math.sqrt(1-tilt*tilt)*.8;
      if(piece.y>piece.floor+reach)continue;
      piece.y=piece.floor+reach;
      if(piece.vy<0)piece.vy*=piece.vy<-3?-.34:0;
      const rub=Math.exp(-dt*5.5);piece.vx*=rub;piece.vz*=rub;
      const calm=Math.exp(-dt*7),lay=(up[1]<0?-1:1)*26*dt;
      // Falls over onto its flat side.
      piece.wx=(piece.wx-up[2]*lay)*calm+0;piece.wy*=calm;piece.wz=(piece.wz+up[0]*lay)*calm;
      if(piece.age>1.2&&tilt>.985&&Math.hypot(piece.vx,piece.vz)<.35||piece.age>7)piece.rest=true;
    }
  }
  // Writes moving pieces into the vertex data. Returns [first, last) piece or null.
  const last=new Uint8Array(PIECES);
  function pose(){
    let from=PIECES,to=0;
    for(let i=0;i<used;i++){
      const piece=pieces[i];
      if(!piece.live||piece.rest&&last[i])continue;
      last[i]=piece.rest?1:0;from=Math.min(from,i);to=i+1;
      const {verts}=piece.part,[x,y,z,w]=piece.q,k=piece.scale;
      const a=1-2*(y*y+z*z),b=2*(x*y-z*w),c=2*(x*z+y*w),d=2*(x*y+z*w),e=1-2*(x*x+z*z),f=2*(y*z-x*w),
        g=2*(x*z-y*w),h=2*(y*z+x*w),j=1-2*(x*x+y*y);
      for(let n=0;n<verts.length&&n<ROOM;n++){
        const v=verts[n],p=v.p,m=v.n,o=(i*ROOM+n)*STRIDE,t=o/4;
        floats[t]=piece.x+(a*p[0]+b*p[1]+c*p[2])*k;floats[t+1]=piece.y+(d*p[0]+e*p[1]+f*p[2])*k;floats[t+2]=piece.z+(g*p[0]+h*p[1]+j*p[2])*k;
        bytes[o+12]=(a*m[0]+b*m[1]+c*m[2])*127;bytes[o+13]=(d*m[0]+e*m[1]+f*m[2])*127;bytes[o+14]=(g*m[0]+h*m[1]+j*m[2])*127;
      }
    }
    return to?[from,to]:null;
  }
  return {load,hit,mend,step,pose,events,buffer,cuts,pieces,ROOM,bytesPerPiece:ROOM*STRIDE,
    get used(){return used;},get moving(){return moving;}};
}
