// The test page on phone and desktop sizes: the switch, the test drive and a
// shortened measurement. node tests/page.mjs <built folder> <pictures folder>
import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {join} from "node:path";
const {chromium}=await import(process.env.ROADS_PLAYWRIGHT_MODULE??"playwright");
const [folder,out]=process.argv.slice(2);await mkdir(out,{recursive:true});
const TYPES={html:"text/html",css:"text/css",mjs:"text/javascript",js:"text/javascript"};
const server=createServer(async(q,r)=>{const p=q.url.split("?")[0].replace(/^\/$/,"/index.html");try{r.setHeader("content-type",TYPES[p.split(".").pop()]??"text/plain");r.end(await readFile(join(folder,p)));}catch{r.statusCode=404;r.end();}});
await new Promise(d=>server.listen(0,"127.0.0.1",d));
const base=`http://127.0.0.1:${server.address().port}/`;
await Promise.all([[360,740],[390,844],[1280,800]].map(async([width,height])=>{
  const browser=await chromium.launch({args:["--use-angle=swiftshader","--enable-unsafe-swiftshader"]}),page=await browser.newPage({viewport:{width,height}});
  page.setDefaultTimeout(90000);
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto(base+"?qa=1&quality=7&labfast=0.03");await page.waitForFunction(()=>window.roadlabQA);
  await page.screenshot({path:`${out}/menu-${width}.png`});
  for(const id of ["lab-a","lab-b","lab-lap","lab-measure","start"]){const b=await page.locator("#"+id).boundingBox();assert(b&&b.height>=44&&b.x>=0&&b.x+b.width<=width+.1,id);assert(b.y+b.height<=height+.1,`${width} ${id} on screen`);}
  await page.click("#lab-a");assert.equal(await page.evaluate(()=>roadlabQA.renderer.forest),false);
  await page.click("#lab-lap");await page.waitForSelector("#replay-bar:not([hidden])");
  await page.click("#lab-flip");assert.equal(await page.evaluate(()=>roadlabQA.renderer.forest),true);
  await page.waitForTimeout(3000);await page.screenshot({path:`${out}/drive-${width}.png`});
  await page.click("#replay-stop");await page.click("#lab-measure");
  await page.waitForFunction(()=>/Mittaus: B/.test(document.querySelector("#lab-live").textContent));
  await page.screenshot({path:`${out}/measure-${width}.png`});
  await page.waitForSelector("#lab-result:not([hidden])");
  const text=await page.textContent("#lab-text");if(width===390)console.log(text);
  assert.match(text,/\nA [\s\S]*\nB [\s\S]*\nA /);
  await page.screenshot({path:`${out}/result-${width}.png`});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth===innerWidth));
  assert.deepEqual(errors,[]);await browser.close();
}));
server.close();console.log("page ok");
