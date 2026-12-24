// Lays rings along test flights, times them and writes src/courses.mjs. Run after any change to the mountain or the flight:
// node pull-up/tools/courses.mjs
import {writeFileSync} from "node:fs";
import {buildNow,centre,TOWERS} from "../src/world.mjs";
import {createProps,createRun,createPilot,createRingPilot,STEP} from "../src/sim.mjs";
const world=buildNow(),scenery=createProps(world);
const PLAN=[
  {name:"First Light",from:0,to:2150,gap:165,r:11,height:()=>24,wander:12},
  {name:"Needlework",from:1050,to:2260,gap:100,r:8,height:z=>17+8*Math.sin(z/90),wander:28},
  {name:"The Crack",from:2250,to:3900,gap:112,r:8,height:z=>22+12*Math.sin(z/120),wander:16},
  {name:"Treeline",from:3860,to:5540,gap:118,r:8,height:z=>11+4*Math.sin(z/110),wander:62},
  {name:"Full Send",from:0,to:5540,gap:148,r:8.5,height:z=>18+8*Math.sin(z/140),wander:34},
];
const f1=v=>Math.round(v*10)/10,out=[];
for(const p of PLAN){
  const s=createRun(world,p.from,scenery),fly=createPilot(world,p.height,p.wander),rings=[];let next=p.from+(p.from?270:230);
  while(s.z<p.to&&s.mode==="fly"){s.step(STEP,...fly(s));if(s.z>next&&s.clear>p.r*.62+1&&s.z<p.to){rings.push({x:f1(s.x),y:f1(s.y),z:f1(s.z),a:Math.round(s.a*1000)/1000,g:Math.round(s.g*1000)/1000,r:p.r});next=s.z+p.gap;}}
  if(s.mode!=="fly")throw new Error(`${p.name}: the pilot stopped at ${s.z}`);
  const t=createRun(world,p.from,scenery,{mode:"gates",rings}),bot=createRingPilot(world);while(!t.done&&t.t<400){t.step(STEP,...bot(t));for(const e of t.events)if(e.type==="ring"&&!e.hit)t.log=`missed ${e.i}`;t.events.length=0;if(t.mode==="crash"&&t.dead>1.9)t.restart();}
  const T=t.clock;console.log(p.name,t.log||"","rings",rings.length,"hit",t.ringsHit,"crashes",t.hits,"time",T.toFixed(1));
  out.push({name:p.name,start:p.from,rings,medals:[T*1.03+.5,T*1.10+2,T*1.28+5].map(f1)});
}
// Gold rings hidden for free flight: [name, x offset from the route, z, metres above the ground].
const c=centre,HIDE=[["Summit",0,30,26],["Over the shoulder",-330,520,24],["Needle's eye",0,1180,18],["Behind the needles",300,1560,22],["Cloud base",-260,1950,60],["Falling water",0,2432,120],["Under the arch",0,2590,34],["Under the rope bridge",0,2770,60],["Beside the blade",-20,3040,30],["The rim",-330,3300,40],["Low arch",0,3330,18],["High pasture",420,3900,20],["Cable car",24,4300,24],["Tree tops",-300,4550,30],["Church spire",0,0,12],["River mouth",0,5480,18],["Out on the lake",240,6050,8],["Far shore",-520,6200,14]];
const gold=HIDE.map(([name,dx,z,h])=>{if(name==="Church spire"){const q=world.houses[0];return {name,x:f1(q[0]),y:f1(q[1]+31+h),z:f1(q[2]),r:7};}const x=c(z)+dx;return {name,x:f1(x),y:f1(world.height(x,z)+h),z,r:7};});
writeFileSync(new URL("../src/courses.mjs",import.meta.url),`// Written by tools/courses.mjs: do not edit by hand.\nexport const COURSES=${JSON.stringify(out).replaceAll('{"name"','\n{"name"')};\nexport const GOLD=${JSON.stringify(gold)};\n`);
