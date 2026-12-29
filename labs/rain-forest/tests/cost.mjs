// One lap of every course with look C: vertices and draw calls against 0.9's budget.
// Neither depends on the GPU. node tests/cost.mjs <built folder>
import assert from "node:assert/strict";
import {openStage} from "./harness.mjs";
const LIMIT={390:850000,1280:1400000},folder=process.argv[2];
const jobs=[[390,844],[1280,800]].flatMap(size=>["ridge","rain","frost","salmon"].map((_,i)=>[...size,i]));
const run=async([width,height,i])=>{
  const {page,errors,close}=await openStage(folder,{width,height,scale:.25});
  const out=await page.evaluate(async i=>{
    const load=name=>import("./"+name),{createCourse}=await load("course.mjs"),{TRACKS}=await load("tracks.mjs"),{createRace,stepRace}=await load("race.mjs"),{raceButtons}=await load("tests/circuit-driver.mjs");
    const {renderer}=stage,{id}=TRACKS[i],course=createCourse(id),{surface}=course,race=createRace(surface),most=[0,0,0],calls=[0,0,0];
    renderer.load(course);
    for(let frame=0;frame<260&&!race.laps.length;frame++){
      for(let k=0;k<60&&!race.laps.length;k++){stepRace(surface,race,raceButtons(surface,race.drive.state));renderer.advance(race.drive.state,race.drive.body,1/120);}
      for(const look of [0,2]){renderer.setLook(look);renderer.render(race.drive.state,race.drive.body,"chase",frame*500);most[look]=Math.max(most[look],renderer.stats.vertices);calls[look]=Math.max(calls[look],renderer.stats.drawCalls);}
    }
    return {id,lap:race.laps.length,A:most[0],C:most[2],callsA:calls[0],callsC:calls[2]};
  },i);
  await close();assert.deepEqual(errors,[]);
  console.log(width,JSON.stringify(out));
  assert(out.lap===1,"lap driven");assert(out.C<LIMIT[width],`${width} ${out.id} vertices`);assert(out.callsC<160,"draw calls");
};
const results=[];for(let i=0;i<jobs.length;i+=4)results.push(...await Promise.allSettled(jobs.slice(i,i+4).map(run)));
const bad=results.filter(r=>r.reason);for(const r of bad)console.error(r.reason.message);
process.exit(bad.length?1:0);
