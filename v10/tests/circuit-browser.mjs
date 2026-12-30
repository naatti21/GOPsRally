// Plays the game the way a visitor does: pick a course and direction, race,
// save the time, watch the replay, and find the records apart from each other.
import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {join} from "node:path";
const {chromium}=await import(process.env.ROADS_PLAYWRIGHT_MODULE??"playwright");
const base=process.env.CIRCUIT_URL??"http://127.0.0.1:4173/v10/";
const folder=process.env.CIRCUIT_EVIDENCE??"docs/evidence/v10";
await mkdir(folder,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,
  args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
try {
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const errors=[],requests=[];
  page.on("pageerror",error=>errors.push(error.message));
  page.on("console",message=>{if(message.type()==="error")errors.push(message.text());});
  page.on("request",request=>{if(![new URL(base).origin,"data:","blob:"].some(from=>request.url().startsWith(from)))requests.push(request.url());});
  const shot=name=>page.screenshot({path:join(folder,name+".png"),scale:"css"});
  await page.goto(base);
  await page.waitForFunction(()=>document.documentElement.classList.contains("menu"));
  assert.equal(await page.evaluate(()=>window.roadlabQA),undefined);
  assert.equal(await page.locator("#camera,#modes").count(),0,"one camera, one way to steer");
  await page.goto(base+"?qa=1&quality=7");
  const race=()=>page.evaluate(()=>window.roadlabQA.raceInfo());
  const open=async id=>{
    await page.locator("#"+id).tap();
    await page.waitForFunction(id=>document.querySelector("#loading").hidden&&document.querySelector("#"+id).getAttribute("aria-pressed")==="true",id);
  };
  await page.waitForFunction(()=>window.roadlabQA);
  assert.equal(await page.locator("#panel-title").textContent(),"Gravel Ridge");
  await open("course-frost");
  assert.equal(await page.locator("#panel-title").textContent(),"Frost Lake");
  await open("course-rain");await open("reverse");
  assert.equal(await page.locator("#panel-title").textContent(),"Rainy Hollow");
  assert.match(await page.locator("#board-title").textContent(),/REVERSE$/);
  await page.locator("#start").tap();
  await page.waitForFunction(()=>window.roadlabQA.raceInfo().lapTicks>0);
  // The course cannot change under a running race.
  await page.evaluate(()=>window.roadlabQA.openCourse("frost",false));
  const before=await race();
  await page.locator("#recover").tap();
  assert((await race()).lapTicks>=before.lapTicks+360);
  await page.locator("#pause").tap();
  assert(await page.locator("#courses").isHidden());
  const paused=await race();
  await page.waitForTimeout(300);
  assert.equal((await race()).lapTicks,paused.lapTicks);
  await page.locator("#start").tap();
  const seen=await page.evaluate(async()=>{
    const {raceButtons}=await import("./tests/circuit-driver.mjs"),qa=window.roadlabQA,seen=new Set();
    qa.hold();
    for(let i=0;i<30000&&!qa.raceInfo().laps.length;i++){qa.step(1,raceButtons);seen.add(qa.snapshot().state.ground);}
    return [...seen].sort();
  });
  assert.deepEqual(seen,["asphalt","gravel","mud","water"]);
  await page.locator("#pause").tap();
  await page.locator("#end").tap();
  assert.equal(await page.locator("#panel-title").textContent(),"New record!");
  await page.locator("#nick").fill("Teemu <N>");
  assert.equal(await page.locator("#nick").inputValue(),"Teemu N");
  await page.locator("#entry button").tap();
  // 0.10 has no shared list yet: the time stays here and nothing is offered for sharing.
  assert.equal(await page.locator("#board li.mine span").textContent(),"Teemu N");
  assert.match(await page.locator("#board-status").textContent(),/on this device/);
  assert(await page.locator("#share").isHidden());
  await shot("results");
  await page.locator("#board li.mine button").tap();
  await page.waitForSelector("#replay-bar:not([hidden])");
  assert(await page.locator("#controls").isHidden());
  await page.locator('#replay-bar [data-speed="4"]').tap();
  const x=await page.evaluate(()=>window.roadlabQA.snapshot().state.x);
  await page.waitForFunction(x=>Math.abs(window.roadlabQA.snapshot().state.x-x)>20,x);
  await page.locator("#replay-stop").tap();
  assert.equal(await page.locator("#panel-title").textContent(),"Rainy Hollow");
  const best=await page.locator("#best").textContent();
  assert.match(best,/^\d\d:/);
  // The other direction starts empty; coming back finds the time.
  await open("forward");
  await page.waitForFunction(()=>document.querySelector("#best").textContent==="—");
  assert.equal(await page.locator("#board li:not(.empty)").count(),0);
  await page.reload();
  await page.waitForFunction(()=>window.roadlabQA);
  assert.equal(await page.locator("#panel-title").textContent(),"Rainy Hollow","the last course is remembered");
  await open("reverse");
  await page.waitForFunction(best=>document.querySelector("#best").textContent===best,best);
  // The saved lap is ready to race against, then the leader's, then nobody's.
  await page.waitForFunction(()=>window.roadlabQA.ghost.name==="your best"&&window.roadlabQA.ghost.ticks>3000,null,{timeout:60000});
  assert.deepEqual(await page.evaluate(()=>Object.keys(localStorage).filter(key=>!key.startsWith("gops.rally10."))),[]);
  assert.deepEqual(errors,[]);
  assert.deepEqual(requests,[],"nothing outside is called");
  console.log("course menu, reverse, race, records and replay OK",best);
} finally {await browser.close();}
