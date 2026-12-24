// Plays the game the way a visitor does: pick a course and direction, race,
// save the time, watch the replay, and find the records apart from each other.
import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {join} from "node:path";
import {serveLocal} from "../../server/leaderboard/tests/local.mjs";
import {drive,pack,drive08,pack08} from "../../server/leaderboard/tests/drive.mjs";
const {chromium}=await import(process.env.ROADS_PLAYWRIGHT_MODULE??"playwright");
const base=process.env.CIRCUIT_URL??"http://127.0.0.1:4173/v08/";
const folder=process.env.CIRCUIT_EVIDENCE??"docs/evidence/v08";
await mkdir(folder,{recursive:true});
// The real list service, on a local database. The live list is never touched.
const service=await serveLocal({ALLOWED_ORIGIN:new URL(base).origin});
const shared="?board="+encodeURIComponent(service.url);
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,
  args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
try {
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const errors=[],requests=[];
  page.on("pageerror",error=>errors.push(error.message));
  page.on("console",message=>{if(message.type()==="error")errors.push(message.text());});
  page.on("request",request=>{if(![new URL(base).origin,service.url,"data:","blob:"].some(from=>request.url().startsWith(from)))requests.push(request.url());});
  const shot=name=>page.screenshot({path:join(folder,name+".png"),scale:"css"});
  await page.goto(base);
  await page.waitForFunction(()=>document.documentElement.classList.contains("menu"));
  assert.equal(await page.evaluate(()=>window.roadlabQA),undefined);
  assert.equal(await page.locator("#camera,#modes").count(),0,"one camera, one way to steer");
  await page.goto(base+shared+"&qa=1&quality=7");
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
  await page.evaluate(()=>{navigator.canShare=()=>true;navigator.share=async data=>{window.sharedData=data;};navigator.clipboard.writeText=async text=>{window.copied=text;};});
  await page.locator("#entry button").tap();
  // The server drives the run again, lists it, and the driver gets a banner.
  await page.waitForSelector("#share:not([hidden])");
  assert.equal(await page.locator("#board-status").textContent(),"Teemu N is #1 of 1 driver");
  assert.equal(await page.locator("#board li.mine span").textContent(),"Teemu N");
  await page.locator("#share-copy").tap();
  const message=await page.evaluate(()=>window.copied);
  assert.match(message,/^Teemu N \d\d:\d\d\.\d\d · #1 of 1 driver · GOPs Rally, Rainy Hollow · Reverse https:\/\/naatti21\.github\.io\/GOPsRally\/v08\/#r=[2-9A-Z]{6}$/);
  await page.locator("#share-send").tap();
  assert.deepEqual(await page.evaluate(()=>[window.sharedData.text,window.sharedData.files[0].type]),[message,"image/jpeg"]);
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
  await page.locator("#ghost").tap();
  await page.waitForFunction(()=>window.roadlabQA.ghost.name==="Teemu N"&&document.querySelector("#ghost b").textContent==="LEADER",null,{timeout:60000});
  await page.locator("#ghost").tap();
  await page.waitForFunction(()=>!window.roadlabQA.ghost.ticks);
  assert.deepEqual(await page.evaluate(()=>Object.keys(localStorage).filter(key=>!key.startsWith("gops.rally08."))),[]);
  assert.deepEqual(errors,[]);
  assert.deepEqual(requests,[],"only the list service is called");
  assert.deepEqual(service.db.prepare("SELECT mode,name FROM runs").all().map(row=>({...row})),[{mode:"rain.reverse",name:"Teemu N"}]);
  // A friend opens the link on another phone: right course, right way, a time to beat.
  const friend=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  friend.on("pageerror",error=>errors.push(error.message));
  const add=service.db.prepare("INSERT INTO runs VALUES (?,?,?,?,?,?,?)");
  for(let i=0;i<22;i++)add.run("TEST"+String.fromCharCode(65+i)+"A","rain.reverse","Driver "+(i+1),"driver "+(i+1),20000+i*90,i,"z");
  await friend.goto(base+shared+message.slice(message.indexOf("#r=")));
  await friend.waitForSelector("#challenge-watch:not([hidden])");
  assert.match(await friend.locator("#challenge-text").textContent(),/^Beat Teemu N: \d\d:\d\d\.\d\d · Rainy Hollow · Reverse · #1$/);
  await friend.waitForFunction(()=>/RAINY HOLLOW · REVERSE/.test(document.querySelector("#board-title").textContent)&&document.querySelectorAll("#board li:not(.empty)").length===10);
  assert.equal(await friend.locator("#board-status").textContent(),"Everyone · 23 drivers");
  await friend.locator("#board-more").tap();
  assert.equal(await friend.locator("#board li:not(.empty)").count(),20);
  await friend.locator("#board-more").tap();
  await friend.screenshot({path:join(folder,"friend.png"),scale:"css"});
  // The time to beat plays even after another course was opened.
  await friend.locator("#course-ridge").tap();
  await friend.waitForFunction(()=>/GRAVEL RIDGE/.test(document.querySelector("#board-title").textContent)&&document.querySelector("#loading").hidden);
  await friend.locator("#challenge-watch").tap();
  await friend.waitForSelector("#replay-bar:not([hidden])");
  assert.equal(await friend.locator("#brand-course").textContent(),"RAINY HOLLOW · REVERSE");
  await friend.locator("#replay-stop").tap();
  // A 0.7 run and an unknown one say so.
  const {id}=await (await fetch(service.url+"/run",{method:"POST",body:await pack(drive({maxSpeed:40}),"Vanha")})).json();
  await friend.evaluate(id=>{location.hash="r="+id;},id);
  await friend.waitForFunction(()=>/driven in GOPs Rally 0\.7/.test(document.querySelector("#challenge-text").textContent));
  await friend.evaluate(()=>{location.hash="r=ZZZZZZ";});
  await friend.waitForFunction(()=>/could not be opened/.test(document.querySelector("#challenge-text").textContent));
  // Offline: this device's list is shown, and a waiting run goes out on the next visit.
  const code=await pack08(drive08({course:"ridge"}),"Myohemmin");
  await friend.evaluate(code=>localStorage.setItem("gops.rally08.outbox",JSON.stringify([{board:"ridge.forward",name:"Myohemmin",ticks:1,code}])),code);
  await friend.goto(base);
  await friend.waitForFunction(()=>/out of reach/.test(document.querySelector("#board-status").textContent));
  assert.equal(service.db.prepare("SELECT COUNT(*) AS n FROM runs WHERE name='Myohemmin'").get().n,0);
  await friend.goto(base+shared);
  await friend.waitForFunction(()=>localStorage.getItem("gops.rally08.outbox")==="[]");
  assert.equal(service.db.prepare("SELECT mode FROM runs WHERE name='Myohemmin'").get().mode,"ridge.forward");
  assert.deepEqual(errors,[]);
  console.log("course menu, reverse, race, records and replay OK",best);
} finally {await browser.close();service.close();}
