// Synthesised sound: water, tricks and a small surf band. No samples.
import {random} from "./sim.mjs";
export function createAudio(){
  const AC=window.AudioContext||window.webkitAudioContext;let ctx,master,water,waterLP,hiss,wind,band,noise,on=false,next=0,beat=0,playing=false,space=false,rnd=random(5);
  const strings=new Map();
  function pluck(midi,len=.5){ // plucked string, rendered once per note
    const key=midi;if(strings.has(key))return strings.get(key);
    const sr=ctx.sampleRate,n=Math.floor(sr*len),buf=ctx.createBuffer(1,n,sr),out=buf.getChannelData(0),per=Math.round(sr/(440*Math.pow(2,(midi-69)/12)));
    const line=new Float32Array(per);for(let i=0;i<per;i++)line[i]=rnd()*2-1;
    for(let i=0,j=0;i<n;i++){const k=(j+1)%per,v=line[j];line[j]=(line[j]*.55+line[k]*.45)*.996;out[i]=Math.tanh(v*1.6)*(1-i/n);j=k;}
    strings.set(key,buf);return buf;
  }
  function build(){
    ctx=new AC();master=ctx.createGain();master.gain.value=0;const lim=ctx.createDynamicsCompressor();master.connect(lim).connect(ctx.destination);
    noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);const d=noise.getChannelData(0);let b=0;for(let i=0;i<d.length;i++){const w=Math.random()*2-1;b=(b+.06*w)/1.02;d[i]=w*.35+b*2.2;}
    const loop=(type,f)=>{const s=ctx.createBufferSource(),q=ctx.createBiquadFilter(),g=ctx.createGain();s.buffer=noise;s.loop=true;q.type=type;q.frequency.value=f;g.gain.value=0;s.connect(q).connect(g).connect(master);s.start();return [g,q];};
    [water,waterLP]=loop("lowpass",900);[hiss]=loop("highpass",3800);[wind]=loop("bandpass",620);
    band=ctx.createGain();band.gain.value=.34;const echo=ctx.createDelay(.5),fb=ctx.createGain(),wet=ctx.createGain();echo.delayTime.value=.12;fb.gain.value=.35;wet.gain.value=.4;band.connect(master);band.connect(echo);echo.connect(fb).connect(echo);echo.connect(wet).connect(master);
  }
  function hit(t,f0,f1,len,vol,type="sine"){const o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(Math.max(1,f1),t+len);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+len);o.connect(g).connect(master);o.start(t);o.stop(t+len+.02);}
  function burst(t,freq,len,vol,type="bandpass",to){const s=ctx.createBufferSource(),q=ctx.createBiquadFilter(),g=ctx.createGain();s.buffer=noise;q.type=type;q.frequency.setValueAtTime(freq,t);if(to)q.frequency.exponentialRampToValueAtTime(to,t+len);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+len);s.connect(q).connect(g).connect(master);s.start(t,Math.random());s.stop(t+len+.02);}
  function string(t,midi,vol,rate=1){const s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=pluck(midi);s.playbackRate.value=rate;g.gain.value=vol;s.connect(g).connect(band);s.start(t);}
  // Two eight-bar phrases in A dorian, written for this game.
  const BASS=[45,45,45,45,50,50,45,45,52,50,45,45,43,43,45,52];
  const LEAD=[[69,0,72,74,76,0,74,72,69,0,67,69,0,0,64,67],[69,0,72,74,76,0,79,76,74,0,72,74,0,0,72,71],[74,74,78,78,81,81,78,78,74,0,76,74,72,0,69,0],[76,0,74,72,71,0,69,67,69,0,0,0,69,72,74,76]];
  function music(){
    const step=60/(space?132:158)/2;
    while(next<ctx.currentTime+.18){
      const i=beat%16,bar=Math.floor(beat/16)%16,t=next+(beat%2?step*.08:0),root=BASS[bar];
      if(i%2===0)string(t,root-(space?0:12)+(i%8===6?7:0),.62);
      if(i%4===0)hit(t,125,42,.16,.5);if(i%8===4||i===14&&bar%4===3)burst(t,1900,.13,.42);if(!space||i%2)burst(t,8200,.035,i%4===2?.14:.07,"highpass");
      const n=LEAD[bar%4][i];
      if(bar>=2||!playing)if(n){const m=n+(bar>=8?0:-0)+(space?-12:0);string(t,m,.36);if(!space)string(t+step/2,m,.22);}
      next+=step;beat++;
    }
  }
  return {
    available:!!AC,get on(){return on;},
    async set(v){on=v&&!!AC;if(on){try{if(!ctx)build();await ctx.resume();next=ctx.currentTime+.05;}catch{on=false;}}if(ctx)master.gain.setTargetAtTime(on?.8:0,ctx.currentTime,.03);},
    hush(v){if(ctx)master.gain.setTargetAtTime(on&&!v?.8:0,ctx.currentTime,.05);},
    spot(isSpace){space=isSpace;beat=0;},
    frame(s,active){
      if(!on||!ctx||ctx.state!=="running")return;playing=active;
      if(next<ctx.currentTime-.3)next=ctx.currentTime+.05;music();
      const t=ctx.currentTime,air=s.mode==="air",v=Math.min(1,s.V/18),set=(p,x)=>p.setTargetAtTime(x,t,.07);
      set(water.gain,(s.covered?.95:.42)*(air?.45:1)*(active?1:.5));set(waterLP.frequency,s.covered?420:air?500:1000);
      set(hiss.gain,active&&s.mode==="ride"?.05*v+.11*Math.min(1,Math.abs(s.w)/3)*v:0);set(wind.gain,air?.22+.35*s.wing:0);
      set(band.gain,s.covered?.13:.34);
    },
    event(e){
      if(!on||!ctx)return;const t=ctx.currentTime;
      switch(e.type){
        case "launch":burst(t,500,.35,.5,"bandpass",2600);break;
        case "land":burst(t,1500,.3,.55,"lowpass",300);hit(t,e.clean?150:95,45,.16,.45);break;
        case "snap":burst(t,2600,.3,.55,"bandpass",900);break;
        case "shell":string(t,72+[0,2,4,7,9,12,14][Math.min(6,e.n-1)],.75);break;
        case "wings":burst(t,900,.2,.6,"bandpass",300);break;case "flip":burst(t,700,.3,.3,"bandpass",1800);break;
        case "bank":[0,4,7,12].forEach((n,i)=>string(t+i*.055,69+n,.6));break;
        case "wipe":burst(t,1200,.9,1,"lowpass",140);hit(t,190,38,.5,.55,"triangle");break;case "smash":burst(t,2400,.16,.8);break;
        case "tubeOut":burst(t,300,.6,.7,"bandpass",3200);break;case "pier":hit(t,520,1040,.12,.2,"square");break;
        case "over":[69,76,81].forEach(m=>string(t,m,.8));burst(t,500,1,.3);break;
      }
    },
  };
}
