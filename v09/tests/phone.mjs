import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
const {chromium}=await import(process.env.ROADS_PLAYWRIGHT_MODULE??"playwright");
const url=process.env.CIRCUIT_URL??"http://127.0.0.1:4173/v09/";
const out=process.env.CIRCUIT_EVIDENCE??"docs/evidence/v09";
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,
  args:["--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
try{
 const sizes=process.env.SIZES?process.env.SIZES.split(",").map(size=>size.split("x").map(Number)):[[360,740],[390,844],[1280,800],[740,360]];
 for(const [width,height] of sizes){
  const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:width<1000});
  page.setDefaultTimeout(30000);
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.goto(url+"?qa=1&quality=7");
  await page.waitForFunction(()=>window.roadlabQA);
  const shot=label=>page.screenshot({path:out+"/"+label+width+".png",scale:"css"});
  await shot("menu");
  // Every choice in the menu fits a thumb, and START RACE is on screen without scrolling.
  for(const id of ["forward","reverse","ghost","codriver","daytime","car","start"]){
   const b=await page.locator("#"+id).boundingBox();
   assert(b&&b.height>=44&&b.x>=0&&b.y>=0&&b.x+b.width<=width+.1&&b.y+b.height<=height+.1,"menu "+id);
  }
  await page.tap("#start");
  await page.waitForFunction(()=>window.roadlabQA.raceInfo().lapTicks>0&&!document.querySelector("#countdown").classList.contains("show"));
  await page.evaluate(()=>window.roadlabQA.hold());
  const client=await page.context().newCDPSession(page);
  const touch=(type,touchPoints)=>client.send("Input.dispatchTouchEvent",{type,touchPoints});
  const boxes={};
  for(const name of ["left","right","brake","pause","recover"]){
   const b=await page.locator("#"+name).boundingBox();
   assert(b.width>=44&&b.height>=44&&b.x>=0&&b.y>=0&&b.x+b.width<=width+.1&&b.y+b.height<=height+.1,name);
   boxes[name]={x:b.x+b.width/2,y:b.y+b.height/2,id:name==="brake"?2:1};
  }
  const {left,right,brake}=boxes;
  await touch("touchStart",[left,brake]);
  await page.waitForSelector("#left.pressed");
  await touch("touchMove",[right,brake]);
  await page.waitForSelector("#right.pressed");
  assert.equal(await page.locator("#left.pressed").count(),0);
  assert.equal(await page.locator("#brake.pressed").count(),1);
  await touch("touchCancel",[]);
  await page.waitForSelector(".drive-btn.pressed",{state:"detached"});
  await page.evaluate(async()=>{
   const {raceButtons}=await import("./tests/circuit-driver.mjs");
   const qa=window.roadlabQA;
   qa.step(1,raceButtons);
   for(let i=0;i<2400;i++){
    if(qa.snapshot().body.tyreGap>.25)break;
    qa.step(1,raceButtons);
   }
   if(!qa.snapshot().body.airborne)throw Error("No jump");
  });
  await page.waitForSelector("#flight");
  await shot("air");
  assert(await page.evaluate(()=>document.documentElement.scrollWidth===innerWidth));
  await page.tap("#pause");
  await page.waitForSelector("#restart");
  await shot("pause");
  // The rest of the stage, to the finish and its panel.
  await page.tap("#start");
  await page.evaluate(async()=>{
   const {raceButtons}=await import("./tests/circuit-driver.mjs"),qa=window.roadlabQA;
   for(let i=0;i<160&&!qa.raceInfo().finished;i++)qa.step(100,(surface,state)=>qa.raceInfo().finished?{}:raceButtons(surface,state));
   if(!qa.raceInfo().finished)throw Error("No finish");
  });
  await page.waitForSelector("#entry:not([hidden])");
  await page.fill("#nick","Testi");await page.tap("#entry button");
  await page.waitForSelector("#board li.mine button");
  await shot("finish");
  assert(await page.evaluate(()=>document.documentElement.scrollWidth===innerWidth));
  // The saved run plays back, and the other direction opens with a list of its own.
  await page.locator("#board li.mine button").dispatchEvent("click");
  await page.waitForFunction(()=>document.documentElement.classList.contains("watching"));
  await page.tap("#replay-stop");
  await page.tap("#reverse");
  await page.waitForFunction(()=>document.querySelector("#brand-course").textContent.includes("REVERSE")&&document.querySelector("#loading").hidden);
  assert.equal(await page.locator("#board li:not(.empty)").count(),0);
  assert.deepEqual(errors,[]);
  console.log(width,"px: slide, simultaneous brake, cancel, jump, pause, finish, replay, reverse OK");
  await page.close();
 }
}finally{await browser.close();}
