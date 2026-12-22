// After a deploy: the live service re-drives a real run without saving it.
import {drive,pack} from "./tests/drive.mjs";
const base=process.env.BOARD_URL??"https://gops-rally-board.teemu-natunen84.workers.dev";
const run=drive({laps:2});
const body=await pack(run,"Smoke");
for(let attempt=1;;attempt++){
  try {
    const board=await fetch(base+"/board?mode=turnpp");
    if(!board.ok)throw Error("Board "+board.status);
    const response=await fetch(base+"/run?dry=1",{method:"POST",body});
    const answer=await response.text();
    if(!response.ok||JSON.parse(answer).ticks!==run.bestTicks)throw Error(`Check ${response.status}: ${answer.slice(0,200)}`);
    console.log("OK",(await board.json()).drivers,"drivers; re-driven lap",run.bestTicks,"ticks");
    break;
  } catch (error) {
    if(attempt===5)throw error;
    console.log(error.message,"· retrying");
    await new Promise(resolve=>setTimeout(resolve,10000));
  }
}
