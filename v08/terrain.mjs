// The lie of the land around a hilly course. Every point takes the height of
// the roads near it, weighted by distance, so hillsides, valleys and the slope
// between two legs of a hairpin all follow from the course itself.
const CELL=8, HALF=560, N=HALF*2/CELL+1, SOFT=13;
export function createTerrain(track){
  const xs=[],zs=[],hs=[];
  for(let s=0;s<track.lap;s+=8){
    // The land goes under a bridge, not up to it.
    if(track.bridges?.some(([from,to])=>s>=from-1&&s<=to+1))continue;
    const p=track.centerline(s);
    xs.push(p.x);zs.push(p.z);hs.push(track.relief(s).height);
  }
  const grid=new Float32Array(N*N);
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
    const x=i*CELL-HALF,z=j*CELL-HALF;
    let sum=0,total=0;
    for(let k=0;k<xs.length;k++){
      const dx=x-xs[k],dz=z-zs[k],w=1/(dx*dx+dz*dz+SOFT*SOFT), weight=w*w;
      sum+=hs[k]*weight;total+=weight;
    }
    grid[j*N+i]=sum/total;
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
