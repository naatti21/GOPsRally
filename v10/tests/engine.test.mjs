import test from "node:test";
import assert from "node:assert/strict";
import {ENGINES,createDrivetrain,drawPipe,drawPulses} from "../engine.mjs";

const run=(car,seconds,at)=>{
  const train=createDrivetrain(ENGINES[car]),rows=[];
  for(let i=0;i<seconds*60;i++){
    const {speed,air=false,slip=0,brake=false}=at(i/60);
    const {gear,rpm,load,shift,lift}=train.step(i?1/60:0,{speed},air,slip,brake);
    rows.push({gear,rpm,load,shift,lift});
  }
  return rows;
};
const pull=t=>({speed:Math.min(53,17*t-1.4*t*t)});

test("KETTU revs high through more gears than KARHU",()=>{
  const kettu=run("kettu",6,pull), karhu=run("karhu",6,pull), ups=rows=>rows.filter(row=>row.shift>0).length;
  assert(ups(kettu)>ups(karhu));
  assert(Math.max(...kettu.map(row=>row.rpm))>1.3*Math.max(...karhu.map(row=>row.rpm)));
  for(const [car,rows] of [["kettu",kettu],["karhu",karhu]])for(const {rpm,load} of rows){
    assert(rpm>=ENGINES[car].idle-1&&rpm<=ENGINES[car].redline*1.04+1);
    assert(load>=0&&load<=1);
  }
});
test("the load drops for a gear shift and comes back",()=>{
  for(const car of ["kettu","karhu"]){
    const rows=run(car,6,pull), at=rows.findIndex((row,i)=>i>30&&row.shift>0);
    assert(rows[at-1].load>.6);
    assert(Math.min(...rows.slice(at,at+12).map(row=>row.load))<.12);
    assert(Math.max(...rows.slice(at+12,at+25).map(row=>row.load))>.6);
    assert(rows[at+12].rpm<rows[at-1].rpm);
  }
});
test("the box does not hunt around a shift point, and jumps do not shift",()=>{
  for(const [car,{tops}] of Object.entries(ENGINES))for(const top of tops.slice(0,-1)){
    const rows=run(car,8,t=>({speed:top*.93+Math.sin(t*9)*top*.05}));
    assert(rows.slice(60).filter(row=>row.shift).length<=1,`${car} ${top}`);
    const flight=run(car,3,t=>({speed:top*(.85+.1*t),air:true}));
    assert(!flight.some(row=>row.shift));
  }
});
test("lifting off is heard once, also when a replay does not tell of the brake",()=>{
  const tapped=run("kettu",3,t=>({speed:30,brake:t>1&&Math.floor(t*20)%2===0}));
  assert.equal(tapped.filter(row=>row.lift).length,1);
  const silent=run("kettu",2,t=>({speed:t<1?35:35-16*(t-1)}));
  assert.equal(silent.filter(row=>row.lift).length,1);
  assert(silent.at(-1).load<.1);
});
test("the pulses loop without a step and the pipe dies out",()=>{
  for(const [car,spec] of Object.entries(ENGINES)){
    for(const wave of drawPulses(spec)){
      let step=0,mean=0;
      for(let i=1;i<wave.length;i++){step=Math.max(step,Math.abs(wave[i]-wave[i-1]));mean+=wave[i]/wave.length;}
      assert(wave.every(Number.isFinite)&&Math.abs(mean)<1e-3);
      assert(Math.abs(wave[0]-wave.at(-1))<=step,car);
    }
    for(const rate of [44100,48000]){
      const pipe=drawPipe(spec,rate);
      assert(pipe.every(Number.isFinite)&&Math.abs(pipe.at(-1))<1e-4);
    }
  }
});

test("SUSI's rear wheels run ahead of the car, and the limiter chatters in a slide",()=>{
  const launch=t=>({speed:Math.min(40,11*t)});
  const pulled=run("susi",.6,launch).at(-1),limit=run("susi",3,()=>({speed:61.5,slip:.8})).slice(60).map(row=>row.load);
  assert(pulled.rpm/ENGINES.susi.redline>11*.59/ENGINES.susi.tops[0]*1.08,`spins to ${pulled.rpm}`);
  assert(Math.max(...limit)-Math.min(...limit)>.12,"spark cuts in and out");
  const calm=run("susi",3,()=>({speed:50})).slice(60).map(row=>row.load);
  assert(Math.max(...calm)-Math.min(...calm)<.02,"and never otherwise");
});
