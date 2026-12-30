// Closed uniform cubic B-spline, sampled once into a distance lookup table.
// x and z are world metres; s is metres along the lap.
const RESOLUTION = 48;

export function closedSpline(knots) {
  const full = knots.length * RESOLUTION;
  function spline(index) {
    const i = Math.floor(index / RESOLUTION), t = index / RESOLUTION - i;
    const weights = [(1-t)**3, 3*t**3-6*t*t+4, -3*t**3+3*t*t+3*t+1, t**3];
    const derivative = [-3*(1-t)**2,9*t*t-12*t,-9*t*t+6*t+3,3*t*t];
    const second = [6*(1-t),18*t-12,6-18*t,6*t];
    let x=0,z=0,dx=0,dz=0,ddx=0,ddz=0;
    for (let j=0;j<4;j++) {
      const [px,pz]=knots[(i+j-1+knots.length)%knots.length];
      x+=px*weights[j]/6; z+=pz*weights[j]/6;
      dx+=px*derivative[j]/6; dz+=pz*derivative[j]/6;
      ddx+=px*second[j]/6; ddz+=pz*second[j]/6;
    }
    return {x,z,theta:Math.atan2(dx,dz),curve:(dz*ddx-dx*ddz)/Math.hypot(dx,dz)**3};
  }
  const distances = [0];
  let previous=spline(0);
  for(let i=1;i<=full;i++){
    const next=spline(i);
    distances.push(distances[i-1]+Math.hypot(next.x-previous.x,next.z-previous.z));
    previous=next;
  }
  return {
    lap:distances[full],
    // Distance along the lap of the point nearest to a control point.
    at:knot=>distances[RESOLUTION*knot],
    centerline(s) {
      let lo=0,hi=full;
      while(hi-lo>1){
        const middle=(lo+hi)>>1;
        if(distances[middle]<=s)lo=middle;
        else hi=middle;
      }
      return spline(lo+(s-distances[lo])/(distances[hi]-distances[lo]));
    }
  };
}
export const gaussian=(s,center,width)=>Math.exp(-(((s-center)/width)**2));
// A compact, smooth bump, with zero value and derivative at the edges.
export const bump=(s,center,radius)=>Math.max(0,1-((s-center)/radius)**2)**2;

// A height profile through [s, height] points around the lap, smoothed so that
// climbs roll over into crests and dips instead of folding.
export function profile(lap,points,reach=34){
  const n=Math.ceil(lap/2), step=lap/n;
  let table=new Float64Array(n);
  for(let i=0;i<n;i++){
    const s=i*step;
    let k=points.findIndex(p=>p[0]>s);
    if(k<0)k=points.length;
    const a=points[(k-1+points.length)%points.length],b=points[k%points.length];
    const from=k===0?a[0]-lap:a[0],to=k===points.length?b[0]+lap:b[0];
    table[i]=a[1]+(b[1]-a[1])*(s-from)/(to-from);
  }
  // Three moving averages are close to a Gaussian.
  const half=Math.round(reach/2/step);
  for(let pass=0;pass<3;pass++){
    const next=new Float64Array(n);
    let sum=0;
    for(let k=-half;k<=half;k++)sum+=table[(k+n)%n];
    for(let i=0;i<n;i++){next[i]=sum/(2*half+1);sum+=table[(i+half+1)%n]-table[(i-half+n)%n];}
    table=next;
  }
  return s=>{
    const u=((s%lap+lap)%lap)/step,i=Math.floor(u)%n,f=u-Math.floor(u);
    return table[i]*(1-f)+table[(i+1)%n]*f;
  };
}
