// The drawn springs: the body moves on landing, the wheels stay in their arches
// and on the road, and nothing of it reaches the simulation.
import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createCourse} from "../course.mjs";
import {createDrive,stepDrive} from "../drive.mjs";
import {createSuspension} from "../suspension.mjs";
import {buildCar,buildWheel,ARCH,BUMP,DROOP,CAR_SCALE,SEAT,WHEEL_REST,WHEEL_VISUAL,WHEEL_X,WHEEL_Z} from "../car.mjs";
import {CARS} from "../cars.mjs";
import {raceButtons} from "./circuit-driver.mjs";
const DT=1/120;

// Lowest point of a drawn tyre in world height.
function foot(i,body,ride){
  const roll=body.roll+ride.roll,pitch=body.pitch+ride.pitch,side=i%2?WHEEL_X:-WHEEL_X,front=i>1?WHEEL_Z:-WHEEL_Z;
  const y=side*Math.sin(roll)+(ride.wheels[i]*Math.cos(pitch)-front*Math.sin(pitch))*Math.cos(roll);
  return body.y+ride.heave+SEAT+(y-WHEEL_VISUAL)*CAR_SCALE;
}
function lap(id,springs=true,seconds=75){
  const {surface}=createCourse(id),drive=createDrive(surface),{state,body}=drive,hash=createHash("sha1");
  const {ride,step}=createSuspension((x,z,y)=>surface.sample(x,z,undefined,y)?.y);
  const out={up:0,down:0,sunk:0,gap:0,bumps:0,lean:0,dive:0,flights:0,squeeze:0,hang:0};
  let since=99;
  for(let n=0;n<seconds*120;n++){
    const before=state.speed,flying=body.airborne;
    stepDrive(surface,drive,raceButtons(surface,state),DT);
    hash.update(`${state.x},${state.z},${body.y},${body.pitch},${body.roll};`);
    if(!springs)continue;
    ride.push+=((state.speed-before)/DT-ride.push)*(1-Math.exp(-DT*30));
    step(state,body,DT,()=>0);
    if(flying&&!body.airborne){out.flights++;since=0;}else since+=DT;
    for(const v of [ride.heave,ride.pitch,ride.roll,...ride.wheels])assert(Number.isFinite(v));
    for(const h of ride.wheels)assert(h<=WHEEL_REST+BUMP+1e-6&&h>=WHEEL_REST-DROOP-1e-6);
    out.up=Math.max(out.up,ride.heave);out.down=Math.min(out.down,ride.heave);
    out.lean=Math.max(out.lean,Math.abs(ride.roll));out.dive=Math.max(out.dive,Math.abs(ride.pitch));
    if(ride.bump>.98)out.bumps++;
    out.squeeze=Math.max(out.squeeze,Math.max(...ride.wheels)-WHEEL_REST);out.hang=Math.max(out.hang,WHEEL_REST-Math.min(...ride.wheels));
    for(let i=0;i<4;i++)if(body.wheels[i].load>0){
      const w=body.wheels[i],floor=surface.sample(w.x,w.z,undefined,body.y)?.y;
      if(floor==null)continue;
      const d=foot(i,body,ride)-floor;out.sunk=Math.min(out.sunk,d);if(since>.15)out.gap=Math.max(out.gap,d);
    }
  }
  out.path=hash.digest("hex");return out;
}

test("the wheels stay in the arches and on the road, and the body moves",()=>{
  for(const id of ["ridge","rain","frost","salmon"]){
    const run=lap(id);
    if(process.env.SHOW)console.log(id,run);
    assert(run.flights>0,`${id} jumps`);
    assert(run.sunk>-.06,`${id} tyre ${run.sunk} m into the road`);
    assert(run.gap<.12,`${id} tyre ${run.gap} m off the road`);
    assert(run.squeeze>.15&&run.hang>.2,`${id} springs squeeze ${run.squeeze} and hang ${run.hang}`);
    assert(run.lean>.04&&run.lean<.2&&run.dive>.02&&run.dive<.2,`${id} lean ${run.lean} dive ${run.dive}`);
  }
});

test("the springs never touch the simulation",()=>{
  assert.equal(lap("rain",true,30).path,lap("rain",false,30).path);
});

test("after a drop the body sinks, comes back over its rest height and settles",()=>{
  const flat={sample:()=>({y:0,gx:0,gz:0})};
  const state={x:0,y:0,z:0,theta:0,speed:30,sideAccel:0};
  const body={y:3,vy:0,pitch:0,roll:0,pitchV:0,rollV:0,contacts:0,airborne:true,wheels:[0,1,2,3].map(()=>({x:0,y:3-.18-.74,z:0,load:0,ground:"asphalt"}))};
  const {ride,step}=createSuspension(()=>flat.sample().y);
  step(state,body,DT,()=>0);
  for(let i=0;i<60;i++){body.vy-=9.81*DT;step(state,body,DT,()=>0);}
  assert(ride.wheels.every(h=>h<WHEEL_REST-.2),"wheels hang in the air");
  // The chassis is stopped from 5 m/s in a tenth of a second.
  body.vy=-5;step(state,body,DT,()=>0);
  body.y=1.03;body.contacts=4;for(const w of body.wheels){w.y=.48;w.load=5000;}
  const path=[];
  for(let i=0;i<360;i++){body.vy=Math.min(0,body.vy+5/12);step(state,body,DT,()=>0);path.push(ride.heave);}
  const low=Math.min(...path),at=path.indexOf(low),high=Math.max(...path.slice(at));
  if(process.env.SHOW)console.log({low,at:at*DT,high,end:path.at(-1)});
  assert(low<-.12&&low>-BUMP*CAR_SCALE-.02,`sinks ${low}`);
  assert(at*DT>.03&&at*DT<.3,`lowest after ${at*DT} s`);
  assert(high>.015&&high<.15,`comes back to ${high}`);
  assert(path.slice(-120).every(h=>Math.abs(h)<.02),"settled within two seconds");
});

test("every car has arches with room for a wheel at the end of its travel",()=>{
  assert(ARCH.y+ARCH.inner>=WHEEL_REST+WHEEL_VISUAL+BUMP);
  for(const {id} of CARS){
    const tyre=Math.max(...buildWheel(id).verts.map(v=>Math.hypot(v.p[1],v.p[2])));
    assert(tyre<=WHEEL_VISUAL+1e-9);
    const {verts}=buildCar(id);
    // Straight down on the tyre there is always body above it.
    for(const side of [-1,1])for(const front of [-1,1])for(const x of [1.22,1.4,1.6,1.74])for(const z of [-.3,-.1,.1,.3]){
      const px=side*x,pz=front*WHEEL_Z+z,top=WHEEL_REST+BUMP+Math.sqrt(WHEEL_VISUAL**2-z*z);
      let roof=-9;
      for(let i=0;i<verts.length;i+=3){
        const [a,b,c]=[verts[i].p,verts[i+1].p,verts[i+2].p],d=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2]);
        if(Math.abs(d)<1e-9)continue;
        const u=((b[2]-c[2])*(px-c[0])+(c[0]-b[0])*(pz-c[2]))/d,v=((c[2]-a[2])*(px-c[0])+(a[0]-c[0])*(pz-c[2]))/d;
        if(u>=0&&v>=0&&u+v<=1)roof=Math.max(roof,a[1]*u+b[1]*v+c[1]*(1-u-v));
      }
      assert(roof>=top,`${id} tyre at ${px.toFixed(2)},${pz.toFixed(2)}: ${top.toFixed(3)} through ${roof.toFixed(3)}`);
    }
  }
});
