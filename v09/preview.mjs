import {createSound} from "./sound.mjs";
import { DT } from "./contact.mjs";
import { createDrive } from "./drive.mjs";
import { SPEED_SCALE } from "./handling.mjs";
import { createRenderer } from "./renderer.mjs";

import {TRACKS,trackById,unpack} from "./tracks.mjs";
import {createCourse} from "./course.mjs";
import {createRace,recoverRace,stepRace,bestLap,tapeUntil,readBest,saveBest,readBoard,boardRank,
  addToBoard,boardId,cleanName,BOARD_SIZE,RECOVERY_SECONDS,FLOAT_SECONDS} from "./race.mjs";
import {encodeReplay,decodeReplay,createPlayer} from "./replay.mjs";
import {createGhost,createTrace,lapFromReplay} from "./ghost.mjs";
import {writeNotes,notesAhead} from "./notes.mjs";
import {MEDALS,TARGETS,medalFor} from "./medals.mjs";
import {CARS,carById} from "./cars.mjs";
import {ENGINES} from "./engine.mjs";
import {createMeter} from "./meter.mjs";

const $=id=>document.getElementById(id);
const store={getItem:key=>localStorage.getItem(key),setItem:(key,v)=>localStorage.setItem(key,v)};
const read=key=>{ try { return localStorage.getItem(key); } catch { return null; } };
const write=(key,value)=>{ try { localStorage.setItem(key,value); } catch { /* No storage. */ } };
const WAY_KEY="gops.rally09.reverse", NICK_KEY="gops.rally09.nick", CAR_KEY="gops.rally09.car", ENGINE_KEY="gops.rally09.engine";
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
  const course=trackById(params.get("track"));
  let reverse=(params.get("way")??read(WAY_KEY))==="reverse";
  const meter=createMeter();
  let built,surface;
  function build(){
    const from=performance.now();
    built=createCourse(course.id,reverse);({surface}=built);
    const drawn=performance.now();
    renderer.load(built);
    Object.assign(meter.load,{course:drawn-from,picture:performance.now()-drawn});
  }
  meter.load.unpack=unpack.ms;
  build();
  $("loading").hidden=true;
  const telemetry=$("telemetry");
  const debug=params.get("debug")==="1", qa=params.get("qa")==="1";
  telemetry.hidden=!debug;
  const board=()=>boardId(course.id,reverse);
  let best=readBest(store,board());
  let car=carById(params.get("car")??read(CAR_KEY));
  let opening=false;
  let race=createRace(surface,best,car.id), drive=race.drive;
  const entry=$("entry"), nick=$("nick");
  let pending=null, highlight=-1, watching=null, speed=1, endTimer=0, screen=0;
  nick.value=cleanName(read(NICK_KEY));
  nick.addEventListener("input",()=>{const v=cleanName(nick.value);if(v!==nick.value)nick.value=v;});
  function showRecords(){
    highlight=-1;best=readBest(store,board());race.best=best;showMedals();
    renderBoard();lastHud=-Infinity;
    notes=writeNotes(surface);spoken=null;callGhost();
  }
  // --- Options: each button steps through its choices ---------------------------
  const GHOSTS=[["best","MY BEST"],["off","OFF"]], READERS=[["notes","NOTES"],["voice","VOICE"],["off","OFF"]];
  function option(id,key,choices,changed){
    const button=$(id);
    let at=Math.max(0,choices.findIndex(([value])=>value===read(key)));
    const show=()=>{button.lastElementChild.textContent=choices[at][1];};
    button.addEventListener("click",()=>{at=(at+1)%choices.length;write(key,choices[at][0]);show();changed();});
    show();
    return {get value(){return choices[at][0];},note(text){button.lastElementChild.textContent=text??choices[at][1];}};
  }
  const ghostOption=option("ghost","gops.rally09.ghost",GHOSTS,()=>callGhost()), reader=option("codriver","gops.rally09.codriver",READERS,()=>{});
  const daytime=option("daytime","gops.rally09.time",[["day","DAY"],["night","NIGHT"]],()=>renderer.setNight(daytime.value==="night"));
  renderer.setNight((params.get("time")??daytime.value)==="night");
  // --- The car and the medals ---------------------------------------------------------
  function takeCar(next){
    car=next;renderer.setCar(car.id);
    $("car").lastElementChild.textContent=car.name;
  }
  takeCar(car);
  $("car").addEventListener("click",()=>{
    if(running||opening)return;
    takeCar(CARS[(CARS.indexOf(car)+1)%CARS.length]);write(CAR_KEY,car.id);
    // The menu shows the car standing at the start; a finished run stays as it is.
    if(!race.finished){race=createRace(surface,best,car.id);drive=race.drive;renderer.advance(drive.state,drive.body,0);}
    // The list makes room, so the car is in sight while choosing.
    $("board-wrap").classList.toggle("away",!race.finished);
    showSpecs();showEngine();
    $("control-hint").textContent=`${car.name} · ${car.type} · ${car.about}`;$("control-hint").hidden=false;
  });
  function showSpecs(on=true){
    const names=["SPEED","CORNERS","SLIPPERY"];
    $("specs").hidden=!on;$("medals").hidden=on;
    $("specs").setAttribute("aria-label",names.map((name,i)=>`${name.toLowerCase()} ${car.bars[i]} of 5`).join(", "));
    $("specs").replaceChildren(...names.map((name,i)=>{
      const box=document.createElement("span"),bar=document.createElement("i");
      bar.style.setProperty("--full",car.bars[i]*20+"%");box.append(name,bar);return box;
    }));
  }
  const METAL=["#c98452","#c9d3e0","#ffc93c"];
  function showMedals(){
    const won=medalFor(course.id,best);
    $("medals").setAttribute("aria-label",`Medal times: ${MEDALS.map((name,i)=>`${name} ${clock(TARGETS[course.id][i])}${i<won?", won":""}`).join("; ")}`);
    $("medals").replaceChildren(...MEDALS.map((name,i)=>{
      const box=document.createElement("span"),dot=document.createElement("i");
      box.style.setProperty("--metal",METAL[i]);if(i<won)box.className="won";
      box.append(dot,clock(TARGETS[course.id][i]).slice(1));
      return box;
    }));
  }
  // The medal a finished session brought, if it is better than the one before.
  function reward(before){
    const won=medalFor(course.id,best);
    return won>before?` ${MEDALS[won-1][0].toUpperCase()+MEDALS[won-1].slice(1)} medal!`:"";
  }
  // --- What the drawing costs on this device -------------------------------------------
  function showMeter(){$("meter-text").textContent=meter.text();$("meter").hidden=running&&!paused;}
  $("meter-copy").addEventListener("click",async()=>{
    let done="COPIED";
    try { await navigator.clipboard.writeText(`GOPs Rally 0.9 Ouninpohja · ${meter.text()}`); } catch { done="BLOCKED"; }
    $("meter-copy").textContent=done;setTimeout(()=>{$("meter-copy").textContent="COPY";},2000);
  });
  // --- Old or new engine sound, for the cars that have a new one ----------
  const engineButtons=["engine","replay-engine"].map($);
  sound.engine=read(ENGINE_KEY)==="old"?"old":"new";
  function showEngine(){
    const fresh=sound.engine==="new";
    for(const button of engineButtons)button.hidden=!ENGINES[race.car];
    engineButtons[0].textContent=`Engine: ${sound.engine}`;engineButtons[1].textContent=sound.engine.toUpperCase();
    for(const button of engineButtons)button.setAttribute("aria-pressed",String(fresh));
  }
  for(const button of engineButtons)button.addEventListener("click",()=>{
    sound.engine=sound.engine==="new"?"old":"new";write(ENGINE_KEY,sound.engine);showEngine();
  });
  showEngine();
  // --- The ghost car --------------------------------------------------------------
  const ghost=createGhost(), trace=createTrace();
  let ghostCall=0, ghostCode="";
  // Finds the lap to race against and prepares it while the menu is open.
  async function callGhost(){
    const call=++ghostCall, wanted=ghostOption.value, list=board(), here=()=>call===ghostCall&&list===board();
    let code=null, name="";
    try {
      if(wanted==="best"){const own=readBoard(store,list).find(row=>row.code);code=own?.code;name="your best";}
      if(!here())return;
      if(!code){ghost.set(null);ghostCode="";ghostOption.note(wanted==="off"?null:"NONE YET");return;}
      if(code===ghostCode){ghost.rename(name);ghostOption.note();return;}
      ghost.set(null);ghostCode="";ghostOption.note("LOADING…");
      const lap=await lapFromReplay(surface,await decodeReplay(code),here);
      if(!here())return;
      if(!lap){ghostOption.note("NONE YET");return;}
      ghost.set(lap,name);ghostCode=code;ghostOption.note();
    } catch { if(here()){ghost.set(null);ghostCode="";ghostOption.note("NONE YET");} }
  }
  // A better lap than the ghost's becomes the ghost at once.
  function traceLap(){
    const lap=trace.follow(race);
    if(lap){
      if(!watching&&ghostOption.value==="best"&&(!ghost.ticks||lap.ticks<ghost.ticks)){ghost.set(lap,"your best");ghostCode="";ghostCall++;ghostOption.note();}
      ghost.restart();
    }
  }
  // --- The co-driver ------------------------------------------------------------------
  let notes=writeNotes(surface), spoken=null, shownNotes="";
  const nextNotes=[];
  const ARROWS={1:"M12 44V20a10 10 0 0 1 20 0V34M24 27l8 8 8-8",2:"M14 44V24a8 8 0 0 1 8-8H38M30 8l9 8-9 8",3:"M14 44V32L34 14M20 12H36V28",4:"M16 44V30L31 13M18 13H32V27",
    5:"M19 44V28L29 11M18 14l12-5 4 12",6:"M22 44V26L27 9M17 16L27 7l8 11",jump:"M6 38Q22 34 26 18M36 38H44M18 20l9-6 7 9",bridge:"M4 30Q24 10 44 30M4 38H44M14 24V38M34 24V38",
    tunnel:"M8 42V26a16 16 0 0 1 32 0V42M17 42V28a7 7 0 0 1 14 0V42",ground:"M4 18q7-8 13 0t13 0 13 0M4 32q7-8 13 0t13 0 13 0"};
  function card(note){
    const box=document.createElement("div"),svg=document.createElementNS("http://www.w3.org/2000/svg","svg"),path=document.createElementNS("http://www.w3.org/2000/svg","path"),
      head=document.createElement("b"),tail=document.createElement("small");
    box.className="note"+(note.turn&&note.grade<3?" tight":note.grade>4?" flat":"");
    svg.setAttribute("viewBox","0 0 48 48");path.setAttribute("d",ARROWS[note.icon??note.grade]);
    if(note.turn<0)path.setAttribute("transform","matrix(-1 0 0 1 48 0)");
    svg.append(path);box.append(svg);
    if(note.turn){head.textContent=note.grade;box.append(head);}
    if(note.word||note.more){tail.textContent=note.word??note.more;box.append(tail);}
    return box;
  }
  function readNotes(s){
    const {state}=drive;
    if(reader.value==="off"||s==null||!running||paused)nextNotes.length=0;
    else notesAhead(notes,s,Math.max(55,state.speed*3.4+18),nextNotes);
    const look=nextNotes.slice(0,2).map(note=>note.s).join();
    if(look!==shownNotes){shownNotes=look;$("notes").replaceChildren(...nextNotes.slice(0,2).map(card));}
    const next=nextNotes[0];
    if(next&&next!==spoken&&reader.value==="voice"&&sound.on&&countdown<=0&&state.speed>6){
      spoken=next;
      try {
        const words=new SpeechSynthesisUtterance(next.say);
        words.lang="en-GB";words.rate=1.35;words.volume=1;
        speechSynthesis.cancel();speechSynthesis.speak(words);
      } catch { /* No voice on this device. */ }
    }
  }
  // This device's own list. The game never talks to a server.
  function renderBoard(){
    const list=readBoard(store,board());
    $("board-title").textContent=`TOP ${BOARD_SIZE} · THIS DEVICE${reverse?" · REVERSE":""}`;
    $("board").replaceChildren(...Array.from({length:BOARD_SIZE},(_,i)=>{
      const li=document.createElement("li"), rank=document.createElement("b"), name=document.createElement("span"), time=document.createElement("time");
      const row=list[i];
      rank.textContent=String(i+1);
      name.textContent=row?row.name:"---";
      time.textContent=row?clock(row.time):"--:--.--";
      if(!row)li.className="empty";
      else if(i===highlight&&pending===null)li.className="mine";
      li.append(rank,name);
      if(row){
        const kind=document.createElement("small");
        kind.textContent=carById(row.car).name;li.append(kind);
      }
      li.append(time);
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
  // Saves the run waiting for a nickname. On page exit it saves at once
  // without a code, since packing the replay is asynchronous.
  function commitEntry(leaving=false){
    if(!pending)return;
    const run=pending;pending=null;entry.hidden=true;
    const shown=screen;
    const name=cleanName(nick.value).trim()||"???";
    write(NICK_KEY,name==="???"?"":name);
    if(leaving){addToBoard(store,run.board,name,run.time,Date.now(),null,run.car);return;}
    encodeReplay({...run,name,bestTicks:run.ticks}).catch(()=>null).then(code=>{
      const rank=addToBoard(store,run.board,name,run.time,Date.now(),code,run.car).rank;
      // A later run or another course may already be on screen: then only the list changes.
      if(shown===screen&&run.board===board())highlight=rank;
      renderBoard();
      if(code&&run.board===board()&&ghostOption.value==="best"&&!ghost.ticks)callGhost();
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
    race=watching.race;drive=race.drive;renderer.setCar(replay.car);renderer.tidy();renderer.advance(drive.state,drive.body,0);trace.reset();ghost.restart();
    running=true;paused=false;countdown=0;accumulator=0;lastLap=0;
    $("replay-label").textContent=`REPLAY · ${name} · ${carById(replay.car).name}`;
    $("replay-bar").hidden=false;showEngine();
    document.documentElement.classList.add("watching");
    logo.classList.add("hidden");clearInput();
  }
  function stopWatching(){
    if(!watching)return;
    watching=null;running=false;
    $("replay-bar").hidden=true;
    document.documentElement.classList.remove("watching");
    race=createRace(surface,best,car.id);drive=race.drive;renderer.setCar(car.id);
    showMenu();showEngine();
    logo.classList.remove("hidden");
  }
  for(const button of $("replay-bar").querySelectorAll("[data-speed]"))button.addEventListener("click",()=>{
    speed=Number(button.dataset.speed);
    for(const other of $("replay-bar").querySelectorAll("[data-speed]"))other.setAttribute("aria-pressed",String(other===button));
  });
  $("replay-stop").addEventListener("click",stopWatching);
  const length=()=>((surface.finish-surface.start)/1000).toFixed(1);
  function showMenu(){
    $("board-wrap").classList.remove("away");
    showSpecs(false);
    setPanel(course.name,`${course.about} · ${length()} km`,"START");
    title.replaceChildren(course.words[0],Object.assign(document.createElement("em"),{textContent:course.words[1]}));
  }
  // The other direction: rebuild the road and the land around it.
  const ways=["forward","reverse"].map($);
  ways.forEach((button,i)=>button.addEventListener("click",()=>openWay(i===1)));
  async function openWay(way){
    if(opening||running||way===reverse)return;
    opening=true;commitEntry();screen++;
    reverse=way;write(WAY_KEY,reverse?"reverse":"forward");
    markCourse();
    // The loading card needs two frames to be on screen before the build blocks.
    $("loading").hidden=false;
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    build();
    race=createRace(surface,null,car.id);drive=race.drive;
    renderer.advance(drive.state,drive.body,0);
    drawMap();showRecords();showMenu();
    $("loading").hidden=true;opening=false;
  }
  function markCourse(){
    ways.forEach((button,i)=>button.setAttribute("aria-pressed",String((i===1)===reverse)));
    const name=course.name.toUpperCase();
    $("brand-course").textContent=name+(reverse?" · REVERSE":"");$("map-name").textContent=name;
  }
  const title=$("panel-title"), copy=$("panel-copy"), restart=$("restart");
  let startMedal=0, lastLap=0, goUntil=0, lapNoticeUntil=0;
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
  let mapScale=1;
  function drawMap(){
    const {rows}=surface, xs=rows.map(row=>row.x), zs=rows.map(row=>row.z), pad=27;
    const minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs);
    $("track-map").setAttribute("viewBox",`${minX-pad} ${-maxZ-pad} ${maxX-minX+2*pad} ${maxZ-minZ+2*pad}`);
    // A long stage is drawn thicker, so that it stays readable at the same size.
    const thick=Math.max(1,(maxX-minX)/620);
    $("map-road-outline").setAttribute("stroke-width",28*thick);$("map-road").setAttribute("stroke-width",17*thick);
    mapScale=1.15*thick;
    const point=row=>`${row.x.toFixed(1)} ${(-row.z).toFixed(1)}`, picked=rows.filter((_,i)=>i%4===0||i===rows.length-1);
    $("map-road-outline").setAttribute("d","M"+picked.map(point).join(" L"));
    const road=document.createElementNS("http://www.w3.org/2000/svg","path");
    road.setAttribute("d",$("map-road-outline").getAttribute("d"));road.setAttribute("stroke","#cfa877");
    $("map-road").replaceChildren(road);
    const finish=surface.sampleRoad(surface.finish);
    $("map-finish").setAttribute("transform",`translate(${finish.x} ${-finish.z}) rotate(${finish.theta*180/Math.PI}) scale(${mapScale})`);
    $("map-length").textContent=length()+" KM";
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
    for(const id of ["directions","options","medals","credits"])$(id).hidden=showRestart;
    $("control-hint").hidden=showRestart||Boolean(race.finished);
    // Short landscape screens show the board only after a run.
    $("board-wrap").classList.toggle("on-menu",!race.finished);
    $("board-wrap").hidden=showRestart;
    showMeter();
    renderBoard();
  }
  function startRace(){
    if(opening)return;
    commitEntry();screen++;highlight=-1;
    race=createRace(surface,best,car.id);drive=race.drive;renderer.tidy();renderer.advance(drive.state,drive.body,0);trace.reset();ghost.restart();spoken=null;startMedal=medalFor(course.id,best);
    $("board-wrap").classList.remove("away");
    showSpecs(false);
    meter.run();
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
      setPanel("Time's up","The 15 minute run ended before the finish.","DRIVE AGAIN");
      startButton.focus({preventScroll:true});
      return;
    }
    const news=reward(startMedal);showMedals();
    const time=lap.seconds, rank=boardRank(readBoard(store,board()),time);
    pending={board:board(),course:course.id,reverse,car:race.car,time,ticks:lap.ticks,tape:tapeUntil(race.tape,lap.end)};
    highlight=rank;
    entry.hidden=false;
    $("entry-label").textContent=rank===0?"Your fastest yet! Nickname for the list":"Your nickname for the list";
    setPanel(time<=best?"New record!":"Finish",`Stage time ${clock(time)}.${news}`,"DRIVE AGAIN");
    logo.classList.remove("hidden");
    clearInput();
    startButton.focus({preventScroll:true});
  }
  restart.addEventListener("click",startRace);
  function togglePause(){
    if(!running||watching)return;
    paused=!paused;logo.classList.toggle("hidden",!paused);
    $("countdown").classList.remove("show");
    if(paused){
      setPanel("Paused","Resume from here or start the stage again.","RESUME",true);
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
        `translate(${state.x.toFixed(2)} ${(-state.z).toFixed(2)}) rotate(${(state.theta*180/Math.PI).toFixed(1)}) scale(${mapScale})`);
      lastMap=now;
    }
    if(now-lastHud<90)return;
    lastHud=now;
    const gap=running&&!watching&&!race.finished?ghost.gap(race.progress,race.lapTicks):null;
    $("gap").hidden=gap===null;
    if(gap!==null){
      const text=`${gap>0?"+":"−"}${Math.abs(gap*DT).toFixed(2)}`;
      if($("gap").textContent!==text)$("gap").textContent=text;
      $("gap").className=gap>0?"behind":"ahead";
    }
    readNotes(race.lastS);
    $("time").textContent=clock(race.finished?race.laps.at(-1):race.lapTicks*DT);
    $("best").textContent=clock(best);
    $("left-km").textContent=(Math.max(0,Math.min(surface.finish-surface.start,surface.finish-race.lastS))/1000).toFixed(1)+" KM";
    $("toast").classList.toggle("show",running&&!paused&&now<lapNoticeUntil);
    $("speed").textContent=String(Math.round(state.speed*3.6*SPEED_SCALE));
    const onRoad=state.material==="road"||state.bank>0;
    $("surface").textContent=state.wade>0?"WATER":onRoad?state.ground.toUpperCase():state.material.toUpperCase();
    $("surface").classList.toggle("offroad",!onRoad||state.wade>0);
    const flying=body.airborne && body.tyreGap>.08;
    $("flight").hidden=!flying||paused||!running;
    if(flying)$("flight").textContent="AIR  "+body.airTime.toFixed(2)+" s   /   "+body.tyreGap.toFixed(1)+" m";
    const message=state.afloat?`In the water · back on the road in ${Math.max(1,Math.ceil(FLOAT_SECONDS-state.afloat))}`:state.material==="grass"?"Off course · Recover":course.name;
    if($("message").textContent!==message)$("message").textContent=message;
    if(debug)telemetry.textContent=`Tyres ${body.contacts}/4 · body clearance ${body.bodyClearance?.toFixed(2)??"—"} m · vY ${body.vy.toFixed(2)} m/s · ${ms.toFixed(1)} ms`;
  }

  function advance(controls,now) {
    const {rescues}=race;
    stepRace(surface,race,controls,innerHeight>innerWidth);
    if(race.rescues!==rescues){
      drive=race.drive;
      $("toast").textContent=`Out of the water · +${RECOVERY_SECONDS}s`;
      lapNoticeUntil=now+2400;
    }
    renderer.advance(drive.state,drive.body,DT);
    if(race.best!==best){
      best=race.best;
      saveBest(store,best,board());
    }
    traceLap();
    if(race.finished&&race.laps.length)renderer.celebrate();
    if(race.finished)completeRace();
  }

  const around={cheer:0,rain:false,heli:null,car:car.id};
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
          $("toast").textContent=`Finish · ${clock(race.laps.at(-1))}`;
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
    if(running&&!paused&&!manualSimulation){renderer.sampleFrame(ms);if(countdown<=0)meter.add(ms,renderer.stats.quality);}
    around.car=race.car;around.cheer=renderer.alive.cheer;around.rain=built.theme.look.air==="rain";
    const {heli}=renderer.alive;
    around.heli=heli?Math.hypot(heli.x-drive.state.x,heli.z-drive.state.z):null;
    sound(drive.state,drive.body,running&&!paused&&countdown<=0,renderer.dust.slip,around,input.brake&&!watching);
    for(const name of renderer.wreck.events.splice(0).slice(0,3))sound.play(name);
    renderer.setGhost(running&&!watching&&countdown<=0?ghost.pose(race.lapTicks):null);
    const menu=!running&&!logo.classList.contains("hidden");
    document.documentElement.classList.toggle("menu",menu);
    renderer.render(drive.state,drive.body,menu?"hero":"chase");
    hud(now,ms);
    requestAnimationFrame(tick);
  }
  markCourse();showMedals();drawMap();$("board-wrap").classList.add("on-menu");showMenu();
  callGhost();
  requestAnimationFrame(()=>{meter.load.ready=performance.now();showMeter();});
  requestAnimationFrame(tick);

  if(qa)window.roadlabQA={
    reset(options){
      race=createRace(surface,best);drive=race.drive=createDrive(surface,{car:car.id,...options});lastLap=0;renderer.tidy();
      running=false;paused=false;countdown=0;
      logo.classList.add("hidden");clearInput();lastHud=lastMap=-Infinity;},
    hold(){manualSimulation=true;},
    openWay,meter,
    step(count,controls={}){
      for(let i=0;i<count;i++){
        const input=typeof controls==="function"?controls(surface,drive.state):controls;
        advance(input,performance.now());
      }
      lastHud=lastMap=-Infinity;
    },
    get surface(){return surface;},alive:renderer.alive,ghost,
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
