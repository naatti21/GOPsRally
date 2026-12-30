// Finer shapes for everything beside the road that is not a tree, a house or the
// player's car: people, animals, the helicopter, tents, signs, stones and gear.
// Made in code, drawing only: the solid shapes and places stay those of 0.9.
import {createMesh,mixColor} from "./mesh.mjs";
import {createRandom} from "./noise.mjs";
export const SKIN={bark:12,boards:13,rock:14,wood:15,straw:16,stone:17,disc:19};
const DARK=[.045,.05,.06],STEEL=[.66,.68,.72],WHITE=[.95,.92,.86],ORANGE=[1,.36,.05],WOOD=[.52,.37,.24],GLASS=[.12,.17,.22];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],unit=a=>{const d=Math.hypot(...a)||1;return a.map(v=>v/d);};
const mean=list=>[0,1,2].map(k=>list.reduce((sum,p)=>sum+p[k],0)/list.length);

// --- Round shapes --------------------------------------------------------------------
// A skin over rings of points; "paint(i,k,middle)" may colour each cell.
function skin(m,rings,{paint=null,caps=true,crease=48}={}){
  const from=m.verts.length,n=rings[0].length,mid=rings.map(mean);
  const face=(q,out)=>{const u=cross(sub(q[1],q[0]),sub(q[2],q[0]));if(dot(u,out)<0)q.reverse();q.length===3?m.tri(...q):m.quad(...q);};
  for(let i=0;i<rings.length-1;i++)for(let k=0;k<n;k++){
    const q=[rings[i][k],rings[i][(k+1)%n],rings[i+1][(k+1)%n],rings[i+1][k]],c=mean(q),axis=mean([mid[i],mid[i+1]]);
    paint?.(i,k,c);face(q,sub(c,axis));
  }
  if(caps)for(const [i,j] of [[0,1],[rings.length-1,rings.length-2]]){
    paint?.(i,-1,mid[i]);for(let k=0;k<n;k++)face([mid[i],rings[i][k],rings[i][(k+1)%n]],sub(mid[i],mid[j]));
  }
  m.soften(from,crease);return m;
}
// Rings across z: [z, middle height, half width, half height, middle x].
const across=(list,n=12,square=.82)=>list.map(([z,y,w,h,x=0])=>Array.from({length:n},(_,k)=>{
  const a=(k+.5)/n*Math.PI*2,c=Math.cos(a),s=Math.sin(a);return [x+Math.sign(c)*Math.abs(c)**square*w,y+Math.sign(s)*Math.abs(s)**square*h,z];}));
function pipe(m,points,radius,n=5,options){
  const rings=points.map((p,i)=>{
    const d=unit(sub(points[Math.min(points.length-1,i+1)],points[Math.max(0,i-1)])),u=unit(cross(d,Math.abs(d[1])>.9?[1,0,0]:[0,1,0])),v=cross(d,u),r=Array.isArray(radius)?radius[i]:radius;
    return Array.from({length:n},(_,k)=>{const a=k/n*Math.PI*2,c=Math.cos(a)*r,s=Math.sin(a)*r;return [0,1,2].map(j=>p[j]+u[j]*c+v[j]*s);});
  });
  return skin(m,rings,{crease:80,...options});
}

// --- Helicopter ----------------------------------------------------------------------
export const HUB=3.12, TAIL=[2.12,-5.72];
function helicopter(){
  const m=createMesh(),red=[.90,.20,.06],navy=[.07,.10,.19];
  const hull=[[2.98,1.02,.06,.05],[2.86,1.04,.34,.26],[2.52,1.10,.64,.50],[2.02,1.24,.84,.75],[1.40,1.36,.94,.92],[.72,1.42,.97,.97],[.02,1.42,.96,.97],[-.72,1.47,.86,.88],
    [-1.36,1.58,.58,.64],[-1.95,1.72,.34,.40],[-3.1,1.85,.23,.27],[-4.5,1.98,.16,.19],[-5.75,2.08,.10,.13]];
  skin(m,across(hull,16),{paint(i,k,[x,y]){
    const up=k>=0?Math.sin((k+1)/16*Math.PI*2):0,glass=k>=0&&(i>=1&&i<=3&&up>-.05||i===4&&up>.05&&up<.86||i===5&&up>.05&&up<.86);
    if(glass)m.paint(GLASS,"glass");
    else if(up<-.30)m.paint(navy,"paint");
    else if(up<.02)m.paint(WHITE,"paint");
    else m.paint(i>=10?WHITE:red,"paint");
  }});
  // Window frames and doors lie on the hull.
  const at=z=>{let i=0;while(i<hull.length-2&&hull[i+1][0]>z)i++;const a=hull[i],b=hull[i+1],t=(a[0]-z)/(a[0]-b[0]);return a.map((v,k)=>v+(b[k]-v)*t);};
  const hoop=(z,wide,lo,hi,colour,out=1.012)=>{
    const [,y,w,h]=at(z),P=(a,dz)=>{const c=Math.cos(a),s=Math.sin(a);return [Math.sign(c)*Math.abs(c)**.82*w*out,y+Math.sign(s)*Math.abs(s)**.82*h*out,z+dz];};
    m.paint(colour,"paint");
    for(let i=0;i<8;i++)for(const s of [-1,1]){
      const a=lo+(hi-lo)*i/8,b=lo+(hi-lo)*(i+1)/8,f=v=>s>0?v:Math.PI-v,q=[P(f(a),-wide),P(f(b),-wide),P(f(b),wide),P(f(a),wide)],n=cross(sub(q[1],q[0]),sub(q[2],q[0]));
      if(dot(n,[q[0][0],q[0][1]-y,0])<0)q.reverse();m.quad(...q);
    }
  };
  hoop(1.40,.045,-.1,1.57,red);hoop(.72,.045,-1.1,1.57,red);hoop(.02,.035,-1.1,1.1,DARK,1.008);hoop(2.02,.03,-.1,1.57,red);
  pipe(m.paint(red,"paint"),[[0,1.30,2.88],[0,1.62,2.52],[0,2.00,2.02],[0,2.29,1.40]],.035,4);
  for(const s of [-1,1]){
    m.print("gops",...(s>0?[[1.0,1.02,-.75],[1.0,1.02,.62],[.985,1.36,.62],[.96,1.36,-.75]]:[[-1.0,1.02,.62],[-1.0,1.02,-.75],[-.96,1.36,-.75],[-.985,1.36,.62]]));
    m.paint(STEEL,"metal").box(s*.985,1.30,.18,.04,.04,.20);
    // Skids with bent toes, braces and a step.
    pipe(m.paint([.16,.17,.20],"metal"),[[s*1.12,.10,-1.6],[s*1.12,.08,1.55],[s*1.12,.16,1.95],[s*1.12,.40,2.25]],.065,6);
    for(const z of [-.85,1.05])pipe(m.paint([.16,.17,.20],"metal"),[[s*.40,.62,z],[s*.88,.46,z],[s*1.12,.10,z]],.05,5);
    m.box(s*1.14,.32,.55,.24,.04,.42);
    m.paint(s>0?[.1,1,.35]:[1,.10,.06],"lamp").box(s*.88,2.02,-4.62,.06,.06,.16);
    // Air intakes and exhausts.
    m.paint(DARK,"rubber").box(s*.40,2.52,.42,.20,.24,.10);pipe(m.paint([.30,.28,.27],"metal"),[[s*.22,2.42,-1.1],[s*.36,2.52,-1.62]],.12,7);
  }
  skin(m,across([[.72,2.36,.16,.12],[.45,2.44,.44,.26],[-.3,2.46,.50,.32],[-1.0,2.34,.42,.32],[-1.75,2.06,.16,.20]],10),{paint(i){m.paint(i<1?DARK:red,"paint");}});
  m.paint(STEEL,"metal").tube(0,2.70,0,.10,HUB-.10,.08,8);m.paint([.13,.14,.17],"metal").tube(0,HUB-.10,0,.24,HUB+.08,.16,8,true).box(.16,TAIL[0],TAIL[1],.22,.14,.14);
  // Fins: a swept upper one, a small lower one with the tail bumper, a stabiliser with end plates.
  const fin=(points,t,colour)=>{for(const s of [-1,1]){const q=points.map(([z,y])=>[s*t,y,z]),n=cross(sub(q[1],q[0]),sub(q[2],q[0]));if(n[0]*s<0)q.reverse();m.paint(colour,"paint").quad(...q);}
    points.forEach((a,i)=>{const b=points[(i+1)%points.length],c=mean(points.map(p=>[0,p[1],p[0]])),q=[[-t,a[1],a[0]],[t,a[1],a[0]],[t,b[1],b[0]],[-t,b[1],b[0]]],n=cross(sub(q[1],q[0]),sub(q[2],q[0]));if(dot(n,sub(mean(q),c))<0)q.reverse();m.quad(...q);});};
  fin([[-4.95,2.12],[-5.75,2.12],[-6.35,3.22],[-5.92,3.22]],.05,red);fin([[-5.05,2.0],[-5.75,2.0],[-6.0,1.36],[-5.70,1.36]],.045,navy);
  m.paint(WHITE,"paint").box(0,2.02,-4.4,1.9,.06,.46);for(const s of [-1,1])m.paint(red,"paint").box(s*.96,2.10,-4.45,.05,.46,.62);
  // Camera ball that films the car, cable cutter, aerial.
  m.paint(DARK).box(0,.52,2.10,.16,.20,.16);m.paint([.13,.14,.17],"paint").blob(0,.30,2.12,.25,.25,.25,()=>.5,0,1,1);m.paint([.5,.6,.75],"glass").box(0,.27,2.36,.16,.16,.06);
  pipe(m.paint(DARK),[[0,2.52,1.0],[0,2.72,1.18]],.02,4);m.paint([1,.12,.05],"lamp").box(0,.42,.2,.14,.08,.14);
  return m;
}
// The discs the blades sweep, seen through: at that speed no single blade shows.
function discs(){
  const m=createMesh(),n=28,[ty,tz]=TAIL;m.paint([.10,.11,.13]);
  for(let i=0;i<n;i++){
    const a=i/n*Math.PI*2,b=(i+1)/n*Math.PI*2,P=(t,r)=>[Math.cos(t)*r,HUB+.02+r*.03,Math.sin(t)*r],T=(t,r)=>[.24,ty+Math.cos(t)*r,tz+Math.sin(t)*r];
    m.quad(P(a,.2),P(b,.2),P(b,5.3),P(a,5.3));if(i%2===0)m.tri([.24,ty,tz],T(a,.82),T(a+Math.PI*4/n,.82));
  }
  for(const v of m.verts)v.m=SKIN.disc;
  return m;
}

// --- Animals ---------------------------------------------------------------------------
function beast({fur,belly,rump,long,tall,antlers=0,ears=1,heavy=1,patches=null,horns=false,palm=false,neck=1}){
  const m=createMesh(),leg=tall*.52,back=leg+tall*.20,L=long*.5,t=tall;
  const coat=(colour,low=belly)=>(p,c)=>{const base=patches?patches(p):colour;return mixColor(low,base,Math.max(0,Math.min(1,(p[1]-back+t*.20)/(t*.16))));};
  m.paint(fur,"matte",coat(fur));
  skin(m,across([[-L-.04*t,back+.02*t,.07*t,.09*t],[-L*.86,back+.02*t,.17*t*heavy,.19*t],[-L*.4,back,.20*t*heavy,.20*t],[L*.1,back-.02*t,.20*t*heavy,.21*t],[L*.62,back+.02*t,.19*t*heavy,.23*t],[L*.98,back+.08*t,.11*t,.16*t]],9,1));
  m.paint(fur,"matte",patches?(p)=>patches(p):null);
  // Neck, head with muzzle, ears.
  pipe(m,[[0,back+.06*t,L*.72],[0,back+.32*t*neck,L*1.02+(1-neck)*.10*t],[0,back+.54*t*neck,L*1.16+(1-neck)*.22*t]],[.16*t*heavy,.11*t*heavy,.085*t*heavy],7);
  const hy=back+.58*t*neck,hz=L*1.12+(1-neck)*.24*t;
  skin(m,across([[hz-.10*t,hy+.02*t,.06*t,.07*t],[hz+.02*t,hy+.03*t,.095*t,.10*t],[hz+.20*t,hy-.02*t,.065*t,.07*t],[hz+.36*t,hy-.06*t,.045*t,.045*t]],7,1));
  m.paint([.07,.06,.06]).box(0,hy-.05*t,hz+.375*t,.06*t,.05*t,.04*t);
  for(const s of [-1,1]){
    m.box(s*.085*t,hy+.06*t,hz+.07*t,.03*t,.035*t,.04*t);
    m.paint(fur);const e=[s*.05*t,hy+.10*t,hz-.02*t],f=[s*.10*t,hy+.07*t,hz-.03*t],g=[s*.17*t,hy+(.10+.16*ears)*t,hz-.07*t];m.tri(e,f,g);m.tri(g,f,e);
    // Legs: shoulder, knee, hoof.
    for(const z of [-.40,.36]){
      const hind=z<0,x=s*.12*t*heavy,at=z*long;
      m.paint(belly,"matte",p=>mixColor(belly,patches?belly:fur,Math.max(0,Math.min(1,(p[1]-leg*.6)/(leg*.5)))));
      pipe(m,[[x,leg+.12*t,at+(hind?.02:0)*t],[x,leg*.56,at+(hind?-.07:.02)*t],[x,leg*.10,at+(hind?-.02:0)*t]],[.085*t*heavy,.042*t*heavy,.03*t*heavy],5);
      m.paint([.09,.08,.08]).box(x,leg*.05,at+(hind?.0:.02)*t,.07*t,leg*.12,.10*t);
    }
    if(antlers){
      m.paint(palm?[.62,.48,.32]:[.74,.62,.46]);const k=antlers*.36,b=[s*.05*t,hy+.11*t,hz-.01*t],c=[s*(.05*t+k*.55),hy+.11*t+k*.55,hz-.10*t-k*.12],d=[s*(.05*t+k*.62),hy+.11*t+k*1.35,hz+k*.06];
      if(horns)pipe(m,[b,[b[0]+s*.05,b[1]+k*.6,b[2]-k*.3],[b[0]+s*.16,b[1]+k*.7,b[2]-k*.8]],[.035,.028,.008],5);
      else{
        pipe(m,[b,c,d],[.028,.024,.010],4,{caps:false});
        if(palm){const p=[s*(k*1.5+.05*t),c[1]+k*.35,c[2]-k*.45],q=[s*(k*1.6+.05*t),c[1]+k*.45,c[2]+k*.55];m.tri(c,p,q);m.tri(q,p,c);m.tri(d,c,q);m.tri(q,c,d);}
        for(const [u,dy,dz] of [[.35,k*.22,k*.42],[.75,k*.45,k*.30],[1.25,k*.5,-k*.1]]){const o=u<1?b.map((v,i)=>v+(c[i]-v)*u):c.map((v,i)=>v+(d[i]-v)*(u-1));pipe(m,[o,[o[0]+s*.03,o[1]+dy,o[2]+dz]],[.018,.006],4,{caps:false});}
      }
    }
  }
  m.paint(rump).blob(0,back+.06*t,-L-.05*t,.06*t,.10*t,.05*t,()=>.5,0,1,0);
  return m;
}
function bird(body,wing,tip,beak){
  const m=createMesh();
  m.paint(body);skin(m,across([[-.34,.05,.03,.03],[-.18,.05,.085,.07],[.05,.06,.115,.10],[.20,.09,.085,.085],[.28,.13,.075,.075],[.36,.13,.045,.045]],7,1));
  m.paint(beak);skin(m,across([[.36,.12,.025,.022],[.48,.105,.005,.005]],4,1));
  m.paint(tip);for(const flip of [0,1]){const q=[[-.04,.055,-.30],[.04,.055,-.30],[.13,.05,-.58],[-.13,.05,-.58]];m.quad(...(flip?q.reverse():q));}
  for(const s of [-1,1])for(const flip of [0,1]){
    const quad=(...q)=>m.quad(...((flip===1)===(s>0)?q:q.reverse()));
    m.paint(wing);quad([s*.08,.09,.18],[s*.08,.08,-.18],[s*.50,.10,-.22],[s*.50,.12,.24]);
    m.paint(mixColor(wing,tip,.5));quad([s*.50,.12,.24],[s*.50,.10,-.22],[s*.84,.10,-.24],[s*.84,.11,.13]);
    // Three spread feathers at the tip.
    m.paint(tip);for(let i=0;i<3;i++){const z=.13-i*.125,o=.05*i;quad([s*.84,.105,z],[s*.84,.105,z-.115],[s*(1.13-o),.10,z-.22],[s*(1.18-o),.10,z-.15]);}
  }
  return m;
}
export function fineAlive(){
  const deer={fur:[.50,.31,.18],belly:[.62,.47,.33],rump:[.94,.90,.82],long:1.35,tall:1.15};
  const make={
    crow:bird([.10,.10,.13],[.12,.12,.16],[.06,.06,.09],[.16,.16,.18]),gull:bird([.95,.95,.94],[.78,.82,.87],[.15,.16,.19],[.95,.70,.18]),
    deer:beast({...deer,antlers:1}),reindeer:beast({fur:[.44,.38,.34],belly:[.66,.62,.58],rump:[.95,.93,.90],long:1.45,tall:1.10,antlers:1.5,heavy:1.12}),
    hare:beast({fur:[.54,.44,.34],belly:[.76,.70,.62],rump:[.97,.95,.92],long:.62,tall:.50,ears:2.6}),
    goat:beast({fur:[.88,.84,.76],belly:[.66,.60,.52],rump:[.95,.92,.86],long:1.10,tall:.92,antlers:.8,horns:true,heavy:1.1})
  };
  // The shader moves them: 2 wings, 3 legs.
  return Object.fromEntries(Object.entries(make).map(([name,mesh])=>[name,{mesh,motion:name==="crow"||name==="gull"?2:3}]));
}
export const FLYER={body:helicopter,discs};

// --- People ----------------------------------------------------------------------------
function person(kind){
  const m=createMesh(),cheer=kind==="fanCheer",skinned=[.90,.66,.50],trousers=cheer?[.30,.26,.24]:[.17,.20,.31];
  for(const s of [-1,1]){
    m.paint(trousers);pipe(m,[[s*.10,.90,0],[s*.13,.48,.03],[s*.14,.08,-.01]],[.12,.09,.075],4,{caps:false});
    m.paint([.13,.11,.10]).box(s*.14,.055,.05,.12,.13,.29,.85);
    m.paint([1,1,1],"tint",(p,c)=>[.86,.86,.86]);
    const arm=cheer?[[s*.24,1.40,0],[s*.40,1.62,.05],[s*.34,1.92,.04]]:s>0?[[.24,1.40,0],[.35,1.14,.04],[.24,1.10,.26]]:[[-.24,1.40,0],[-.34,1.13,-.02],[-.31,.90,.08]];
    pipe(m,arm,[.09,.075,.06],4,{caps:false});m.paint(skinned).box(...arm[2].map((v,i)=>v+(arm[2][i]-arm[1][i])*.22),.09,.10,.09);
  }
  // Jacket with a hem, a zip and a collar.
  m.paint([1,1,1],"tint",p=>p[1]<.90?[.62,.62,.62]:[.94,.94,.94]);
  const ring=(y,w,d)=>Array.from({length:6},(_,k)=>{const a=(k+.5)/6*Math.PI*2;return [Math.cos(a)*w,y,Math.sin(a)*d];});
  skin(m,[ring(.80,.21,.16),ring(1.16,.24,.17),ring(1.42,.24,.14),ring(1.50,.10,.09)],{caps:false});
  m.paint(DARK).box(0,1.13,.162,.022,.60,.02);
  m.paint(skinned);m.blob(0,1.66,.01,.115,.145,.125,()=>.5,0,1,0);
  if(cheer){m.paint([.86,.20,.12]);pipe(m,[[0,1.70,0],[0,1.78,0],[0,1.84,0]],[.13,.115,.03],5,{caps:false});m.paint(WHITE).box(0,1.87,0,.07,.07,.07);m.paint([.95,.78,.24]).box(0,1.51,.03,.24,.08,.24);}
  else{m.paint([.93,.78,.26]);pipe(m,[[0,1.71,0],[0,1.79,0],[0,1.82,0]],[.128,.115,.03],5,{caps:false});m.box(0,1.72,.16,.17,.02,.13);m.paint([.24,.33,.28]).box(0,1.19,-.22,.30,.42,.16,.85);m.paint(DARK).box(.21,1.12,.36,.12,.08,.09);}
  return m;
}

// --- Gear and signs ----------------------------------------------------------------------
const extra={
  tent(m,colour){
    m.paint(STEEL,"metal");for(const s of [-1,1])for(const a of [0,1]){const P=(t,y)=>a?[s*2.1,y,t]:[t,y,s*2.1];pipe(m,[P(-2.1,2.46),P(0,2.10),P(2.1,2.46)],.022,4);}
    for(const x of [-1,1])for(const z of [-1,1]){m.paint([.20,.21,.24]).box(x*2.1,.05,z*2.1,.42,.10,.42);m.paint([.93,.90,.82]);pipe(m,[[x*2.32,2.48,z*2.32],[x*3.0,.0,z*3.0]],.012,3);}
    // The valance hangs in flaps on the open sides.
    for(const s of [-1,1])for(let i=0;i<8;i++){const a=-2.35+i*.5875,b=a+.5875,x=s*2.36,q=[[x,2.5,a],[x,2.5,b],[x,2.24,b-.12],[x,2.24,a+.12]];m.paint(i%2?WHITE:colour,"matte").quad(...q);m.quad(...q.slice().reverse());}
    m.paint([.75,.12,.08],"paint").box(-1.5,.36,.4,.86,.72,.46);m.paint(STEEL,"metal");for(const y of [.16,.36,.56])m.box(-1.5,y,.64,.70,.03,.03);
    m.paint([.16,.30,.52]).box(.3,.45,-.7,.48,.05,.44).box(.3,.75,-.92,.48,.50,.05);m.paint(DARK);for(const x of [.09,.51])m.box(x,.22,-.7,.03,.44,.40);
    m.paint([.95,.72,.15],"paint").box(-.6,1.02,1.2,.34,.22,.24);m.paint(WHITE).box(.6,.98,1.25,.42,.14,.30);
  },
  arch(m){
    m.paint(STEEL,"metal");
    for(const s of [-1,1]){
      const x=s*12.6;m.paint([.30,.31,.34]).box(x,.10,0,2.0,.22,2.0);
      m.paint([.86,.80,.62]);for(const z of [-1.2,1.2])m.box(x,.18,z,1.3,.30,.42,.8);
      // White reflex bands and lamps on the legs.
      m.paint(WHITE,"paint");for(const y of [2.05,2.35])m.box(x,y,0,1.14,.10,1.14);
      for(const z of [-.62,.62]){m.paint(DARK).box(x,5.2,z,.46,.36,.16);m.paint([1,.93,.72],"lamp").box(x,5.2,z*1.13,.36,.26,.05);}
      m.paint(DARK).box(x-s*.1,8.3,0,.62,.72,.5);m.paint([.25,.26,.29],"metal").box(x-s*.1,8.3,-.27,.44,.52,.05);
    }
    // A lattice along the top and a row of lamps under the beam.
    m.paint(STEEL,"metal");for(const z of [-.28,.28]){pipe(m,[[-12.9,8.42,z],[12.9,8.42,z]],.05,4);for(let i=0;i<24;i++){const a=-12.6+i*1.05,up=i%2;pipe(m,[[a,up?8.42:7.95,z],[a+1.05,up?7.95:8.42,z]],.028,3,{caps:false});}}
    for(let i=0;i<9;i++){const x=-10+i*2.5;m.paint(DARK).box(x,5.93,-.1,.34,.20,.34);m.paint([1,.93,.72],"lamp").box(x,5.81,-.1,.24,.05,.24);}
  },
  board(m){m.paint([.95,.93,.88],"paint").box(0,1.97,.01,1.82,.05,.08).box(0,.73,.01,1.82,.05,.08);for(const s of [-1,1]){m.box(s*.89,1.35,.01,.05,1.28,.08);m.paint(WOOD);pipe(m,[[s*.6,1.2,.10],[s*.6,.02,.62]],.045,4);m.paint(STEEL,"metal");for(const y of [.95,1.75])m.box(s*.6,y,-.012,.05,.05,.03);m.paint([.95,.93,.88],"paint");}},
  fence(m){m.paint([.52,.44,.37]);pipe(m,[[-1.45,.40,.06],[1.45,1.18,.06]],.05,3,{caps:false});for(const x of [-1.5,1.5])m.box(x,1.32,0,.17,.06,.17);},
  tape(m){m.paint([.95,.93,.88]).box(-2,1.14,0,.095,.10,.095);m.paint([.40,.29,.20]);pipe(m,[[-2,.75,0],[-2,.0,.40]],.025,4);},
  banner(m){m.paint([.40,.29,.20]);for(const s of [-1,1]){pipe(m,[[s*2.9,1.3,.04],[s*2.9,0,.75]],.04,4);m.paint(ORANGE).box(s*2.9,1.50,0,.15,.12,.15);m.paint([.40,.29,.20]);}m.paint([.93,.90,.82]).box(0,1.47,0,5.8,.04,.17).box(0,.33,0,5.8,.04,.17);},
  marker(m){m.paint([.96,.80,.30],"lamp").box(0,.80,-.09,.09,.13,.02);m.paint([.9,.12,.08],"lamp").box(0,.80,.09,.09,.13,.02);m.paint(DARK).box(0,.03,0,.30,.10,.30,.8);m.paint(WHITE).box(0,1.18,0,.13,.07,.17);},
  tyres(m){for(let i=0;i<3;i++){const y=i*.42;if(i===2)m.paint([.05,.05,.06],"rubber").tube(0,y+.415,0,.44,y+.28,.30,9);m.paint(i===1?[.62,.59,.53]:[.19,.19,.21],"rubber");
    for(let k=0;k<11;k++){const a=k/11*6.283,b=a+.30,P=(t,h)=>[Math.cos(t)*.525,y+h,Math.sin(t)*.525];m.quad(P(b,.05),P(a,.05),P(a+.08,.35),P(b+.08,.35));}}},
  pole(m){m.paint([.30,.31,.33],"metal");for(const s of [-1,1])pipe(m,[[s*.9,8.55,0],[s*.08,7.7,0]],.035,4);m.paint([.52,.55,.56],"paint").tube(.34,6.5,0,.24,7.35,.24,8,true);m.paint([.95,.78,.24],"paint").box(0,2.0,-.18,.22,.30,.03);m.paint([.36,.42,.40],"glass");for(const x of [-1.4,0,1.4])m.tube(x,8.9,0,.10,9.0,.06,6,true);},
  feather(m){m.paint([.22,.23,.26]).box(0,.05,0,.9,.08,.12).box(0,.05,0,.12,.08,.9).tube(0,.05,0,.09,.9,.07,6);},
  logs(m){m.paint([.30,.31,.33],"metal");for(const x of [-1.2,1.2])m.box(x,2.86,0,.07,.03,2.6);},
  bale(m){m.paint([.90,.86,.74]);for(const x of [-.45,0,.45])for(let i=0;i<14;i++){const a=i/14*6.283,b=(i+1)/14*6.283,P=(t,u)=>[u,.82+Math.sin(t)*.862,Math.cos(t)*.862];m.quad(P(b,x-.02),P(b,x+.02),P(a,x+.02),P(a,x-.02));}},
  stump(m){m.paint([.27,.19,.14]);for(let i=0;i<5;i++){const a=i*1.26+.3,c=Math.cos(a),s=Math.sin(a);pipe(m,[[c*.36,.26,s*.36],[c*.62,.04,s*.62],[c*.86,-.08,s*.86]],[.13,.09,.03],4,{caps:false});}m.paint([.62,.44,.26]);for(const r of [.14,.27])m.tube(0,.552,0,r+.012,.556,r-.012,10);},
  table(m){m.paint([.40,.28,.18]);for(const x of [-.29,0,.29])m.box(x,.823,0,.012,.006,2.0);m.paint([.20,.45,.62],"paint").tube(.2,.82,-.15,.05,1.06,.04,6,true);m.paint(WHITE).tube(-.2,.82,.55,.055,.93,.06,6);},
  campfire(m){m.paint([.34,.24,.16]);for(const s of [-1,1])pipe(m,[[s*.95,0,.3],[s*.05,1.25,0]],.03,4);m.paint(DARK,"metal").tube(0,.72,0,.15,.92,.17,8);m.paint([.45,.31,.20]);for(const a of [.6,2.5,4.4])pipe(m,[[Math.cos(a)*1.5-.4,.18,Math.sin(a)*1.5],[Math.cos(a)*1.5+.4,.18,Math.sin(a)*1.5+.2]],.17,6);},
  snowman(m){m.paint([.30,.20,.14]);for(const s of [-1,1]){pipe(m,[[s*.42,1.6,0],[s*1.05,1.95,.1]],[.035,.018],4);pipe(m,[[s*.86,1.84,.07],[s*1.0,1.72,.16]],.014,3);}m.paint(DARK);for(const y of [1.38,1.58])m.box(0,y,.49,.08,.08,.05);for(const s of [-1,1])m.box(s*.12,2.24,.30,.07,.07,.05);m.paint([.85,.16,.12]).box(.24,1.62,.42,.16,.46,.07);},
  dome(m){m.paint([.95,.80,.30]);for(const a of [.4,2.0,3.6,5.1])pipe(m,[[Math.cos(a)*1.3,.72,Math.sin(a)*1.3],[Math.cos(a)*2.2,0,Math.sin(a)*2.2]],.012,3);m.paint(DARK);for(const a of [0,.785,1.57,2.356])pipe(m,[[Math.cos(a)*1.56,.02,Math.sin(a)*1.56],[Math.cos(a)*1.265,.76,Math.sin(a)*1.265],[0,1.375,0],[-Math.cos(a)*1.265,.76,-Math.sin(a)*1.265],[-Math.cos(a)*1.56,.02,-Math.sin(a)*1.56]],.02,3,{caps:false});},
  camper(m){
    for(const s of [-1,1]){
      for(const z of [-2.0,2.3]){m.paint(DARK,"rubber").box(s*1.16,.86,z,.06,.30,1.02,.8);m.paint(STEEL,"metal").box(s*1.21,.40,z,.03,.36,.36);}
      m.paint(DARK,"rubber").box(s*1.25,1.86,3.2,.18,.44,.10).box(s*1.09,1.2,2.05,.04,1.1,.03);m.paint([1,.12,.06],"lamp").box(s*1.0,1.05,-3.12,.16,.42,.05);
      m.paint([.90,.88,.82],"paint");for(const [z,l] of [[-1.9,1.46],[.6,1.26]])m.box(s*1.185,2.60,z,.09,.05,l).box(s*1.185,1.80,z,.09,.05,l);
    }
    m.paint(STEEL,"metal");for(const x of [.55,.95])pipe(m,[[x,.7,-3.2],[x,3.25,-3.2],[x,3.34,-3.0]],.025,4);for(let i=0;i<7;i++)m.box(.75,.9+i*.34,-3.2,.40,.03,.03);
    m.paint([.88,.86,.82],"paint").box(0,3.28,.6,.7,.16,.7,.85).box(0,3.26,-1.6,1.1,.12,.8,.9);m.paint([.10,.13,.24],"glass").box(-.4,3.25,2.2,.9,.06,.6);
    m.paint(DARK,"rubber").box(0,.62,3.62,2.1,.20,.12).box(0,1.02,3.62,.90,.20,.05);m.paint(WHITE,"paint").box(-1.19,1.55,-.55,.05,1.9,.72);m.paint([.50,.72,.90],"paint").box(0,1.5,-3.14,1.2,1.2,.06);
  },
  caravan(m){for(const s of [-1,1]){m.paint(DARK,"rubber").box(s*1.10,.86,0,.06,.22,.92,.8);m.paint(STEEL,"metal").box(s*1.16,.36,0,.03,.32,.32);m.paint([1,.12,.06],"lamp").box(s*.85,1.05,-2.18,.20,.28,.05);m.paint(WHITE,"paint");for(const [z,l] of [[.7,1.42],[-1.1,.92]])m.box(s*1.10,2.26,z,.08,.05,l).box(s*1.12,1.56,z,.08,.05,l);}
    m.paint([.86,.84,.78],"paint").box(0,2.56,.2,.7,.14,.7,.85);m.paint([.55,.52,.48],"paint").box(1.10,1.40,-.15,.05,1.6,.64);m.paint(STEEL,"metal").tube(0,.0,3.2,.05,.55,.05,6).box(0,1.02,2.55,.6,.62,.42);},
  tractor(m){for(const s of [-1,1]){
      m.paint([.12,.12,.13],"rubber");for(const [y,z,r,w,n] of [[.85,-.9,.90,.50,12],[.48,1.6,.50,.36,9]])for(let i=0;i<n;i++){const a=i/n*6.283;m.box(s*(r>.6?.95:.75),y+Math.sin(a)*r*.96,z+Math.cos(a)*r*.96,w,.13,.13);}
      m.paint([.95,.78,.24],"paint").box(s*.94,.48,1.6,.04,.40,.40);m.paint([.82,.16,.10],"paint").box(s*.92,1.78,-.85,.56,.07,1.5,.92);m.paint([1,.93,.72],"lamp").box(s*.34,1.32,2.12,.18,.16,.05);m.paint(DARK);for(const z of [-1.22,.02])m.box(s*.60,2.0,z,.06,1.25,.06);}
    m.paint(DARK,"rubber").box(0,1.05,2.13,.52,.36,.05);for(let i=0;i<4;i++)m.box(0,1.52+i*0,.55+i*.28,.80,.03,.08);},
  turbine(m){m.paint([.90,.90,.90],"paint");skin(m,across([[2.75,30.4,.2,.2],[2.3,30.4,.62,.62],[1.8,30.4,.9,.9],[-1.0,30.4,.86,.86],[-1.9,30.4,.45,.5]],10,1));m.paint([.9,.15,.08],"lamp").box(0,31.4,-.8,.2,.24,.2);m.paint([.45,.47,.50]).box(0,1.1,.93,.8,1.9,.12);},
  tower(m){m.paint([.40,.28,.19]);for(const s of [-1.6,1.6])for(const [a,b] of [[.2,2.4],[2.4,5.2],[5.2,8.1]]){pipe(m,[[-1.6,a,s],[1.6,b,s]],.05,4,{caps:false});pipe(m,[[s,a,1.6],[s,b,-1.6]],.05,4,{caps:false});}for(const x of [-.3,.3])pipe(m,[[x,0,2.9],[x,8.4,1.9]],.05,4);for(let i=0;i<14;i++)m.box(0,.5+i*.58,2.84-i*.07,.6,.05,.09);},
};
// What each prop gets: details, and textures for its plain surfaces.
const wood=()=>SKIN.wood,PLAN={
  tent:{add:m=>extra.tent(m,[.12,.42,.33])},tentOrange:{add:m=>extra.tent(m,ORANGE)},arch:{add:extra.arch},
  board:{add:extra.board,skin:wood},boardLeft:{add:extra.board,skin:wood},fence:{add:extra.fence,skin:wood},tape:{add:extra.tape,skin:wood},
  bannerA:{add:extra.banner,skin:wood},bannerB:{add:extra.banner,skin:wood},marker:{add:extra.marker},tyres:{add:extra.tyres},pole:{add:extra.pole,skin:wood},
  flagFox:{add:extra.feather},flagSun:{add:extra.feather},logs:{add:extra.logs,skin:wood},bale:{add:extra.bale,skin:()=>SKIN.straw},stump:{add:extra.stump,skin:wood},
  table:{add:extra.table,skin:wood},campfire:{add:extra.campfire},snowman:{add:extra.snowman},dome:{add:extra.dome},camper:{add:extra.camper},caravan:{add:extra.caravan},
  tractor:{add:extra.tractor},turbine:{add:extra.turbine},tower:{add:extra.tower,skin:wood},jetty:{skin:wood},
  rock:{skin:()=>SKIN.rock},rockMoss:{skin:()=>SKIN.rock},limestone:{skin:()=>SKIN.rock},searock:{skin:()=>SKIN.rock},
  boards:{skin:wood},sawmill:{skin:v=>v.c[0]>.8?0:SKIN.boards},church:{skin:v=>v.p[1]>16.7||v.c[2]>v.c[0]?0:SKIN.stone},
  stonewall:{skin:()=>SKIN.rock},stonehouse:{skin:()=>SKIN.stone},stonetower:{skin:()=>SKIN.stone},lighthouse:{skin:v=>v.p[1]<1.2||v.p[0]>2.5?SKIN.stone:0}
};
const patch=p=>Math.sin(p[2]*3.6+p[0]*2.4+1)+Math.sin(p[1]*4.2-p[2]*2)*.6>.25?[.94,.90,.83]:[.50,.25,.14];
const WHOLE={fan:()=>person("fan"),fanCheer:()=>person("fanCheer"),
  cow:()=>beast({fur:[.52,.27,.16],belly:[.80,.70,.60],rump:[.94,.90,.83],long:2.0,tall:1.35,heavy:1.55,patches:patch,antlers:.5,horns:true,neck:.45}),
  moose:()=>beast({fur:[.27,.18,.13],belly:[.52,.45,.38],rump:[.34,.24,.18],long:2.05,tall:2.05,antlers:1.7,palm:true,heavy:1.25,neck:.72})};
const FEW=new Set(["pole","camper","caravan","tractor","arch"]);
// Returns the finer mesh, or null. "every": about as light as before, so it is used at
// any distance, which also saves a draw call.
export function fineObject(name,mesh){
  if(WHOLE[name])return {verts:WHOLE[name]().verts,every:name==="moose"};
  const plan=PLAN[name];if(!plan)return null;
  const more=createMesh();plan.add?.(more);
  const verts=[...mesh.verts,...more.verts].map(v=>v.m===0&&plan.skin?{...v,m:plan.skin(v)}:v);
  return {verts,every:more.verts.length<=126||FEW.has(name)};
}
