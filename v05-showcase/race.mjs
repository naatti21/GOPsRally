import {DT} from "./contact.mjs";
import {createDrive,stepDrive} from "./drive.mjs";

export const RACE_LAPS=1;
export const RECOVERY_SECONDS=3;
export const BOARD_SIZE=10;
// A lap counts when the car crosses the line having covered most of the
// course. There are no hidden gates: grass already costs time, and only a
// cut far off the terrain ribbon loses coverage.
export const COVERAGE=.8;
// Forward movement per 1/120 s step above this is a jump between ribbon
// parts, not driving, so it adds no coverage.
const MAX_STEP=4;
// v2 is the one-lap course with the chicane, hairpin and second kicker.
// Times from the v1 three-lap course are not comparable and stay unread.
const bestKey=classic=>"gops.showcase.ridge.v2."+(classic?"turnpp":"contact");
const boardKey=classic=>"gops.showcase.ridge.top10.v2."+(classic?"turnpp":"contact");

export function readBest(storage,classic=false) {
  try {
    const value=Number(storage.getItem(bestKey(classic)));
    return value>0&&Number.isFinite(value)?value:null;
  } catch { return null; }
}

export function saveBest(storage,seconds,classic=false) {
  try { storage.setItem(bestKey(classic),String(seconds)); } catch { /* Private mode or quota. */ }
}

export function cleanInitials(text) {
  return String(text??"").toUpperCase().replace(/[^A-Z0-9ÅÄÖ]/g,"").slice(0,3);
}

export function readBoard(storage,classic=false) {
  try {
    const list=JSON.parse(storage.getItem(boardKey(classic))??"[]");
    if(!Array.isArray(list))return [];
    return list.filter(row=>row&&Number.isFinite(row.time)&&row.time>0)
      .map(row=>({name:cleanInitials(row.name)||"???",time:row.time,at:Number(row.at)||0}))
      .sort((a,b)=>a.time-b.time||a.at-b.at).slice(0,BOARD_SIZE);
  } catch { return []; }
}

// Index the time would take on the board, or -1 when it does not qualify.
export function boardRank(board,seconds) {
  const index=board.findIndex(row=>seconds<row.time);
  return index>=0?index:board.length<BOARD_SIZE?board.length:-1;
}

export function addToBoard(storage,classic,name,seconds,at=Date.now()) {
  const board=readBoard(storage,classic);
  const rank=boardRank(board,seconds);
  if(rank<0)return {board,rank};
  board.splice(rank,0,{name:cleanInitials(name)||"???",time:seconds,at});
  board.length=Math.min(board.length,BOARD_SIZE);
  try { storage.setItem(boardKey(classic),JSON.stringify(board)); } catch { /* Kept for this session only. */ }
  return {board,rank};
}

export function createRace(surface,best=null,classic=false) {
  const safeS=surface.finish+5;
  return {classic,drive:createDrive(surface,{s:safeS}),safeS,safeProgress:0,lastS:safeS,progress:0,
    laps:[],lapTicks:0,best,finished:false};
}

export function recoverRace(surface,race) {
  race.drive=createDrive(surface,{s:race.safeS});
  race.lastS=race.safeS;
  // Coverage rewinds with the car, so a recovered stretch cannot count twice.
  race.progress=race.safeProgress;
  race.lapTicks+=Math.round(RECOVERY_SECONDS/DT);
}

export function stepRace(surface,race,input,portrait=true) {
  if (race.finished) return;
  const {drive}=race;
  stepDrive(surface,drive,input,DT,portrait,false,race.classic);
  race.lapTicks++;
  const {state}=drive;
  const at=surface.sample(state.x,state.z,drive.scratch);
  if(at?.s==null)return;
  const lap=surface.lap;
  let delta=at.s-race.lastS;
  if(delta>lap/2)delta-=lap;
  if(delta<-lap/2)delta+=lap;
  if(Math.abs(delta)<=MAX_STEP){
    race.progress+=delta;
    const before=(race.lastS-surface.finish+lap)%lap, after=(at.s-surface.finish+lap)%lap;
    if(delta>0&&after<before&&race.progress>=lap*COVERAGE){
      const seconds=race.lapTicks*DT;
      race.laps.push(seconds);
      race.best=Math.min(race.best??Infinity,seconds);
      race.lapTicks=0;race.progress=0;race.safeProgress=0;
      race.finished=race.laps.length>=RACE_LAPS;
    }
    if(delta>0&&state.material==="road"&&drive.body.contacts>=3){race.safeS=at.s;race.safeProgress=race.progress;}
  }
  race.lastS=at.s;
}
