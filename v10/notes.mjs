// The co-driver's notes, read off the road itself: how tight each bend is, and
// the jumps, bridges and changes of ground between them.
const STEP=2, BEND=.0065, GAP=14;
// Radius in metres up to which a bend has this number: 1 is a hairpin, 6 flat out.
// A hairpin is a bend that turns the car right round; a square corner is a two at its tightest.
const HAIRPIN=2.25;
const GRADES=[[33,2],[46,3],[68,4],[105,5]];
const WORDS=["","hairpin","two","three","four","five","six"];
const GROUND={asphalt:"TARMAC",gravel:"GRAVEL",mud:"MUD",snow:"SNOW",ice:"ICE"};

export function writeNotes(surface){
  const {track,lap}=surface,notes=[];
  let bend=null;
  const close=()=>{
    if(!bend)return;
    const {from,to,sign,angle,tight,late}=bend;bend=null;
    if(Math.abs(angle)<.22)return;
    const grade=Math.abs(angle)>HAIRPIN&&1/tight<=30?1:GRADES.find(([r])=>1/tight<=r)?.[1]??6,length=to-from;
    const more=length>105?"LONG":late>tight*.97&&length>50?"TIGHTENS":"";
    notes.push({s:from,to,turn:sign,grade,more,
      say:`${sign>0?"right":"left"} ${WORDS[grade]}${more?", "+more.toLowerCase():""}`.replace(/^(\w+) hairpin/,"hairpin $1")});
  };
  for(let s=0;s<lap;s+=STEP){
    const {curve}=track.centerline(s),sign=Math.sign(curve),k=Math.abs(curve);
    if(k<BEND){if(bend&&s-bend.to>GAP)close();continue;}
    if(bend&&bend.sign!==sign)close();
    bend??={from:s,to:s,sign,angle:0,tight:0,late:0};
    bend.to=s;bend.angle+=curve*STEP;
    if(k>bend.tight)bend.tight=k;
    // How tight it still is in its last third.
    if(s-bend.from>(bend.to-bend.from)*.66)bend.late=k;
  }
  close();
  for(const s of track.jumps??[])notes.push({s,to:s,turn:0,icon:"jump",word:"JUMP",say:"jump"});
  for(const [from,to] of track.bridges??[])notes.push({s:from,to,turn:0,icon:"bridge",word:"BRIDGE",say:"over bridge"});
  for(const s of track.fords??[])notes.push({s:(s-14+lap)%lap,to:s,turn:0,icon:"ground",word:"FORD",say:"slow, through water"});
  if(track.roof)notes.push({s:track.roof[0],to:track.roof[1],turn:0,icon:"tunnel",word:"TUNNEL",say:"tunnel"});
  if(track.ground){
    let kind=track.ground.kindAt(lap-STEP);
    for(let s=0;s<lap;s+=STEP){
      const now=track.ground.kindAt(s);
      if(now==="water")continue;
      if(now!==kind)notes.push({s,to:s,turn:0,icon:"ground",word:GROUND[now]??now.toUpperCase(),say:"onto "+(now==="asphalt"?"tarmac":now)});
      kind=now;
    }
  }
  return notes.sort((a,b)=>a.s-b.s);
}

// The next notes to show from s on, the nearest first. "sight" is how far ahead they are read.
export function notesAhead(notes,s,lap,sight,out=[]){
  out.length=0;
  if(!notes.length)return out;
  let i=notes.findIndex(note=>note.s>=s-6);
  if(i<0)i=0;
  for(let k=0;k<3;k++){
    const note=notes[(i+k)%notes.length],ahead=(note.s-s+lap*1.5)%lap-lap/2;
    if(ahead<-6||ahead>sight)break;
    out.push(note);
  }
  return out;
}
