// What moves on its own beside the road: birds, animals, a helicopter, smoke
// and flares. Drawing only; the driving never reads any of it.
import {createMesh} from "./mesh.mjs";
import {createRandom} from "./noise.mjs";

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const ease=t=>{const k=clamp(t,0,1);return k*k*(3-2*k);};

// --- Meshes. The shader moves the wings, legs and rotor (see MOTION) ---------
function bird(body,wing,tip){
  const m=createMesh();
  m.paint(body).box(0,.02,-.05,.20,.18,.62,.6).box(0,.10,.30,.14,.14,.18,.7);
  m.paint([.95,.62,.18]).box(0,.08,.43,.05,.04,.12);
  for(const s of [-1,1])for(const flip of [0,1]){
    const a=[s*.08,.06,.20],b=[s*.08,.06,-.22],c=[s*.62,.06,-.16],d=[s*.62,.06,.22],e=[s*1.12,.06,-.10];
    m.paint(wing);if(flip===(s>0?1:0))m.quad(a,b,c,d);else m.quad(d,c,b,a);
    m.paint(tip);if(flip===(s>0?1:0))m.tri(d,c,e);else m.tri(e,c,d);
  }
  return m;
}
function beast({fur,belly,rump,long,tall,antlers=0}){
  const m=createMesh(),leg=tall*.52,back=leg+tall*.20;
  m.paint(fur).box(0,back,0,.42*tall,.40*tall,long,.86);
  m.paint(rump).box(0,back+.05*tall,-long*.5-.02,.24*tall,.24*tall,.06);
  m.paint(fur).box(0,back+.30*tall,long*.52,.20*tall,.52*tall,.24*tall,.8).box(0,back+.58*tall,long*.62,.20*tall,.20*tall,.42*tall,.8);
  for(const s of [-1,1])m.box(s*.13*tall,back+.72*tall,long*.52,.06*tall,.18*tall,.05*tall,.5);
  m.paint(belly);for(const s of [-1,1])for(const z of [-.38,.38])m.box(s*.13*tall,leg*.5,z*long,.10*tall,leg,.11*tall,1.2);
  if(antlers){m.paint([.80,.70,.54]);for(const s of [-1,1]){
    m.box(s*.22*tall,back+.95*tall,long*.50,.05,.46*antlers,.05).box(s*.34*tall,back+1.12*tall,long*.56,.05,.36*antlers,.05).box(s*.24*tall,back+1.0*tall,long*.72,.05,.05,.40);}}
  return m;
}
function helicopter(){
  const m=createMesh(),red=[.93,.26,.08],white=[.96,.94,.88],dark=[.10,.11,.14];
  m.paint(red,"paint").box(0,1.5,.3,1.8,1.5,3.4,.74).paint(white,"paint").box(0,1.05,.3,1.9,.55,3.6);
  m.paint([.12,.18,.24],"glass").box(0,1.6,1.75,1.5,1.0,1.1,.62);
  m.paint(red,"paint").box(0,1.8,-3.1,.42,.46,4.0).box(0,2.35,-5.0,.12,1.5,.8,.6);
  m.paint(white,"paint").box(0,1.9,-4.6,1.7,.10,.5);
  m.paint(dark).box(0,2.45,.2,.24,.5,.24);
  for(const s of [-1,1])m.box(s*.95,.18,.3,.12,.12,3.4).box(s*.85,.5,1.1,.08,.6,.08).box(s*.85,.5,-.5,.08,.6,.08);
  // The camera under the nose that films the car.
  m.paint(dark).box(0,.62,1.9,.42,.42,.42);
  return m;
}
function rotor(){
  const m=createMesh();
  m.paint([.10,.11,.14]);
  for(const [w,d] of [[9.4,.26],[.26,9.4]])m.box(0,2.74,.0,w,.05,d);
  return m;
}
export function buildAlive(){
  return {
    crow:{mesh:bird([.10,.10,.13],[.13,.13,.17],[.07,.07,.10]),motion:2},
    gull:{mesh:bird([.95,.95,.94],[.80,.84,.88],[.16,.17,.20]),motion:2},
    deer:{mesh:beast({fur:[.52,.33,.20],belly:[.40,.26,.17],rump:[.94,.90,.82],long:1.35,tall:1.15,antlers:1}),motion:3},
    reindeer:{mesh:beast({fur:[.46,.40,.36],belly:[.33,.28,.26],rump:[.95,.93,.90],long:1.45,tall:1.10,antlers:1.5}),motion:3},
    hare:{mesh:beast({fur:[.56,.46,.36],belly:[.66,.58,.48],rump:[.97,.95,.92],long:.62,tall:.50}),motion:3},
    goat:{mesh:beast({fur:[.88,.84,.76],belly:[.40,.34,.30],rump:[.95,.92,.86],long:1.10,tall:.92,antlers:.5}),motion:3},
    heli:{mesh:helicopter(),motion:0},
    rotor:{mesh:rotor(),motion:4}
  };
}

// Who lives where.
const LIFE={
  ridge:{bird:"crow",herd:"deer",soarBird:"crow",soar:1},rain:{bird:"crow",herd:"deer",soarBird:"crow",soar:1},
  frost:{bird:"crow",herd:"reindeer",soarBird:"crow",soar:1},salmon:{bird:"gull",herd:"goat",soarBird:"gull",soar:4}
};
const FLOCK=9, BIRDS=96, HERD=24, REACH=230;
// Chimneys as [x,y,z] on the prop.
const CHIMNEYS={cottage:[1.15,6.4,1.5],villa:[1.22,7.9,1.55],campfire:[0,.9,0]};

export function createAlive(){
  const slots=n=>({data:new Float32Array(n*8),count:0});
  const groups={crow:slots(BIRDS),gull:slots(BIRDS),deer:slots(HERD),reindeer:slots(HERD),hare:slots(4),goat:slots(HERD),heli:slots(1),rotor:slots(1)};
  const smoke=[], heli={x:0,y:0,z:0,angle:0,show:0,ready:false};
  let flocks=[],herds=[],hares=[],soaring=[],crowds=[],flights=[],course=null,time=0,cheer=0,startled=false;
  const put=(group,x,y,z,scale,angle,mode,phase)=>{
    if((group.count+1)*8>group.data.length)return;
    group.data.set([x,y,z,scale,Math.cos(angle),Math.sin(angle),mode,phase],group.count++*8);
  };
  function load(next){
    course=next;const {land,surface,theme,lists,id}=course,random=createRandom(4409),kind=LIFE[id];
    flocks=[];herds=[];hares=[];soaring=[];smoke.length=0;heli.ready=false;
    const dry=(x,z)=>land.lakeAt(x,z)<-2&&land.clearance(x,z)>11.5;
    // Flocks feed just off the road, away from the crowds.
    const busy=s=>theme.crowds.some(([a,b])=>s>a-30&&s<b+30);
    for(let s=150;s<surface.lap-60;s+=165+random()*70){
      if(busy(s))continue;
      const side=random()<.5?-1:1,at=land.beside(s,side*(13.5+random()*3)),members=[];
      for(let i=0;i<FLOCK;i++){
        const x=at.x+(random()-.5)*8,z=at.z+(random()-.5)*8;
        if(!dry(x,z))continue;
        const away=Math.atan2(at.x-land.beside(s,0).x,at.z-land.beside(s,0).z)+(random()-.5)*1.5;
        members.push({x,y:land.height(x,z)+.12,z,angle:random()*6.28,away,speed:8+random()*5,climb:3.2+random()*2.6,late:random()*.5,phase:random()*6.28,scale:.85+random()*.35});
      }
      if(members.length>3)flocks.push({x:at.x,z:at.z,members,age:-1});
    }
    // Animals graze at the edge of the woods and bolt when the car comes.
    for(let s=270;s<surface.lap-80;s+=430+random()*160){
      const side=random()<.5?-1:1,from=busy(s)?s+70:s,members=[];
      for(let i=0;i<4;i++){
        const p=land.beside(from+i*2.6+random()*2,side*(17+random()*7));
        if(!dry(p.x,p.z)||surface.solids.at(p.x,p.z)?.some(o=>Math.hypot(o.x-p.x,o.z-p.z)<o.r+1.2))continue;
        members.push({x:p.x,z:p.z,angle:random()*6.28,away:p.theta+side*Math.PI/2+(random()-.5)*.8,speed:9+random()*3,late:random()*.35,phase:random()*6.28,scale:1.05+random()*.3});
      }
      if(members.length)herds.push({x:members[0].x,z:members[0].z,members,age:-1});
    }
    // A hare that has to cross right now.
    for(const s of [surface.lap*.44,surface.lap*.83]){
      const a=land.beside(s,-15),b=land.beside(s+9,19);
      if(dry(a.x,a.z)&&dry(b.x,b.z)&&land.clearance(a.x,a.z)>13)hares.push({a,b,x:a.x,z:a.z,age:-1});
    }
    for(let i=0;i<kind.soar;i++){
      const at=land.beside(surface.lap*(i+.45)/kind.soar,kind.soar>1?-45:40);
      for(let k=0;k<4;k++)soaring.push({x:at.x,z:at.z,y:land.height(at.x,at.z)+20+random()*14,r:12+random()*18,turn:(random()<.5?-1:1)*(.24+random()*.2),phase:random()*6.28});
    }
    for(const [type,[cx,cy,cz]] of Object.entries(CHIMNEYS))for(const o of lists[type]??[]){
      const c=Math.cos(o.angle),s=Math.sin(o.angle),k=o.scale;
      if(land.clearance(o.x,o.z)<120)smoke.push({x:o.x+(cx*c+cz*s)*k,y:o.y+cy*k,z:o.z+(cz*c-cx*s)*k,tone:4,size:type==="campfire"?.5:.7,rise:type==="campfire"?2.4:2.0,thick:.30,slow:.16+random()*.05,phase:random(),show:1});
    }
    // Flares burn at both ends of the bigger crowds while the car is near.
    crowds=theme.crowds.map(([s0,s1,lat,n],i)=>({...land.beside((s0+s1)/2,lat*1.25),n,near:0,flares:n<18?[]:[s0,s1].map((s,k)=>{
      const p=land.beside(s,lat+Math.sign(lat)*1.2);
      const flare={x:p.x,y:land.height(p.x,p.z)+1.9,z:p.z,tone:(i+k)%2?10:11,size:.55,rise:3.0,thick:.62,slow:.30,phase:random(),show:0};
      smoke.push(flare);return flare;
    })}));
    // The helicopter follows two stretches of every lap.
    flights=[[.13,.33],[.60,.80]].map(f=>f.map(v=>v*surface.lap));
  }
  function mend(){for(const o of [...flocks,...herds,...hares])o.age=-1;}
  // Moves everyone near the car and fills the instance lists.
  function step(state,s,dt){
    if(!course)return;
    time+=dt;
    const {land,surface}=course,{x,z}=state,px=x+state.vx*1.0,pz=z+state.vz*1.0;
    for(const group of Object.values(groups))group.count=0;
    const kind=LIFE[course.id],birds=groups[kind.bird];
    cheer=0;
    for(const flock of flocks){
      const d=Math.hypot(flock.x-x,flock.z-z);
      if(d>REACH){flock.age=-1;continue;}
      if(flock.age<0&&(d<20||Math.hypot(flock.x-px,flock.z-pz)<24)&&state.speed>3){flock.age=0;startled=true;}
      if(flock.age>=0)flock.age+=dt;
      if(flock.age>9)continue;
      for(const b of flock.members){
        const t=Math.max(0,flock.age-b.late),go=ease(t/.8),far=b.speed*(t<.8?t*go:t-.24),turn=b.away+Math.sin(t*.5+b.phase)*.5;
        // On the ground they peck about.
        const hop=t>0?0:Math.max(0,Math.sin(time*3+b.phase*5)-.9)*1.2;
        put(birds,b.x+Math.sin(b.away)*far,b.y+hop+b.climb*Math.max(0,t-.05)*(1-.05*Math.min(9,t)),b.z+Math.cos(b.away)*far,b.scale,t>0?turn:b.angle+Math.sin(time*.4+b.phase)*.8,t>0?1:0,b.phase);
      }
    }
    for(const b of soaring){
      const a=time*b.turn+b.phase;
      if(Math.hypot(b.x-x,b.z-z)<REACH)put(groups[kind.soarBird],b.x+Math.cos(a)*b.r,b.y+Math.sin(time*.3+b.phase)*2,b.z+Math.sin(a)*b.r,1.7,-a+(b.turn>0?0:Math.PI),.5,b.phase);
    }
    for(const herd of herds){
      const d=Math.hypot(herd.x-x,herd.z-z);
      if(d>REACH){herd.age=-1;continue;}
      if(herd.age<0&&(d<30||Math.hypot(herd.x-px,herd.z-pz)<30)&&state.speed>3)herd.age=0;
      if(herd.age>=0)herd.age+=dt;
      if(herd.age>7)continue;
      for(const a of herd.members){
        const t=Math.max(0,herd.age-a.late),far=a.speed*Math.max(0,t-.35*ease(t/.7)),ax=a.x+Math.sin(a.away)*far,az=a.z+Math.cos(a.away)*far;
        // They vanish between the trees rather than run out to sea.
        const gone=1-ease((t-5)/2);
        if(gone<=0||t>0&&land.lakeAt(ax,az)>-1)continue;
        const turn=ease(t/.4),grazing=a.angle+Math.sin(time*.23+a.phase)*.3;
        put(groups[kind.herd],ax,land.height(ax,az)+Math.abs(Math.sin(t*7+a.phase))*.35*turn,az,a.scale*gone,grazing+Math.atan2(Math.sin(a.away-grazing),Math.cos(a.away-grazing))*turn,turn,a.phase);
      }
    }
    for(const hare of hares){
      const d=Math.hypot(hare.a.x-x,hare.a.z-z);
      if(d>REACH){hare.age=-1;continue;}
      // Starts early enough to be over before the car is there.
      if(hare.age<0&&d<Math.max(45,state.speed*3.4)&&state.speed>8)hare.age=0;
      if(hare.age<0){put(groups.hare,hare.a.x,land.height(hare.a.x,hare.a.z),hare.a.z,1.5,hare.a.theta,0,1);continue;}
      hare.age+=dt;
      const t=hare.age*15/Math.hypot(hare.b.x-hare.a.x,hare.b.z-hare.a.z);
      if(t>1)continue;
      const hx=hare.a.x+(hare.b.x-hare.a.x)*t,hz=hare.a.z+(hare.b.z-hare.a.z)*t;
      put(groups.hare,hx,land.height(hx,hz)+Math.abs(Math.sin(hare.age*11))*.45,hz,1.5,Math.atan2(hare.b.x-hare.a.x,hare.b.z-hare.a.z),1,1);
    }
    for(const crowd of crowds){
      crowd.near=ease((95-Math.hypot(crowd.x-x,crowd.z-z))/60);
      cheer=Math.max(cheer,crowd.near*Math.min(1,crowd.n/24));
      for(const flare of crowd.flares)flare.show+=(crowd.near>.05?1:-1)*dt*.8,flare.show=clamp(flare.show,0,1);
    }
    flyBy(state,s,dt,land,surface);
  }
  function flyBy(state,s,dt,land,surface){
    const on=s!=null&&flights.some(([a,b])=>s>a&&s<b);
    heli.show=clamp(heli.show+(on?dt*.35:-dt*.35),0,1);
    if(!heli.show){heli.ready=false;return;}
    const lap=surface.lap,ahead=surface.track.centerline(((s??0)+88+lap)%lap),k=ease(heli.show);
    const side=24+(1-k)*90,tx=ahead.x+Math.cos(ahead.theta)*side,tz=ahead.z-Math.sin(ahead.theta)*side;
    const ty=Math.max(land.height(tx,tz),state.y)+12+(1-k)*30;
    if(!heli.ready)Object.assign(heli,{x:tx,y:ty,z:tz,angle:ahead.theta,ready:true});
    const pull=1-Math.exp(-dt*1.6);
    heli.x+=(tx-heli.x)*pull;heli.y+=(ty-heli.y)*pull;heli.z+=(tz-heli.z)*pull;
    // It turns its nose, and the camera, to the car.
    const look=Math.atan2(state.x-heli.x,state.z-heli.z),wanted=ahead.theta+Math.atan2(Math.sin(look-ahead.theta),Math.cos(look-ahead.theta))*.55;
    heli.angle+=Math.atan2(Math.sin(wanted-heli.angle),Math.cos(wanted-heli.angle))*(1-Math.exp(-dt*1.6));
    const y=heli.y+Math.sin(time*1.3)*.5;
    put(groups.heli,heli.x,y,heli.z,1.5,heli.angle,0,0);put(groups.rotor,heli.x,y,heli.z,1.5,heli.angle,0,0);
  }
  // True once after a flock took off.
  function took(){const was=startled;startled=false;return was;}
  return {groups,smoke,took,load,mend,step,get cheer(){return cheer;},get heli(){return heli.show?heli:null;},get crowds(){return crowds;}};
}
