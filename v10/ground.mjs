import {noise} from "./noise.mjs";
// What the tyres stand on. Every number is a factor on the 0.7 gravel
// handling, so gravel is exactly 1 and drives exactly as it always has.
//   side     sideways force      damping  how fast a slide settles
//   yaw      turn-in reserve     drive    throttle      brake  braking
//   drag     extra slowing in m/s2 at 20 m/s and above
export const GROUNDS={
  gravel: {side:1,   damping:1,   yaw:1,   drive:1,   brake:1,   drag:0},
  asphalt:{side:1.32,damping:1.55,yaw:1.12,drive:1.08,brake:1.18,drag:0},
  mud:    {side:.80, damping:.64, yaw:.95, drive:.95, brake:.82, drag:2.6},
  bog:    {side:.70, damping:.60, yaw:.86, drive:.84, brake:.86, drag:11},
  snow:   {side:.72, damping:.66, yaw:.84, drive:.90, brake:.66, drag:0},
  ice:    {side:.42, damping:.40, yaw:.66, drive:.62, brake:.34, drag:0},
  water:  {side:.62, damping:.60, yaw:.88, drive:.72, brake:.70, drag:17}
};
export const KEYS=Object.keys(GROUNDS.gravel);
export const PLAIN=GROUNDS.gravel;
// Seconds for the handling to follow a change of ground under the wheels.
const SETTLE=.11;

// The four wheels are averaged: half the car in a puddle feels half of it.
// In the air nothing changes until the tyres meet the ground again.
export function stepTyre(tyre,wheels,dt,grounds=GROUNDS){
  let loaded=0;
  for(const wheel of wheels)if(wheel.load>0)loaded++;
  if(!loaded)return;
  const follow=1-Math.exp(-dt/SETTLE);
  for(const key of KEYS){
    let sum=0;
    for(const wheel of wheels)if(wheel.load>0)sum+=grounds[wheel.ground][key];
    tyre[key]+=(sum/loaded-tyre[key])*follow;
  }
}

// Builds a course's ground lookup from stretches along the lap and patches
// on the road. A stretch is [from, kind], in lap order; the last one runs over
// the line. A patch is [kind, s, lateral, half length, half width].
export function createGround(lap,stretches,patches=[],seed=0){
  const CELL=16, cells=Array.from({length:Math.ceil(lap/CELL)},()=>[]);
  for(const patch of patches){
    const reach=patch[3]*1.35;
    for(let s=patch[1]-reach;s<=patch[1]+reach;s+=CELL/2){
      const cell=cells[Math.floor(((s%lap+lap)%lap)/CELL)];
      if(!cell.includes(patch))cell.push(patch);
    }
  }
  function kindAt(s){
    let kind=stretches.at(-1)[1];
    for(const [from,name] of stretches)if(s>=from)kind=name;
    return kind;
  }
  // Above zero inside a patch, one at its middle. The outline wobbles.
  function depth(patch,s,lateral){
    let ds=s-patch[1];
    if(ds>lap/2)ds-=lap;else if(ds<-lap/2)ds+=lap;
    const u=ds/patch[3],v=(lateral-patch[2])/patch[4];
    return 1-Math.sqrt(u*u+v*v)+(noise(s*.16+seed,lateral*.34+seed)-.5)*.5;
  }
  function patchAt(s,lateral,kind){
    let best=-1;
    for(const patch of cells[Math.min(cells.length-1,Math.floor(s/CELL))])
      if(!kind||patch[0]===kind)best=Math.max(best,depth(patch,s,lateral));
    return best;
  }
  function groundAt(s,lateral){
    for(const patch of cells[Math.min(cells.length-1,Math.floor(s/CELL))])
      if(depth(patch,s,lateral)>.08)return patch[0];
    return kindAt(s);
  }
  return {kindAt,patchAt,groundAt,stretches,patches};
}
