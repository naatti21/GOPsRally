// The engine sounds of all four cars. KETTU is the model for the others.
//
// Made the way an engine makes it: each cylinder lets out a pressure pulse and
// the exhaust pipe rings to it. Studying STRADA (Leonxlnx/Strada, MIT) gave the
// idea of keeping pulses and pipe apart; the code and the numbers are our own.
// The pulses are drawn once into a loop that plays faster with the revs, and a
// convolver is the pipe, so its tone stays put while the pitch moves. All of it
// is built-in Web Audio nodes: no worklet, no samples, no work per audio frame.
//
// It only listens to the car. Nothing here is read by the simulation.

// Lengths are parts of one engine cycle, times are seconds, pitches Hz.
export const ENGINES={
  // Five cylinders and a turbo: high, hoarse, six short gears.
  kettu:{
    frames:2048,idle:1500,launch:3600,redline:7400,tops:[9.5,17,25.5,35,46,64],
    cut:.085,settle:.035,flare:.16,
    fire:[[0,1,0],[.2,.62,.012],[.4,1.05,0],[.6,.7,.014],[.8,.9,-.008]],
    floor:40,dry:.35,soft:.034,hard:.0075,rough:.5,
    pipe:[[255,60,.28],[610,80,.6],[1120,120,1],[1780,190,1],[2900,330,.6]],echo:[.0031,-.42],
    tone:[1500,5200],breath:[2300,1.1,.5],turbo:.5,crackle:1,level:3.5
  },
  // Rear wheels and power: a big six on open throttles. It growls low down, barks
  // from the intake when the throttle opens and saturates as it is pushed. When the
  // tail slides the wheels spin up, the revs run away and the limiter chatters.
  susi:{
    frames:2048,idle:1150,launch:4600,redline:7800,tops:[14,24.5,35.5,47.5,63],
    cut:.10,settle:.05,flare:.30,spin:.22,limiter:.45,open:.50,
    fire:[[0,1.05,0],[1/6,.62,.010],[2/6,.98,-.004],[3/6,.54,.013],[4/6,1.14,.003],[5/6,.78,-.008]],
    floor:62,dry:.34,soft:.045,hard:.0075,rough:.95,wild:1.9,
    pipe:[[128,38,.42],[262,60,1.0],[498,85,1.15],[860,130,.85],[1480,230,.40],[2500,380,.18]],echo:[.0052,.36],
    tone:[900,3800],breath:[700,.7,1.5],turbo:0,crackle:1.7,drive:1.1,intake:[430,1.3,1.4],level:2.05
  },
  // A small four that lives at the top of its revs: dry, nasal, close gears.
  ilves:{
    frames:2048,idle:1600,launch:4800,redline:8900,tops:[10.5,17,23.5,31,40,55],
    cut:.06,settle:.026,flare:.14,
    fire:[[0,1.1,0],[.25,.52,.014],[.5,.98,-.004],[.75,.66,.01]],
    floor:150,dry:.5,soft:.03,hard:.006,rough:.7,wild:1.25,
    pipe:[[430,90,.45],[960,130,.8],[1620,170,1.25],[2480,260,1.2],[4100,450,.8]],echo:[.0019,-.5],
    tone:[2100,7600],breath:[3300,1,.6],turbo:0,crackle:1,level:2.5
  },
  // A desert-truck V8 with crossed banks and open pipes: deep, torn, four long gears.
  karhu:{
    frames:4096,idle:850,launch:2100,redline:5400,tops:[14,27,42,64],
    cut:.15,settle:.06,flare:.12,
    // Two banks share the pipes unevenly, which gives the lope.
    fire:[[0,1.25,0],[.125,.3,.02],[.25,.95,0],[.375,1.1,-.012],[.5,.34,.02],[.625,1.15,0],[.75,.28,.022],[.875,.4,.012]],
    floor:120,dry:.25,soft:.045,hard:.0075,rough:.65,wild:1.35,
    pipe:[[92,30,.2],[165,40,.4],[345,70,1.2],[560,95,1.5],[880,150,1.2],[1500,260,.7]],echo:[.0074,.38],
    tone:[1000,4300],breath:[1100,.7,.7],turbo:0,crackle:1,level:4.6
  }
};

// Three voices for SUSI to choose from by ear: the listening page offers them, and the
// pick is used in the game on that device. One will stay and the rest go before 0.10.
export const SUSI_VOICES={
  a:ENGINES.susi,
  // A straight six: smoother below, a metallic rasp above.
  b:{...ENGINES.susi,redline:8100,fire:[[0,1,0],[1/6,.88,.004],[2/6,.72,.008],[3/6,1.06,-.003],[4/6,.68,.009],[5/6,.94,0]],soft:.04,hard:.006,rough:.8,wild:1.5,
    pipe:[[190,48,.6],[420,75,.9],[980,110,1.2],[1760,170,1.1],[3100,360,.7]],echo:[.0036,-.38],tone:[1300,6200],breath:[1500,.8,1.2],intake:[620,1.5,.9],drive:1.4,level:1.36},
  // A big four on side-draught carburettors: hollow, hard and torn, like the old rear-drive rally cars.
  c:{...ENGINES.susi,idle:1100,redline:7600,cut:.12,fire:[[0,1.15,0],[.25,.64,.010],[.5,1.0,-.005],[.75,.78,.014]],soft:.055,hard:.009,rough:1.0,wild:1.8,
    pipe:[[112,34,.4],[228,52,.9],[452,75,1.3],[690,100,1.1],[1240,190,.8],[2300,380,.4]],echo:[.0060,.42],tone:[1000,5200],breath:[700,.7,1.5],intake:[340,1.4,1.5],drive:1.3,level:1.8}
};
const PICK="gops.rally10.susi";
export function susiVoice(pick){
  try{if(pick)localStorage.setItem(PICK,pick);return localStorage.getItem(PICK)??"a";}catch{return pick??"a";}
}

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function dice(seed){
  return ()=>{seed=Math.imul(seed^seed>>>15,seed|1)+0x6d2b79f5|0;return ((seed^seed>>>14)>>>0)/4294967296;};
}

const CYCLES=24;
// Left channel: the round pulse of a closed throttle. Right: the hard edge that
// load adds. One loop plays both, so they can never drift apart.
export function drawPulses(spec){
  const {frames,fire,wild=1}=spec, size=frames*CYCLES, random=dice(20261226);
  const soft=new Float32Array(size), hard=new Float32Array(size);
  const reach=Math.ceil(frames*.3);
  for(let cycle=0;cycle<CYCLES;cycle++)for(const [at,power,late] of fire){
    // No two bangs are quite alike; wild says how much they differ.
    const from=(cycle+at+late+(random()-.5)*.006*wild)*frames, gain=power*(1+(random()-.5)*.16*wild);
    for(let i=Math.ceil(from);i<from+reach;i++){
      const u=(i-from)/frames, n=(i+size)%size;
      const a=u/spec.soft, b=u/spec.hard;
      soft[n]+=gain*(a*a*Math.exp(2-2*a)-.36*Math.exp(-a/3)*Math.min(1,a));
      hard[n]+=gain*(b*Math.exp(1-b)*(1+spec.rough*(random()*2-1))-.3*b/4*Math.exp(1-b/4));
    }
  }
  for(const channel of [soft,hard]){
    let sum=0,power=0;
    for(const v of channel)sum+=v;
    for(let i=0;i<size;i++){channel[i]-=sum/size;power+=channel[i]**2;}
    const scale=.25/Math.sqrt(power/size);
    for(let i=0;i<size;i++)channel[i]*=scale;
  }
  return [soft,hard];
}

// The pipe: a few ringing tones and one echo from its open end.
export function drawPipe(spec,rate){
  const size=Math.ceil(rate*.05), out=new Float32Array(size), [gap,back]=spec.echo, behind=Math.round(gap*rate);
  out[0]=spec.dry;
  for(const [hz,loss,power] of spec.pipe)for(let i=1;i<size;i++)
    out[i]+=power*Math.sin(2*Math.PI*hz*i/rate)*Math.exp(-Math.PI*loss*i/rate)*Math.PI*loss/rate*2;
  for(let i=behind;i<size;i++)out[i]+=back*out[i-behind];
  // A car body holds back the deepest notes; small speakers could not play them.
  const hold=Math.exp(-2*Math.PI*spec.floor/rate);
  for(let i=0,low=0,before=0;i<size;i++){const v=out[i];low=hold*(low+v-before);before=v;out[i]=low;}
  // Faded at the end, so that the cut-off is not heard.
  for(let i=0;i<size;i++)out[i]*=Math.min(1,(size-1-i)/(size*.25));
  return out;
}

// Turns what the car does into revs and load. No sound in here, so it can be
// tested on its own.
export function createDrivetrain(spec){
  const at={gear:0,rpm:spec.idle,load:0,shift:0,lift:false};
  let speed=0,push=0,cut=0,held=0,calm=0,lifted=false,fresh=true,chatter=0;
  at.reset=()=>{fresh=true;};
  at.step=(dt,state,airborne,slip,braking)=>{
    const now=Math.abs(state.speed);
    if(fresh){speed=now;push=0;cut=0;held=0;calm=1;lifted=false;fresh=false;at.gear=spec.tops.findIndex(top=>now<top*.9);if(at.gear<0)at.gear=spec.tops.length-1;}
    if(dt>0)push+=((now-speed)/dt-push)*(1-Math.exp(-dt/.09));
    speed=now;
    cut=Math.max(0,cut-dt);held+=dt;calm+=dt;
    const before=at.gear, turn=now/spec.tops[at.gear];
    // A gear is held a moment, and shifting down waits for much lower revs, so
    // the box never hunts between two gears. In the air it stays put.
    if(!airborne&&held>.28){
      if(turn>.93&&at.gear<spec.tops.length-1)at.gear++;
      else if(at.gear&&now<spec.tops[at.gear-1]*.68)at.gear--;
    }
    at.shift=at.gear-before;
    if(at.shift){held=0;if(at.shift>0)cut=spec.cut;}
    // A replay does not tell when the brake is down, but its speed does.
    const lift=(braking&&now>1.5)||push<-7;
    // Tapping the brake does not set off a new bang each time.
    at.lift=lift&&!lifted&&calm>.6&&now>12&&!airborne;
    if(lift)calm=0;
    lifted=lift;
    let rpm=now/spec.tops[at.gear]*spec.redline*(1+spec.flare*clamp(slip,0,1));
    // Rear wheels that get more than they can hold spin up ahead of the car.
    if(spec.spin&&!lift)rpm*=1+spec.spin*clamp(push/11,0,1)*clamp(1-now/spec.tops[2],0,1);
    if(airborne)rpm*=1+spec.flare*.8;
    // The clutch slips off the line instead of letting the engine bog down.
    rpm=Math.max(rpm,lift?spec.idle:spec.idle+(spec.launch-spec.idle)*clamp(now/3+.25,0,1));
    rpm=Math.min(rpm,spec.redline*1.04);
    const drawn=lift?.04:airborne?.3:clamp(.6+push*.035+slip*.12,.45,1);
    let load=cut>0?0:state.afloat?.1:drawn;
    // On the limiter the spark comes and goes, quicker than the revs can fall.
    chatter=spec.limiter&&rpm>=spec.redline*1.015&&!lift?chatter+dt:0;
    if(chatter%.076>.045)load*=1-spec.limiter;
    at.rpm+=(rpm-at.rpm)*(1-Math.exp(-dt/(cut>0||at.shift?spec.settle:.045)));
    at.load+=(load-at.load)*(1-Math.exp(-dt/(load<at.load?.014:.05)));
    return at;
  };
  return at;
}

// The sounding engine of one car. noise is a looping buffer of white noise.
export function createEngine(ctx,id,noise,out,spec=id==="susi"?SUSI_VOICES[susiVoice()]??ENGINES.susi:ENGINES[id]){
  const train=createDrivetrain(spec);
  const beat=spec.frames/ctx.sampleRate;
  const node=(kind,set={})=>{
    const made=ctx["create"+kind]();
    for(const [key,value] of Object.entries(set))if(made[key] instanceof AudioParam)made[key].value=value;else made[key]=value;
    return made;
  };
  const pulses=ctx.createBuffer(2,spec.frames*CYCLES,ctx.sampleRate);
  drawPulses(spec).forEach((channel,i)=>pulses.copyToChannel(channel,i));
  const ring=drawPipe(spec,ctx.sampleRate), response=ctx.createBuffer(1,ring.length,ctx.sampleRate);
  response.copyToChannel(ring,0);

  const split=ctx.createChannelSplitter(2), soft=node("Gain",{gain:.5}), hard=node("Gain",{gain:0});
  const pipe=node("Convolver",{normalize:false,buffer:response}), tone=node("BiquadFilter",{type:"lowpass",frequency:spec.tone[0],Q:.4});
  const level=node("Gain",{gain:0});
  split.connect(soft,0).connect(pipe);
  split.connect(hard,1).connect(pipe);
  let push=null, mouth=null;
  if(spec.drive){
    // Loud waves flatten against each other in the pipe: the harder it is driven the rougher it gets.
    const curve=new Float32Array(1025);
    for(let i=0;i<curve.length;i++){const x=i/512-1;curve[i]=Math.tanh(3*x+.18)-Math.tanh(.18);}
    push=node("Gain",{gain:1});
    pipe.connect(push).connect(node("WaveShaper",{curve,oversample:"2x"})).connect(tone);
    // The open throttles in front of it have a voice of their own.
    const throat=node("BiquadFilter",{type:"bandpass",frequency:spec.intake[0],Q:spec.intake[1]});
    mouth=node("Gain",{gain:0});
    split.connect(throat,0).connect(mouth).connect(level);
  } else pipe.connect(tone);
  tone.connect(level).connect(out);
  // Air rushing in, in puffs: the pulses open and close its gain.
  const air=node("BiquadFilter",{type:"bandpass",frequency:spec.breath[0],Q:spec.breath[1]}), puff=node("Gain",{gain:0}), depth=node("Gain",{gain:0});
  air.connect(puff).connect(level);
  split.connect(depth,1).connect(puff.gain);
  // Bangs and gear shifts go through the same pipe as the engine.
  const bang=node("Gain",{gain:0});
  bang.connect(pipe);
  const spin=node("BiquadFilter",{type:"bandpass",frequency:3000,Q:14}), whistle=node("Gain",{gain:0});
  const dump=node("BiquadFilter",{type:"bandpass",frequency:2600,Q:1.6}), sigh=node("Gain",{gain:0});
  if(spec.turbo){spin.connect(whistle).connect(level);dump.connect(sigh).connect(level);}

  let motor=null, hiss=null, fading=[], last=0, boost=0;
  function start(){
    // Started again before the last ones had faded: never two at once.
    for(const source of fading)source.stop();
    fading=[];
    motor=node("BufferSource",{buffer:pulses,loop:true});
    hiss=node("BufferSource",{buffer:noise,loop:true});
    motor.playbackRate.value=spec.idle/120*beat;
    motor.connect(split);
    hiss.connect(air);hiss.connect(bang);
    if(spec.turbo){hiss.connect(spin);hiss.connect(dump);}
    motor.start();hiss.start(0,.37);
    train.reset();last=ctx.currentTime;boost=0;
  }
  // A short burst that swells and dies without a step in the wave.
  function burst(param,at,power,rise,fall){
    param.setTargetAtTime(power,at,rise);
    param.setTargetAtTime(0,at+rise*3,fall);
  }
  return {
    train,
    get running(){return motor!==null;},
    sound(state,airborne,slip,braking){
      if(!motor)start();
      const t=ctx.currentTime, dt=clamp(t-last,0,.1);
      last=t;
      const {rpm,load,shift,lift}=train.step(dt,state,airborne,slip,braking), rev=clamp(rpm/spec.redline,0,1);
      motor.playbackRate.setTargetAtTime(rpm/120*beat,t,.018);
      soft.gain.setTargetAtTime(.62-.22*load,t,.015);
      hard.gain.setTargetAtTime(.05+.6*load*(.7+.3*rev),t,.015);
      tone.frequency.setTargetAtTime(spec.tone[0]+(spec.tone[1]-spec.tone[0])*load*(.45+.55*rev),t,.03);
      puff.gain.setTargetAtTime(spec.breath[2]*load*(.1+.25*rev),t,.03);
      depth.gain.setTargetAtTime(spec.breath[2]*load*.9,t,.03);
      const open=spec.open??.38;
      level.gain.setTargetAtTime(spec.level*(1-open+open*load),t,.03);
      if(push){
        push.gain.setTargetAtTime(spec.drive*(.55+.45*load),t,.02);
        mouth.gain.setTargetAtTime(spec.intake[2]*load*load*(.35+.65*rev),t,.02);
      }
      if(spec.turbo){
        const push=load*rev;
        boost+=(push-boost)*(1-Math.exp(-dt/(push>boost?.35:.09)));
        whistle.gain.setTargetAtTime(spec.turbo*.55*boost,t,.04);
        spin.frequency.setTargetAtTime(2400+3400*boost,t,.05);
        if((lift||shift>0)&&boost>.2){
          dump.frequency.setTargetAtTime(3300,t,.002);
          dump.frequency.setTargetAtTime(1300,t+.03,.09);
          burst(sigh.gain,t,spec.turbo*(lift?1:.55)*boost,.008,lift?.1:.045);
        }
      }
      if(shift>0)burst(bang.gain,t+spec.cut*.7,spec.crackle?.5:.32,.004,spec.crackle?.018:.05);
      if(lift&&spec.crackle){
        const many=spec.crackle;
        // Unburnt fuel pops in the hot pipe, never twice the same way.
        let at=t+.07;
        for(let i=0,n=Math.round((3+Math.floor(Math.random()*3))*many);i<n;i++){
          burst(bang.gain,at,(.9-.13*i/many)*(.7+.3*Math.random()),.0025,.009);
          at+=.045+Math.random()*.09;
        }
      }
    },
    // Fades out and stops, so that an engine nobody hears costs nothing.
    stop(){
      if(!motor)return;
      const t=ctx.currentTime;
      for(const {gain} of [bang,sigh]){gain.cancelScheduledValues(t);gain.setTargetAtTime(0,t,.01);}
      level.gain.setTargetAtTime(0,t,.02);
      motor.stop(t+.25);hiss.stop(t+.25);
      fading=[motor,hiss];
      motor=hiss=null;
    }
  };
}
