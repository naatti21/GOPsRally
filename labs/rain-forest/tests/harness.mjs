// Shared by the picture, video and flicker checks: the bundled replay in a page
// of its own, drawn frame by frame with a fixed clock, once with A and once with B.
import {readFile} from "node:fs/promises";
import {createServer} from "node:http";
import {join,normalize} from "node:path";
const {chromium}=await import(process.env.ROADS_PLAYWRIGHT_MODULE??"playwright");
const TYPES={html:"text/html",css:"text/css",mjs:"text/javascript",js:"text/javascript"};
export async function openStage(folder,{width=390,height=844,scale=1,quality=0,night=false}={}){
  const server=createServer(async(q,r)=>{
    const path=normalize(q.url.split("?")[0]).replace(/^\/$/,"/index.html");
    if(path==="/blank.html"){r.setHeader("content-type","text/html");r.end("<!doctype html><body style='margin:0'>");return;}
    try{r.setHeader("content-type",TYPES[path.split(".").pop()]??"text/plain");r.end(await readFile(path.startsWith("/tests/")?new URL("../../../v09"+path,import.meta.url):join(folder,path)));}catch{r.statusCode=404;r.end();}
  });
  await new Promise(done=>server.listen(0,"127.0.0.1",done));
  const url=`http://127.0.0.1:${server.address().port}/`;
  const browser=await chromium.launch({args:["--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:scale});
  page.setDefaultTimeout(600000);
  const errors=[];page.on("pageerror",e=>errors.push(e.message));page.on("console",m=>{if(m.type()==="error")errors.push(m.text());});
  await page.goto(url+"blank.html?quality="+quality);
  await page.evaluate(async night=>{
    // The same chance every time, so two runs can be compared.
    let seed=7;Math.random=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
    const load=name=>import("./"+name);
    const {createCourse}=await load("course.mjs"),{createRenderer}=await load("renderer.mjs"),{decodeReplay,createPlayer}=await load("replay.mjs"),{LAP_CODE}=await load("lap.mjs");
    const canvas=document.createElement("canvas");canvas.style.cssText="width:100vw;height:100vh;display:block";document.body.append(canvas);
    const renderer=createRenderer(canvas);if(!renderer)throw Error("no renderer");
    const course=createCourse("rain");renderer.load(course);renderer.setNight(night);
    const replay=await decodeReplay(LAP_CODE);
    // The drawing uses chance for dust and birds; both pictures of a pair share one state.
    let player=createPlayer(course.surface,replay);
    window.stage={canvas,renderer,course,get race(){return player.race;},
      restart(){player=createPlayer(course.surface,replay);},
      step(n){for(let i=0;i<n;i++){player.step();const {state,body}=player.race.drive;renderer.advance(state,body,1/120);}},
      to(s,lap=0){while(!(player.race.laps.length>=lap&&player.race.lastS>=s&&player.race.lastS<s+20))this.step(1);},
      draw(look,now=player.race.tick/120*1000,mode="chase"){renderer.setLook?.(+look);const {state,body}=player.race.drive;renderer.render(state,body,mode,now);},
      url(look,type="image/png",q){this.draw(look);return canvas.toDataURL(type,q);},
      pixels(look,now){this.draw(look,now);const gl=canvas.getContext("webgl2"),out=new Uint8Array(canvas.width*canvas.height*4);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,out);return out;}
    };
    stage.draw(false); // sets the size of the canvas
  },night);
  return {page,errors,async close(){await browser.close();server.close();}};
}
export const bytes=url=>Buffer.from(url.split(",")[1],"base64");
