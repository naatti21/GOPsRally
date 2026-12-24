// The lie of the land around a hilly course. Every point takes the height of
// the roads near it, weighted by distance, so hillsides, valleys and the slope
// between two legs of a hairpin all follow from the course itself. On top of
// that stand the landforms of the course: fells, ridges and hollows that begin
// a little way from the road.
import {noise} from "./noise.mjs";
const CELL=8, HALF=560, N=HALF*2/CELL+1, SOFT=13;
export function createTerrain(track){
  const xs=[],zs=[],hs=[],decks=[], forms=track.landforms??[];
  for(let s=0;s<track.lap;s+=8){
    const p=track.centerline(s);
    // The land goes under a bridge, not up to it.
    if(track.bridges?.some(([from,to])=>s>=from-1&&s<=to+1)){decks.push([p.x,p.z]);continue;}
    xs.push(p.x);zs.push(p.z);hs.push(track.relief(s).height);
  }
  const grid=new Float32Array(N*N);
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
    const x=i*CELL-HALF,z=j*CELL-HALF;
    let sum=0,total=0,near=1e9,form=0;
    for(let k=0;k<xs.length;k++){
      const dx=x-xs[k],dz=z-zs[k],d2=dx*dx+dz*dz,w=1/(d2+SOFT*SOFT), weight=w*w;
      if(d2<near)near=d2;
      sum+=hs[k]*weight;total+=weight;
    }
    for(const [rx,rz] of decks)near=Math.min(near,(x-rx)*(x-rx)+(z-rz)*(z-rz));
    for(const [cx,cz,radius,rise] of forms)form+=rise*Math.exp(-((x-cx)**2+(z-cz)**2)/(radius*radius));
    // Shoulders and gullies break the round shapes up.
    const rough=.72+.56*noise(x*.017+11,z*.017+5)+(noise(x*.05,z*.05)-.5)*.20, t=Math.min(1,Math.max(0,(Math.sqrt(near)-15)/55));
    grid[j*N+i]=sum/total+form*rough*t*t*(3-2*t);
  }
  const clamp=v=>Math.max(0,Math.min(N-1.001,v));
  function slope(x,z,out={}){
    const u=clamp((x+HALF)/CELL),v=clamp((z+HALF)/CELL),i=Math.floor(u),j=Math.floor(v),f=u-i,g=v-j,k=j*N+i;
    const a=grid[k],b=grid[k+1],c=grid[k+N],d=grid[k+N+1];
    out.y=(a*(1-f)+b*f)*(1-g)+(c*(1-f)+d*f)*g;
    out.gx=((b-a)*(1-g)+(d-c)*g)/CELL;out.gz=((c-a)*(1-f)+(d-b)*f)/CELL;
    return out;
  }
  const hit={};
  return {slope,height:(x,z)=>slope(x,z,hit).y};
}
