// Trees, rocks, buildings and parked cars stop the car. Each is an upright
// cylinder; the car is three circles along its length.
const CELL=12, CAR_RADIUS=1.5, SPOTS=[2,0,-2], BOUNCE=.18, SPIN=.085;
const key=(i,j)=>(i+512)*4096+j+512;
export function createSolids(list){
  const cells=new Map();
  let reach=0;
  for(const o of list)reach=Math.max(reach,o.r+CAR_RADIUS);
  for(const o of list){
    const r=o.r+CAR_RADIUS;
    for(let i=Math.floor((o.x-r)/CELL);i<=Math.floor((o.x+r)/CELL);i++)for(let j=Math.floor((o.z-r)/CELL);j<=Math.floor((o.z+r)/CELL);j++){
      const k=key(i,j);
      if(!cells.has(k))cells.set(k,[]);
      cells.get(k).push(o);
    }
  }
  return {list,at:(x,z)=>cells.get(key(Math.floor(x/CELL),Math.floor(z/CELL)))};
}

export function stepSolids(solids,state,body){
  let touched=false;
  for(const along of SPOTS){
    const fx=Math.sin(state.theta),fz=Math.cos(state.theta);
    const near=solids.at(state.x+fx*along,state.z+fz*along);
    if(near)for(const o of near){
      const dx=state.x+fx*along-o.x,dz=state.z+fz*along-o.z,gap=o.r+CAR_RADIUS,d2=dx*dx+dz*dz;
      // Tops and bottoms count: a jump can clear a rock, and a bridge pier ends at its deck.
      if(d2>=gap*gap||body.y-.6>o.top||body.y+1<o.foot)continue;
      const d=Math.sqrt(d2)||1e-6,nx=d2?dx/d:-fx,nz=d2?dz/d:-fz;
      state.x+=nx*(gap-d);state.z+=nz*(gap-d);
      const into=state.vx*nx+state.vz*nz;
      if(into>=0)continue;
      state.vx=(state.vx-(1+BOUNCE)*into*nx)*.985;state.vz=(state.vz-(1+BOUNCE)*into*nz)*.985;
      // A hit on a corner swings the car round.
      const across=nx*fz-nz*fx;
      state.yawRate=Math.max(-2.4,Math.min(2.4,state.yawRate-along*across*into*SPIN));
      state.hit=Math.max(state.hit,Math.min(1,-into/18));
      touched=true;
    }
  }
  if(touched)state.speed=Math.hypot(state.vx,state.vz);
}
