// Frame times while driving, kept for the last run and for the whole visit, so
// that a warm phone can be told from a cold one. Nothing is sent anywhere.
const ROOM=60000;
export function createMeter(){
  const frames=new Float32Array(ROOM), load={unpack:0,course:0,picture:0,ready:0};
  let count=0,run=0,driven=0,quality=0;
  function report(){
    const data=Array.from(frames.subarray(0,Math.min(count,ROOM))).sort((a,b)=>a-b),n=data.length;
    if(n<120)return null;
    const at=share=>data[Math.min(n-1,Math.floor(n*share))];
    // A long run keeps its latest frames only, so their own time counts, not the run's.
    return {frames:n,fps:n*1000/data.reduce((sum,ms)=>sum+ms,0),p50:at(.5),p95:at(.95),late:data.filter(ms=>ms>20).length/n,seconds:run/1000,minutes:driven/60000,quality};
  }
  return {load,report,
    // A new run starts its own row; the minutes driven go on.
    run(){count=0;run=0;},
    add(ms,ratio){
      if(ms<=0||ms>1000)return;
      frames[count++%ROOM]=ms;run+=ms;driven+=ms;quality=ratio;
    },
    text(){
      const r=report(),opened=`opened in ${(load.ready/1000).toFixed(1)} s`;
      return r?`Last run ${r.fps.toFixed(0)} FPS · p95 ${r.p95.toFixed(1)} ms · ${(r.late*100).toFixed(1)} % slow · sharpness ${r.quality.toFixed(2)} · driven ${r.minutes.toFixed(1)} min · ${opened}`
        :`Drive once to see frame times · ${opened}`;
    }
  };
}
