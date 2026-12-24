// Real clock, real touch and keys. CHROMIUM_PATH and ROADS_PLAYWRIGHT_MODULE as in the other suites.
// One size per run keeps it short: node pull-up/tests/browser.mjs [0-4]
import assert from "node:assert/strict";
const {chromium}=await import(process.env.ROADS_PLAYWRIGHT_MODULE||"playwright").then(m=>m.chromium?m:m.default);
const url=new URL("../index.html",import.meta.url).href,only=process.argv[2];
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
const state=p=>p.evaluate(()=>({screen:__pu.screen,t:__pu.run.t,mode:__pu.run.mode,x:__pu.input.x,y:__pu.input.y}));
const ready=p=>p.waitForFunction(()=>window.__pu?.run.t>.05,null,{timeout:60000});
for(const [w,h,touch] of [[360,640,true],[390,844,true],[800,360,true],[1280,720,false]].filter((_,i)=>only===undefined||+only===i)){
  const ctx=await browser.newContext({viewport:{width:w,height:h},hasTouch:touch,isMobile:touch}),page=await ctx.newPage(),errors=[];page.setDefaultTimeout(60000);
  page.on("pageerror",e=>errors.push(e.message));page.on("console",m=>{if(m.type()==="error")errors.push(m.text());});page.on("request",r=>{if(!/^(file|data|blob):/.test(r.url()))errors.push("request "+r.url());});
  await page.goto(url);await ready(page);const press=s=>touch?page.tap(s):page.click(s),fits=async n=>assert.ok(await page.evaluate(()=>[...document.querySelectorAll(".screen:not([hidden])")].every(e=>e.scrollWidth<=e.clientWidth)),n);
  await fits("home");await press("#invert");assert.equal(await page.textContent("#invert"),"Up dives");await press("#invert");await press("#go");assert.equal((await state(page)).screen,"play");
  if(touch){const cdp=await ctx.newCDPSession(page),send=(type,...touchPoints)=>cdp.send("Input.dispatchTouchEvent",{type,touchPoints});
    await send("touchStart",{x:w/2,y:h*.7,id:1});await send("touchMove",{x:w/2+64,y:h*.7,id:1});await page.waitForFunction(()=>__pu.input.x>.9);await send("touchMove",{x:w/2,y:h*.7+64,id:1});await page.waitForFunction(()=>__pu.input.y>.9&&Math.abs(__pu.input.x)<.1);await send("touchEnd");await page.waitForFunction(()=>__pu.input.y===0);
    const b=await page.locator("#pause").boundingBox();assert.ok(b.width>=44&&b.height>=44&&b.x+b.width<=w);
  }else{await page.keyboard.down("ArrowLeft");await page.waitForFunction(()=>__pu.input.x===-1);await page.keyboard.up("ArrowLeft");await page.keyboard.press("p");assert.equal((await state(page)).screen,"paused");await page.keyboard.press("p");}
  await press("#pause");const s=await state(page);assert.equal(s.screen,"paused");await fits("paused");await page.waitForTimeout(250);assert.equal((await state(page)).t,s.t,"paused time stands still");await press("#resume");await page.waitForFunction(t=>__pu.run.t>t,s.t);
  // Into the ground: the flight goes on from the start of the section by itself.
  await page.evaluate(()=>{const r=__pu.run;r.grace=0;r.z=1300;r.x=0;r.y=__pu.world.height(r.x,r.z)+3;r.g=-1.2;r.v=70;});await page.waitForFunction(()=>__pu.run.hits===1);await page.evaluate(()=>{for(let i=0;i<140&&__pu.run.mode==="crash";i++)__pu.step(1/60);});assert.equal((await state(page)).mode,"fly"); // stepped by hand: a software GPU is slow
  await page.evaluate(()=>{const r=__pu.run;r.score=43210;r.z=5755;r.x=0;r.y=60;r.mode="fly";});await page.waitForFunction(()=>__pu.run.mode==="canopy");await page.evaluate(()=>{__pu.run.dead=6.3;});
  await page.waitForFunction(()=>__pu.screen==="result");await fits("result");assert.match(await page.textContent("#rScore"),/^4\d,\d\d\d$/);assert.ok(await page.evaluate(()=>JSON.parse(localStorage.getItem("pull-up-1")).best>=43210));
  await page.locator("#quit2").scrollIntoViewIfNeeded();await press("#quit2");assert.match(await page.textContent("#best"),/4\d,\d\d\d/);assert.deepEqual(errors,[]);console.log(`ok ${w}x${h}`);await ctx.close();
}
if(only===undefined||only==="4"){ // An in-app viewer whose window has no size at load once gave a flat screen.
  const page=await browser.newPage({viewport:{width:390,height:700}});await page.addInitScript(()=>{const t=Date.now();for(const k of ["innerWidth","innerHeight"]){const g=Object.getOwnPropertyDescriptor(window,k).get;Object.defineProperty(window,k,{get:()=>Date.now()-t<600?0:g.call(window)});}addEventListener("resize",e=>e.stopImmediatePropagation(),true);});
  await page.goto(url);await ready(page);assert.ok(await page.evaluate(()=>{const c=document.querySelector("#view");return c.width>=170&&c.height>=300;}));console.log("ok no size at load");
}
await browser.close();
