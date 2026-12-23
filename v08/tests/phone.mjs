import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
const {chromium}=await import(process.env.ROADS_PLAYWRIGHT_MODULE??"playwright");
const url=process.env.CIRCUIT_URL??"http://127.0.0.1:4173/v08/";
const out=process.env.CIRCUIT_EVIDENCE??"docs/evidence/v08";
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
  await page.goto(url+"?qa=1");
  await page.waitForFunction(()=>window.roadlabQA);
  const shot=label=>page.screenshot({path:out+"/"+label+width+".png",scale:"css"});
  await shot("menu");
  // Every choice in the menu fits a thumb, and START RACE is on screen without scrolling.
  for(const id of ["course-ridge","course-rain","course-frost","forward","reverse","classic","contact","start"]){
   const b=await page.locator("#"+id).boundingBox();
   assert(b&&b.height>=44&&b.x>=0&&b.y>=0&&b.x+b.width<=width+.1&&b.y+b.height<=height+.1,"menu "+id);
  }
  await page.tap("#contact");
  assert.equal(await page.getAttribute("#contact","aria-pressed"),"true");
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
   for(let i=0;i<1200;i++){
    if(qa.snapshot().body.tyreGap>4.5)break;
    qa.step(1,raceButtons);
   }
   if(!qa.snapshot().body.airborne)throw Error("No jump");
  });
  await page.waitForSelector("#flight");
  await shot("air");
  assert(await page.evaluate(()=>document.documentElement.scrollWidth===innerWidth));
  await page.tap("#pause");
  await page.waitForSelector("#restart");
  assert.deepEqual(errors,[]);
  console.log(width,"px: slide, simultaneous brake, cancel, jump, pause OK");
  await page.close();
 }
}finally{await browser.close();}
