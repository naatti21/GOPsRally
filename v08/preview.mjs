import {createSound} from "./sound.mjs";
import { createSurface } from "./surface.mjs";
import { DT } from "./contact.mjs";
import { createDrive } from "./drive.mjs";
import { SPEED_SCALE } from "./turnpp.mjs";
import { createRenderer } from "./renderer.mjs";

import {TRACKS,trackById,courseTrack} from "./tracks.mjs";
import {THEMES} from "./themes.mjs";
import {createRace,recoverRace,stepRace,endRace,bestLap,tapeUntil,readBest,saveBest,readBoard,boardRank,
  addToBoard,boardId,cleanName,RACE_LAPS,RECOVERY_SECONDS,BOARD_SIZE} from "./race.mjs";
import {encodeReplay,decodeReplay,createPlayer} from "./replay.mjs";
const $=id=>document.getElementById(id);
const store={getItem:key=>localStorage.getItem(key),setItem:(key,v)=>localStorage.setItem(key,v)};
const read=key=>{ try { return localStorage.getItem(key); } catch { return null; } };
const write=(key,value)=>{ try { localStorage.setItem(key,value); } catch { /* No storage. */ } };
const COURSE_KEY="gops.rally08.course", WAY_KEY="gops.rally08.reverse", NICK_KEY="gops.rally08.nick";
// Let the loading card paint before the landscape is built in one go.
await new Promise(resolve=>setTimeout(resolve,40));
const renderer=createRenderer($("scene3d"));
if (!renderer) { $("loading").remove(); $("webgl-error").hidden=false; $("overlay").hidden=true; }
else start(renderer);

function start(renderer) {
  const sound=createSound($("sound"));
  document.documentElement.classList.add("webgl-3d");
  // Phones may drop the graphics context in the background. Start clean when it returns.
  $("scene3d").addEventListener("webglcontextlost",event=>event.preventDefault());
  $("scene3d").addEventListener("webglcontextrestored",()=>location.reload());
  const params=new URLSearchParams(location.search);
  let course=trackById(params.get("track")??read(COURSE_KEY)), reverse=(params.get("way")??read(WAY_KEY))==="reverse";
  let surface=createSurface(courseTrack(course.id,reverse));
  renderer.load(surface,THEMES[course.id]);
  $("loading").hidden=true;
  const telemetry=$("telemetry");
  const debug=params.get("debug")==="1", qa=params.get("qa")==="1";
  telemetry.hidden=!debug;
  let classic=true;
  function setMode(next){
    classic=next;
    $("classic").setAttribute("aria-pressed",String(classic));
    $("contact").setAttribute("aria-pressed",String(!classic));
    $("instruction").textContent=classic?"Constant steering authority, even over the crest.":"Tyres regain grip gradually after landing.";
  }
  const board=()=>boardId(course.id,reverse,classic);
  let best=readBest(store,board());
  for(const id of ["classic","contact"])$(id).onclick=()=>{
    commitEntry();
    setMode(id==="classic");
    showRecords();
  };
  let race=createRace(surface,best,classic), drive=race.drive;
  const entry=$("entry"), nick=$("nick");
  let pending=null, highlight=-1, watching=null, speed=1, endTimer=0, screen=0;
  nick.value=cleanName(read(NICK_KEY));
  nick.addEventListener("input",()=>{const v=cleanName(nick.value);if(v!==nick.value)nick.value=v;});
  function showRecords(){
    highlight=-1;best=readBest(store,board());race.best=best;
    renderBoard();lastHud=-Infinity;
  }
  function renderBoard(){
    const list=readBoard(store,board());
    $("board-title").textContent=`TOP ${BOARD_SIZE} · ${classicName(classic)}${reverse?" · REVERSE":""}`;
    $("board-status").textContent=list.length?"This device only":"";
    $("board").replaceChildren(...Array.from({length:BOARD_SIZE},(_,i)=>{
      const li=document.createElement("li"), rank=document.createElement("b"), name=document.createElement("span"), time=document.createElement("time");
      const row=list[i];
      rank.textContent=String(i+1);
      name.textContent=row?row.name:"---";
      time.textContent=row?clock(row.time):"--:--.--";
      if(!row)li.className="empty";
      else if(i===highlight&&pending===null)li.className="mine";
      li.append(rank,name,time);
      if(row?.code){
        const play=document.createElement("button");
        play.type="button";play.textContent="▶";
        play.setAttribute("aria-label",`Watch ${row.name}'s replay`);
        play.addEventListener("click",()=>watchCode(row.code,row.name));
        li.append(play);
      }
      return li;
    }));
  }
  const classicName=value=>value?"TURN++":"CONTACT";
  // Saves the run waiting for a nickname. On page exit it saves at once
  // without a code, since packing the replay is asynchronous.
  function commitEntry(leaving=false){
    if(!pending)return;
    const run=pending;pending=null;entry.hidden=true;
    const shown=screen;
    const name=cleanName(nick.value).trim()||"???";
    write(NICK_KEY,name==="???"?"":name);
    if(leaving){addToBoard(store,run.board,name,run.time);return;}
    encodeReplay({...run,name,bestTicks:run.ticks}).catch(()=>null).then(code=>{
      const rank=addToBoard(store,run.board,name,run.time,Date.now(),code).rank;
      // A later run or another course may already be on screen: then only the list changes.
      if(shown===screen&&run.board===board())highlight=rank;
      renderBoard();
    });
  }
  window.addEventListener("pagehide",()=>commitEntry(true));
  entry.addEventListener("submit",event=>{
    event.preventDefault();
    commitEntry();
    nick.blur();startButton.focus({preventScroll:true});
  });
  async function watchCode(code,name){
    if(!code)return;
    let replay;
    try { replay=await decodeReplay(code); } catch { return; }
    if(replay.course!==course.id||replay.reverse!==reverse)return;
    commitEntry();clearTimeout(endTimer);
    watching=createPlayer(surface,replay);
    race=watching.race;drive=race.drive;renderer.advance(drive.state,drive.body,0);
    running=true;paused=false;countdown=0;accumulator=0;lastLap=0;
    $("replay-label").textContent="REPLAY · "+name+" · "+(replay.classic?"TURN++":"CONTACT");
    $("replay-bar").hidden=false;
    document.documentElement.classList.add("watching");
    logo.classList.add("hidden");clearInput();
  }
  function stopWatching(){
    if(!watching)return;
    watching=null;running=false;
    $("replay-bar").hidden=true;
    document.documentElement.classList.remove("watching");
    race=createRace(surface,best,classic);drive=race.drive;
    showMenu();
    logo.classList.remove("hidden");
  }
  for(const button of $("replay-bar").querySelectorAll("[data-speed]"))button.addEventListener("click",()=>{
    speed=Number(button.dataset.speed);
    for(const other of $("replay-bar").querySelectorAll("[data-speed]"))other.setAttribute("aria-pressed",String(other===button));
  });
  $("replay-stop").addEventListener("click",stopWatching);
  function showMenu(){
    setPanel(course.name,`${course.about} · ${(surface.lap/1000).toFixed(1)} km · best of up to ${RACE_LAPS} laps`,"START RACE");
    title.replaceChildren(course.words[0]+" ",Object.assign(document.createElement("em"),{textContent:course.words[1]}));
  }
  // Another course or direction: rebuild the road and the land around it.
  const ways=["forward","reverse"].map($);
  const chips=TRACKS.map(entry=>{
    const chip=document.createElement("button"), name=document.createElement("b"), kinds=document.createElement("small");
    chip.type="button";chip.id="course-"+entry.id;name.textContent=entry.name;kinds.textContent=entry.short;
    chip.append(name,kinds);
    chip.addEventListener("click",()=>openCourse(entry,reverse));
    return chip;
  });
  $("courses").append(...chips);
  ways.forEach((button,i)=>button.addEventListener("click",()=>openCourse(course,i===1)));
  let opening=false;
  async function openCourse(entry,way){
    if(opening||running||entry===course&&way===reverse)return;
    opening=true;commitEntry();screen++;
    course=entry;reverse=way;
    write(COURSE_KEY,course.id);write(WAY_KEY,reverse?"reverse":"forward");
    markCourse();
    // The loading card needs two frames to be on screen before the build blocks.
    $("loading").hidden=false;
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    surface=createSurface(courseTrack(course.id,reverse));
    renderer.load(surface,THEMES[course.id]);
    race=createRace(surface,null,classic);drive=race.drive;
    renderer.advance(drive.state,drive.body,0);
    drawMap();showRecords();showMenu();
    $("loading").hidden=true;opening=false;
  }
  function markCourse(){
    TRACKS.forEach((entry,i)=>chips[i].setAttribute("aria-pressed",String(entry===course)));
    ways.forEach((button,i)=>button.setAttribute("aria-pressed",String((i===1)===reverse)));
    const name=course.name.toUpperCase();
    $("brand-course").textContent=name+(reverse?" · REVERSE":"");$("map-name").textContent=name;
  }
  const title=$("panel-title"), copy=$("panel-copy"), restart=$("restart");
  let lastLap=0, goUntil=0, lapNoticeUntil=0;
  let manualSimulation=false;
  let running=false,paused=false,countdown=0,last=performance.now(),accumulator=0;
  let lastHud=-Infinity,lastMap=-Infinity;
  const keys=new Map([["ArrowLeft","left"],["KeyA","left"],["ArrowRight","right"],["KeyD","right"],
    ["Space","brake"],["ArrowDown","brake"],["KeyS","brake"]]);
  const held=new Set(), fingers=new Map();
  const buttons=["left","right","brake"].map($);
  const input={left:false,right:false,brake:false};
  const intervals=new Float64Array(1500);
  let frame=0, maxFrame=0;
  const logo=$("overlay"), startButton=$("start");
  const MAP_COLOURS={gravel:"#cfa877",asphalt:"#8f97a6",mud:"#8a5a34",snow:"#f1f5fb",ice:"#7cc4ea"};
  function drawMap(){
    const {rows}=surface, xs=rows.map(row=>row.x), zs=rows.map(row=>row.z), pad=27;
    const minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs);
    $("track-map").setAttribute("viewBox",`${minX-pad} ${-maxZ-pad} ${maxX-minX+2*pad} ${maxZ-minZ+2*pad}`);
    const point=row=>`${row.x.toFixed(1)} ${(-row.z).toFixed(1)}`, picked=rows.filter((_,i)=>i%4===0);
    $("map-road-outline").setAttribute("d","M"+picked.map(point).join(" L")+" Z");
    $("map-road-outline").setAttribute("stroke-width","28");
    // One line for each stretch of ground, joined end to end.
    const kindAt=surface.track.ground?.kindAt??(()=>"gravel"), lines=[];
    picked.forEach((row,i)=>{
      const kind=kindAt(row.s), next=picked[(i+1)%picked.length];
      if(lines.at(-1)?.kind!==kind)lines.push({kind,d:"M"+point(row)});
      lines.at(-1).d+=" L"+point(next);
    });
    $("map-road").replaceChildren(...lines.map(({kind,d})=>{
      const line=document.createElementNS("http://www.w3.org/2000/svg","path");
      line.setAttribute("d",d);line.setAttribute("stroke",MAP_COLOURS[kind]);
      return line;
    }));
    const finish=surface.sampleRoad(surface.finish);
    $("map-finish").setAttribute("transform",`translate(${finish.x} ${-finish.z}) rotate(${finish.theta*180/Math.PI}) scale(1.1)`);
    $("map-length").textContent=(surface.lap/1000).toFixed(1)+" KM";
    lastMap=-Infinity;
  }

  function syncInput() {
    for (const button of buttons) {
      const press=[...held].some(key=>keys.get(key)===button.id) || [...fingers.values()].includes(button.id);
      input[button.id]=press;
      button.classList.toggle("pressed",press);
    }
  }
  function clearInput(){held.clear();fingers.clear();syncInput();}
  for (const button of buttons) {
    button.addEventListener("pointerdown",event=>{
      event.preventDefault();
      if(!running||paused||event.button!==0)return;
      fingers.set(event.pointerId,button.id);
      button.setPointerCapture(event.pointerId);
      syncInput();
    });
    // Steering and braking keep independent pointer ownership. The brake
    // column releases steering, and a slide can countersteer without a new tap.
    button.addEventListener("pointermove",event=>{
      if(button.id==="brake"||!fingers.has(event.pointerId))return;
      // Brake sits between the steering buttons, so its column is the seam.
      const left=$("left").getBoundingClientRect(),right=$("right").getBoundingClientRect();
      const seam=$("brake").getBoundingClientRect();
      const x=event.clientX,y=event.clientY;
      const outside=y<left.top-28||y>left.bottom+28||x<left.left-12||x>right.right+12;
      const next=outside?"":x<seam.left?"left":x>seam.right?"right":"";
      if(next!==fingers.get(event.pointerId)){fingers.set(event.pointerId,next);syncInput();}
    });
    for(const name of ["pointerup","pointercancel","lostpointercapture"]) {
      button.addEventListener(name,event=>{fingers.delete(event.pointerId);syncInput();});
    }
  }
  window.addEventListener("keydown",event=>{
    if (event.target.closest?.("input,textarea")) return;
    if (watching&&event.code==="Escape") {stopWatching();return;}
    if (keys.has(event.code)) {event.preventDefault();held.add(event.code);syncInput();}
    else if (event.code==="Escape"&&!event.repeat) togglePause();
  });
  window.addEventListener("keyup",event=>{held.delete(event.code);syncInput();});
  window.addEventListener("blur",clearInput);
  window.addEventListener("pagehide",clearInput);
  $("controls").addEventListener("contextmenu",event=>event.preventDefault());
  document.addEventListener("visibilitychange",()=>{if(document.hidden&&running&&!paused)togglePause();});
  function setPanel(heading,detail,button,showRestart=false){
    title.textContent=heading;
    copy.textContent=detail;
    startButton.replaceChildren(button,Object.assign(document.createElement("span"),{textContent:"→"}));
    restart.hidden=!showRestart;
    $("end").hidden=!showRestart||!race.laps.length;
    for(const id of ["modes","courses","directions"])$(id).hidden=showRestart;
    $("instruction").hidden=showRestart||Boolean(race.finished);
    $("control-hint").hidden=$("instruction").hidden;
    // Short landscape screens show the board only after a run.
    $("board-wrap").classList.toggle("on-menu",!race.finished);
    $("board-wrap").hidden=showRestart;
    renderBoard();
  }
  function startRace(){
    if(opening)return;
    commitEntry();screen++;highlight=-1;
    race=createRace(surface,best,classic);drive=race.drive;renderer.advance(drive.state,drive.body,0);
    running=true;paused=false;countdown=3;accumulator=0;lastLap=0;goUntil=0;lapNoticeUntil=0;
    $("toast").classList.remove("show");
    $("pause").textContent="PAUSE";
    logo.classList.add("hidden");clearInput();
  }
  function completeRace(){
    running=false;paused=false;screen++;
    logo.classList.remove("hidden");clearInput();
    const lap=bestLap(race);
    if(!lap){
      pending=null;entry.hidden=true;highlight=-1;
      setPanel("Time's up","The 15 minute session ended before a lap was completed.","RACE AGAIN");
      startButton.focus({preventScroll:true});
      return;
    }
    const time=lap.seconds, rank=boardRank(readBoard(store,board()),time);
    pending={board:board(),course:course.id,reverse,time,ticks:lap.ticks,classic:race.classic,tape:tapeUntil(race.tape,lap.end)};
    highlight=rank;
    entry.hidden=false;
    $("entry-label").textContent=rank===0?"Your fastest yet! Nickname for the Top list":"Your nickname for the Top list";
    const laps=race.laps.length>1?" · "+race.laps.map(clock).join(" · "):"";
    setPanel(time<=best?"New record!":"Session complete",`Best lap ${clock(time)} (lap ${lap.lap} of ${race.laps.length})${laps}`,"RACE AGAIN");
    logo.classList.remove("hidden");
    clearInput();
    startButton.focus({preventScroll:true});
  }
  restart.addEventListener("click",startRace);
  $("end").addEventListener("click",()=>{if(endRace(race))completeRace();});
  function togglePause(){
    if(!running||watching)return;
    paused=!paused;logo.classList.toggle("hidden",!paused);
    $("countdown").classList.remove("show");
    if(paused){
      setPanel("Race paused",race.laps.length?"Resume, or end now and keep your best lap.":"Resume from here or restart from the grid.","RESUME RACE",true);
      startButton.focus({preventScroll:true});
    }
    clearInput();
  }
  $("pause").addEventListener("click",togglePause);
  startButton.addEventListener("click",()=>{
    if(!running)startRace();
    else if(paused)togglePause();
  });
  $("recover").addEventListener("click",()=>{
    if(!running||paused||countdown>0||watching)return;
    recoverRace(surface,race);drive=race.drive;renderer.advance(drive.state,drive.body,0);
    $("toast").textContent=`Recovered · +${RECOVERY_SECONDS}s`;
    lapNoticeUntil=performance.now()+2400;
    clearInput();
  });
  function clock(n) {
    if(n==null)return "—";
    const cs=Math.floor(n*100+1e-7);
    return [Math.floor(cs/6000),Math.floor(cs/100)%60,cs%100].map(n=>String(n).padStart(2,"0"))
      .join(":").replace(/:([^:]*)$/,".$1");
  }
  function hud(now,ms){
    const {state,body}=drive;
    if(now-lastMap>=100){
      $("map-car").setAttribute("transform",
        `translate(${state.x.toFixed(2)} ${(-state.z).toFixed(2)}) rotate(${(state.theta*180/Math.PI).toFixed(1)}) scale(1.15)`);
      lastMap=now;
    }
    if(now-lastHud<90)return;
    lastHud=now;
    $("time").textContent=clock(race.finished?race.laps.at(-1):race.lapTicks*DT);
    $("best").textContent=clock(best);
    $("lap").textContent=`${Math.min(race.laps.length+(race.finished?0:1),RACE_LAPS)}/${RACE_LAPS}`;
    $("toast").classList.toggle("show",running&&!paused&&now<lapNoticeUntil);
    $("speed").textContent=String(Math.round(state.speed*3.6*SPEED_SCALE));
    const onRoad=state.material==="road"||state.bank>0;
    $("surface").textContent=onRoad?state.ground.toUpperCase():state.material==="grass"&&THEMES[course.id].bank?"DEEP SNOW":state.material.toUpperCase();
    $("surface").classList.toggle("offroad",!onRoad);
    const flying=body.airborne && body.tyreGap>.08;
    $("flight").hidden=!flying||paused||!running;
    if(flying)$("flight").textContent="AIR  "+body.airTime.toFixed(2)+" s   /   "+body.tyreGap.toFixed(1)+" m";
    const message=state.material==="grass"?"Off course · Recover":classicName(classic);
    if($("message").textContent!==message)$("message").textContent=message;
    if(debug)telemetry.textContent=`Tyres ${body.contacts}/4 · body clearance ${body.bodyClearance?.toFixed(2)??"—"} m · vY ${body.vy.toFixed(2)} m/s · ${ms.toFixed(1)} ms`;
  }

  function advance(controls,now) {
    stepRace(surface,race,controls,innerHeight>innerWidth);
    renderer.advance(drive.state,drive.body,DT);
    if(race.best!==best){
      best=race.best;
      saveBest(store,best,board());
    }
    if(race.finished){completeRace();return;}
    if(race.laps.length!==lastLap){
      lastLap=race.laps.length;
      $("toast").textContent=`Lap ${lastLap} · ${clock(race.laps.at(-1))}`;
      lapNoticeUntil=now+2400;
    }
  }

  function tick(now){
    const ms=Math.max(0,now-last);last=now;
    if(frame>0){intervals[(frame-1)%intervals.length]=ms;maxFrame=Math.max(maxFrame,ms);}
    frame++;
    if(watching?.ending){
      // Hold the last frame briefly before returning to the menu.
    } else if(watching){
      accumulator+=Math.min(.1,ms/1000)*speed;
      while(watching&&accumulator>=DT){
        accumulator-=DT;
        if(!watching.step()||watching.done()){watching.ending=true;endTimer=setTimeout(stopWatching,1200);break;}
        drive=race.drive;
        renderer.advance(drive.state,drive.body,DT);
        if(race.laps.length!==lastLap){
          lastLap=race.laps.length;
          $("toast").textContent=`Lap ${lastLap} · ${clock(race.laps.at(-1))}`;
          lapNoticeUntil=now+2400;
        }
      }
    } else if(running&&!paused&&!manualSimulation){
      if(countdown>0){
        countdown-=Math.min(.1,ms/1000);
        if(countdown<=0)goUntil=now+600;
        $("countdown").textContent=countdown>0?String(Math.ceil(countdown)):"GO";
        $("countdown").classList.toggle("show",countdown>0||now<goUntil);
      }else{
        if(now>=goUntil)$("countdown").classList.remove("show");
        accumulator+=Math.min(.1,ms/1000);
        while(running&&accumulator>=DT){
          advance(input,now);
          accumulator-=DT;
        }
      }
    }
    if(running&&!paused&&!manualSimulation)renderer.sampleFrame(ms);
    sound(drive.state,drive.body,running&&!paused&&countdown<=0,renderer.dust.slip);
    const menu=!running&&!logo.classList.contains("hidden");
    document.documentElement.classList.toggle("menu",menu);
    renderer.render(drive.state,drive.body,menu?"hero":"chase");
    hud(now,ms);
    requestAnimationFrame(tick);
  }
  markCourse();drawMap();$("board-wrap").classList.add("on-menu");showMenu();
  requestAnimationFrame(tick);

  if(qa)window.roadlabQA={
    reset(options){
      race=createRace(surface,best,classic);drive=race.drive=createDrive(surface,options);lastLap=0;
      running=false;paused=false;countdown=0;
      logo.classList.add("hidden");clearInput();lastHud=lastMap=-Infinity;},
    hold(){manualSimulation=true;},
    openCourse:(id,way)=>openCourse(trackById(id),way),
    step(count,controls={}){
      for(let i=0;i<count;i++){
        const input=typeof controls==="function"?controls(surface,drive.state):controls;
        advance(input,performance.now());
      }
      lastHud=lastMap=-Infinity;
    },
    get surface(){return surface;},
    raceInfo(){return {laps:[...race.laps],progress:race.progress,finished:race.finished,lapTicks:race.lapTicks};},
    snapshot(){return {state:{...drive.state},body:structuredClone(drive.body),camera:{...drive.camera},mode:"fixed",debug};},
    clearTiming(){frame=0;maxFrame=0;},
    timing(){
      const data=Array.from(intervals.subarray(0,Math.min(intervals.length,frame-1))).sort((a,b)=>a-b);
      return {frames:data.length,p50:data[Math.floor(data.length*.5)],p95:data[Math.floor(data.length*.95)],
        max:maxFrame,...renderer.stats,viewport:[canvasWidth(),$("scene3d").height]};
    }
  };
  function canvasWidth(){return $("scene3d").width;}
}
