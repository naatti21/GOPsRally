// Places every prop once, from a fixed seed. Returns plain instance lists;
// the renderer sorts them into cells and draws each prop type instanced.
import {CENTER,HALF} from "./land.mjs";
import {createRandom,noise} from "./noise.mjs";
import {createMesh} from "./mesh.mjs";
import {place} from "./widths.mjs";
import {buildBridges} from "./bridges.mjs";
import {ARCH_LEG} from "./props.mjs";

// What stops the car: [radius, height] of upright cylinders, scaled with the
// prop. Long things are a row of them: [radius, height, half length].
// Anything missing here is grass, or light enough to be knocked over.
const FIRM={
  spruceTall:[.34,9],spruceWide:[.34,7],pine:[.34,8],birchGold:[.26,7],birchGreen:[.26,7],birchFrost:[.26,7],rowan:[.26,7],
  rock:[.95,.95],rockMoss:[.95,.95],stump:[.42,.5],bale:[1.0,1.3],logs:[1.5,2.4,2.4],pole:[.25,9],moose:[.8,2.4],cow:[.7,1.6],
  barn:[4.6,7,5],cottage:[3.3,5,2.6],villa:[3.5,6.5,2.7],shed:[1.9,3.5,1],van:[1.2,2.4,2],tent:[2.1,3],tentOrange:[2.1,3],
  camper:[1.3,3,2.2],caravan:[1.2,2.5,1.4],parked:[1.0,1.5,1.3],dome:[1.3,1.2],table:[.9,.8],snowman:[.6,2.2],turbine:[.9,30],
  tower:[2.0,11],tractor:[1.1,2.5,1],
  olive:[.40,4],cypress:[.45,9],umbrella:[.36,8],palm:[.30,6],limestone:[.95,1.1],stonehouse:[3.4,7,2.6],stonetower:[2.6,14],lighthouse:[4,16],
  stonewall:[.5,1,1.3],sailboat:[1.2,6,2.4],searock:[4.2,7],salmonsnake:[2,8,1],
  hedge:[.6,1.1,1.3],silo:[3.6,10],church:[4.1,20,6.5],sawmill:[5.4,7,6],boards:[2.2,2.6,1.6],arch:null
};

export function dressCourse(surface,land){
  const {theme,beside,fieldAt,lakeAt}=land, {track}=surface;
  const lists={}, random=createRandom(97633), solids=[], firm=[], rails=[], runoff=[];
  for(const [from,to,lat] of theme.runoff??[])for(let s=from;s<=to;s+=8)runoff.push(land.beside(s,lat));
  const pick=list=>list[Math.floor(random()*list.length)];
  function add(type,x,z,{scale=1,angle=random()*6.283,tint=random(),sink=0,y=null}={}){
    const body=FIRM[type];
    // Nothing of one road's edge lands on another road below a bridge.
    if(type!=="arch"&&type!=="pebbles"&&land.distance(x,z)<10.2)return;
    if(body&&runoff.some(p=>Math.hypot(x-p.x,z-p.z)<13))return;
    const base=(y??land.height(x,z))-sink;
    (lists[type]??=[]).push({x,y:base,z,scale,angle,tint,phase:random()*6.283});
    // Solid parts use the height the car is simulated at, not the drawn hills.
    if(!body||land.clearance(x,z)>90)return;
    const [r,tall,half=0]=body,steps=half?Math.max(1,Math.ceil(half/r)):0,floor=land.base(x,z);
    for(let k=-steps;k<=steps;k++){
      const along=steps?k/steps*half*scale:0;
      firm.push({x:x+Math.sin(angle)*along,z:z+Math.cos(angle)*along,r:r*scale,top:floor+tall*scale,foot:floor-3});
    }
  }
  const blocked=(x,z,r)=>solids.some(o=>(o.x-x)**2+(o.z-z)**2<(o.r+r)**2);
  function solid(type,x,z,r,options){solids.push({x,z,r});add(type,x,z,options);}
  const onLane=(x,z,r)=>theme.lanes.some(path=>path.some((p,i)=>{
    if(!i)return false;
    const a=path[i-1],dx=p[0]-a[0],dz=p[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)));
    return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t)<r;
  }));
  // The road as it is driven, for signs that face the driver.
  const ahead=(s,lateral)=>{
    const on=(s%surface.lap+surface.lap)%surface.lap,c=track.centerline(on),{left,right}=track.width(on),side=place(lateral,lateral<0?left:right);
    return {x:c.x+Math.cos(c.theta)*side,z:c.z-Math.sin(c.theta)*side,theta:c.theta,curve:c.curve};
  };

  // --- Landmarks, one place each -------------------------------------------
  for(const [type,x,z,r,turn] of theme.yards){
    if(typeof x==="number"){solid(type,x,z,r,{angle:turn});continue;}
    const p=beside(x.s,x.lat);solid(type,p.x,p.z,r,{angle:p.theta+turn});
  }
  // The heap of sawdust stands beside the hall and is as solid.
  for(const {x,z,angle} of lists.sawmill??[])firm.push({x:x+Math.cos(angle)*14.5+Math.sin(angle)*5,z:z-Math.sin(angle)*14.5+Math.cos(angle)*5,r:3.6,top:land.base(x,z)+3.6,foot:land.base(x,z)-3});
  for(const [x,z,a] of theme.jetties){
    let px=x,pz=z;
    for(let i=0;i<40&&lakeAt(px,pz)<-.5;i++){px+=Math.sin(a);pz+=Math.cos(a);}
    solid("jetty",px-Math.sin(a)*1.5,pz-Math.cos(a)*1.5,4,{angle:a,y:-1.0});
  }
  // Service park on the start straight.
  for(const [type,ds,lat,turn,r] of [["van",6,21,.12,3.4],["tentOrange",15,20.5,0,3.2],["van",25,22,-.1,3.4],["tent",34,20.5,0,3.2],
    ["van",44,22.5,.2,3.4],["tent",27,-20.5,0,3.2],["van",36,-22,.1,3.4]]){
    const p=beside(18+ds,lat);solid(type,p.x,p.z,r,{angle:p.theta+turn});
  }
  {
    // The arch grows with the road, so its legs stand where a car really hits them.
    const [from,to]=[-1,1].map(side=>ahead(surface.finish+40,side*ARCH_LEG)),x=(from.x+to.x)/2,z=(from.z+to.z)/2;
    const scale=Math.hypot(to.x-from.x,to.z-from.z)/(2*ARCH_LEG),y=land.base(x,z);
    add("arch",x,z,{angle:from.theta,y,scale});
    for(const leg of [from,to])firm.push({x:leg.x,z:leg.z,r:.75*scale,top:y+7*scale,foot:y-3});
  }
  // Boulders in the river on both sides of a ford show where the bed is.
  for(const at of track.fords??[])for(const side of [-1,1])for(let i=0;i<5;i++){
    const p=beside(at-11+i*5.5,side*(14.5+random()*7));
    if(!blocked(p.x,p.z,1.4))solid(random()<.6?"rock":"rockMoss",p.x,p.z,1.5,{scale:.8+random()*.7,sink:.1});
  }
  // Rock faces are solid, and a guard rail stands at every drop.
  for(const [from,to,side,rise] of theme.cuts??[]){
    if(rise>0)for(let s=from;s<=to;s+=5.5){
      const p=beside(s,side*(17.4+random()*1.6));
      if(!blocked(p.x,p.z,1))solid((theme.rocks??["rock","rockMoss"])[random()<.6?0:1],p.x,p.z,2.2,{scale:2.1+random()*1.1,angle:random()*6.28,sink:.5});
    }
    else rails.push([from,to,side]);
  }
  // Rally camps: campers in a row, a fire between them and people around it.
  for(const [s,lat,count] of theme.camps??[]){
    const side=Math.sign(lat);
    for(let i=0;i<count;i++){
      const at=s+(i-(count-1)/2)*11.5,p=beside(at,lat+random()*2),caravanTurn=random()<.3;
      if(blocked(p.x,p.z,4))continue;
      // The awning opens towards the road.
      solid(caravanTurn?"caravan":"camper",p.x,p.z,4.4,{angle:p.theta+(side>0?Math.PI:0)+(random()-.5)*.24});
      const q=beside(at+5.4,lat+side*(1.5+random()*4));
      if(!blocked(q.x,q.z,1.6))solid("dome",q.x,q.z,1.8,{scale:.95+random()*.3});
      const f=beside(at-1+random()*2,lat-side*6.2);
      if(land.clearance(f.x,f.z)<14)continue;
      if(i%2===0)solid("campfire",f.x,f.z,1.2,{scale:1.1});else solid("table",f.x,f.z,1.3,{angle:p.theta+random()});
      for(let k=0;k<4;k++){
        const a=random()*6.28,g=[f.x+Math.cos(a)*2.1,f.z+Math.sin(a)*2.1];
        if(land.clearance(...g)<13.6)continue;
        add("fan",...g,{scale:1.2+random()*.2,angle:a+Math.PI/2+Math.PI});solids.push({x:g[0],z:g[1],r:.8});
      }
    }
  }
  for(const [s0,s1,lat] of theme.cars??[])for(let s=s0;s<=s1;s+=3.4){
    const p=beside(s,lat+random()*.8);
    if(!blocked(p.x,p.z,1.8)&&random()<.86)solid("parked",p.x,p.z,2,{angle:p.theta+Math.PI/2+(random()-.5)*.12});
  }
  for(const [type,s,lat,turn=0] of theme.things??[]){
    const p=beside(s,lat);solid(type,p.x,p.z,type==="tower"?4:2.4,{angle:p.theta-Math.sign(lat)*Math.PI/2+(type==="turbine"?.5:turn)});
  }
  // Timber landings and one curious moose.
  for(const [s,lat,a] of theme.logs){
    const p=beside(s,lat);solid("logs",p.x,p.z,4.6,{angle:p.theta+Math.PI/2+(a-1.5)*.08});
  }
  if(theme.moose){const p=beside(...theme.moose);solid("moose",p.x,p.z,3,{angle:p.theta+1.9,scale:1.25});}
  // --- Trackside furniture --------------------------------------------------
  const crowd=(s,lat,n,spread=5)=>{
    for(let i=0;i<n;i++){
      const p=beside(s+(i-(n-1)/2)*1.05+(random()-.5)*.8,lat+Math.sign(lat)*random()*spread);
      if(land.clearance(p.x,p.z)<Math.abs(lat)-.8)continue;
      add(random()<.45?"fanCheer":"fan",p.x,p.z,{scale:1.22+random()*.2,angle:p.theta-Math.sign(lat)*Math.PI/2+(random()-.5)*.7});
      solids.push({x:p.x,z:p.z,r:1});
    }
  };
  const line=(type,s0,s1,step,lat,scale=1)=>{
    for(let s=s0;s<=s1;s+=step){
      const p=beside(s,lat);
      add(type,p.x,p.z,{angle:p.theta+Math.PI/2,scale});solids.push({x:p.x,z:p.z,r:1.4});
    }
  };
  // Tape in front, people behind it. Both jumps, the hairpin and the start.
  for(const [s0,s1,lat,n] of theme.crowds){
    const inner=Math.abs(lat)+2.0,step=4;
    line("tape",s0,s1,step,lat);crowd((s0+s1)/2,Math.sign(lat)*inner,n,4.6);
    if(n>14)crowd((s0+s1)/2+4,Math.sign(lat)*(inner+3.5),n,3);
  }
  for(const c of track.jumps)for(const side of [-1,1])for(const [ds,type] of [[-15,"flagSun"],[-5,"flagFox"],[5,"flagSun"],[15,"flagFox"]]){
    const p=ahead(c+ds,side*12.7);add(type,p.x,p.z,{angle:.2,scale:.95});
  }
  for(const side of [-1,1]){const p=ahead(surface.finish,side*12.2);add("flagFox",p.x,p.z,{angle:.2,scale:1.1});}
  for(const [type,s,lat] of theme.banners){
    const p=beside(s,lat);add(type,p.x,p.z,{angle:p.theta+Math.PI/2});solids.push({x:p.x,z:p.z,r:3});
  }
  // Bends: chevrons outside, tyre stacks at the apex. Straights: slim posts.
  let lastBoard=-99,lastTyres=-99;
  for(let s=0;s<surface.lap;s+=6){
    const p=ahead(s,0),bend=Math.abs(p.curve);
    if(bend>.0105&&s-lastBoard>=17){
      const side=-Math.sign(p.curve),q=ahead(s,side*12.6);
      add(p.curve>0?"board":"boardLeft",q.x,q.z,{angle:q.theta+side*.32,scale:1.15});solids.push({x:q.x,z:q.z,r:2});
      lastBoard=s;
    }
    if(bend>.0125&&s-lastTyres>=60){
      for(let i=-1;i<=1;i++){const q=ahead(s+i*1.5,Math.sign(p.curve)*11.7);add("tyres",q.x,q.z,{scale:1.05});}
      lastTyres=s;
    }
    if(s%(theme.bank?12:24)===0)for(const side of [-1,1]){const q=ahead(s,side*11.3);add("marker",q.x,q.z,{angle:p.theta,scale:theme.bank?1.9:1});}
  }
  // Fences along the pasture and the village, with gaps.
  for(const [s0,s1,lat,kind] of theme.fences)
    for(let s=s0;s<s1;s+=3.2){const p=beside(s,lat);if(!onLane(p.x,p.z,5)&&!blocked(p.x,p.z,1.2)){add(kind??theme.fence??"fence",p.x,p.z,{angle:p.theta+Math.PI/2});}}
  // --- Fields ---------------------------------------------------------------
  for(const f of theme.fields){
    const c=Math.cos(f.a),n=Math.sin(f.a),at=(u,v)=>[f.x+u*c+v*n,f.z-u*n+v*c];
    if(f.crop==="barley"){
      for(let u=-f.w+1.2;u<f.w;u+=2.3)for(let v=-f.d+1;v<f.d;v+=2.1){
        const [x,z]=at(u,v);
        if(land.clearance(x,z)>84||land.clearance(x,z)<13.5||Math.abs((u+f.w)%24-13)<1.7||blocked(x,z,1))continue;
        add("crop",x,z,{angle:f.a+(random()-.5)*.3,scale:.95+random()*.25});
      }
    } else for(let i=0;i<(f.crop==="stubble"?20:9);i++){
      const [x,z]=at((random()*1.7-.85)*f.w,(random()*1.7-.85)*f.d);
      if(land.clearance(x,z)<20||blocked(x,z,6)||lakeAt(x,z)>-4)continue;
      if(f.crop==="stubble")solid("bale",x,z,3,{scale:1.2});
      else solid("cow",x,z,3,{scale:1.25});
    }
  }
  // --- Woodland and ground cover -------------------------------------------
  const step=5.6;
  for(let z=CENTER.z-HALF+20;z<CENTER.z+HALF-20;z+=step)for(let x=CENTER.x-HALF+20;x<CENTER.x+HALF-20;x+=step){
    const px=x+random()*step,pz=z+random()*step,d=land.clearance(px,pz),roll=random();
    if(d<15.5||d>200)continue;
    const place=land.section(px+(noise(px*.03,pz*.03)-.5)*60,pz+(noise(px*.03+5,pz*.03)-.5)*60),wood=theme.woods[place];
    // Beyond the first belts everything thickens into forest.
    const clump=noise(px*.03+31,pz*.03+7),far=Math.max(0,Math.min(1,(d-70)/60));
    let chance=wood[0]*(clump>.62-wood[0]*.42?1:.10);
    chance=chance+(1-chance)*far*.62;
    if(d>125)chance*=.62;
    if(roll>chance||theme.glades?.some(([gx,gz,r])=>(px-gx)**2+(pz-gz)**2<r*r))continue;
    const type=pick(far>.7&&random()<.6?theme.far:wood[1]);
    const scale=.70+random()*.55;
    if(fieldAt(px,pz,3)||lakeAt(px,pz)>-3||onLane(px,pz,5.5)||blocked(px,pz,2.4))continue;
    add(type,px,pz,{scale});
  }
  for(let s=0;s<surface.lap;s+=1.15)for(const side of [-1,1]){
    // Verge grass hugs the shoulder, taller cover further out.
    for(let k=0;k<6;k++){
      if(theme.grass<1&&random()>theme.grass)continue;
      const lat=side*(k>1?12.6+random()*19:11.1+random()*1.7),p=beside(s+random(),lat),d=land.clearance(p.x,p.z);
      if(d<10.9||noise(p.x*.11,p.z*.11)<(k>1?.40:.22)||lakeAt(p.x,p.z)>-1.5||onLane(p.x,p.z,3.2)||fieldAt(p.x,p.z,1))continue;
      add("tuft",p.x,p.z,{scale:.75+random()*.65});
    }
    if(!theme.bank&&random()<.55){const p=beside(s,side*(8.6+random()*3.2));add("pebbles",p.x,p.z,{scale:.7+random()*.8});}
    if(random()<.30){
      const p=beside(s,side*(15+random()*26)),place=land.section(p.x,p.z),d=land.clearance(p.x,p.z);
      if(d<14||fieldAt(p.x,p.z,1.5)||lakeAt(p.x,p.z)>-2||onLane(p.x,p.z,4)||blocked(p.x,p.z,1.6))continue;
      const kinds=theme.floor[place];
      add(pick(kinds),p.x,p.z,{scale:.55+random()*(place===theme.bigRocks?1.3:.75),sink:.08});
    }
    if(random()<.05&&land.section(beside(s,side*20).x,beside(s,side*20).z)===theme.bigRocks){
      const p=beside(s,side*(21+random()*14));
      if(land.clearance(p.x,p.z)>19)add(theme.rocks?.[0]??"rock",p.x,p.z,{scale:2+random()*1.6,sink:.3});
    }
  }
  for(let i=0;i<theme.reeds;i++){
    const x=CENTER.x+(random()-.5)*640,z=CENTER.z+(random()-.5)*640,l=lakeAt(x,z);
    if(l>-1.6&&l<1.0&&land.clearance(x,z)>15&&noise(x*.06,z*.06)>.40&&!blocked(x,z,1.5))add("reeds",x,z,{y:land.water(x,z)+.1,scale:.8+random()*.6});
  }
  // --- Richer ground, from a seed of its own: nothing here is solid, so the
  // simulated course stays exactly what it was ----------------------------------
  {
    const extra=createRandom(5113);
    const sow=(type,x,z,scale,tint=extra())=>(lists[type]??=[]).push({x,y:land.height(x,z),z,scale,angle:extra()*6.283,tint,phase:extra()*6.283});
    const free=(x,z,near)=>land.clearance(x,z)>near&&land.distance(x,z)>near&&lakeAt(x,z)<-1.5&&!onLane(x,z,3)&&!fieldAt(x,z,1);
    for(let s=0;s<surface.lap;s+=1.15)for(const side of [-1,1]){
      for(let k=0;k<4;k++){
        if(theme.grass<1&&extra()>theme.grass)continue;
        const p=beside(s+extra(),side*(11.3+extra()*extra()*22));
        if(free(p.x,p.z,11)&&noise(p.x*.11,p.z*.11)>.30)sow("tuft",p.x,p.z,.55+extra()*.75);
      }
      // Flowers grow in patches.
      if(theme.flowers&&extra()<.55){
        const p=beside(s+extra(),side*(12+extra()*15));
        if(free(p.x,p.z,11.6)&&noise(p.x*.05+60,p.z*.05)>.54)sow("flowers",p.x,p.z,.8+extra()*.6);
      }
      if(theme.ferns&&extra()<.40){
        const p=beside(s+extra(),side*(14+extra()*16));
        if(free(p.x,p.z,13)&&theme.woods[land.section(p.x,p.z)]?.[0]>.6)sow("fern",p.x,p.z,.7+extra()*.7);
      }
    }
  }
  // --- Bridges and power lines: one mesh with sagging wires, poles instanced ------------
  const wires=createMesh();
  wires.paint([.13,.13,.16]);
  for(const route of theme.wires){
    route.forEach(([x,z],i)=>{
      const n=route[Math.min(i+1,route.length-1)],p=route[Math.max(i-1,0)],angle=Math.atan2(n[0]-p[0],n[1]-p[1]);
      solid("pole",x,z,1.5,{angle});
      if(!i)return;
      const a=route[i-1],ya=land.height(a[0],a[1])+8.9,yb=land.height(x,z)+8.9,dir=Math.atan2(x-a[0],z-a[1]);
      for(const off of [-1.4,0,1.4]){
        const ox=Math.cos(dir)*off,oz=-Math.sin(dir)*off,W=.045,N=8;
        for(let k=0;k<N;k++){
          const P=t=>[a[0]+(x-a[0])*t+ox,ya+(yb-ya)*t-1.5*4*t*(1-t),a[1]+(z-a[1])*t+oz];
          const p0=P(k/N),p1=P((k+1)/N),dx=Math.cos(dir)*W,dz=-Math.sin(dir)*W;
          const A=[p0[0]-dx,p0[1],p0[2]-dz],B=[p0[0]+dx,p0[1],p0[2]+dz],C=[p1[0]+dx,p1[1],p1[2]+dz],D=[p1[0]-dx,p1[1],p1[2]-dz];
          wires.quad(A,B,C,D).quad(D,C,B,A);
        }
      }
    });
  }
  buildBridges(surface,land,wires,firm,rails);
  return {lists,fixed:wires,solids:firm};
}
