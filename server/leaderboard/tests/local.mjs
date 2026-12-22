// The real service on an in-memory SQLite database, for tests without Cloudflare.
import {createServer} from "node:http";
import {DatabaseSync} from "node:sqlite";
import worker,{Board} from "../worker.mjs";

export function createLocal(vars={}){
  const db=new DatabaseSync(":memory:");
  const sql={exec(query,...values){
    const rows=db.prepare(query).all(...values).map(row=>({...row}));
    return {toArray:()=>rows};
  }};
  const env={ALLOWED_ORIGIN:"https://game.test",...vars};
  const board=new Board({storage:{sql}},env);
  env.BOARD={idFromName:name=>name,get:()=>board};
  return {db,handle:request=>worker.fetch(request,env)};
}

export async function serveLocal(vars){
  const {db,handle}=createLocal(vars);
  const server=createServer(async(request,response)=>{
    const parts=[];
    for await(const part of request)parts.push(part);
    const answer=await handle(new Request("http://board.test"+request.url,
      {method:request.method,headers:request.headers,body:parts.length?Buffer.concat(parts):undefined}));
    response.writeHead(answer.status,Object.fromEntries(answer.headers));
    response.end(Buffer.from(await answer.arrayBuffer()));
  });
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  return {db,url:"http://127.0.0.1:"+server.address().port,close:()=>server.close()};
}
