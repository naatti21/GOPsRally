import test from "node:test";
import assert from "node:assert/strict";
import {createRun,createBot,createWorld,height,STEP,BOARDS,G} from "../src/sim.mjs";
import {LEVELS,WORLDS} from "../src/levels.mjs";
import {play as ride,cansInReach} from "../tools/tune.mjs";
function play(seed,control,limit=240,board,level){const s=createRun(seed,board,level),log=[];while(!s.over&&s.t<limit){s.step(STEP,control(s));for(const k of ["x","y","vx","vy","score","speed"])assert.ok(Number.isFinite(s[k]),k);log.push(...s.events.splice(0));}return {s,log};}
test("planets never overlap and stay near the middle",()=>{for(let seed=1;seed<40;seed++){const w=createWorld(seed);w.upTo(1500);w.planets.forEach((p,i)=>{assert.ok(Math.abs(p.x)<=11);const q=w.planets[i+1];if(q)assert.ok(Math.hypot(p.x-q.x,p.y-q.y)>p.R+q.R+5);});}});
test("a rider who lets go at the right moment usually gets far in endless",()=>{const got=[];for(let seed=1;seed<=10;seed++)got.push(play(seed,createBot(seed)).s.stat.planets);got.sort((a,b)=>a-b);assert.ok(got[4]>=10,String(got));});
test("doing nothing, or holding forever, ends with the guard",()=>{for(const h of [false,true]){const {s}=play(3,()=>h);assert.ok(s.over&&!s.won&&s.t>12&&s.t<90,`${h} ${s.t}`);}});
test("the same seed and thumb repeat a run",()=>assert.equal(play(5,createBot(5)).s.score,play(5,createBot(5)).s.score));
test("holding keeps the board on the ground, letting go at speed leaves it",()=>{
  const s=createRun(1);while(s.t<3)s.step(STEP,true);assert.equal(s.mode,"ride");assert.ok(s.speed>18);
  const p=s.near;for(let i=0;i<60;i++)s.step(STEP,false);assert.equal(s.mode,"air");assert.ok(Math.hypot(s.x-p.x,s.y-p.y)-height(p,0)>1);
});
test("a grip in the air always comes down, it never orbits",()=>{for(let k=0;k<12;k++){const s=createRun(1),p=s.near,a=k*.52,r=p.R+4+k%4*3,v=Math.sqrt(G*2.7*p.R*1.2);s.guardY=-900;s.mode="air";s.off=0;s.x=p.x+Math.cos(a)*r;s.y=p.y+Math.sin(a)*r;s.vx=-Math.sin(a)*v;s.vy=Math.cos(a)*v;const t=s.t;while(s.mode==="air"&&s.t<t+8)s.step(STEP,true);assert.equal(s.mode,"ride",`from angle ${a}`);}});
test("the dotted line tells the truth",()=>{
  let told=0,right=0;for(let seed=1;seed<9;seed++){const s=createRun(seed);s.guardY=-900;for(let t=0;t<2400;t++){s.step(STEP,true);if(t%60||s.mode!=="ride"||s.speed<14)continue;const hit=s.predict();if(!hit||hit===s.near||hit.i<=s.from)continue;const want=hit.i;while(s.mode==="ride")s.step(STEP,false);const left=s.t;while(s.mode==="air"&&s.t<left+5)s.step(STEP,false);told++;if(s.near.i===want)right++;break;}}
  assert.ok(told>=5&&right/told>=.8,`${right} of ${told}`);
});
test("a trick cut short by the ground is a bail, a finished one scores",()=>{
  const run=()=>{const s=createRun(1);while(s.t<2.5)s.step(STEP,true);s.flick("up");while(s.flight<.2)s.step(STEP,false);return s;};
  let s=run();s.trick={dir:"left",def:{name:"Backflip",time:9,points:1},t:0};while(s.mode==="air")s.step(STEP,true);assert.equal(s.stat.bails,1);
  s=run();s.flick("up");while(s.trick)s.step(STEP,false);while(s.mode==="air")s.step(STEP,false);assert.equal(s.stat.tricks,1);
});
test("every board can finish the first level and unlocks within the stars there are",()=>{for(const b of BOARDS){const l=LEVELS[0];assert.ok([1,2,3].some(q=>play(l.seed,createBot(q),120,b,l).s.won),b.id);assert.ok(b.stars<=LEVELS.length*3);}});
// Half of the levels per test, so the runner can show which half is unfair.
for(const half of [0,1])test(`levels ${half?"4-1 to 6-4":"1-1 to 3-4"} can be finished, their cans reached and their score beaten`,()=>{
  for(const l of LEVELS.slice(half*12,half*12+12)){const runs=[[0,1],[.06,2],[.12,3],[.03,4]].map(([lag,q])=>ride(l,l.seed,lag,q)),won=runs.filter(r=>r.won);assert.ok(won.length>=2,`${l.id} won ${won.length}`);assert.equal(cansInReach(l,l.seed),3,l.id);assert.ok(won.some(r=>r.score>=l.target),`${l.id} ${won.map(r=>r.score)} for ${l.target}`);}
});
test("six districts of four levels with their own seeds",()=>{assert.equal(WORLDS.length,6);assert.equal(LEVELS.length,24);assert.equal(new Set(LEVELS.map(l=>l.seed)).size,24);});
