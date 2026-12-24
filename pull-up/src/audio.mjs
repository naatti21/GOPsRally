// Wind, near-miss rushes and a slow score, all synthesised.
const CHORDS=[[38,45,50,53,57],[34,41,50,53,58],[41,48,53,57,60],[36,43,52,55,60]];
export function createAudio(){
  const AC=window.AudioContext||window.webkitAudioContext;let ctx,out,noise,wind,windF,edge,edgeF,edgeP,pad,padF,drum,on=false,next=0,beat=0;const hz=n=>440*Math.pow(2,(n-69)/12);
  function build(){
    ctx=new AC();out=ctx.createGain();out.gain.value=0;const lim=ctx.createDynamicsCompressor();lim.threshold.value=-15;lim.ratio.value=5;out.connect(lim).connect(ctx.destination);
    noise=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate);const d=noise.getChannelData(0);let p=0;for(let i=0;i<d.length;i++){const w=Math.random()*2-1;p=p*.86+w*.14;d[i]=w*.35+p*1.6;}
    const loop=(type,f,q)=>{const s=ctx.createBufferSource(),b=ctx.createBiquadFilter(),g=ctx.createGain(),c=ctx.createStereoPanner?.()||ctx.createGain();s.buffer=noise;s.loop=true;b.type=type;b.frequency.value=f;b.Q.value=q;g.gain.value=0;s.connect(b).connect(g).connect(c).connect(out);s.start(0,Math.random()*2);return [g,b,c];};
    [wind,windF]=loop("bandpass",420,.5);[edge,edgeF,edgeP]=loop("bandpass",1500,.8);
    pad=ctx.createGain();pad.gain.value=.5;padF=ctx.createBiquadFilter();padF.type="lowpass";padF.frequency.value=700;const dl=ctx.createDelay(1),fb=ctx.createGain();dl.delayTime.value=.42;fb.gain.value=.45;pad.connect(padF).connect(out);padF.connect(dl);dl.connect(fb).connect(dl);dl.connect(out);
    drum=ctx.createGain();drum.gain.value=.9;drum.connect(out);
  }
  function tone(type,f,t,len,vol,bus,att=.02,f1){const o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(f1)o.frequency.exponentialRampToValueAtTime(f1,t+len*.6);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+att);g.gain.setTargetAtTime(0,t+Math.max(att,len*.55),len*.18);o.connect(g).connect(bus);o.start(t);o.stop(t+len*1.7);}
  function hiss(t,f,len,vol,f1,type="bandpass"){const s=ctx.createBufferSource(),b=ctx.createBiquadFilter(),g=ctx.createGain();s.buffer=noise;b.type=type;b.frequency.setValueAtTime(f,t);if(f1)b.frequency.exponentialRampToValueAtTime(f1,t+len);g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(vol,t+len*.25);g.gain.exponentialRampToValueAtTime(.001,t+len);s.connect(b).connect(g).connect(out);s.start(t,Math.random()*2);s.stop(t+len+.05);}
  function music(heat){
    const st=60/104/2;while(next<ctx.currentTime+.2){const t=next,i=beat%16,bar=beat>>4,c=CHORDS[(bar>>1)%4];
      if(i===0&&bar%2===0){for(const n of c)for(const e of [-.06,.06])tone("sawtooth",hz(n+e),t,st*32,.045,pad,1.1);tone("sine",hz(c[0]-12),t,st*30,.20,pad,.4);}
      if(heat>0&&(i===0||i===6||i===10)){tone("sine",105,t,.34,.65*Math.min(1,heat*.5),drum,.004,38);hiss(t,300,.09,.3,120);}
      if(heat>2&&(i%4===2||i===15))tone("sine",190,t,.14,.3,drum,.003,85);
      if(heat>1&&i%2===0){const n=c[2+(i/2+bar)%3]+12;tone("triangle",hz(n),t,st*1.6,.09,pad,.005);}
      if(heat>4&&i%2===1)hiss(t,6500,.05,.12,null,"highpass");
      next+=st;beat++;}
  }
  return {
    get on(){return on;},
    async set(v){on=!!v&&!!AC;if(on)try{if(!ctx)build();await ctx.resume();next=Math.max(next,ctx.currentTime+.05);}catch{on=false;}if(ctx)out.gain.setTargetAtTime(on?.72:0,ctx.currentTime,.05);},
    hush(v){if(ctx)out.gain.setTargetAtTime(on&&!v?.72:0,ctx.currentTime,.08);},
    frame(s,play,heat){if(!on||!ctx||ctx.state!=="running")return;if(next<ctx.currentTime-.3)next=ctx.currentTime+.05;const fly=play&&s.mode==="fly";music(!fly?0:heat??(s.hold>0?s.mult:0));
      const t=ctx.currentTime,q=Math.max(0,1-s.clear/14),v=s.v/70,set=(p,x,k=.07)=>p.setTargetAtTime(x,t,k);set(wind.gain,(fly?.16+.42*v*v+s.boost*.22:.08));set(windF.frequency,220+v*620+Math.abs(s.bank)*160);set(edge.gain,fly?q*q*.75*v:0,.04);set(edgeF.frequency,700+q*2100*v);if(edgeP.pan)set(edgeP.pan,s.side*.75);set(padF.frequency,520+s.mult*230,.4);},
    event(e){if(!on||!ctx)return;const t=ctx.currentTime;
      switch(e.type){case "close":hiss(t,2600,.42,.8,420);break;case "under":hiss(t,900,.7,.9,200);tone("triangle",hz(74),t,.5,.2,pad);break;case "tower":hiss(t,1500,.4,.5,300);break;case "mult":tone("triangle",hz(62+e.mult*2),t,.25,.14,pad,.005);break;
        case "bank":[62,69,74].forEach((n,i)=>tone("triangle",hz(n+12),t+i*.07,.5,.13,pad,.005));break;case "crash":tone("sine",120,t,.6,.7,out,.003,28);hiss(t,700,.7,.7,110,"lowpass");break;case "ring":if(e.hit){const n=[0,2,4,7,9,12,14,16][Math.min(7,e.streak-1)];tone("triangle",hz(69+n),t,.32,.24,out,.004);tone("sine",hz(81+n),t+.05,.4,.11,pad,.004);hiss(t,1900,.22,.25,5200);}else{tone("sawtooth",150,t,.28,.13,out,.01,92);}break;
        case "star":[69,73,76,81,85].forEach((n,i)=>tone("triangle",hz(n),t+i*.065,.5,.17,pad,.004));break;case "lap":[57,64,69,76].forEach((n,i)=>tone("triangle",hz(n),t+i*.09,.7,.18,pad,.01));break;
        case "beat":tone("sine",62,t,.16,.55,out,.004,40);tone("sine",58,t+.17,.18,.4,out,.004,36);break;case "medal":[62,66,69,74,78].forEach((n,i)=>tone("triangle",hz(n+5),t+i*.1,1,.16,pad,.01));break;
        case "thud":tone("sine",95,t,.22,.45,out,.003,34);hiss(t,900,.25,.3,200);break;case "scrape":hiss(t,3200,.3,.55,1500);break;
        case "canopy":hiss(t,300,.9,1.1,1400);tone("sine",80,t+.35,.3,.7,out,.01,45);break;case "section":tone("sine",hz(38),t,1.6,.5,pad,.05);break;case "jump":hiss(t,300,1.2,.6,1100);break;}},
  };
}
