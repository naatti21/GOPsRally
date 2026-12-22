import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {join} from "node:path";
import {serveLocal} from "../../server/leaderboard/tests/local.mjs";
import {drive,pack} from "../../server/leaderboard/tests/drive.mjs";
const {chromium}=await import(process.env.ROADS_PLAYWRIGHT_MODULE??"playwright");
const base=process.env.CIRCUIT_URL??"http://127.0.0.1:4173/v07/";
const folder=process.env.CIRCUIT_EVIDENCE??"docs/evidence/v07";
await mkdir(folder,{recursive:true});
// The real list service, on a local database. The live list is never touched.
const service=await serveLocal({ALLOWED_ORIGIN:new URL(base).origin});
const shared="?board="+encodeURIComponent(service.url);
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,
  args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
try {
  const viewport={width:390,height:844};
  const page=await browser.newPage({viewport,deviceScaleFactor:2,isMobile:true,hasTouch:true});
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.goto(base);
  await page.waitForFunction(()=>document.documentElement.classList.contains("webgl-3d"));
  assert.equal(await page.evaluate(()=>window.roadlabQA),undefined);
  assert(await page.locator("#telemetry").isHidden());
  const shot=async name=>page.screenshot({path:join(folder,name+".png"),scale:"css"});
  await shot("01-grid");
  await page.goto(base+shared+"&qa=1&quality=6");
  const start=page.locator("#start");
  const snapshot=()=>page.evaluate(()=>window.roadlabQA.snapshot());
  const race=()=>page.evaluate(()=>window.roadlabQA.raceInfo());
  await start.tap();
  await page.waitForFunction(()=>document.querySelector("#countdown").classList.contains("show"));
  await page.waitForFunction(()=>window.roadlabQA.snapshot().state.speed>10);
  await page.evaluate(()=>window.roadlabQA.clearTiming());
  await page.waitForTimeout(2900);
  const render=await page.evaluate(()=>window.roadlabQA.timing());
  // 0.7 draws a full landscape: whole-lap budgets are in budget.mjs.
  console.log("Render",render);
  assert(render.frames>12&&render.vertices<450000);
  const map=await page.locator("#map-road").getAttribute("d");
  const initialArrow=await page.locator("#map-car").getAttribute("transform");
  assert(map.endsWith(" Z"));
  const initialState=(await snapshot()).state;
  const client=await page.context().newCDPSession(page);
  const points=await Promise.all(["#left","#brake"].map(async (selector,id)=>{
    const {x,y,width,height}=await page.locator(selector).boundingBox();
    return {x:x+width/2,y:y+height/2,id};
  }));
  await client.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:points});
  await page.waitForFunction(previous=>{
    const {state}=window.roadlabQA.snapshot();
    return Math.abs(state.theta-previous.theta)>.15&&state.speed<previous.speed-3;
  },initialState);
  await client.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
  assert(!(await page.locator("#left").getAttribute("class")).includes("pressed"));
  assert.equal(await page.locator("#map-road").getAttribute("d"),map);
  assert.notEqual(await page.locator("#map-car").getAttribute("transform"),initialArrow);
  assert.equal((await snapshot()).mode,"fixed");
  const beforeRecovery=await race();
  // Read the car in the same event as the tap: a slow software GPU would otherwise let it pull away first.
  await page.evaluate(()=>document.addEventListener("click",event=>{
    if(event.target.closest("#recover"))window.recoveredState=window.roadlabQA.snapshot();
  },{once:true}));
  await page.locator("#recover").tap();
  assert((await race()).lapTicks>=beforeRecovery.lapTicks+360);
  const recovered=await page.evaluate(()=>window.recoveredState);
  assert.equal(recovered.state.speed,0);
  await page.locator("#pause").tap();
  const paused=await race();
  await page.waitForTimeout(400);
  assert.equal((await race()).lapTicks,paused.lapTicks);
  await start.tap();
  await page.waitForFunction(ticks=>window.roadlabQA.raceInfo().lapTicks>ticks,paused.lapTicks);
  await page.locator("#pause").tap();
  await page.locator("#restart").tap();
  assert.equal((await race()).lapTicks,0);
  assert.equal((await snapshot()).state.speed,0);
  await page.waitForFunction(()=>document.querySelector("#countdown").textContent==="GO");
  await page.evaluate(async()=> {
    const {raceButtons}=await import("./tests/circuit-driver.mjs");
    const {circuit}=await import("./circuit.mjs");
    window.roadlabQA.hold();
    window.driveEvidence=(condition)=>{
      const qa=window.roadlabQA;
      for(let i=0;i<24000;i++){
        const {body,state}=qa.snapshot();
        if(condition==="approach"&&body.contacts===4&&qa.surface.sample(state.x,state.z).s>circuit.crest-48)return;
        if(condition==="air"&&body.contacts===0&&body.tyreGap>=4.9)return;
        if(condition==="land"&&body.landings===1&&body.contacts>=3)return;
        if(condition==="bank"&&Math.abs(qa.surface.sample(state.x,state.z).s-circuit.bankCenter)<15&&Math.abs(body.roll)>.1)return;
        if(condition==="finish"&&qa.raceInfo().laps.length===1)return;
        qa.step(1,raceButtons);
      }
      throw Error("Missing race phase: "+condition);
    };
  });
  const phases={};
  for(const [phase,name] of [["approach","02-crest-approach"],["air","03-crest-flight"],["land","04-crest-landing"],["bank","05-banked-bend"],["finish","06-results"]]){
    await page.evaluate(phase=>window.driveEvidence(phase),phase);
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    await shot(name);
    const {body:{contacts,tyreGap,bodyClearance,vy,roll},state:{speed}}=await snapshot();
    phases[phase]={contacts,tyreGap,bodyClearance,rollDegrees:roll*180/Math.PI,verticalMps:vy,speedMps:speed};
  }
  assert.equal(phases.approach.contacts,4);
  assert.equal(phases.air.contacts,0);
  assert(phases.land.contacts>=3);
  const result=await race();
  assert.equal(result.laps.length,1);
  assert.equal(result.finished,false);
  // End the session early from the pause menu: the best lap counts.
  await page.locator("#pause").tap();
  assert(await page.locator("#end").isVisible());
  await shot("06b-pause-end");
  await page.locator("#end").tap();
  assert.equal(await page.locator("#panel-title").textContent(),"New record!");
  assert(await page.locator("#entry").isVisible());
  await page.locator("#nick").fill("Teemu <N>");
  assert.equal(await page.locator("#nick").inputValue(),"Teemu N");
  // Typing a driving key into the nickname box must not steer or brake.
  await page.locator("#nick").type("a");
  assert.equal(await page.locator("#left.pressed").count(),0);
  await page.locator("#nick").fill("Teemu N");
  await shot("07-top10-entry");
  await page.evaluate(()=>{navigator.canShare=()=>true;navigator.share=async data=>{window.sharedData=data;};});
  await page.locator("#entry button").tap();
  // The saved run lands on the shared list and earns a banner.
  await page.waitForSelector("#share:not([hidden])");
  assert(await page.locator("#entry").isHidden());
  assert.equal(await page.locator("#board li.mine span").textContent(),"Teemu N");
  assert.equal(await page.locator("#board li:not(.empty)").count(),1);
  assert.equal(await page.locator("#board-status").textContent(),"Teemu N is #1 of 1 driver");
  const card=await page.evaluate(async()=>{const image=document.querySelector("#share-card");await image.decode();return {src:image.src,width:image.naturalWidth,height:image.naturalHeight};});
  assert.deepEqual([card.width,card.height],[1200,300]);
  await writeFile(join(folder,"08b-banner.jpg"),Buffer.from(card.src.split(",")[1],"base64"));
  await page.evaluate(()=>{navigator.clipboard.writeText=async text=>{window.copied=text;};});
  await page.locator("#share-copy").tap();
  const message=await page.evaluate(()=>window.copied);
  assert.match(message,/^Teemu N 00:\d\d\.\d\d · #1 of 1 driver · GOPs Rally TURN\+\+ https:\/\/naatti21\.github\.io\/GOPsRally\/v07\/#r=[2-9A-Z]{6}$/);
  await page.locator("#share-send").tap();
  assert.deepEqual(await page.evaluate(()=>[window.sharedData.text,window.sharedData.files[0].type,window.sharedData.files[0].size>5000]),[message,"image/jpeg",true]);
  assert(message.length<120,"a shared run is one short line");
  await shot("08-top10-board");
  // Watch the saved replay at 4x, then stop.
  await page.locator("#board li.mine button").tap();
  await page.waitForSelector("#replay-bar:not([hidden])");
  assert(await page.locator("#controls").isHidden());
  await page.locator('#replay-bar [data-speed="4"]').tap();
  const watched=await snapshot();
  await page.waitForFunction(x=>Math.abs(window.roadlabQA.snapshot().state.x-x)>20,watched.state.x);
  await shot("09-replay-4x");
  await page.locator("#replay-stop").tap();
  assert(await page.locator("#replay-bar").isHidden());
  assert(await page.locator("#start").isVisible());
  const best=await page.locator("#best").textContent();
  assert.notEqual(best,"—");
  await page.reload();
  await page.waitForFunction(best=>document.querySelector("#best").textContent===best,best);
  assert.equal(await page.locator("#board li:not(.empty) span").first().textContent(),"Teemu N");
  // Twenty-two more drivers: the list folds to ten, opens to twenty.
  const add=service.db.prepare("INSERT INTO runs VALUES (?,?,?,?,?,?,?)");
  for(let i=0;i<22;i++)add.run("TEST"+String.fromCharCode(65+i)+"A","turnpp","Driver "+(i+1),"driver "+(i+1),6000+i*90,i,"z");
  // Friend's view: a fresh browser opens the short link, sees the time to beat and watches it.
  const friend=await browser.newPage({viewport,isMobile:true,hasTouch:true});
  friend.on("pageerror",error=>errors.push(error.message));
  await friend.goto(base+shared+message.slice(message.indexOf("#r=")));
  await friend.waitForSelector("#challenge-watch:not([hidden])");
  assert.match(await friend.locator("#challenge-text").textContent(),/^Beat Teemu N: 00:\d\d\.\d\d · TURN\+\+ · #\d+$/);
  await friend.waitForFunction(()=>document.querySelectorAll("#board li:not(.empty)").length===10);
  assert.equal(await friend.locator("#board-status").textContent(),"Everyone · 23 drivers");
  await friend.locator("#board-more").tap();
  assert.equal(await friend.locator("#board li:not(.empty)").count(),20);
  await friend.screenshot({path:join(folder,"10-friend-list.png"),scale:"css"});
  await friend.locator("#challenge-watch").tap();
  await friend.waitForSelector("#replay-bar:not([hidden])");
  assert.match(await friend.locator("#replay-label").textContent(),/Teemu N/);
  await friend.locator("#replay-stop").tap();
  // A link from before the shared list still opens. An unknown one says so.
  const old=await pack(drive({maxSpeed:40}),"Vanha");
  await friend.evaluate(code=>{location.hash=code;},old);
  await friend.waitForFunction(()=>/^Beat Vanha: /.test(document.querySelector("#challenge-text").textContent));
  await friend.evaluate(()=>{location.hash="r=ZZZZZZ";});
  await friend.waitForFunction(()=>/could not be opened/.test(document.querySelector("#challenge-text").textContent));
  // Offline: this device's list is shown, and a waiting run goes out on the next visit.
  await friend.evaluate(code=>{localStorage.setItem("gops.ridge07.outbox",JSON.stringify([{classic:true,name:"Vanha",ticks:1,code}]));},old);
  await friend.goto(base);
  await friend.waitForFunction(()=>document.documentElement.classList.contains("webgl-3d"));
  await friend.waitForFunction(()=>/out of reach/.test(document.querySelector("#board-status").textContent));
  assert.equal(service.db.prepare("SELECT COUNT(*) AS n FROM runs WHERE name='Vanha'").get().n,0);
  await friend.goto(base+shared);
  await friend.waitForFunction(()=>localStorage.getItem("gops.ridge07.outbox")==="[]");
  assert.equal(service.db.prepare("SELECT COUNT(*) AS n FROM runs WHERE name='Vanha'").get().n,1);
  // The connection drops mid-visit: the loaded shared list gives way to this device's own.
  await friend.evaluate(async code=>{
    const {addToBoard}=await import("./race.mjs");
    addToBoard(localStorage,false,"Oma",61.5,1,code);
  },old);
  await friend.waitForFunction(()=>/^Everyone/.test(document.querySelector("#board-status").textContent));
  await friend.locator("#contact").tap();
  await friend.waitForFunction(()=>document.querySelector("#board-status").textContent==="Everyone · 0 drivers");
  await friend.route(service.url+"/**",route=>route.abort());
  await friend.evaluate(()=>{const now=Date.now;Date.now=()=>now()+60000;});
  await friend.locator("#contact").tap();
  await friend.waitForFunction(()=>/out of reach/.test(document.querySelector("#board-status").textContent));
  assert.equal(await friend.locator("#board li:not(.empty) span").textContent(),"Oma");
  await friend.close();
  await start.tap();
  assert.deepEqual((await race()).laps,[]);
  for(const width of [320,360,430]){
    await page.setViewportSize({width,height:740});
    const boxes=await Promise.all(["#left","#brake","#right"].map(selector=>page.locator(selector).boundingBox()));
    for(let i=0;i<boxes.length;i++){
      assert(boxes[i].width>=44&&boxes[i].height>=44);
      assert(boxes[i].x>=0&&boxes[i].x+boxes[i].width<=width);
      if(i>0)assert(boxes[i-1].x+boxes[i-1].width<boxes[i].x);
    }
  }
  assert.deepEqual(errors,[]);
  const evidence={browser:browser.version(),viewport,softwareRenderer:"SwiftShader",render,laps:result.laps,phases};
  await writeFile(join(folder,"metrics.json"),JSON.stringify(evidence,null,2)+"\n");
  console.log(JSON.stringify(evidence,null,2));
} finally {await browser.close();service.close();}
