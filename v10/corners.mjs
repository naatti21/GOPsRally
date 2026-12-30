// A road drawn the way a road is built: straights from corner to corner, each
// corner with a radius of its own. [x, z, radius] for every corner, in order;
// a point in line with its neighbours only says where the lap begins.
import {closedSpline} from "./spline.mjs";
const STEP=16;
export function cornerPath(corners){
  const n=corners.length,points=[];
  corners.forEach(([x,z,radius],i)=>{
    const [px,pz]=corners[(i-1+n)%n],[qx,qz]=corners[(i+1)%n];
    const a=Math.hypot(px-x,pz-z),b=Math.hypot(qx-x,qz-z),ux=(px-x)/a,uz=(pz-z)/a,vx=(qx-x)/b,vz=(qz-z)/b;
    if(ux*vx+uz*vz<-.9999){points.push([x,z]);return;}
    const half=Math.acos(Math.max(-1,Math.min(1,ux*vx+uz*vz)))/2,cut=Math.min(radius/Math.tan(half),a*.5,b*.5),r=cut*Math.tan(half);
    const mx=ux+vx,mz=uz+vz,m=Math.hypot(mx,mz)||1,cx=x+mx/m*r/Math.sin(half),cz=z+mz/m*r/Math.sin(half);
    const from=Math.atan2(z+uz*cut-cz,x+ux*cut-cx);let turn=Math.atan2(z+vz*cut-cz,x+vx*cut-cx)-from;
    turn=Math.atan2(Math.sin(turn),Math.cos(turn));
    const steps=Math.max(1,Math.round(Math.abs(turn)*r/STEP));
    for(let k=0;k<=steps;k++)points.push([cx+Math.cos(from+turn*k/steps)*r,cz+Math.sin(from+turn*k/steps)*r]);
  });
  // Even steps in between, so that the spline follows the straights.
  const knots=[];
  points.forEach(([x,z],i)=>{
    const [qx,qz]=points[(i+1)%points.length],d=Math.hypot(qx-x,qz-z),steps=Math.max(1,Math.round(d/STEP));
    if(d<.5)return;
    for(let k=0;k<steps;k++)knots.push([x+(qx-x)*k/steps,z+(qz-z)*k/steps]);
  });
  return closedSpline(knots);
}
