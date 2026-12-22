// Shared Top list for Gravel Ridge. The game sends a replay code and nothing
// else: name, mode and lap time are read from it, and the whole run is
// re-driven here with the game's own simulation before it is listed.
import {createSurface} from "../../v07/surface.mjs";
import {circuit} from "../../v07/circuit.mjs";
import {bestLap,RACE_LAPS} from "../../v07/race.mjs";
import {decodeReplay,createPlayer} from "../../v07/replay.mjs";

// workerd accepts only handlers and classes as exports of this file.
const LIST_SIZE=20;
// Slower drivers beyond this are dropped, so the table cannot grow forever.
const MAX_DRIVERS=500;
// Browsers may differ in the last digit of sin or exp. The time measured
// here is the one that counts; the claim only has to be this close (ticks).
const TOLERANCE=3;
const MAX_BODY=300000;
const PER_CALLER=8, PER_ALL=60, WINDOW=60000;
const ALPHABET="23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const nameKey=name=>name.normalize("NFC").toLowerCase();

class Refused extends Error {
  constructor(status,message){super(message);this.status=status;}
}
function newId(){
  return Array.from(crypto.getRandomValues(new Uint8Array(6)),b=>ALPHABET[b%32]).join("");
}

let surface;
// Re-drives the run and returns the lap time measured here.
async function checkRun(code){
  let replay;
  try { replay=await decodeReplay(code); }
  catch (error) { throw new Refused(422,error.message); }
  if(replay.name==="???")throw new Refused(422,"A nickname is needed");
  return {replay,measure(){
    surface??=createSurface(circuit);
    const player=createPlayer(surface,replay);
    while(!player.done())player.step();
    const best=bestLap(player.race);
    if(!best||player.race.laps.length>RACE_LAPS||Math.abs(best.ticks-replay.bestTicks)>TOLERANCE)
      throw new Refused(422,"Lap time does not match the replay");
    return best.ticks;
  }};
}

// One object holds the whole list, so two runs can never be saved at once.
export class Board {
  constructor(ctx,env){
    this.env=env;
    this.sql=ctx.storage.sql;
    this.calls=new Map();this.windowStart=0;this.total=0;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS runs (
      id TEXT PRIMARY KEY, mode TEXT NOT NULL, name TEXT NOT NULL, name_key TEXT NOT NULL,
      ticks INTEGER NOT NULL, at INTEGER NOT NULL, code TEXT NOT NULL, UNIQUE(mode,name_key))`);
    this.sql.exec("CREATE INDEX IF NOT EXISTS by_time ON runs (mode,ticks,at)");
  }
  rows(query,...values){return this.sql.exec(query,...values).toArray();}

  // Counters live in memory only. Addresses are never stored.
  limit(caller){
    const now=Date.now();
    if(now-this.windowStart>WINDOW){this.windowStart=now;this.calls.clear();this.total=0;}
    const mine=(this.calls.get(caller)??0)+1;
    this.calls.set(caller,mine);
    if(mine>PER_CALLER||++this.total>PER_ALL)throw new Refused(429,"Too many runs, try again in a minute");
  }
  standing(row){
    const [{ahead}]=this.rows("SELECT COUNT(*) AS ahead FROM runs WHERE mode=? AND (ticks<? OR (ticks=? AND at<?))",
      row.mode,row.ticks,row.ticks,row.at);
    const [{drivers}]=this.rows("SELECT COUNT(*) AS drivers FROM runs WHERE mode=?",row.mode);
    return {rank:ahead+1,drivers};
  }
  list(mode){
    const [{drivers}]=this.rows("SELECT COUNT(*) AS drivers FROM runs WHERE mode=?",mode);
    return {mode,drivers,runs:this.rows("SELECT id,name,ticks,at FROM runs WHERE mode=? ORDER BY ticks,at LIMIT ?",mode,LIST_SIZE)};
  }
  run(id){
    const [row]=this.rows("SELECT id,mode,name,ticks,at,code FROM runs WHERE id=?",id);
    if(!row)throw new Refused(404,"This run is no longer on the list");
    return {...row,...this.standing(row)};
  }
  async add(code,caller,dry){
    this.limit(caller);
    const {replay,measure}=await checkRun(code);
    if(dry)return {ok:true,ticks:measure()};
    const mode=replay.classic?"turnpp":"contact", key=nameKey(replay.name);
    const find=()=>this.rows("SELECT id,mode,name,ticks,at FROM runs WHERE mode=? AND name_key=?",mode,key)[0];
    let row=find();
    // Only a claimed improvement is worth re-driving.
    if(row&&replay.bestTicks>=row.ticks)return {...row,...this.standing(row),improved:false};
    const ticks=measure();
    // A full list takes a new driver only in place of a slower one.
    const last=this.rows("SELECT ticks FROM runs WHERE mode=? ORDER BY ticks,at LIMIT 1 OFFSET ?",mode,MAX_DRIVERS-1)[0];
    if(!row&&last&&ticks>=last.ticks)return {mode,name:replay.name,ticks,improved:false,full:MAX_DRIVERS};
    if(row&&ticks>=row.ticks)return {...row,...this.standing(row),improved:false};
    const at=Date.now();
    // The id stays with the driver, so an old link opens their best run.
    if(row)this.sql.exec("UPDATE runs SET name=?,ticks=?,at=?,code=? WHERE id=?",replay.name,ticks,at,replay.code,row.id);
    else {
      let id=newId();
      while(this.rows("SELECT id FROM runs WHERE id=?",id).length)id=newId();
      this.sql.exec("INSERT INTO runs (id,mode,name,name_key,ticks,at,code) VALUES (?,?,?,?,?,?,?)",
        id,mode,replay.name,key,ticks,at,replay.code);
    }
    row=find();
    const standing=this.standing(row);
    this.sql.exec("DELETE FROM runs WHERE mode=? AND id NOT IN (SELECT id FROM runs WHERE mode=? ORDER BY ticks,at LIMIT ?)",
      mode,mode,MAX_DRIVERS);
    return {...row,...standing,improved:true};
  }
  remove(id,key){
    if(!this.env.ADMIN_KEY||key!==this.env.ADMIN_KEY)throw new Refused(403,"Not allowed");
    this.sql.exec("DELETE FROM runs WHERE id=?",id);
    return {ok:true};
  }

  async fetch(request){
    const url=new URL(request.url), id=/^\/run\/([2-9A-Z]{6})$/.exec(url.pathname)?.[1];
    try {
      if(request.method==="GET"&&url.pathname==="/board"){
        const mode=url.searchParams.get("mode");
        if(mode!=="turnpp"&&mode!=="contact")throw new Refused(400,"Unknown mode");
        return Response.json(this.list(mode));
      }
      if(request.method==="GET"&&id)return Response.json(this.run(id));
      if(request.method==="DELETE"&&id)return Response.json(this.remove(id,request.headers.get("x-admin-key")));
      if(request.method==="POST"&&url.pathname==="/run")
        return Response.json(await this.add(await request.text(),request.headers.get("cf-connecting-ip")??"",url.searchParams.has("dry")));
      throw new Refused(404,"Not found");
    } catch (error) {
      if(!(error instanceof Refused)){console.error(error);error=new Refused(500,"Server error");}
      return Response.json({error:error.message},{status:error.status});
    }
  }
}

export default {
  async fetch(request,env){
    const headers={"access-control-allow-origin":env.ALLOWED_ORIGIN,"vary":"origin","cache-control":"no-store"};
    if(request.method==="OPTIONS")return new Response(null,{status:204,headers:{...headers,
      "access-control-allow-methods":"GET, POST","access-control-max-age":"86400"}});
    if(Number(request.headers.get("content-length")??0)>MAX_BODY)
      return Response.json({error:"Replay is too long"},{status:413,headers});
    const answer=await env.BOARD.get(env.BOARD.idFromName("ridge.v2")).fetch(request);
    return new Response(answer.body,{status:answer.status,headers:{...headers,"content-type":"application/json"}});
  }
};
