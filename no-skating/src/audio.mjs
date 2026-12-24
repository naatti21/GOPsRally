// Synthesised sound and six songs, one per district. No samples, no network.
// Chords are semitones above the root; lead steps index the scale, null rests.
const SONGS=[
  {bpm:176,root:40,scale:[0,3,5,7,10],chords:[0,0,5,3,0,0,7,5],drums:"punk",lead:[0,null,2,3,4,null,3,2,0,null,2,0,4,3,2,null]},
  {bpm:150,root:38,scale:[0,2,3,5,7,9,10],chords:[0,3,5,3,0,3,7,8],drums:"half",lead:[4,null,null,3,null,2,null,4,6,null,4,null,3,2,0,null]},
  {bpm:132,root:43,scale:[0,2,4,7,9],chords:[0,0,9,9,5,5,7,7],drums:"bounce",lead:[0,2,null,4,null,2,3,null,4,null,3,2,null,0,2,null]},
  {bpm:166,root:36,scale:[0,2,3,7,8],chords:[0,8,3,10,0,8,5,7],drums:"punk",lead:[4,null,4,null,3,null,2,null,4,3,2,null,0,null,1,null]},
  {bpm:144,root:41,scale:[0,2,4,6,7,9,11],chords:[0,2,0,2,5,7,2,0],drums:"bounce",lead:[0,null,3,4,null,6,4,null,3,null,2,3,null,0,null,1]},
  {bpm:188,root:39,scale:[0,1,4,5,7,8,10],chords:[0,0,1,0,5,4,1,0],drums:"punk",lead:[0,1,2,null,4,null,2,1,0,null,5,4,2,null,1,0]},
];
export function createAudio(){
  const AC=window.AudioContext||window.webkitAudioContext;let ctx,out,musicBus,drive,leadBus,roll,rollF,wind,rumble,noise,on=false,next=0,beat=0,song=SONGS[0],heat=0,duck=1;
  function build(){
    ctx=new AC();out=ctx.createGain();out.gain.value=0;const lim=ctx.createDynamicsCompressor();lim.threshold.value=-14;lim.ratio.value=5;out.connect(lim).connect(ctx.destination);
    noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
    musicBus=ctx.createGain();musicBus.gain.value=.5;musicBus.connect(out);
    // Guitar: chords go through one shared distortion and a small cabinet filter.
    drive=ctx.createGain();drive.gain.value=.9;const sh=ctx.createWaveShaper(),curve=new Float32Array(1025);for(let i=0;i<1025;i++){const x=i/512-1;curve[i]=Math.tanh(x*7)*.8;}sh.curve=curve;sh.oversample="2x";
    const cab=ctx.createBiquadFilter(),low=ctx.createBiquadFilter(),g=ctx.createGain();cab.type="lowpass";cab.frequency.value=3100;low.type="highpass";low.frequency.value=110;g.gain.value=.15;drive.connect(sh).connect(low).connect(cab).connect(g).connect(musicBus);
    leadBus=ctx.createGain();leadBus.gain.value=0;const echo=ctx.createDelay(.6),fb=ctx.createGain();echo.delayTime.value=.19;fb.gain.value=.34;leadBus.connect(musicBus);leadBus.connect(echo);echo.connect(fb).connect(echo);echo.connect(musicBus);
    const loop=(type,f,q)=>{const s=ctx.createBufferSource(),b=ctx.createBiquadFilter(),v=ctx.createGain();s.buffer=noise;s.loop=true;b.type=type;b.frequency.value=f;b.Q.value=q;v.gain.value=0;s.connect(b).connect(v).connect(out);s.start();return [v,b];};
    [roll,rollF]=loop("bandpass",500,1.4);[wind]=loop("bandpass",900,.6);[rumble]=loop("lowpass",95,1);
  }
  const hz=n=>440*Math.pow(2,(n-69)/12);
  function osc(type,f,t,len,vol,to,bus=out,f1){const o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(f1)o.frequency.exponentialRampToValueAtTime(f1,t+len);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.004);g.gain.setTargetAtTime(0,t+len*(to??.7),len*.14);o.connect(g).connect(bus);o.start(t);o.stop(t+len*1.6+.02);}
  function hiss(t,f,len,vol,type="bandpass",f1,bus=out){const s=ctx.createBufferSource(),q=ctx.createBiquadFilter(),g=ctx.createGain();s.buffer=noise;q.type=type;q.frequency.setValueAtTime(f,t);if(f1)q.frequency.exponentialRampToValueAtTime(f1,t+len);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+len);s.connect(q).connect(g).connect(bus);s.start(t,Math.random()*1.5);s.stop(t+len+.02);}
  const kick=t=>osc("sine",150,t,.16,.95,.4,musicBus,42),snare=t=>{hiss(t,1900,.15,.8,"bandpass",1200,musicBus);osc("triangle",210,t,.09,.4,.4,musicBus,130);},hat=(t,v)=>hiss(t,8500,.035,v,"highpass",null,musicBus);
  function play(){
    const st=60/song.bpm/4;
    while(next<ctx.currentTime+.16){
      const i=beat%16,bar=Math.floor(beat/16),t=next,ch=song.chords[bar%8],r=song.root+ch,part=Math.floor(bar/8)%4,quiet=part===2&&bar%8<4;
      if(song.drums==="punk"){if(i%8===0||i===6||i===10)kick(t);if(i%8===4)snare(t);if(i%2===0)hat(t,i%4?.16:.26);}
      else if(song.drums==="half"){if(i===0||i===7||i===10)kick(t);if(i===8)snare(t);if(i%2===0)hat(t,.2);if(i===15&&bar%2)snare(t);}
      else{if(i%4===0)kick(t);if(i%8===4)snare(t);if(i%4===2)hat(t,.34);}
      if(bar%8===7&&i>11)snare(t);
      if(i%2===0)osc("sawtooth",hz(r-12+(song.drums==="bounce"&&i%4===2?12:0)),t,st*1.8,.20,.6,musicBus);
      const hitAt=song.drums==="punk"?i%2===0:song.drums==="half"?[0,3,6,10,12].includes(i):[2,6,10,14].includes(i);
      if(!quiet&&hitAt)for(const n of [0,7,12])osc("sawtooth",hz(r+n),t,st*(song.drums==="half"?2.6:1.5),.16,.7,drive);
      const L=song.lead[(i+(bar%2?0:0))%16];if(L!==null&&(part>0||heat>2)){const k=L+(bar%4===3?1:0),m=song.root+24+ch%12*0+song.scale[k%song.scale.length]+12*Math.floor(k/song.scale.length);osc("square",hz(m),t,st*1.5,.10,.6,leadBus);}
      next+=st;beat++;
    }
  }
  return {
    get on(){return on;},
    async set(v){on=!!v&&!!AC;if(on){try{if(!ctx)build();await ctx.resume();next=Math.max(next,ctx.currentTime+.05);}catch{on=false;}}if(ctx)out.gain.setTargetAtTime(on?.75:0,ctx.currentTime,.03);},
    hush(v){if(ctx)out.gain.setTargetAtTime(on&&!v?.75:0,ctx.currentTime,.06);},
    song(i){const n=SONGS[i%6];if(n!==song){song=n;beat=0;}},
    frame(s,active){
      if(!on||!ctx||ctx.state!=="running")return;if(next<ctx.currentTime-.3)next=ctx.currentTime+.04;heat=s.mult;play();
      const t=ctx.currentTime,set=(p,v,k=.06)=>p.setTargetAtTime(v,t,k),v=Math.min(1,s.speed/26),ride=active&&s.mode==="ride",wet=s.wet;
      set(roll.gain,ride?.10+.32*v:s.mode==="grind"?.6:0,.03);set(rollF.frequency,s.mode==="grind"?3400:260+v*900);set(wind.gain,active&&s.mode==="air"?.03+.09*v:0);
      set(rumble.gain,active?Math.max(0,1-s.gap/34)*1.5:0,.15);set(leadBus.gain,.55+Math.min(.45,heat*.08));duck=wet?.18:s.over?.25:active?.5:.36;set(musicBus.gain,duck);
    },
    event(e,s){
      if(!on||!ctx)return;const t=ctx.currentTime,k=69+song.root%12;
      switch(e.type){
        case "release":hiss(t,600,.25,.28,"bandpass",2600);break;case "jump":osc("square",190,t,.09,.22,.4,out,420);hiss(t,2500,.05,.5);break;
        case "land":osc("sine",120,t,.14,.7,.4,out,48);hiss(t,900,.09,.5);break;case "trick":hiss(t,1200,.2,.25,"bandpass",3500);break;
        case "trickDone":osc("triangle",hz(k+e.n*4),t,.1,.25);break;case "smash":hiss(t,1700,.16,1);osc("square",320,t,.1,.3,.3,out,90);break;
        case "dust":osc("triangle",hz(k+12+(s.stat.dust%5)*2),t,.09,.22);break;case "can":[0,4,7,12].forEach((n,i)=>osc("square",hz(k+n),t+i*.06,.14,.2));break;
        case "boing":osc("sine",140,t,.3,.6,.6,out,620);break;case "splash":hiss(t,e.inside?1600:500,.4,.7,"lowpass",e.inside?250:2600);break;
        case "worm":osc("sawtooth",900,t,.5,.25,.7,out,60);break;case "wormOut":osc("sawtooth",80,t,.35,.25,.6,out,900);break;
        case "planet":osc("square",hz(k),t,.07,.18);osc("square",hz(k+7),t+.07,.12,.18);break;case "bail":osc("sawtooth",260,t,.35,.4,.6,out,55);hiss(t,700,.3,.6);break;
        case "ticket":[0,.11].forEach(d=>osc("square",2100,t+d,.08,.12));break;case "grind":hiss(t,4200,.2,.6);break;case "crack":osc("sine",80,t,.5,1,.5,out,30);hiss(t,500,.4,.9,"lowpass");break;
        case "bank":[0,7,12].forEach((n,i)=>osc("triangle",hz(k+n),t+i*.05,.16,.26));break;
        case "busted":[0,-1,-2,-5].forEach((n,i)=>osc("sawtooth",hz(k-12+n),t+i*.16,.2,.3));break;case "won":[0,4,7,12,16].forEach((n,i)=>osc("square",hz(k+n),t+i*.08,.3,.2));break;
        case "whistle":osc("square",2300,t,.3,.10);osc("square",2380,t,.3,.10);break;
      }
    },
  };
}
