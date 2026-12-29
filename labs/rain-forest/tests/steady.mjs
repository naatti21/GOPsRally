// Holds the reflections still: follows fixed points of the road through 60
// pictures a second and compares how much their colour trembles in A and in B.
// Then checks that every kind of ground still differs from its neighbour.
//   node tests/steady.mjs <built folder> <report.json>
import assert from "node:assert/strict";
import {writeFile} from "node:fs/promises";
import {openStage} from "./harness.mjs";
const [folder,report]=process.argv.slice(2);
// [name, from s, frames]. The road leans over fastest where the bends begin and end.
const PARTS=[["lean in, 440",436,75],["lean over, 2430",2425,75],["lean out, 2620",2605,75],["lean over, 3400",3375,75]];
const shared=async([name,from,frames])=>{
  const {page,errors,close}=await openStage(folder);
  const out=await page.evaluate(([from,frames])=>{
    const {surface,land}=stage.course,{canvas,renderer}=stage,W=canvas.width,H=canvas.height,m=renderer.view.matrix;
    stage.to(from);
    const points=[];
    for(let s=from+16;s<from+80;s+=3)for(let lat=-8;lat<=8;lat+=2){const p=surface.sampleRoad(s,lat);if(surface.groundAt(s%surface.lap,lat)==="asphalt"||surface.groundAt(s%surface.lap,lat)==="water")points.push({p,a:[],b:[]});}
    const read=(px,q)=>{
      const w=m[3]*q.x+m[7]*q.y+m[11]*q.z+m[15],x=((m[0]*q.x+m[4]*q.y+m[8]*q.z+m[12])/w*.5+.5)*W,y=((m[1]*q.x+m[5]*q.y+m[9]*q.z+m[13])/w*.5+.5)*H;
      if(w<14||x<3||y<3||x>W-4||y>H-4||Math.hypot(x-W/2,(y-H*.45)*.6)<44)return null;
      let sum=0;const i=Math.floor(x-.5),j=Math.floor(y-.5),f=x-.5-i,g=y-.5-j;
      for(const [u,v,k] of [[0,0,(1-f)*(1-g)],[1,0,f*(1-g)],[0,1,(1-f)*g],[1,1,f*g]]){const o=((j+v)*W+i+u)*4;sum+=k*(px[o]*.3+px[o+1]*.55+px[o+2]*.15);}
      return sum;
    };
    for(let n=0;n<frames;n++){
      stage.step(2);const A=stage.pixels(false),B=stage.pixels(true);
      for(const q of points){q.a.push(read(A,q.p));q.b.push(read(B,q.p));}
    }
    const shake=key=>{const all=[];for(const q of points){const v=q[key];for(let i=1;i<v.length-1;i++)if(v[i-1]!==null&&v[i]!==null&&v[i+1]!==null)all.push(Math.abs(v[i-1]-2*v[i]+v[i+1]));}all.sort((x,y)=>x-y);return {samples:all.length,p50:+all[all.length>>1].toFixed(2),p95:+all[Math.floor(all.length*.95)].toFixed(2),p99:+all[Math.floor(all.length*.99)].toFixed(2)};};
    // What B adds, on its own: rain and dust are the same in both pictures.
    for(const q of points)q.d=q.a.map((v,i)=>v===null||q.b[i]===null?null:q.b[i]-v);
    const step=[];for(const q of points)for(let i=1;i<q.d.length;i++)if(q.d[i]!==null&&q.d[i-1]!==null)step.push(Math.abs(q.d[i]-q.d[i-1]));step.sort((x,y)=>x-y);
    return {A:shake("a"),B:shake("b"),added:shake("d"),largestStepOfAdded:+step[Math.floor(step.length*.999)].toFixed(2)};
  },[from,frames]);
  await close();assert.deepEqual(errors,[]);return [name,out];
};
const contrast=async()=>{
  const {page,errors,close}=await openStage(folder);
  const out=await page.evaluate(()=>{
    const {surface}=stage.course,{canvas,renderer}=stage,W=canvas.width,H=canvas.height,m=renderer.view.matrix,rows={};
    // [what, against, where the picture is taken, s, lateral, s of the other, lateral of the other]
    const pairs=[["water 200","asphalt",168,200,-4.4,200,4.4],["water 455","asphalt",422,455,4.4,455,-4.4],["water 690","gravel",655,690,-3.9,690,5],["water 960","gravel",925,960,4.2,960,-5],
      ["water 2560","asphalt",2524,2560,-4.4,2560,4.4],["water 2940","mud",2906,2940,3.6,2940,-5],["water 3400","asphalt",3368,3400,-4.4,3400,4.4],["mud 2925","gravel 2885",2868,2912,0,2888,0],["gravel 612","asphalt 588",565,613,0,587,0]];
    const mean=(px,s,lat)=>{const sum=[0,0,0];let n=0;for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){const q=surface.sampleRoad(s+i*1.4,lat+j*.7),w=m[3]*q.x+m[7]*q.y+m[11]*q.z+m[15],x=Math.round(((m[0]*q.x+m[4]*q.y+m[8]*q.z+m[12])/w*.5+.5)*W),y=Math.round(((m[1]*q.x+m[5]*q.y+m[9]*q.z+m[13])/w*.5+.5)*H);if(x<0||y<0||x>=W||y>=H)continue;const o=(y*W+x)*4;for(let k=0;k<3;k++)sum[k]+=px[o+k];n++;}return sum.map(v=>v/n);};
    const lab=c=>{const f=c.map(v=>(v/255)**2.2),X=[.4124*f[0]+.3576*f[1]+.1805*f[2],.2126*f[0]+.7152*f[1]+.0722*f[2],.0193*f[0]+.1192*f[1]+.9505*f[2]].map((v,i)=>Math.cbrt(v/[.9505,1,1.089][i]));return [116*X[1]-16,500*(X[0]-X[1]),200*(X[1]-X[2])];};
    for(const [name,other,at,s,lat,s2,lat2] of pairs){
      stage.to(at);const row=rows[`${name} / ${other}`]={};
      for(const [key,on] of [["A",false],["B",true]]){const px=stage.pixels(on),a=lab(mean(px,s,lat)),b=lab(mean(px,s2,lat2));row[key]=+Math.hypot(...a.map((v,i)=>v-b[i])).toFixed(1);}
    }
    return rows;
  });
  await close();assert.deepEqual(errors,[]);return out;
};
const [difference,...parts]=await Promise.all([contrast(),...PARTS.map(shared)]);
const result={trembling:Object.fromEntries(parts),colourDifference:difference};
console.log(JSON.stringify(result,null,1).replace(/\n {3,}/g," "));
if(report)await writeFile(report,JSON.stringify(result,null,1)+"\n");
