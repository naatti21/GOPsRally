// What moves on its own beside the road: birds, animals, smoke
// and flares. Their shapes are in objects.mjs, the helicopter in flight.mjs. Drawing only; the driving never reads any of it.
import {createRandom} from "./noise.mjs";

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const ease=t=>{const k=clamp(t,0,1);return k*k*(3-2*k);};

// Who lives where.
const LIFE={
  ridge:{bird:"crow",herd:"deer",soarBird:"crow",soar:1},rain:{bird:"crow",herd:"deer",soarBird:"crow",soar:1},
  frost:{bird:"crow",herd:"reindeer",soarBird:"crow",soar:1},salmon:{bird:"gull",herd:"goat",soarBird:"gull",soar:4},
  lynx:{bird:"crow",herd:"goat",soarBird:"crow",soar:1},bear:{bird:"crow",herd:"deer",soarBird:"crow",soar:2}
};
const FLOCK=9, BIRDS=96, HERD=24, REACH=230;
// Chimneys as [x,y,z] on the prop.
const CHIMNEYS={cottage:[1.15,6.4,1.5],villa:[1.22,7.9,1.55],campfire:[0,.9,0]};

export function createAlive(){
  const slots=n=>({data:new Float32Array(n*8),count:0});
  const groups={crow:slots(BIRDS),gull:slots(BIRDS),deer:slots(HERD),reindeer:slots(HERD),hare:slots(4),goat:slots(HERD)};
  const smoke=[];
  let flocks=[],herds=[],hares=[],soaring=[],crowds=[],course=null,time=0,cheer=0,startled=false;
  const put=(group,x,y,z,scale,angle,mode,phase)=>{
    if((group.count+1)*8>group.data.length)return;
    group.data.set([x,y,z,scale,Math.cos(angle),Math.sin(angle),mode,phase],group.count++*8);
  };
  function load(next){
    course=next;const {land,surface,theme,lists,id}=course,random=createRandom(4409),kind=LIFE[id];
    flocks=[];herds=[];hares=[];soaring=[];smoke.length=0;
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
  }
  // True once after a flock took off.
  function took(){const was=startled;startled=false;return was;}
  return {groups,smoke,took,load,mend,step,get cheer(){return cheer;},get crowds(){return crowds;}};
}
