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
    [`import * as glsl from "./shaders.mjs";`,`import * as glsl from "./shaders.mjs";\nimport {bakeForest,createFlow,wetVS,wetFS} from "./forest.mjs";\nimport {createGpuClock} from "./lab.mjs";\nimport {fineProp,fineCar,fineWheel,fineVS,fineFS} from "./fine.mjs";\nimport {fineAlive,fineObject,FLYER} from "./objects.mjs";\nimport {createFlight} from "./flight.mjs";`],
    [`["uGlowMap",9]]`,`["uGlowMap",9],["uForest",10]]`],
    [`P={ground:program(glsl.groundVS,glsl.groundFS),`,`P={ground:program(glsl.groundVS,glsl.groundFS),wet:program(wetVS,wetFS),fine:program(fineVS,fineFS),`],
    [`const pos=[],road=[],index=[],parts=[];`,`const pos=[],road=[],index=[],parts=[],flow=createFlow(surface);`],
    [`Math.abs(lat)<20?wear:Math.max(-20,Math.min(0,-depth)));`,`Math.abs(lat)<20?wear:Math.max(-20,Math.min(0,-depth)));flow.road(k,lat);`],
    [`z,999,0,0,Math.max(-20,Math.min(0,-depth)));`,`z,999,0,0,Math.max(-20,Math.min(0,-depth)));flow.land();`],
    [`const buffers=[gl.createBuffer(),gl.createBuffer()];`,`const buffers=[gl.createBuffer(),gl.createBuffer(),gl.createBuffer()];
  gl.bindBuffer(gl.ARRAY_BUFFER,buffers[2]);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(flow.data),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(3);gl.vertexAttribPointer(3,3,gl.FLOAT,false,20,0);
  gl.enableVertexAttribArray(6);gl.vertexAttribPointer(6,2,gl.FLOAT,false,20,12);`],
    [`courseTextures.push(bakeLight());`,`courseTextures.push(bakeLight());
  wetCourse=theme.look.wet>0;
  {const from=performance.now(),made=bakeForest({gl,program,texture,upload,kinds,course,sun:SUN});courseTextures.push(made.strip);stats.bakeMs=performance.now()-from;stats.mirrored=made.shown;}`],
    // Fine shapes stand beside those of 0.9 and share their places.
    [`let surface,land,ground,props=[],wireMesh,dust;`,`let surface,land,ground,props=[],wireMesh,dust,look=2,wetCourse=false;\nconst looks=()=>look>1?P.fine:P.object;`],
    [`const kinds=buildProps();`,`const kinds=buildProps(),fineModels={};
for(const [name,{mesh,low}] of Object.entries(kinds)){const verts=fineProp(name,mesh,low),made=verts?{verts,every:verts.length===mesh.verts.length}:fineObject(name,mesh);if(made)fineModels[name]=made;}`],
    [`    instanceSlots(model.vao,buffer);
    props.push({name,lod,...model,`,`    instanceSlots(model.vao,buffer);
    const fine=lod!=="far"&&fineModels[name]?upload(fineModels[name].verts):null;
    if(fine){fine.spots=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,fine.spots);gl.bufferData(gl.ARRAY_BUFFER,data.byteLength,gl.DYNAMIC_DRAW);instanceSlots(fine.vao,fine.spots);fine.live=0;fine.every=fineModels[name].every;}
    props.push({name,lod,fine,...model,`],
    [`for(const p of props)freeMesh(p.vao,p.verts,p.buffer);`,`for(const p of props){freeMesh(p.vao,p.verts,p.buffer);if(p.fine)freeMesh(p.fine.vao,p.fine.buffer,p.fine.spots);}`],
    [`garage.set(id,{body:upload(buildCar(id).verts),wheel:upload(buildWheel(id).verts)});`,`garage.set(id,{body:upload(buildCar(id).verts),wheel:upload(buildWheel(id).verts),
    fineBody:upload(fineCar(buildCar(id),id,BODIES[id].number).verts),fineWheel:upload(fineWheel(id,RIMS[id],WHEEL_VISUAL).verts)});`],
    [`import {buildCar,buildWheel,`,`import {RIMS,BODIES,buildCar,buildWheel,`],
    [`gl.uniformMatrix4fv(shader.u.uModel,false,pose);draw(car.body);`,`gl.uniformMatrix4fv(shader.u.uModel,false,pose);draw(shader===P.fine?car.fineBody:car.body);`],
    [`draw(car.wheel);}`,`draw(shader===P.fine?car.fineWheel:car.wheel);}`],
    [`const u=frame(P.object,view,time);
  gl.uniform1f(u.uCar,1);gl.uniform1f(u.uDirt,life.dirt);`,`const u=frame(looks(),view,time);
  if(u.uCarRoad){gl.uniform4f(u.uCarRoad,Math.sin(place?.theta??0),Math.cos(place?.theta??0),place?.s??0,wetCourse?1:0);gl.uniform1f(u.uLapLength,surface.lap);}
  gl.uniform1f(u.uCar,1);gl.uniform1f(u.uDirt,life.dirt);`],
    [`drawCar(P.object,pose,ownCar);`,`drawCar(looks(),pose,ownCar);`],
    // The closest cells come last in the list: look C draws those with the fine shape.
    [`close=new Uint8Array(CELLS*CELLS);`,`close=new Uint8Array(CELLS*CELLS), beside=new Uint8Array(CELLS*CELLS);`],
    [`if(a!==seen[k]||b!==close[k]){seen[k]=a;close[k]=b;dirty=true;}`,`const c=b&&inside(x,z,r,view,view.tanX>view.tanY?20:42)?1:0;
    if(a!==seen[k]||b!==close[k]||c!==beside[k]){seen[k]=a;close[k]=b;beside[k]=c;dirty=true;}`],
    [`    let n=0;
    for(let i=0;i<p.runs.length;i++){
      const run=p.runs[i];`,`    let n=0,plain=0;
    for(let pass=p.fine?0:2;pass<3;pass+=p.fine&&pass===1?2:1){if(pass===1)plain=n;
    for(let i=0;i<p.runs.length;i++){
      const run=p.runs[i];
      if(pass<2&&(p.fine.every?1:beside[run.cell])!==pass)continue;`],
    [`      for(let k=from;k<to;k++)p.packed[n++]=p.data[k];
    }`,`      for(let k=from;k<to;k++)p.packed[n++]=p.data[k];
    }}
    if(p.fine){p.fine.live=(n-plain)/8;if(n>plain){gl.bindBuffer(gl.ARRAY_BUFFER,p.fine.spots);gl.bufferSubData(gl.ARRAY_BUFFER,0,p.packed,plain,n-plain);}}`],
    [`    draw(p,p.live);`,`    const best=look>1&&p.fine?p.fine.live:0;
    if(p.live>best)draw(p,p.live-best);
    if(best)draw(p.fine,best);`],
    // The living things: finer shapes, and a helicopter that flies by its own weight.
    [`const wreck=createWreck(kinds), alive=createAlive();`,`const wreck=createWreck(kinds), alive=createAlive(), flight=createFlight(), beasts=fineAlive();
const flyer=Object.entries(FLYER).map(([name,make])=>{
  const model=upload(make().verts),buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,32,gl.DYNAMIC_DRAW);instanceSlots(model.vao,buffer);
  return {...model,buffer,motion:name==="body"?7:6,through:name==="discs"};
});
function drawFlyer(u,through){
  if(!flight.shown)return;
  for(const p of flyer){
    if(p.through!==through)continue;
    gl.bindBuffer(gl.ARRAY_BUFFER,p.buffer);gl.bufferSubData(gl.ARRAY_BUFFER,0,flight.data);gl.uniform1i(u.uMotion,p.motion);draw(p,1);
  }
  gl.uniform1i(u.uMotion,0);
}`],
    [`  instanceSlots(model.vao,buffer);
  return {...model,buffer,motion,group};`,`  instanceSlots(model.vao,buffer);
  const fine=beasts[name]?upload(beasts[name].verts):null;if(fine)instanceSlots(fine.vao,buffer);
  return {...model,buffer,motion,group,fine,old:!fine};`],
    [`for(const {vao,buffer,count,motion,group} of movers){
    if(!group.count)continue;`,`if(look>1)drawFlyer(u,false);
  for(const {vao,buffer,count,motion,group,fine,old} of movers){
    if(!group.count||look>1&&old)continue;`],
    [`gl.uniform1i(u.uMotion,motion);draw({vao,count},group.count);`,`gl.uniform1i(u.uMotion,motion);draw(look>1?fine:{vao,count},group.count);`],
    [`alive.load(course);dirty=true;`,`alive.load(course);flight.load(course);dirty=true;`],
    [`  alive.mend();`,`  alive.mend();flight.reset();`],
    [`  life.clock+=dt;`,`  life.clock+=dt;
  if(look>1)flight.step(state,surface.sample(state.x,state.z,below,body.y)?.s,dt);`],
    // Animals keep pace with a fast screen too.
    [`if(life.clock>=1/61){`,`if(life.clock>=(look>1?1/121:1/61)){`],
    [`gl.depthMask(false);
  let n=fillTracks();`,`gl.depthMask(false);
  if(look>1&&flight.shown)drawFlyer(frame(P.fine,view,time),true);
  let n=fillTracks();`],
    [`let ghost=null;`,`let ghost=null;\nconst gpu=createGpuClock(gl);`],
    [`if(u.uNight)gl.uniform1f(u.uNight,on?1:0);`,`if(u.uNight)gl.uniform1f(u.uNight,on?1:0);
    if(u.uForestLight)gl.uniform3fv(u.uForestLight,look.sky.map((v,i)=>v/theme.look.sky[i]));`],
    [`const w=window.innerWidth,h=window.innerHeight,`,`gpu.begin();\n  const w=window.innerWidth,h=window.innerHeight,`],
    [`  frame(P.ground,view,time);gl.bindVertexArray(ground.vao);`,`  const soil=frame(look>0&&wetCourse?P.wet:P.ground,view,time);if(soil.uPixel){gl.uniform1f(soil.uPixel,2*view.tanY/dh);gl.uniform1f(soil.uClose,mode==="hero"?1:0);}gl.bindVertexArray(ground.vao);`],
    [`  showScreen(mode==="hero"?0:smooth(26,58,state.speed));`,`  showScreen(mode==="hero"?0:smooth(26,58,state.speed));gpu.end();`],
    [`return {load,render,`,`return {flight,gpu,view:views.view,get look(){return look;},setLook(n){look=n;},load,render,`]
  ],
  "car.mjs":[[`const RIMS=`,`export const RIMS=`],[`const BODIES=`,`export const BODIES=`]],
  "preview.mjs":[
    [`const {heli}=renderer.alive;`,`const heli=renderer.look>1?renderer.flight.shown:renderer.alive.heli;`],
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
    [`<title>GOPs Rally · 0.9</title>`,`<title>GOPs Rally: grafiikkakokeilu A/B/C</title>
  <meta name="claude:search" content="Phone rally game test page for the wet Rainy Hollow course. Switch between picture A, the current graphics, B, forest reflections on wet asphalt and puddles, and C, which adds finer cars, trees, people, animals and gear and a new helicopter. Drive it, watch a test drive, or run a three minute frame rate measurement.">`],
    [`<link rel="stylesheet" href="./hud.css">`,`<link rel="stylesheet" href="./hud.css">\n  <link rel="stylesheet" href="./lab.css">`],
    [`  <link rel="icon" href="../icon.svg" type="image/svg+xml">\n`,``],
    [`<div id="medals" class="medals" role="img"></div>`,`<section class="lab" aria-label="Grafiikkakokeilu">
        <div class="lab-pick" role="group" aria-label="Grafiikka"><button type="button" id="lab-a">A<small>0.9</small></button><button type="button" id="lab-b">B<small>heijastukset</small></button><button type="button" id="lab-c">C<small>kaikki uusi</small></button></div>
        <div class="lab-pick"><button type="button" id="lab-lap">Katso testiajo</button><button type="button" id="lab-measure">Mittaa 3 min (ajaa itse)</button></div>
        <div id="lab-result" hidden><b id="lab-verdict"></b><pre id="lab-text"></pre><button type="button" id="lab-copy">KOPIOI TULOS</button></div>
      </section>
      <div id="medals" class="medals" role="img"></div>`],
    [`<div id="countdown"`,`<button type="button" id="lab-flip" class="lab-flip">C</button>\n  <output id="lab-live" class="lab-live" hidden></output>\n  <div id="countdown"`]
  ]
};
const names=(await readdir(game)).filter(name=>/\.(mjs|css|html)$/.test(name));
const mine=["forest.mjs","fine.mjs","objects.mjs","flight.mjs","lab.mjs","lap.mjs","lab.css"];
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
