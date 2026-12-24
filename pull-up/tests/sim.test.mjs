import test from "node:test";
import assert from "node:assert/strict";
import {buildNow,centre,floorY,SECTIONS,TOWERS,LENGTH} from "../src/world.mjs";
import {createProps,createRun,createPilot,STEP} from "../src/sim.mjs";
const world=buildNow(),scenery=createProps(world);
function fly(control,start=0,limit=260){const s=createRun(world,start,scenery),log=[];while(!s.done&&s.t<limit&&s.mode!=="crash"){const [x,y]=control(s);s.step(STEP,x,y);for(const k of ["x","y","z","v","g","a","score"])assert.ok(Number.isFinite(s[k]),k);log.push(...s.events.splice(0));}return {s,log};}
test("the mountain has no holes and falls from the summit to the lake",()=>{assert.ok(world.H.every(Number.isFinite));assert.ok(world.height(0,20)>2400);assert.ok(world.height(centre(6000),6000)<0);for(let z=200;z<5400;z+=100)assert.ok(floorY(z)>floorY(z+100),`${z}`);assert.ok(LENGTH>6000);});
test("a careful pilot gets down unhurt, and flying lower is worth more",()=>{const got=[10,16,30].map(h=>{const {s}=fly(createPilot(world,h));assert.ok(s.done&&s.hits===0,`height ${h} stopped at ${s.z.toFixed(0)}`);return s.score;});assert.ok(got[0]>got[2]*2,String(got));});
test("every section can be started on its own",()=>{for(const q of SECTIONS){const {s}=fly(createPilot(world,18),q.z);assert.ok(s.done,q.name);}});
test("diving straight down ends on the mountain",()=>assert.equal(fly(()=>[0,1],0,20).s.mode,"crash"));
test("letting go brings you back to the mountain instead of floating over it",()=>{const s=createRun(world,1050,scenery);s.y+=300;let low=1e9;for(let i=0;i<120*40&&s.mode==="fly";i++){s.step(STEP,0,0);low=Math.min(low,s.y-world.height(s.x,s.z));}assert.ok(low<110,String(low));});
test("pulling up spends speed and cannot climb for ever",()=>{const s=createRun(world,1100,scenery),y=s.y;let top=y;s.y+=600;top=s.y;const v=s.v;for(let i=0;i<120*8;i++){s.step(STEP,0,-1);top=Math.max(top,s.y);}assert.ok(s.v<v);assert.ok(top<y+600+110);});
test("right is right",()=>{const s=createRun(world,1100,scenery);s.y+=600;const a=s.a,x=s.x,z=s.z;for(let i=0;i<240;i++)s.step(STEP,1,0);const rx=-Math.cos(a),rz=Math.sin(a);assert.ok((s.x-x)*rx+(s.z-z)*rz>10);});
test("the same hands repeat a flight",()=>assert.equal(fly(createPilot(world,14)).s.score,fly(createPilot(world,14)).s.score));
test("towers leave a way through",()=>{for(const q of TOWERS)for(const p of TOWERS)if(p!==q&&Math.abs(p.z-q.z)<60)assert.ok(Math.hypot(p.x-q.x,p.z-q.z)>p.r+q.r+20);});
test("after a crash the body tumbles on the slope and the flight restarts at the section",()=>{const {s}=fly(()=>[0,1],1050,20);assert.equal(s.mode,"crash");const y=s.y;for(let i=0;i<220;i++){s.step(STEP,0,0);assert.ok(s.y>world.height(s.x,s.z)&&Number.isFinite(s.y));}assert.ok(s.y<y);s.restart();assert.equal(s.mode,"fly");assert.ok(Math.abs(s.z-1050)<1);});
