// Drives one full lap in both cameras and holds the renderer to its budget.
// Vertex, draw call and main thread figures do not depend on the GPU.
import assert from "node:assert/strict";
import {writeFile,mkdir} from "node:fs/promises";
import {join} from "node:path";
const {chromium}=await import(process.env.ROADS_PLAYWRIGHT_MODULE??"playwright");
const base=process.env.CIRCUIT_URL??"http://127.0.0.1:4173/v08-tyres/";
const folder=process.env.CIRCUIT_EVIDENCE??"docs/evidence/v08-tyres";
await mkdir(folder,{recursive:true});
const report={};
// One browser per size, so one software GPU queue cannot stall the other.
await Promise.all([[390,844],[1280,800]].map(async([width,height])=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,
    args:["--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
  try{
    const page=await browser.newPage({viewport:{width,height}});
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    await page.goto(base+"?qa=1&quality=6");
    await page.waitForFunction(()=>window.roadlabQA);
    report[width]=await page.evaluate(async()=>{
      const load=name=>import("./"+name);
      const {createSurface}=await load("surface.mjs"),{circuit}=await load("circuit.mjs"),{createRace,stepRace}=await load("race.mjs");
      const {raceButtons}=await load("tests/circuit-driver.mjs"),{createRenderer}=await load("renderer.mjs");
      history.replaceState(null,"","?quality=2");
      const surface=createSurface(circuit),canvas=document.createElement("canvas"),began=performance.now();
      const renderer=createRenderer(canvas,surface),out={buildMs:Math.round(performance.now()-began)};
      const gl=canvas.getContext("webgl2"),pick=(list,q)=>list.sort((a,b)=>a-b)[Math.floor((list.length-1)*q)];
      for(const camera of ["classic","chase"]){
        const race=createRace(surface,null,true),vertices=[],calls=[],script=[];
        for(let frame=0;frame<400&&!race.laps.length;frame++){
          for(let i=0;i<40&&!race.laps.length;i++){
            stepRace(surface,race,raceButtons(surface,race.drive.state));
            renderer.advance(race.drive.state,race.drive.body,1/120);
          }
          const start=performance.now();
          renderer.render(race.drive.state,race.drive.body,race.drive.camera,camera,frame*333);
          script.push(performance.now()-start);vertices.push(renderer.stats.vertices);calls.push(renderer.stats.drawCalls);
        }
        out[camera]={lapDriven:race.laps.length===1,verticesP50:pick(vertices,.5),verticesMax:pick(vertices,1),drawCallsMax:pick(calls,1),
          scriptMsP50:+pick(script,.5).toFixed(2),scriptMsP95:+pick(script,.95).toFixed(2),glError:gl.getError()};
      }
      return out;
    });
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
}));
console.log(JSON.stringify(report,null,2));
await writeFile(join(folder,"budget.json"),JSON.stringify(report,null,2)+"\n");
for(const [width,result] of Object.entries(report))for(const camera of ["classic","chase"]){
  const r=result[camera],limit=Number(width)<1000?620000:1000000;
  assert(r.lapDriven,"full lap");
  assert.equal(r.glError,0);
  assert(r.verticesMax<limit,`${width} ${camera} vertices ${r.verticesMax}`);
  assert(r.drawCallsMax<130,`${width} ${camera} draw calls ${r.drawCallsMax}`);
  assert(r.scriptMsP95<8,`${width} ${camera} script ${r.scriptMsP95} ms`);
}
