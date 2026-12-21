import {circuit} from "./circuit.mjs";
// Seeded, static low-poly scenery. Baked once into the existing terrain
// batches, including ground-projected shade. No extra draw per prop.
export function dressCourse(surface,batches,batchLength,meshBuilder){
  let seed=97633;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const pine=[[.09,.24,.19],[.11,.31,.22],[.17,.37,.22],[.35,.43,.19],[.20,.34,.17]];
  const earth=[.12,.22,.15],orange=[1,.33,.06],ivory=[1,.94,.71];
  const scratch={};
  function ground(x,z){return surface.sample(x,z,scratch)?.y??0;}
  // Expand culling bounds to cover the crowns and their shadows.
  function batch(s,x,z,r){
    const part=batches.get(Math.floor(s/batchLength));
    part.minX=Math.min(part.minX,x-r);part.maxX=Math.max(part.maxX,x+r);
    part.minZ=Math.min(part.minZ,z-r);part.maxZ=Math.max(part.maxZ,z+r);
    return meshBuilder(part.data);
  }
  for(let s=0;s<surface.lap;s+=4){
    for(const side of [-1,1]){
      const {x,z,y,bank,theta,curve}=surface.sampleRoad(s,side*10.6);
      const m=batch(s,x,z,4);
      // Twin pennants at the actual apexes mark both crests from both sides.
      if(Math.abs(s-circuit.crest)<2||Math.abs(s-circuit.crest2)<2){
        m.box(x,y+3.1,z,.23,6.2,.23,ivory);
        m.tri([x,y+6.2,z],[x+side*3.2,y+5.25,z],[x,y+4.4,z],[1,.74,.12]);
      }
      if(s%20===0){
        m.box(x,y+.74,z,.36,1.66,.36,ivory);
        m.box(x,y+1.35,z,.40,.48,.40,orange);
      }
      if(Math.abs(bank)>.035||Math.abs(curve)>.013||y>3){
        const p=(u,v)=>{
          const X=x+Math.sin(theta)*u+Math.cos(theta)*v;
          const Z=z+Math.cos(theta)*u-Math.sin(theta)*v;
          return [X,ground(X,Z)+.08,Z];
        };
        m.quad(p(-1.96,-.63),p(1.96,-.63),p(1.96,.63),p(-1.96,.63),s%8?orange:ivory);
      }
      if(rand()<.18)continue;
      const at=surface.sampleRoad(s,side*(16+rand()*25));
      const X=at.x,Z=at.z,Y=at.y;
      const h=3+rand()*7,r=h*(.23+rand()*.13);
      const trees=batch(s,X,Z,h+3);
      const base=pine[Math.floor(rand()*pine.length)];
      const shade=(dx,dz)=>[X+dx,ground(X+dx,Z+dz)+.07,Z+dz];
      const shadow=shade(h*.56,-h*.35);
      trees.tri(shade(-r*.7,0),shade(0,r*.86),shadow,earth);
      trees.tri(shade(-r*.7,0),shadow,shade(0,-r*.88),earth);
      for(let tier=0;tier<2;tier++){
        const R=r*(1-tier*.30),H=Y+h*(.12+tier*.32);
        const top=[X,Y+h*(.74+tier*.26),Z];
        for(let i=0;i<6;i++){
          const a=i*Math.PI/3,b=(i+1)*Math.PI/3;
          const k=(tier?1.2:.95)*(i%2?.94:1);
          trees.tri([X+R*Math.cos(a),H,Z+R*Math.sin(a)],top,
            [X+R*Math.cos(b),H,Z+R*Math.sin(b)],base.map(v=>v*k));
        }
      }
    }
  }
}
