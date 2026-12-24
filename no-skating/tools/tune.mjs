// Plays every level with three riders of different reaction times over many seeds, keeps the seed
// that is fair and has all spray cans in reach, and prints the TUNED table for src/levels.mjs.
// node no-skating/tools/tune.mjs [first] [last]
import {createRun,createBot,createWorld,STEP} from "../src/sim.mjs";
import {LEVELS} from "../src/levels.mjs";
export function play(level,seed,lag,botSeed=1){
  const s=createRun(seed,undefined,level),bot=createBot(botSeed,lag);let least=99;
  while(!s.over&&s.t<200){s.step(STEP,bot(s));s.events.length=0;if(s.t>5)least=Math.min(least,s.gap);}
  return {won:s.won,t:s.t,score:s.score,least,cans:s.cans.filter(Boolean).length,reach:s.stat.planets,bails:s.stat.bails,s};
}
// Which cans lie on a free flight from the planet before them?
export function cansInReach(level,seed){
  const s=createRun(seed,undefined,level),P=s.world.planets;s.world.upTo(1e5);let got=0;
  for(const p of P)if(p.can){const q=P[p.i-1];let ways=0;
    for(let k=0;k<60;k++)for(const d of [1,-1])for(const v of [14,18,22,25]){const a=k/60*6.283,r=q.R+.3;s.from=q.i;s.near=q;s.mode="ride";s.x=q.x+Math.cos(a)*r;s.y=q.y+Math.sin(a)*r;s.vx=-Math.sin(a)*v*d;s.vy=Math.cos(a)*v*d;s.predict();
      for(let i=0;i<s.pathN;i++)if(Math.hypot(s.path[i].x-p.can.x,s.path[i].y-p.can.y)<2.6){ways++;break;}}
    if(ways>=6)got++;}
  return got;
}
if(process.argv[1]?.endsWith("tune.mjs")){
  const [a=0,b=24]=process.argv.slice(2).map(Number);
  LEVELS.slice(a,b).forEach((l,n)=>{
    let best=null,wins=0,tried=0;
    for(let k=1;k<=12;k++){
      const seed=(a+n+1)*100+k,cans=cansInReach(l,seed);if(cans<3)continue;
      const runs=[[0,1],[.06,2],[.12,3]].map(([lag,q])=>play(l,seed,lag,q)),won=runs.filter(r=>r.won);tried+=3;wins+=won.length;if(!won.length)continue;
      const score=won.map(r=>r.score).sort((x,y)=>x-y)[won.length>>1],rate=won.length*10-runs.reduce((q,r)=>q+r.bails,0);
      if(!best||rate>best.rate)best={rate,seed,score,wins:won.length,t:won.map(r=>r.t.toFixed(0)).join("/")};
    }
    const goal=Math.round(best.score*(.3+.15*(a+n)/23)/2500)*2500;
    console.log(`  "${l.id}":[${best.seed},${goal}], // ${wins}/${tried} runs won, picked ${best.wins}/3 in ${best.t} s`);
  });
}
