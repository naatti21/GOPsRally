// Real clock, real touch and keys. CHROMIUM_PATH and ROADS_PLAYWRIGHT_MODULE as in the other suites.
import assert from "node:assert/strict";
const {chromium}=await import(process.env.ROADS_PLAYWRIGHT_MODULE||"playwright").then(m=>m.chromium?m:m.default);
const url=new URL("../index.html",import.meta.url).href;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
const state=p=>p.evaluate(()=>({screen:__tide.screen,t:__tide.run.t,mode:__tide.run.mode,h:__tide.run.h,score:__tide.run.score,input:{...__tide.input}}));
for(const [w,h,touch] of [[360,640,true],[390,844,true],[800,360,true],[1280,720,false]]){
  const ctx=await browser.newContext({viewport:{width:w,height:h},hasTouch:touch,isMobile:touch}),page=await ctx.newPage(),errors=[];
  page.on("pageerror",e=>errors.push(e.message));page.on("request",r=>{if(!/^(file|data|blob):/.test(r.url()))errors.push("request "+r.url());});
  await page.goto(url);await page.waitForFunction(()=>window.__tide?.run.t>.1);
  const press=sel=>touch?page.tap(sel):page.click(sel);
  await press("#spot-ember");assert.equal(await page.getAttribute("#spot-ember","aria-checked"),"true");
  await press("#go");let s=await state(page);assert.equal(s.screen,"play");
  if(touch){
    const box=async id=>{const b=await page.locator(id).boundingBox();assert.ok(b.x>=0&&b.x+b.width<=w&&b.y+b.height<=h&&b.height>=44&&b.width>=44,id);return {x:b.x+b.width/2,y:b.y+b.height/2};};
    const l=await box("#left"),a=await box("#act");await box("#right");
    const cdp=await ctx.newCDPSession(page);
    // Two thumbs at once, then lift one.
    await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{...l,id:1},{...a,id:2}]});
    s=await state(page);assert.deepEqual(s.input,{left:true,right:false,act:true});
    await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[{...l,id:1}]});
    s=await state(page);assert.deepEqual(s.input,{left:false,right:false,act:true});
    await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
    assert.equal((await state(page)).input.act,false);
  }else{
    await page.keyboard.down("ArrowLeft");await page.keyboard.down(" ");assert.deepEqual((await state(page)).input,{left:true,right:false,act:true});
    await page.keyboard.up("ArrowLeft");await page.keyboard.up(" ");
    await page.keyboard.press("p");assert.equal((await state(page)).screen,"paused");await page.keyboard.press("p");
  }
  await press("#pause");s=await state(page);assert.equal(s.screen,"paused");await page.waitForTimeout(250);assert.equal((await state(page)).t,s.t,"paused time stands still");
  await press("#resume");await page.waitForFunction(t=>__tide.run.t>t,s.t);
  // Jump close to the horn and let the real loop finish the run.
  await page.evaluate(()=>{__tide.run.score=12345;__tide.run.time=.2;});
  await page.waitForFunction(()=>__tide.screen==="result",null,{timeout:40000});
  assert.equal(await page.locator(".judge").count(),3);
  const wide=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth||document.querySelector("#result").scrollWidth>innerWidth);assert.ok(!wide);
  assert.ok(await page.evaluate(()=>JSON.parse(localStorage.getItem("ride-or-tide-1")).best.ember>=12345));
  await page.locator("#back").scrollIntoViewIfNeeded();await press("#back");assert.equal((await state(page)).screen,"menu");
  await press("summary");await page.locator("details li").last().scrollIntoViewIfNeeded();
  assert.ok(await page.evaluate(()=>{const m=document.querySelector("#menu");return m.scrollWidth<=innerWidth;}));
  assert.deepEqual(errors,[]);console.log(`ok ${w}x${h}`);await ctx.close();
}
{ // Teemu's phone, 2026-12-24: the app's viewer gave a flat blue screen, as a window without a size at load does.
  const page=await browser.newPage({viewport:{width:390,height:700}});
  await page.addInitScript(()=>{const t=Date.now();for(const k of ["innerWidth","innerHeight"]){const g=Object.getOwnPropertyDescriptor(window,k).get;Object.defineProperty(window,k,{get:()=>Date.now()-t<600?0:g.call(window)});}addEventListener("resize",e=>e.stopImmediatePropagation(),true);});
  await page.goto(url);await page.waitForFunction(()=>window.__tide?.run.t>.1);
  assert.ok(await page.evaluate(()=>{const c=document.querySelector("#view");return c.width>=190&&c.height>=340;}));console.log("ok no size at load");
}
await browser.close();
