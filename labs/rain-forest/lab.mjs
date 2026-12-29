// The test page around the game: A is 0.9 as it is, B adds the forest reflections
// and C also the finer trees, cars, objects and helicopter. A long measurement drives one bundled replay in a loop.
import {LAP_CODE} from "./lap.mjs";
const $=id=>document.getElementById(id);
const PHASES=[["A",30],["C",120],["A",30]], SETTLE=3;
const pick=(list,share)=>list[Math.min(list.length-1,Math.floor(list.length*share))];
const fi=(n,digits=1)=>n.toFixed(digits).replace(".",",");

export function summary(frames){
  if(!frames.length)return null;
  const data=Float32Array.from(frames).sort();
  return {fps:data.length*1000/data.reduce((sum,ms)=>sum+ms,0),p50:pick(data,.5),p95:pick(data,.95),slow:data.filter(ms=>ms>20).length/data.length};
}

export function createLab(renderer,{play,stop,isRain}){
  const fast=new URLSearchParams(location.search).get("labfast"), scale=fast?Number(fast):1;
  let test=null,lock=null;
  const NAMES=["A","B","C"],TOLD=["0.9","heijastukset","heijastukset ja tarkemmat autot, puut, objektit ja helikopteri"];
  function show(){
    NAMES.forEach((name,i)=>$("lab-"+name.toLowerCase()).setAttribute("aria-pressed",String(i===renderer.look)));
    $("lab-flip").textContent=NAMES[renderer.look];$("lab-flip").setAttribute("aria-label",`Grafiikka ${NAMES[renderer.look]}, ${TOLD[renderer.look]}. Vaihda.`);
  }
  function choose(n){if(test)return;renderer.setLook(n);show();}
  NAMES.forEach((name,i)=>$("lab-"+name.toLowerCase()).addEventListener("click",()=>choose(i)));
  $("lab-flip").addEventListener("click",()=>choose((renderer.look+1)%3));
  $("lab-lap").addEventListener("click",()=>{if(isRain())play(LAP_CODE);});
  async function awake(){try{lock=await navigator.wakeLock.request("screen");}catch{lock=null;}}
  $("lab-measure").addEventListener("click",async()=>{
    if(!isRain())return;
    await awake();
    test={phase:-1,left:0,settle:0,rows:[],lost:0};
    $("lab-result").hidden=true;$("lab-live").hidden=false;
    document.documentElement.classList.add("lab-test");
    next();play(LAP_CODE);
  });
  function next(){
    test.phase++;
    const phase=PHASES[test.phase];
    if(!phase){finish();return;}
    renderer.setLook(NAMES.indexOf(phase[0]));show();renderer.gpu.reset();
    test.left=phase[1]*scale*1000;test.settle=SETTLE*1000*Math.min(1,scale);
    test.row={name:phase[0],frames:[],minutes:[[]],driven:0,low:9,sharp:0,gpu:null};
  }
  function close(){
    test=null;lock?.release?.().catch(()=>{});lock=null;
    $("lab-live").hidden=true;document.documentElement.classList.remove("lab-test");
  }
  function finish(){
    const {rows,lost}=test,c=rows.find(row=>row.name==="C"),all=summary(c.frames),minutes=c.minutes.map(summary).filter(Boolean);
    const line=row=>{const r=summary(row.frames);if(!r)return `${row.name}: ei kuvia`;return `${row.name} ${fi(row.driven/60000)} min: ${fi(r.fps,0)} FPS, p95 ${fi(r.p95)} ms, hitaita ${fi(r.slow*100)} %, terävyys ${fi(row.sharp/row.frames.length,2)} (alin ${fi(row.low,2)})${row.gpu?`, GPU ${fi(row.gpu)} ms`:""}`;};
    const good=Boolean(all)&&all.p95<=16.7&&all.fps>=59;
    const text=["GOPs Rally Rainy Hollow A/B/C",...rows.map(line),`C minuutit p95: ${minutes.map(m=>fi(m.p95)).join(" / ")} ms`,
      `Näyttö ${innerWidth}×${innerHeight} @${fi(devicePixelRatio,2)}${lost?`, keskeytyksiä ${lost}`:""}`].join("\n");
    $("lab-verdict").textContent=good?"C täyttää tavoitteen: 60 FPS ja p95 enintään 16,7 ms.":"C ei täytä tavoitetta (60 FPS ja p95 enintään 16,7 ms).";
    $("lab-text").textContent=text;$("lab-result").hidden=false;
    close();stop();show();
  }
  $("lab-copy").addEventListener("click",async()=>{
    let done="KOPIOITU";
    try{await navigator.clipboard.writeText($("lab-text").textContent);}catch{done="KOPIOINTI ESTETTY";}
    $("lab-copy").textContent=done;setTimeout(()=>{$("lab-copy").textContent="KOPIOI TULOS";},2000);
  });
  document.addEventListener("visibilitychange",()=>{if(test){if(document.hidden)test.lost++;else{awake();test.settle=SETTLE*1000;}}});
  show();
  return {
    get measuring(){return Boolean(test);},
    again(){play(LAP_CODE);},
    cancel(){if(test)close();},
    frame(ms,quality){
      if(!test||ms<=0)return;
      if(test.settle>0){test.settle-=ms;return;}
      if(ms>1000)return;
      const {row}=test;
      row.frames.push(ms);row.driven+=ms;row.sharp+=quality;row.low=Math.min(row.low,quality);test.left-=ms;
      const minute=Math.floor(row.driven/60000);(row.minutes[minute]??=[]).push(ms);
      const total=Math.ceil((test.left+PHASES.slice(test.phase+1).reduce((sum,p)=>sum+p[1]*scale*1000,0))/1000);
      const text=`Mittaus: ${row.name} · jäljellä ${Math.floor(total/60)}:${String(total%60).padStart(2,"0")}${lock?"":" · pidä näyttö päällä"}`;
      if($("lab-live").textContent!==text)$("lab-live").textContent=text;
      if(test.left<=0){row.gpu=renderer.gpu.mean();test.rows.push(row);next();}
    }
  };
}

// GPU time of a whole frame, where the browser tells it. One frame in eight.
export function createGpuClock(gl){
  const ext=gl.getExtension("EXT_disjoint_timer_query_webgl2");
  let query=null,open=false,tick=0,sum=0,count=0,stale=false;
  return {
    begin(){
      if(!ext)return;
      if(query&&!open&&gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE)){
        if(!gl.getParameter(ext.GPU_DISJOINT_EXT)&&!stale){sum+=gl.getQueryParameter(query,gl.QUERY_RESULT)/1e6;count++;}
        gl.deleteQuery(query);query=null;stale=false;
      }
      if(!query&&++tick%8===0){query=gl.createQuery();gl.beginQuery(ext.TIME_ELAPSED_EXT,query);open=true;}
    },
    end(){if(open){gl.endQuery(ext.TIME_ELAPSED_EXT);open=false;}},
    reset(){sum=count=0;stale=Boolean(query);},
    mean(){return count?sum/count:null;}
  };
}
