// The Top lists everyone shares, one for each course and direction. The server re-drives each run before listing
// it (server/leaderboard). Without a connection the game keeps working with
// this phone's own list, and unsent runs wait here for the next visit.
const LIVE="https://gops-rally-board.teemu-natunen84.workers.dev";
const local=/^(localhost|127\.0\.0\.1)$/.test(location.hostname);
// Local copies never write to the live list by accident.
// These courses are not on the server yet: until they are, every copy keeps its own list.
export const OPEN=false;
const API=local?new URLSearchParams(location.search).get("board"):OPEN?LIVE:null;
const FRESH=30000, TIMEOUT=12000, OUTBOX="gops.rally10.outbox";
export const TOP=10;
export const sameName=(a,b)=>a.normalize("NFC").toLowerCase()===b.normalize("NFC").toLowerCase();

async function ask(path,options){
  if(!API)throw Error("offline");
  const response=await fetch(API+path,{...options,signal:AbortSignal.timeout(TIMEOUT)});
  const answer=await response.json();
  if(!response.ok)throw Object.assign(Error(answer.error??"Server error"),
    // The server looked at the run and said no: sending it again is pointless.
    {refused:response.status===422||response.status===413});
  return answer;
}

const boards=new Map();
// "list" is a boardId from race.mjs, such as salmon.reverse.
export function sharedBoard(list){return boards.get(list)?.board??null;}
export async function loadBoard(list,force=false){
  const known=boards.get(list);
  if(!force&&known&&Date.now()-known.at<FRESH)return known.board;
  // An unreachable list is not shown from memory: it would hide this device's newer runs.
  const board=await ask("/board?mode="+list).catch(error=>{boards.delete(list);throw error;});
  boards.set(list,{board,at:Date.now()});
  return board;
}
export const loadRun=id=>ask("/run/"+id);

function readOutbox(){
  try { const list=JSON.parse(localStorage.getItem(OUTBOX)??"[]");return Array.isArray(list)?list.filter(run=>typeof run?.code==="string"):[]; }
  catch { return []; }
}
function writeOutbox(list){
  try { localStorage.setItem(OUTBOX,JSON.stringify(list)); } catch { /* No storage: sent now or never. */ }
}
const without=(list,run)=>list.filter(row=>!(row.board===run.board&&sameName(row.name,run.name)));
// Keeps only the fastest waiting run for each driver, course and direction.
function keep(run){
  const list=readOutbox(), old=list.find(row=>row.board===run.board&&sameName(row.name,run.name));
  if(!old||run.ticks<old.ticks)writeOutbox([...without(list,run),run]);
}
const drop=code=>writeOutbox(readOutbox().filter(row=>row.code!==code));

export async function sendRun(run){
  keep(run);
  try {
    const answer=await ask("/v10/run",{method:"POST",body:run.code});
    drop(run.code);
    return answer;
  } catch (error) {
    if(error.refused)drop(run.code);
    else boards.clear();
    throw error;
  }
}
export async function sendWaiting(){
  let sent=0;
  for(const run of readOutbox()){
    try { await sendRun(run);sent++; }
    catch (error) { if(!error.refused)break; }
  }
  return sent;
}
