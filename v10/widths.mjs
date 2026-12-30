// A road that breathes: how wide it is on each side and how it leans, metre by
// metre. Everything else in the game counts across the road in even steps, as
// if it always reached ROAD_HALF metres to each side; "place" turns such a step
// into metres, so ground patches, rails, signs and the drawing follow by themselves.
import {noise} from "./noise.mjs";
import {profile} from "./spline.mjs";
export const ROAD_HALF=9.5;
const NARROWEST=7, WIDEST=13.5, STEP=2, TWIST=.0021;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
// Metres from the middle of the road for a step across it, on a side that wide.
export const place=(lateral,half)=>{
  const d=Math.abs(lateral);
  return Math.sign(lateral)*(d<=ROAD_HALF?d*half/ROAD_HALF:d+half-ROAD_HALF);
};

// base: [s, half width] points along the lap, by the character of each part.
// hold: [from, to, half width] where something built sets the width, such as a bridge.
// camber: [s, lean, reach] for each bend: metres of rise per metre across into
// the bend, below zero where the road falls outwards. No two neighbours alike:
// a hairpin on a hillside is nearly flat, a fast sweeper leans, a bowl a lot.
// lean: the little a bend without an entry leans. crown: how much a straight
// falls to both sides.
export function shaped(track,{base,hold=[],lean=.02,crown=.022,camber=[],seed=0}){
  const {lap}=track,n=Math.ceil(lap/STEP),step=lap/n,wide=profile(lap,base,36);
  const curve=new Float64Array(n),points=Array.from({length:n},(_,i)=>track.centerline(i*step));
  const at=(table,s)=>{const u=((s%lap+lap)%lap)/step,i=Math.floor(u)%n,f=u-Math.floor(u);return table[i]*(1-f)+table[(i+1)%n]*f;};
  // Three moving averages, "reach" metres to each side.
  function soften(table,reach){
    const k=Math.max(1,Math.round(reach/step));
    for(let pass=0;pass<3;pass++){
      const next=new Float64Array(n);let sum=0;
      for(let j=-k;j<=k;j++)sum+=table[(j+n)%n];
      for(let i=0;i<n;i++){next[i]=sum/(2*k+1);sum+=table[(i+k+1)%n]-table[(i-k+n)%n];}
      table=next;
    }
    return table;
  }
  points.forEach((p,i)=>{curve[i]=p.curve;});
  const bends=soften(curve,9),along=soften(curve,16),turning=soften(curve.map(Math.abs),18);
  const away=(s,to)=>Math.abs(((s-to)%lap+lap*1.5)%lap-lap/2);
  const sides=[-1,1].map(side=>{
    const table=new Float64Array(n);
    for(let i=0;i<n;i++){
      const s=i*step,{x,z}=points[i],k=bends[i]*side;
      let half=wide(s)+(noise(x*.021+seed,z*.021)-.5)*3.6+(noise(x*.045+seed+side*20,z*.045+9)-.5)*1.5;
      // Cars cut the inside of a bend and run wide where it opens.
      half+=clamp((k-.006)*170,0,2.8)+clamp((-k-.010)*90,0,1.4);
      // A bend, its entry and its exit always leave room for more than one line.
      half=Math.max(half,7+2.6*ease((turning[i]-.004)/.007));
      for(const jump of track.jumps)half=Math.max(half,9.6-3*ease((away(s,jump)-70)/40));
      table[i]=clamp(half,NARROWEST,WIDEST);
    }
    const soft=soften(table,7);
    for(let i=0;i<n;i++)for(const [from,to,half] of hold){
      const t=ease(1-Math.max(from-i*step,i*step-to,0)/34);
      soft[i]=soft[i]*(1-t)+half*t;
    }
    return soft;
  });
  // The entry whose reach covers this place, the closest when two overlap.
  const nearest=s=>{
    let found=null,least=1;
    for(const entry of camber){const d=away(s,entry[0])/entry[2];if(d<least){least=d;found=entry;}}
    return found;
  };
  const banks=new Float64Array(n),crowns=new Float64Array(n);
  for(let i=0;i<n;i++){
    const s=i*step,deck=track.bridges?.some(([from,to])=>s>from-24&&s<to+24);
    // Every bend leans as much as its own entry says, most in its tightest part.
    let bank=-Math.sign(along[i])*lean*Math.min(1,Math.max(0,Math.abs(along[i])-.002)/.012);
    const bend=nearest(s);
    if(bend)bank=-Math.sign(bends[Math.round(bend[0]/step)%n])*bend[1]*ease(1.15*(1-away(s,bend[0])/bend[2]));
    if(deck)bank*=.35;
    banks[i]=bank;
    crowns[i]=deck?0:crown*(1-ease(Math.abs(bank)/.05));
  }
  // From one lean to the next the road turns over slowly: a quick twist makes
  // its rising edge a ramp that throws the car.
  const tilt=soften(untwist(soften(banks,5)),4),arched=soften(crowns,5);
  function untwist(table){
    const most=TWIST*step;
    for(let round=0;round<200;round++){
      let worst=0;
      for(let i=0;i<n;i++){
        const j=(i+1)%n,over=Math.abs(table[j]-table[i])-most;
        if(over<=0)continue;
        const move=Math.sign(table[j]-table[i])*over/2;
        table[i]+=move;table[j]-=move;worst=Math.max(worst,over);
      }
      if(worst<most*.02)break;
    }
    return table;
  }
  return {...track,lean,
    width:s=>({left:at(sides[0],s),right:at(sides[1],s)}),
    relief(s){
      const old=track.relief(s),bank=at(tilt,s);
      // On flat land a leaning road stands on a bank of its own.
      const rise=track.rolling?0:Math.max(0,Math.abs(bank)-Math.abs(old.bank))*14;
      return {height:old.height+rise,bank,crown:at(arched,s)};
    }
  };
}
