// The co-driver's notes, read off the road itself: how tight each bend is, and
// the jumps between them.
const STEP=2, BEND=.0065, GAP=14;
// Radius in metres up to which a bend has this number: 1 is a hairpin, 6 flat out.
const GRADES=[[24,1],[33,2],[46,3],[68,4],[105,5]];
const WORDS=["","hairpin","two","three","four","five","six"];

export function writeNotes(surface){
  const {track,start,finish}=surface,notes=[];
  let bend=null;
  const close=()=>{
    if(!bend)return;
    const {from,to,sign,angle,tight,late}=bend;bend=null;
    if(Math.abs(angle)<.22)return;
    const grade=GRADES.find(([r])=>1/tight<=r)?.[1]??6,length=to-from;
    const more=length>105?"LONG":late>tight*.97&&length>50?"TIGHTENS":"";
    notes.push({s:from,to,turn:sign,grade,more,
      say:`${sign>0?"right":"left"} ${WORDS[grade]}${more?", "+more.toLowerCase():""}`.replace(/^(\w+) hairpin/,"hairpin $1")});
  };
  for(let s=start;s<finish;s+=STEP){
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
  return notes.sort((a,b)=>a.s-b.s);
}

// The next notes to show from s on, the nearest first. "sight" is how far ahead they are read.
export function notesAhead(notes,s,sight,out=[]){
  out.length=0;
  const i=notes.findIndex(note=>note.s>=s-6);
  if(i<0)return out;
  for(let k=0;k<3;k++){
    const note=notes[i+k];
    if(!note||note.s-s>sight)break;
    out.push(note);
  }
  return out;
}
