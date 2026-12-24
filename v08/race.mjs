import {DT} from "./contact.mjs";
import {createDrive,stepDrive} from "./drive.mjs";
import {carById} from "./cars.mjs";

// Up to five laps; the best one counts. Lap 1 is a standing start, the rest
// are flying laps. The driver may end the session after any completed lap.
export const RACE_LAPS=5;
export const RECOVERY_SECONDS=3;
// A car in the water floats this long before it is put back on the road.
export const FLOAT_SECONDS=2.5;
export const BOARD_SIZE=10;
export const NAME_LENGTH=12;
// Tape values: bits left=1, right=2, brake=4; RECOVER marks a recovery.
export const RECOVER=8;
// A session lasts at most 15 minutes of driving, then it ends by itself
// (timedOut), so every saved run fits a replay code (replay.mjs MAX_TICKS).
export const SESSION_TICKS=15*60*120;
// A lap counts when the car crosses the line having covered most of the
// course. There are no hidden gates: grass already costs time, and only a
// cut far off the terrain ribbon loses coverage.
export const COVERAGE=.8;
// Forward movement per 1/120 s step above this is a jump between ribbon
// parts, not driving, so it adds no coverage.
const MAX_STEP=4;
// Every course and direction has its own record and list.
export const boardId=(course,reverse)=>`${course}.${reverse?"reverse":"forward"}`;
const bestKey=id=>"gops.rally08.best.v2."+id;
const boardKey=id=>"gops.rally08.top10.v2."+id;

export function readBest(storage,id) {
  try {
    const value=Number(storage.getItem(bestKey(id)));
    return value>0&&Number.isFinite(value)?value:null;
  } catch { return null; }
}

export function saveBest(storage,seconds,id) {
  try { storage.setItem(bestKey(id),String(seconds)); } catch { /* Private mode or quota. */ }
}

export function cleanName(text) {
  return String(text??"").replace(/[^A-Za-z0-9ÅÄÖåäöÉéÜü _.-]/g,"").replace(/\s+/g," ")
    .trimStart().slice(0,NAME_LENGTH);
}

export function readBoard(storage,id) {
  try {
    const list=JSON.parse(storage.getItem(boardKey(id))??"[]");
    if(!Array.isArray(list))return [];
    return list.filter(row=>row&&Number.isFinite(row.time)&&row.time>0)
      .map(row=>({name:cleanName(row.name).trim()||"???",time:row.time,at:Number(row.at)||0,
        code:typeof row.code==="string"?row.code:null,car:carById(row.car).id}))
      .sort((a,b)=>a.time-b.time||a.at-b.at).slice(0,BOARD_SIZE);
  } catch { return []; }
}

// Index the time would take on the board, or -1 when it does not qualify.
export function boardRank(board,seconds) {
  const index=board.findIndex(row=>seconds<row.time);
  return index>=0?index:board.length<BOARD_SIZE?board.length:-1;
}

export function addToBoard(storage,id,name,seconds,at=Date.now(),code=null,car="kettu") {
  const board=readBoard(storage,id);
  if(code&&board.some(row=>row.code===code))return {board,rank:-1,duplicate:true};
  const rank=boardRank(board,seconds);
  if(rank<0)return {board,rank};
  board.splice(rank,0,{name:cleanName(name).trim()||"???",time:seconds,at,code,car});
  board.length=Math.min(board.length,BOARD_SIZE);
  try { storage.setItem(boardKey(id),JSON.stringify(board)); } catch { /* Kept for this session only. */ }
  return {board,rank};
}

export function createRace(surface,best=null,car="kettu") {
  const safeS=surface.finish+5;
  return {drive:createDrive(surface,{s:safeS,car}),car,safeS,safeProgress:0,lastS:safeS,progress:0,
    laps:[],lapCounts:[],lapEnds:[],lapTicks:0,best,finished:false,tape:[],tick:0,rescues:0};
}

function record(race,value) {
  const last=race.tape.at(-1);
  if(last&&last[0]===value&&value!==RECOVER)last[1]++;
  else race.tape.push([value,1]);
}

// Ends the session early. The best completed lap counts.
export function endRace(race) {
  if(race.laps.length>0)race.finished=true;
  return race.finished;
}

export function bestLap(race) {
  if(!race.lapCounts.length)return null;
  const ticks=Math.min(...race.lapCounts);
  const lap=race.lapCounts.indexOf(ticks);
  return {ticks,seconds:ticks*DT,lap:lap+1,end:race.lapEnds[lap]};
}

// The tape up to the end of the best lap: everything after it cannot change it.
export function tapeUntil(tape,ticks) {
  const out=[];
  let total=0;
  for(const [value,count] of tape){
    if(total>=ticks)break;
    if(value===RECOVER){out.push([value,1]);continue;}
    const take=Math.min(count,ticks-total);
    out.push([value,take]);total+=take;
  }
  return out;
}

export function recoverRace(surface,race) {
  if(!race.finished)record(race,RECOVER);
  putBack(surface,race);
}

function putBack(surface,race) {
  race.drive=createDrive(surface,{s:race.safeS,car:race.car});
  race.lastS=race.safeS;
  // Coverage rewinds with the car, so a recovered stretch cannot count twice.
  race.progress=race.safeProgress;
  race.lapTicks+=Math.round(RECOVERY_SECONDS/DT);
}

export function stepRace(surface,race,input,portrait=true) {
  if (race.finished) return;
  const {drive}=race;
  record(race,(input.left?1:0)|(input.right?2:0)|(input.brake?4:0));
  stepDrive(surface,drive,input,DT,portrait,false);
  race.lapTicks++;race.tick++;
  const {state}=drive;
  if(state.afloat>=FLOAT_SECONDS){
    // Follows from the driving alone, so the tape needs no mark for it.
    putBack(surface,race);race.rescues++;
    if(race.tick>=SESSION_TICKS){race.finished=true;race.timedOut=true;}
    return;
  }
  const at=surface.sample(state.x,state.z,drive.scratch,state.y);
  if(at?.s==null){
    if(race.tick>=SESSION_TICKS){race.finished=true;race.timedOut=true;}
    return;
  }
  const lap=surface.lap;
  let delta=at.s-race.lastS;
  if(delta>lap/2)delta-=lap;
  if(delta<-lap/2)delta+=lap;
  if(Math.abs(delta)<=MAX_STEP){
    race.progress+=delta;
    const before=(race.lastS-surface.finish+lap)%lap, after=(at.s-surface.finish+lap)%lap;
    if(delta>0&&after<before&&race.progress>=lap*COVERAGE&&race.tick<=SESSION_TICKS){
      const seconds=race.lapTicks*DT;
      race.lapCounts.push(race.lapTicks);
      race.lapEnds.push(race.tick);
      race.laps.push(seconds);
      race.best=Math.min(race.best??Infinity,seconds);
      race.lapTicks=0;race.progress=0;race.safeProgress=0;
      race.finished=race.laps.length>=RACE_LAPS;
    }
    if(delta>0&&state.material==="road"&&drive.body.contacts>=3){race.safeS=at.s;race.safeProgress=race.progress;}
  }
  race.lastS=at.s;
  if(race.tick>=SESSION_TICKS&&!race.finished){race.finished=true;race.timedOut=true;}
}
