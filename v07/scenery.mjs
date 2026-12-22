// Places every prop once, from a fixed seed. Returns plain instance lists;
// the renderer sorts them into cells and draws each prop type instanced.
import {circuit} from "./circuit.mjs";
import {CENTER,HALF,createRandom,fieldAt,lakeAt,noise,FIELDS} from "./land.mjs";
import {LANES} from "./textures.mjs";
import {createMesh} from "./mesh.mjs";

export function dressCourse(surface,land){
  const lists={}, random=createRandom(97633), solids=[];
  const pick=list=>list[Math.floor(random()*list.length)];
  function add(type,x,z,{scale=1,angle=random()*6.283,tint=random(),sink=0,y=null}={}){
    (lists[type]??=[]).push({x,y:(y??land.height(x,z))-sink,z,scale,angle,tint,phase:random()*6.283});
  }
  const blocked=(x,z,r)=>solids.some(o=>(o.x-x)**2+(o.z-z)**2<(o.r+r)**2);
  function solid(type,x,z,r,options){solids.push({x,z,r});add(type,x,z,options);}
  const onLane=(x,z,r)=>LANES.some(path=>path.some((p,i)=>{
    if(!i)return false;
    const a=path[i-1],dx=p[0]-a[0],dz=p[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)));
    return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t)<r;
  }));
  // The fixed camera looks north, so a tall prop south of the road hides what is behind it.
  function hidesRoad(x,z,height){
    for(let t=0;t<=height*1.12+1;t+=1)if(land.distance(x,z+t)<10.8)return true;
    return false;
  }
  const beside=(s,lateral)=>{
    const c=circuit.centerline((s%surface.lap+surface.lap)%surface.lap);
    return {x:c.x+Math.cos(c.theta)*lateral,z:c.z-Math.sin(c.theta)*lateral,theta:c.theta,curve:c.curve};
  };

  // --- Landmarks, one place each -------------------------------------------
  const yard=(type,x,z,r,angle,options={})=>solid(type,x,z,r,{angle,...options});
  // Farm by the start: barn, shed and bales west of the road, service park east.
  yard("barn",-304,-190,11,.12);yard("shed",-287,-208,4,1.5);yard("cottage",-330,-216,7,1.2);
  yard("barn",-300,150,11,-.3);yard("villa",-206,146,8,.4);yard("shed",-196,130,4,.2);
  // Village on the north-east corner.
  yard("villa",304,258,8,.5);yard("cottage",326,248,7,1.9);yard("cottage",322,276,7,.2);yard("shed",300,238,4,1.0);
  yard("barn",352,280,11,1.3);
  // Lakeside sauna with a jetty, and one on the infield lake.
  yard("cottage",168,-6,7,2.2);yard("shed",171,-26,4,1.7);
  yard("cottage",96,178,7,.9);yard("cottage",-168,-330,7,.7);
  for(const [x,z,a] of [[166,-37,1.45],[92,163,3.6]]){
    let px=x,pz=z;
    for(let i=0;i<40&&lakeAt(px,pz)<-.5;i++){px+=Math.sin(a);pz+=Math.cos(a);}
    solid("jetty",px-Math.sin(a)*1.5,pz-Math.cos(a)*1.5,4,{angle:a,y:-1.0});
  }
  // Service park on the start straight.
  for(const [type,ds,lat,turn,r] of [["van",6,21,.12,3.4],["tentOrange",15,20.5,0,3.2],["van",25,22,-.1,3.4],["tent",34,20.5,0,3.2],
    ["van",44,22.5,.2,3.4],["tent",27,-20.5,0,3.2],["van",36,-22,.1,3.4]]){
    const p=beside(18+ds,lat);solid(type,p.x,p.z,r,{angle:p.theta+turn});
  }
  {const p=beside(58,0);add("arch",p.x,p.z,{angle:p.theta,y:0});}
  // Timber landing in the spruce section.
  for(const [s,lat,a] of [[690,19.5,1.6],[699,20,1.5],[812,-20,0],[905,20,.2],[1712,21,.9]]){
    const p=beside(s,lat);solid("logs",p.x,p.z,4.6,{angle:p.theta+Math.PI/2+(a-1.5)*.08});
  }
  {const p=beside(655,-24);solid("moose",p.x,p.z,3,{angle:p.theta+1.9,scale:1.25});}
  // --- Trackside furniture --------------------------------------------------
  const crowd=(s,lat,n,spread=5)=>{
    for(let i=0;i<n;i++){
      const p=beside(s+(i-(n-1)/2)*1.05+(random()-.5)*.8,lat+Math.sign(lat)*random()*spread);
      if(land.distance(p.x,p.z)<Math.abs(lat)-.8)continue;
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
  for(const [s0,s1,lat,n] of [[24,66,13.6,16],[196,244,-13.8,26],[206,238,13.8,14],[512,560,-14,16],[1336,1400,14.2,34],
    [1640,1684,-14.4,18],[1990,2034,-13.8,26],[2000,2026,13.8,12]]){
    const inner=Math.abs(lat)+2.0,step=4*(1+Math.sign(lat)*0);
    line("tape",s0,s1,step,lat);crowd((s0+s1)/2,Math.sign(lat)*inner,n,4.6);
    if(n>14)crowd((s0+s1)/2+4,Math.sign(lat)*(inner+3.5),n,3);
  }
  for(const c of [circuit.crest,circuit.crest2])for(const side of [-1,1])for(const [ds,type] of [[-15,"flagSun"],[-5,"flagFox"],[5,"flagSun"],[15,"flagFox"]]){
    const p=beside(c+ds,side*12.7);add(type,p.x,p.z,{angle:.2,scale:.95});
  }
  for(const side of [-1,1]){const p=beside(18,side*12.2);add("flagFox",p.x,p.z,{angle:.2,scale:1.1});}
  for(const [type,s,lat] of [["bannerA",76,-13.4],["bannerB",84,-13.4],["bannerA",92,-13.4],["bannerB",268,13.4],["bannerA",276,13.4],
    ["bannerB",1410,13.8],["bannerA",1418,13.8],["bannerA",1696,-14],["bannerB",1704,-14],["bannerB",2060,-13.6],["bannerA",2068,-13.6]]){
    const p=beside(s,lat);add(type,p.x,p.z,{angle:p.theta+Math.PI/2});solids.push({x:p.x,z:p.z,r:3});
  }
  // Bends: chevrons outside, tyre stacks at the apex. Straights: slim posts.
  let lastBoard=-99,lastTyres=-99;
  for(let s=0;s<surface.lap;s+=6){
    const p=beside(s,0),bend=Math.abs(p.curve);
    if(bend>.0105&&s-lastBoard>=17){
      const side=-Math.sign(p.curve),q=beside(s,side*12.6);
      add(p.curve>0?"board":"boardLeft",q.x,q.z,{angle:q.theta+side*.32,scale:1.15});solids.push({x:q.x,z:q.z,r:2});
      lastBoard=s;
    }
    if(bend>.0125&&s-lastTyres>=60){
      for(let i=-1;i<=1;i++){const q=beside(s+i*1.5,Math.sign(p.curve)*11.7);add("tyres",q.x,q.z,{scale:1.05});}
      lastTyres=s;
    }
    if(s%24===0)for(const side of [-1,1]){const q=beside(s,side*11.3);add("marker",q.x,q.z,{angle:p.theta});}
  }
  // Fences along the pasture and the village, with gaps.
  for(const [s0,s1,lat] of [[86,190,16.5],[250,330,17],[960,1010,17.5],[1030,1088,-17.5],[1840,1905,17]])
    for(let s=s0;s<s1;s+=3.2){const p=beside(s,lat);if(!onLane(p.x,p.z,5)&&!blocked(p.x,p.z,1.2)){add("fence",p.x,p.z,{angle:p.theta+Math.PI/2});}}
  // --- Fields ---------------------------------------------------------------
  for(const f of FIELDS){
    const c=Math.cos(f.a),n=Math.sin(f.a),at=(u,v)=>[f.x+u*c+v*n,f.z-u*n+v*c];
    if(f.crop==="barley"){
      for(let u=-f.w+1.2;u<f.w;u+=2.3)for(let v=-f.d+1;v<f.d;v+=2.1){
        const [x,z]=at(u,v);
        if(land.distance(x,z)>84||land.distance(x,z)<13.5||Math.abs((u+f.w)%24-13)<1.7||blocked(x,z,1))continue;
        add("crop",x,z,{angle:f.a+(random()-.5)*.3,scale:.95+random()*.25});
      }
    } else for(let i=0;i<(f.crop==="stubble"?20:9);i++){
      const [x,z]=at((random()*1.7-.85)*f.w,(random()*1.7-.85)*f.d);
      if(land.distance(x,z)<20||blocked(x,z,6)||lakeAt(x,z)>-4)continue;
      if(f.crop==="stubble")solid("bale",x,z,3,{scale:1.2});
      else solid("cow",x,z,3,{scale:1.25});
    }
  }
  // --- Woodland and ground cover -------------------------------------------
  const WOODS={
    farm:[.30,["birchGreen","birchGold","spruceWide","rowan"]],
    birch:[.92,["birchGold","birchGreen","birchGold","birchGreen","birchGold","rowan","spruceWide","spruceTall"]],
    spruce:[1.0,["spruceTall","spruceTall","spruceWide","spruceTall","pine"]],
    village:[.34,["birchGreen","rowan","spruceWide","birchGold"]],
    lake:[.50,["pine","birchGreen","spruceTall","pine"]],
    ridge:[.52,["pine","pine","spruceWide","pine"]],
    hay:[.24,["birchGold","rowan","spruceWide","birchGreen"]]
  };
  const step=5.6;
  for(let z=CENTER.z-HALF+20;z<CENTER.z+HALF-20;z+=step)for(let x=CENTER.x-HALF+20;x<CENTER.x+HALF-20;x+=step){
    const px=x+random()*step,pz=z+random()*step,d=land.distance(px,pz),roll=random();
    if(d<15.5||d>200)continue;
    const place=land.section(px+(noise(px*.03,pz*.03)-.5)*60,pz+(noise(px*.03+5,pz*.03)-.5)*60),wood=WOODS[place];
    // Beyond the first belts everything thickens into forest.
    const clump=noise(px*.03+31,pz*.03+7),far=Math.max(0,Math.min(1,(d-70)/60));
    let chance=wood[0]*(clump>.62-wood[0]*.42?1:.10);
    chance=chance+(1-chance)*far*.62;
    if(d>125)chance*=.62;
    if(roll>chance)continue;
    const type=pick(far>.7&&random()<.6?["spruceTall","spruceWide","pine"]:wood[1]);
    const scale=.70+random()*.55, height={spruceTall:10.5,pine:9.5,spruceWide:7.6}[type]??8.4;
    if(fieldAt(px,pz,3)||lakeAt(px,pz)>-3||onLane(px,pz,5.5)||blocked(px,pz,2.4)||(d<34&&hidesRoad(px,pz,height*scale)))continue;
    add(type,px,pz,{scale});
  }
  for(let s=0;s<surface.lap;s+=1.15)for(const side of [-1,1]){
    // Verge grass hugs the shoulder, taller cover further out.
    for(let k=0;k<6;k++){
      const lat=side*(k>1?12.6+random()*19:11.1+random()*1.7),p=beside(s+random(),lat),d=land.distance(p.x,p.z);
      if(d<10.9||noise(p.x*.11,p.z*.11)<(k>1?.40:.22)||lakeAt(p.x,p.z)>-1.5||onLane(p.x,p.z,3.2)||fieldAt(p.x,p.z,1))continue;
      add("tuft",p.x,p.z,{scale:.75+random()*.65});
    }
    if(random()<.55){const p=beside(s,side*(8.6+random()*3.2));add("pebbles",p.x,p.z,{scale:.7+random()*.8});}
    if(random()<.30){
      const p=beside(s,side*(15+random()*26)),place=land.section(p.x,p.z),d=land.distance(p.x,p.z);
      if(d<14||fieldAt(p.x,p.z,1.5)||lakeAt(p.x,p.z)>-2||onLane(p.x,p.z,4)||blocked(p.x,p.z,1.6))continue;
      const kinds={farm:["shrub","rock","tuft"],birch:["shrubRed","shrub","rockMoss"],spruce:["stump","rockMoss","rockMoss","shrub"],
        village:["shrub","shrubRed","rock"],lake:["rock","shrub","rockMoss"],ridge:["rock","rock","heather","heather","rockMoss"],hay:["shrub","rock","shrubRed"]}[place];
      add(pick(kinds),p.x,p.z,{scale:.55+random()*(place==="ridge"?1.3:.75),sink:.08});
    }
    if(random()<.05&&land.section(beside(s,side*20).x,beside(s,side*20).z)==="ridge"){
      const p=beside(s,side*(21+random()*14));
      if(land.distance(p.x,p.z)>19&&!hidesRoad(p.x,p.z,4))add("rock",p.x,p.z,{scale:2+random()*1.6,sink:.3});
    }
  }
  for(let i=0;i<5200;i++){
    const x=CENTER.x+(random()-.5)*640,z=CENTER.z+(random()-.5)*640,l=lakeAt(x,z);
    if(l>-1.6&&l<1.0&&land.distance(x,z)>15&&noise(x*.06,z*.06)>.40&&!blocked(x,z,1.5))add("reeds",x,z,{y:-1.05,scale:.8+random()*.6});
  }
  // --- Power lines: one mesh with sagging wires, poles instanced ------------
  const wires=createMesh();
  wires.paint([.13,.13,.16]);
  for(const route of [
    [[-74,-392],[-74,-344],[-73,-293],[-71,-218],[-70,-172],[-69,-126],[-68,-80]],
    [[318,36],[313,84],[310,132],[307,180],[318,226],[338,266],[352,312]]
  ]){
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
  return {lists,wires};
}
