// After a deploy: the live service re-drives a real run without saving it.
import {drive,pack,drive08,pack08} from "./tests/drive.mjs";
const base=process.env.BOARD_URL??"https://gops-rally-board.teemu-natunen84.workers.dev";
const old=drive({laps:2}), sea=drive08({course:"salmon",reverse:true});
const checks=[["/run",old,await pack(old,"Smoke"),"turnpp"],["/v08/run",sea,await pack08(sea,"Smoke"),"salmon.reverse"]];
for(const [path,run,body,mode] of checks)for(let attempt=1;;attempt++){
  try {
    const board=await fetch(base+"/board?mode="+mode);
    if(!board.ok)throw Error("Board "+board.status);
    const response=await fetch(base+path+"?dry=1",{method:"POST",body});
    const answer=await response.text();
    if(!response.ok||JSON.parse(answer).ticks!==run.bestTicks)throw Error(`Check ${response.status}: ${answer.slice(0,200)}`);
    console.log("OK",mode,(await board.json()).drivers,"drivers; re-driven lap",run.bestTicks,"ticks");
    break;
  } catch (error) {
    if(attempt===5)throw error;
    console.log(error.message,"· retrying");
    await new Promise(resolve=>setTimeout(resolve,10000));
  }
}
