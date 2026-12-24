// Real clock, real touch and keys. CHROMIUM_PATH and ROADS_PLAYWRIGHT_MODULE as in the other suites.
// One size per run keeps it short: node no-skating/tests/browser.mjs [0-4]
import assert from "node:assert/strict";
const {chromium}=await import(process.env.ROADS_PLAYWRIGHT_MODULE||"playwright").then(m=>m.chromium?m:m.default);
const url=new URL("../index.html",import.meta.url).href,only=process.argv[2];
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
const state=p=>p.evaluate(()=>({screen:__ns.screen,t:__ns.run.t,mode:__ns.run.mode,score:__ns.run.score,holding:__ns.holding}));
const sizes=[[360,640,true],[390,844,true],[800,360,true],[1280,720,false]];
for(const [w,h,touch] of sizes.filter((_,i)=>only===undefined||+only===i)){
  const ctx=await browser.newContext({viewport:{width:w,height:h},hasTouch:touch,isMobile:touch}),page=await ctx.newPage(),errors=[];
  page.on("pageerror",e=>errors.push(e.message));page.on("request",r=>{if(!/^(file|data|blob):/.test(r.url()))errors.push("request "+r.url());});
  await page.goto(url);await page.waitForFunction(()=>window.__ns?.run.t>.1);
  const press=sel=>touch?page.tap(sel):page.click(sel),fits=async what=>assert.ok(await page.evaluate(()=>[...document.querySelectorAll(".screen:not([hidden])")].every(e=>e.scrollWidth<=e.clientWidth)),what);
  await fits("home");await press("#toBoards");assert.equal(await page.locator(".board").count(),6);assert.equal(await page.locator(".board:disabled").count(),5);await fits("boards");await press("#boards .home");
  await press("#toMap");assert.equal(await page.locator(".lv button").count(),24);assert.equal(await page.locator(".lv button:disabled").count(),23);await fits("map");
  await press("[id='l1-1']");assert.equal((await state(page)).screen,"brief");await fits("brief");await page.locator("#bGo").scrollIntoViewIfNeeded();await press("#bGo");
  assert.equal((await state(page)).screen,"play");
  if(touch){
    const cdp=await ctx.newCDPSession(page),send=(type,...touchPoints)=>cdp.send("Input.dispatchTouchEvent",{type,touchPoints});
    await send("touchStart",{x:w/2,y:h*.7,id:1});assert.equal((await state(page)).holding,true);
    // A swipe up on the ground is a jump and lets go of the grip.
    await send("touchMove",{x:w/2,y:h*.7-40,id:1});await page.waitForFunction(()=>__ns.run.mode==="air");
    await send("touchEnd");assert.equal((await state(page)).holding,false);
    const b=await page.locator("#pause").boundingBox();assert.ok(b.width>=44&&b.height>=44&&b.x+b.width<=w);
  }else{
    await page.keyboard.down(" ");assert.equal((await state(page)).holding,true);await page.keyboard.press("ArrowUp");await page.waitForFunction(()=>__ns.run.mode==="air");await page.keyboard.up(" ");assert.equal((await state(page)).holding,false);
    await page.keyboard.press("p");assert.equal((await state(page)).screen,"paused");await page.keyboard.press("p");
  }
  await press("#pause");let s=await state(page);assert.equal(s.screen,"paused");await page.waitForTimeout(250);assert.equal((await state(page)).t,s.t,"paused time stands still");
  await press("#resume");await page.waitForFunction(t=>__ns.run.t>t,s.t);
  // Put the skater just below the last planet and let the real loop land it.
  await page.evaluate(()=>{const s=__ns.run;s.world.upTo(1e5);const p=s.world.planets[12];s.near=p;s.from=11;s.mode="air";s.trick=null;s.flight=1;s.x=p.x;s.y=p.y-p.R-7;s.vx=2;s.vy=9;s.guardY=s.y-60;s.score=50000;s.cans=[true,true,true];});
  await page.waitForFunction(()=>__ns.screen==="result",null,{timeout:40000});await fits("result");assert.equal(await page.locator("#rGoals .got").count(),3);
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem("no-skating-1")).levels["1-1"]);assert.ok(saved.won&&saved.target&&saved.cans.every(Boolean));
  await page.locator("#rNext").scrollIntoViewIfNeeded();await press("#rNext");assert.match(await page.textContent("#bWorld"),/1-2/);
  // Progress is still there after a reload, and the next level is open.
  await page.reload();await page.waitForFunction(()=>window.__ns?.run.t>.1);await press("#toMap");assert.equal(await page.textContent("#stars"),"3 / 72");assert.equal(await page.locator(".lv button:disabled").count(),22);
  await press("#map .home");await press("#toEndless");await page.waitForFunction(()=>__ns.screen==="play"&&__ns.run.t>.1);
  assert.deepEqual(errors,[]);console.log(`ok ${w}x${h}`);await ctx.close();
}
if(only===undefined||only==="4"){ // Teemu's phone, 2026-12-24: a viewer whose window has no size at load gave a flat screen.
  const page=await browser.newPage({viewport:{width:390,height:700}});
  await page.addInitScript(()=>{const t=Date.now();for(const k of ["innerWidth","innerHeight"]){const g=Object.getOwnPropertyDescriptor(window,k).get;Object.defineProperty(window,k,{get:()=>Date.now()-t<600?0:g.call(window)});}addEventListener("resize",e=>e.stopImmediatePropagation(),true);});
  await page.goto(url);await page.waitForFunction(()=>window.__ns?.run.t>.1);
  assert.ok(await page.evaluate(()=>{const c=document.querySelector("#view");return c.width>=190&&c.height>=340;}));console.log("ok no size at load");
}
await browser.close();
