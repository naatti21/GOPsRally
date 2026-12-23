// Same car, same track, same button driver: 0.7 against the tyre experiment.
// Runs the real 0.7 files for the old modes. node v08-tyres/tests/compare.mjs [--json file]
import {writeFile} from "node:fs/promises";
import {createSurface} from "../surface.mjs";
import {circuit} from "../circuit.mjs";
import * as oldDrive from "../../v07/drive.mjs";
import * as oldRace from "../../v07/race.mjs";
import * as newDrive from "../drive.mjs";
import * as newRace from "../race.mjs";

const surface=createSurface(circuit),DT=1/120,deg=180/Math.PI;
const r=(n,d=2)=>n==null?null:Number(n.toFixed(d));
export const cars={
  "0.7 TURN++":{drive:oldDrive,race:oldRace,flag:true},
  "0.7 CONTACT":{drive:oldDrive,race:oldRace,flag:false},
  "TYRES":{drive:newDrive,race:newRace,flag:true}
};
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const slip=s=>s.speed<2?0:wrap(Math.atan2(s.vx,s.vz)-s.theta)*deg;

// Button driver with a pace knob: `push` is the cornering g it dares to plan for.
export function driver(surface,state,push,brakeRoom=20,top=70){
  const at=surface.sample(state.x,state.z);
  if(at?.s==null)return null; // Lost in the infield: the run is over.
  const target=surface.sampleRoad(at.s+Math.max(9,state.speed*.47));
  const turn=wrap(Math.atan2(target.x-state.x,target.z-state.z)-state.theta)-.16*state.yawRate;
  let desired=top;
  for(let ahead=3;ahead<=130;ahead+=7){
    const corner=Math.sqrt(push/Math.max(.001,Math.abs(surface.sampleRoad(at.s+ahead).curve)));
    desired=Math.min(desired,Math.sqrt(corner**2+2*brakeRoom*ahead));
  }
  return {left:turn<-.028,right:turn>.028,brake:state.speed>desired};
}
export function laps(car,push,count=5,room=20){
  const race=car.race.createRace(surface,null,car.flag);
  let grass=0,slides=0,ticks=0,flips=0,last=0,spin=0,air=0,lost=false;
  while(race.laps.length<count&&ticks<count*120*65){
    const {state,body}=race.drive,input=driver(surface,state,push,room);
    if(!input){lost=true;break;}
    const dir=Number(!!input.right)-Number(!!input.left);
    if(dir&&dir!==last){flips++;last=dir;}
    car.race.stepRace(surface,race,input);ticks++;
    const a=Math.abs(slip(state));
    if(state.material==="grass")grass++;
    if(a>8&&!body.airborne)slides++;
    if(a>75&&state.speed>6)spin++;
    air=Math.max(air,body.maxAirTime);
  }
  return {laps:race.laps.map(n=>r(n,3)),grassPct:r(grass/ticks*100,1),slidePct:r(slides/ticks*100,1),
    spinTicks:spin,steerFlipsPerLap:r(flips/Math.max(1,race.laps.length),0),maxAir:r(air,2),lost};
}
// The same driver with human limits: decides 12 times a second, reacts 150 ms late and
// aims with a small error. Seeded, so every car meets the same mistakes.
export function humanLaps(car,push,seed,count=5){
  const race=car.race.createRace(surface,null,car.flag),queue=[];
  let noise=seed*7919+1,now={},off=0,slides=0,spun=0,ticks=0,lost=false;
  const random=()=>(noise=(noise*48271)%2147483647)/2147483647-.5;
  while(race.laps.length<count&&ticks<count*120*70){
    const {state,body}=race.drive;
    if(ticks%10===0){
      const shaky={...state,theta:state.theta+random()*.09,speed:state.speed*(1+random()*.12)};
      const input=driver(surface,shaky,push,14);
      if(!input){lost=true;break;}
      queue.push(input);
      if(queue.length>2)now=queue.shift();
    }
    car.race.stepRace(surface,race,now);ticks++;
    const a=Math.abs(slip(state));
    if(state.material==="grass")off++;
    if(a>8&&!body.airborne)slides++;
    if(a>75&&state.speed>6)spun++;
  }
  return {laps:race.laps.map(n=>r(n,3)),off,slides,spun,ticks,lost};
}
export function repeatability(car,push,seeds=6,first=1){
  const runs=Array.from({length:seeds},(_,i)=>humanLaps(car,push,first+i));
  const flying=runs.flatMap(run=>run.laps.slice(1)),n=flying.length,mean=flying.reduce((a,b)=>a+b,0)/n;
  const total=key=>runs.reduce((a,run)=>a+run[key],0);
  return {lapsDriven:n+runs.filter(run=>run.laps.length).length,lostRuns:runs.filter(run=>run.lost).length,meanLap:r(mean),
    spread:r(Math.sqrt(flying.reduce((a,b)=>a+(b-mean)**2,0)/n)),best:r(Math.min(...flying)),
    grassPct:r(total("off")/total("ticks")*100,1),slidePct:r(total("slides")/total("ticks")*100,1),spinSeconds:r(total("spun")*DT,1)};
}
// One scripted run: start on a straight, run the script, sample.
export function script(car,start,seconds,input,watch){
  const drive=car.drive.createDrive(surface,start),out=[];
  for(let i=0;i<seconds*120;i++){
    const t=i*DT;
    car.drive.stepDrive(surface,drive,input(t,drive),DT,true,false,car.flag);
    out.push({t,...watch(drive)});
  }
  return out;
}
const base=d=>({slip:slip(d.state),yaw:d.state.yawRate,speed:d.state.speed,x:d.state.x,z:d.state.z,
  loads:d.body.wheels.map(w=>w.load),air:d.body.airborne,vx:d.state.vx,vz:d.state.vz,mat:d.state.material,theta:d.state.theta});

const STRAIGHT=80;
export const tests={
  // How quickly the car answers a button, and how it settles after release.
  steer(car){
    const run=script(car,{s:STRAIGHT,speed:35},2,t=>({right:t<.35}),base);
    const at=run.filter(p=>p.t<.35),peak=Math.max(...at.map(p=>p.yaw));
    const end=at.at(-1).yaw,after=run.filter(p=>p.t>=.35);
    return {yawTo63ms:r(at.find(p=>p.yaw>=.63*end)?.t*1000,0),yawPeak:r(peak),
      settleMs:r((after.findLast(p=>Math.abs(p.yaw)>.08)?.t-.35)*1000,0),
      overshoot:r(-Math.min(...after.map(p=>p.yaw))),peakSlip:r(Math.max(...run.map(p=>Math.abs(p.slip))),1)};
  },
  // Three seconds of steering, with and without the brake for the last part.
  brakeInCorner(car){
    const go=(brake,turn=true)=>script(car,{s:STRAIGHT,speed:42},1.3,t=>({right:turn&&t<1.3,brake:brake&&t>.5}),base);
    const a=go(false),b=go(true),c=go(true,false),i=60,j=60+48;
    const turnRate=run=>wrap(Math.atan2(run[j].vx,run[j].vz)-Math.atan2(run[i].vx,run[i].vz))/(48*DT);
    const lat=run=>turnRate(run)*(run[i].speed+run[j].speed)/2;
    const front=p=>(p.loads[2]+p.loads[3])/p.loads.reduce((x,y)=>x+y,0)*100;
    return {latCoast:r(lat(a),1),latBraking:r(lat(b),1),brakeStraight:r((c[i].speed-c[j].speed)/(48*DT),1),
      brakeTurning:r((b[i].speed-b[j].speed)/(48*DT),1),frontLoadPct:r(front(b[j]),0),slipCoast:r(Math.max(...a.map(p=>Math.abs(p.slip))),1),
      slipBraking:r(Math.max(...b.map(p=>Math.abs(p.slip))),1)};
  },
  // Outer wheels first drop on the grass, straight ahead at 35 m/s.
  gravelToGrass(car){
    const out={};
    for(const [name,lateral] of [["twoWheels",9.5],["fourWheels",15]]){
      const run=script(car,{s:STRAIGHT,lateral,speed:35},.6,()=>({}),base);
      const last=run.at(-1);
      out[name]={speedLoss:r(35-last.speed,1),pullDeg:r(wrap(last.theta-run[0].theta)*deg,1)};
    }
    const back=script(car,{s:STRAIGHT,lateral:13,speed:35},1.6,(t,d)=>({left:t<.25}),base);
    out.returnSlip=r(Math.max(...back.map(p=>Math.abs(p.slip))),1);
    // The largest change of sideways force between two steps: a smooth border has no spike.
    let jolt=0;for(let i=2;i<back.length;i++)jolt=Math.max(jolt,Math.abs(back[i].yaw-back[i-1].yaw));
    out.maxYawStep=r(jolt,3);
    return out;
  },
  jump(car){
    const go=input=>script(car,{s:circuit.crest-70,speed:52},4,input,base);
    const plain=go(()=>({})),flight=plain.filter(p=>p.air);
    const from=plain.findIndex(p=>p.air),land=plain.findLastIndex(p=>p.air);
    const steer=go((t,d)=>({right:d.body.airborne}));
    const a=steer.findIndex(p=>p.air),b=steer.findIndex((p,i)=>i>a&&!p.air);
    // Landing slightly sideways: does it recover without a button?
    const side=script(car,{s:circuit.crest-70,speed:52},4.5,(t,d)=>({right:t>.95&&t<1.1}),base);
    const down=side.findLastIndex(p=>p.air);
    return {airTime:r(flight.length*DT),yawGainedInAir:r(steer[b]?.yaw-steer[a]?.yaw),
      settleMs:r((side.findLast((p,i)=>i>down&&Math.abs(p.slip)>4)?.t-side[down].t)*1000||0,0),
      landingSlip:r(Math.max(...side.slice(down).map(p=>Math.abs(p.slip))),1),speedLostInFlight:r(plain[from].speed-plain[land].speed,1)};
  }
};
if(process.argv[1]===new URL(import.meta.url).pathname){
  const report={};
  const only=process.argv.find(a=>cars[a]);
  for(const [name,car] of Object.entries(cars)){
    if(only&&name!==only)continue;
    const entry=report[name]={};
    for(const [key,test] of Object.entries(tests))entry[key]=test(car);
    entry.human={};
    for(const push of [12,16,20,24])entry.human[push]=repeatability(car,push,6,101); // Seeds not used while tuning.
    entry.laps={};
    // The driver's pace and braking point are tried for every car, and each keeps its own best.
    for(const push of [12,20,24,28,34])for(const room of [10,14,20])entry.laps[push+"/"+room]=laps(car,push,5,room);
  }
  console.log(JSON.stringify(report,null,1).replace(/\n\s{4,}/g," "));
  const i=process.argv.indexOf("--json");
  if(i>0)await writeFile(process.argv[i+1],JSON.stringify(report,null,1)+"\n");
}
