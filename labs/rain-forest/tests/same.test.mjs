// The game itself is 0.9: same files, same laps, and picture A is 0.9's picture.
//   LAB_BUILD=<built folder> node --test labs/rain-forest/tests/same.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import {readFile,readdir,mkdtemp,cp,copyFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {pathToFileURL} from "node:url";
const built=process.env.LAB_BUILD,game=new URL("../../../v09/",import.meta.url).pathname,lab=new URL("../",import.meta.url).pathname;
test("only the drawing, the menu and the page differ from 0.9",async()=>{
  const changed=[];
  for(const name of (await readdir(game)).filter(n=>/\.(mjs|css)$/.test(n)))
    if(!(await readFile(join(game,name))).equals(await readFile(join(built,name))))changed.push(name);
  assert.deepEqual(changed.sort(),["car.mjs","preview.mjs","renderer.mjs"]);
  // The car file only opens two of its tables to the finer car.
  assert.equal((await readFile(join(built,"car.mjs"),"utf8")).replace(/export (?=const (RIMS|BODIES)=)/g,""),await readFile(join(game,"car.mjs"),"utf8"));
});
test("the bundled replay gives the same laps in 0.9 and here",async()=>{
  const laps=[];
  for(const folder of [game,built]){
    const load=name=>import(pathToFileURL(join(folder,name)));
    const {createCourse}=await load("course.mjs"),{decodeReplay,verifyReplay}=await load("replay.mjs"),{LAP_CODE}=await import("../lap.mjs");
    const result=verifyReplay(createCourse("rain").surface,await decodeReplay(LAP_CODE));
    assert(result.ok,result.reason);laps.push(result.laps);
  }
  assert.deepEqual(laps[0],laps[1]);assert.equal(laps[0].length,5);
});
test("picture A is the picture of 0.9, pixel for pixel",async()=>{
  const {openStage}=await import("./harness.mjs"),old=await mkdtemp(join(tmpdir(),"v09-"));
  await cp(game,old,{recursive:true});await copyFile(join(lab,"lap.mjs"),join(old,"lap.mjs"));
  const prints=await Promise.all([old,built].map(async folder=>{
    const {page,errors,close}=await openStage(folder);
    const out=await page.evaluate(()=>[440,1300,2440,2520].map(s=>{stage.to(s);const px=stage.pixels(false);let h=2166136261;for(const v of px)h=Math.imul(h^v,16777619)>>>0;return h;}));
    await close();assert.deepEqual(errors,[]);return out;
  }));
  assert.deepEqual(prints[1],prints[0]);
});
