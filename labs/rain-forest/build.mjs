// Puts the test page together: 0.9 exactly as it is in v09/, plus this folder.
// Nothing in v09/ is changed. Every edit below must match 0.9 exactly once.
//   node labs/rain-forest/build.mjs <empty output folder> [--js]
// --js renames modules to .js for hosts that do not know .mjs.
import {readFile,writeFile,readdir,mkdir} from "node:fs/promises";
import {join,dirname} from "node:path";
import {fileURLToPath} from "node:url";
const here=dirname(fileURLToPath(import.meta.url)), game=join(here,"../../v09"), out=process.argv[2], js=process.argv.includes("--js");
if(!out)throw Error("Give an output folder");
export const EDITS={
  "renderer.mjs":[
    [`import * as glsl from "./shaders.mjs";`,`import * as glsl from "./shaders.mjs";\nimport {bakeForest,createFlow,wetVS,wetFS} from "./forest.mjs";\nimport {createGpuClock} from "./lab.mjs";`],
    [`["uGlowMap",9]]`,`["uGlowMap",9],["uForest",10]]`],
    [`P={ground:program(glsl.groundVS,glsl.groundFS),`,`P={ground:program(glsl.groundVS,glsl.groundFS),wet:program(wetVS,wetFS),`],
    [`const pos=[],road=[],index=[],parts=[];`,`const pos=[],road=[],index=[],parts=[],flow=createFlow(surface);`],
    [`Math.abs(lat)<20?wear:Math.max(-20,Math.min(0,-depth)));`,`Math.abs(lat)<20?wear:Math.max(-20,Math.min(0,-depth)));flow.road(k,lat);`],
    [`z,999,0,0,Math.max(-20,Math.min(0,-depth)));`,`z,999,0,0,Math.max(-20,Math.min(0,-depth)));flow.land();`],
    [`const buffers=[gl.createBuffer(),gl.createBuffer()];`,`const buffers=[gl.createBuffer(),gl.createBuffer(),gl.createBuffer()];
  gl.bindBuffer(gl.ARRAY_BUFFER,buffers[2]);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(flow.data),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(3);gl.vertexAttribPointer(3,3,gl.FLOAT,false,20,0);
  gl.enableVertexAttribArray(6);gl.vertexAttribPointer(6,2,gl.FLOAT,false,20,12);`],
    [`courseTextures.push(bakeLight());`,`courseTextures.push(bakeLight());
  wetCourse=theme.look.wet>0;
  if(wetCourse){const from=performance.now(),made=bakeForest({gl,program,texture,upload,kinds,course,sun:SUN});courseTextures.push(made.strip);stats.bakeMs=performance.now()-from;stats.mirrored=made.shown;}`],
    [`let ghost=null;`,`let ghost=null,forest=true,wetCourse=false;\nconst gpu=createGpuClock(gl);`],
    [`if(u.uNight)gl.uniform1f(u.uNight,on?1:0);`,`if(u.uNight)gl.uniform1f(u.uNight,on?1:0);
    if(u.uForestLight)gl.uniform3fv(u.uForestLight,look.sky.map((v,i)=>v/theme.look.sky[i]));`],
    [`const w=window.innerWidth,h=window.innerHeight,`,`gpu.begin();\n  const w=window.innerWidth,h=window.innerHeight,`],
    [`  frame(P.ground,view,time);gl.bindVertexArray(ground.vao);`,`  const soil=frame(forest&&wetCourse?P.wet:P.ground,view,time);if(soil.uPixel)gl.uniform1f(soil.uPixel,2*view.tanY/dh);gl.bindVertexArray(ground.vao);`],
    [`  showScreen(mode==="hero"?0:smooth(26,58,state.speed));`,`  showScreen(mode==="hero"?0:smooth(26,58,state.speed));gpu.end();`],
    [`return {load,render,`,`return {gpu,view:views.view,get forest(){return forest;},setForest(on){forest=on;},load,render,`]
  ],
  "preview.mjs":[
    [`import {createMeter} from "./meter.mjs";`,`import {createMeter} from "./meter.mjs";\nimport {createLab} from "./lab.mjs";`],
    // Records of the test stay apart from those of the released game.
    [`const store={getItem:key=>localStorage.getItem(key),setItem:(key,v)=>localStorage.setItem(key,v)};`,`const LAB="lab.rain-forest.";\nconst store={getItem:key=>localStorage.getItem(LAB+key),setItem:(key,v)=>localStorage.setItem(LAB+key,v)};`],
    [`try { return localStorage.getItem(key); }`,`try { return localStorage.getItem(LAB+key); }`],
    [`try { localStorage.setItem(key,value); }`,`try { localStorage.setItem(LAB+key,value); }`],
    [`params.get("track")??read(COURSE_KEY)`,`params.get("track")??read(COURSE_KEY)??"rain"`],
    [`watching.ending=true;endTimer=setTimeout(stopWatching,1200);break;`,`watching.ending=true;if(lab.measuring)lab.again();else endTimer=setTimeout(stopWatching,1200);break;`],
    [`renderer.sampleFrame(ms);if(countdown<=0)meter.add(ms,renderer.stats.quality);`,`renderer.sampleFrame(ms);if(countdown<=0)meter.add(ms,renderer.stats.quality);lab.frame(ms,renderer.stats.quality);`],
    [`$("replay-stop").addEventListener("click",stopWatching);`,`$("replay-stop").addEventListener("click",()=>{lab.cancel();stopWatching();});
  const lab=createLab(renderer,{play:code=>watchCode(code,"testiajo"),stop:stopWatching,isRain:()=>course.id==="rain"&&!reverse&&!opening});`],
    [`if (watching&&event.code==="Escape") {stopWatching();return;}`,`if (watching&&event.code==="Escape") {lab.cancel();stopWatching();return;}`],
    [`if(qa)window.roadlabQA={`,`if(qa)window.roadlabQA={\n    renderer,advanceOnly:()=>advance,watchCode,get race(){return race;},`]
  ],
  "index.html":[
    [`<title>GOPs Rally · 0.9</title>`,`<title>Rainy Hollow: metsäheijastus A/B</title>
  <meta name="claude:search" content="Phone rally game test page for the wet Rainy Hollow course. Switch between picture A, the current graphics, and B, forest reflections on wet asphalt and puddles. Drive it, watch a test drive, or run a ten minute frame rate measurement.">`],
    [`<link rel="stylesheet" href="./hud.css">`,`<link rel="stylesheet" href="./hud.css">\n  <link rel="stylesheet" href="./lab.css">`],
    [`  <link rel="icon" href="../icon.svg" type="image/svg+xml">\n`,``],
    [`<div id="medals" class="medals" role="img"></div>`,`<section class="lab" aria-label="Grafiikkakokeilu">
        <div class="lab-pick" role="group" aria-label="Grafiikka"><button type="button" id="lab-a">A · 0.9</button><button type="button" id="lab-b">B · metsäheijastus</button></div>
        <div class="lab-pick"><button type="button" id="lab-lap">Katso testiajo</button><button type="button" id="lab-measure">Mittaa 10 min</button></div>
        <div id="lab-result" hidden><b id="lab-verdict"></b><pre id="lab-text"></pre><button type="button" id="lab-copy">KOPIOI TULOS</button></div>
      </section>
      <div id="medals" class="medals" role="img"></div>`],
    [`<div id="countdown"`,`<button type="button" id="lab-flip" class="lab-flip">B</button>\n  <output id="lab-live" class="lab-live" hidden></output>\n  <div id="countdown"`]
  ]
};
const names=(await readdir(game)).filter(name=>/\.(mjs|css|html)$/.test(name));
const mine=["forest.mjs","lab.mjs","lap.mjs","lab.css"];
await mkdir(out,{recursive:true});
const rename=text=>js?text.replaceAll(".mjs",".js"):text;
for(const [folder,list] of [[game,names],[here,mine]])for(const name of list){
  let text=await readFile(join(folder,name),"utf8");
  if(folder===game)for(const [from,to] of EDITS[name]??[]){
    if(text.split(from).length!==2)throw Error(`${name} has changed near: ${from.slice(0,70)}`);
    text=text.replace(from,()=>to);
  }
  await writeFile(join(out,js?name.replace(/\.mjs$/,".js"):name),rename(text));
}
console.log(`${names.length+mine.length} files in ${out}`);
