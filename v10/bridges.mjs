// Bridges in world coordinates: decks that carry the course, and two that go
// over it. They are drawn as one mesh and give their pillars to the solids.
import {mixColor} from "./mesh.mjs";
import {place} from "./widths.mjs";
import {createRandom} from "./noise.mjs";
const CONCRETE=[.60,.59,.57],EDGE=[.72,.71,.68],RAIL=[.93,.91,.86],STEEL=[.34,.40,.46],BRICK=[.47,.36,.31],WOOD=[.50,.36,.24];

export function buildBridges(surface,land,m,solids,rails=[]){
  const both=(a,b,c,d)=>m.quad(a,b,c,d).quad(d,c,b,a);
  const {rows,track}=surface, HALF=11.9;
  // --- Decks the course drives on -------------------------------------------
  const spans=[];
  rows.forEach((row,i)=>{
    if(!row.deck)return;
    if(!rows[(i-1+rows.length)%rows.length].deck)spans.push([]);
    spans.at(-1)?.push(row);
  });
  const at=(row,lateral,down=0)=>{
    const across=place(lateral,lateral<0?row.left:row.right);
    return [row.x+Math.cos(row.theta)*across,row.height+row.bank*across-down,row.z-Math.sin(row.theta)*across];
  };
  for(const span of spans){
    const marks=span.filter((_,i)=>i%4===0);
    if(marks.at(-1)!==span.at(-1))marks.push(span.at(-1));
    marks.forEach((row,i)=>{
      const next=marks[i+1];
      for(const side of [-1,1]){
        const post=at(row,side*(HALF-.25));
        m.paint(RAIL).box(post[0],post[1]+.55,post[2],.22,1.2,.22);
        if(!next)continue;
        m.paint(EDGE);both(at(row,side*HALF,.02),at(next,side*HALF,.02),at(next,side*HALF,1.3),at(row,side*HALF,1.3));
        for(const up of [.55,1.05]){
          m.paint(up>1?[.95,.36,.12]:RAIL);
          both(at(row,side*(HALF-.25),-up),at(next,side*(HALF-.25),-up),at(next,side*(HALF-.25),-up-.2),at(row,side*(HALF-.25),-up-.2));
        }
      }
      if(!next)return;
      m.paint(CONCRETE);both(at(row,-HALF,1.3),at(next,-HALF,1.3),at(next,HALF,1.3),at(row,HALF,1.3));
      if(i%3!==1)return;
      for(const side of [-1,1]){
        const p=at(row,side*7.6,1.3),foot=land.height(p[0],p[2]);
        // Leave the road below free.
        if(land.distance(p[0],p[2])<13.5||p[1]-foot<1)continue;
        m.paint(CONCRETE).tube(p[0],foot-1,p[2],.95,p[1],.80,8);
        solids.push({x:p[0],z:p[2],r:.95,top:p[1],foot:-1e3});
      }
    });
    // Abutments close the bank at both ends.
    for(const row of [span[0],span.at(-1)]){
      m.paint(BRICK);both(at(row,-HALF,0),at(row,HALF,0),at(row,HALF,9),at(row,-HALF,9));
    }
  }
  // --- Bridges over the course ----------------------------------------------
  const frame=(s,build)=>{
    const p=land.beside(s,0),c=Math.cos(p.theta),n=Math.sin(p.theta),y=land.base(p.x,p.z);
    // u along the bridge (across the road), v along the road.
    const P=(u,h,v)=>[p.x+c*u+n*v,y+h,p.z-n*u+c*v];
    const slab=(u0,u1,h0,h1,v0,v1)=>{
      const q=(h,v)=>[P(u0,h,v),P(u1,h,v)];
      const [a,b]=q(h1,v0),[d,e]=q(h1,v1),[f,g]=q(h0,v0),[i,j]=q(h0,v1);
      both(a,b,e,d);both(f,g,j,i);both(a,b,g,f);both(d,e,j,i);both(a,d,i,f);both(b,e,j,g);
    };
    const pier=(u,r,top)=>{const [x,,z]=P(u,0,0);solids.push({x,z,r,top:y+top,foot:-1e3});};
    build({P,slab,pier});
  };
  for(const {s,kind} of land.theme.overpasses??[])frame(s,({P,slab,pier})=>{
    if(kind==="foot"){
      // Timber footbridge with stairs, a banner and room to watch.
      m.paint(WOOD);slab(-15.5,15.5,8.2,8.6,-1.5,1.5);
      for(const v of [-1.5,1.5]){m.paint(WOOD);slab(-15.5,15.5,9.35,9.5,v-.06,v+.06);for(let u=-15;u<=15;u+=3)slab(u-.07,u+.07,8.6,9.4,v-.06,v+.06);}
      for(const u of [-14,14]){m.paint(WOOD);for(const v of [-1.3,1.3])slab(u-.22,u+.22,-2,8.2,v-.22,v+.22);slab(u-.1,u+.1,4,4.3,-1.3,1.3);pier(u,1.5,8);}
      for(const side of [-1,1])for(let k=0;k<11;k++){m.paint(WOOD);const u=side*(15.5+k*.75);slab(Math.min(u,u+side*.75),Math.max(u,u+side*.75),8.3-k*.78,8.5-k*.78,-1.3,1.3);}
      m.print("ridge",P(-7,7.0,-1.6),P(7,7.0,-1.6),P(7,8.5,-1.6),P(-7,8.5,-1.6));m.print("ridge",P(7,7.0,1.6),P(-7,7.0,1.6),P(-7,8.5,1.6),P(7,8.5,1.6));
      return;
    }
    // Railway: steel girders on brick piers, and a goods train waiting on top.
    const L=62;
    m.paint(BRICK);
    for(const u of [-46,-30,-15,15,30,46]){slab(u-1.3,u+1.3,-7,8.4,-2.6,2.6);pier(u,2.4,8);}
    m.paint(STEEL);slab(-L,L,8.4,9.5,-2.5,-2.1);slab(-L,L,8.4,9.5,2.1,2.5);slab(-L,L,8.7,9.0,-2.3,2.3);
    m.paint([.55,.50,.46]);for(const v of [-.8,.8])slab(-L,L,9.0,9.2,v-.08,v+.08);
    let u=-40;
    const car=(length,color,height,roof)=>{
      m.paint([.10,.10,.12]);slab(u+.4,u+length-.4,9.3,9.9,-1.1,1.1);
      m.paint(color,"paint");slab(u,u+length,9.9,9.9+height,-1.45,1.45);
      m.paint(roof);slab(u+.1,u+length-.1,9.9+height,10.15+height,-1.2,1.2);u+=length+.8;
    };
    for(const color of [[.62,.25,.16],[.27,.42,.36],[.62,.25,.16],[.72,.58,.30]])car(13,color,2.7,[.30,.29,.30]);
    m.paint([1,.36,.08],"paint");car(15,[.90,.30,.08],3.0,[.92,.90,.86]);
    m.paint([.13,.19,.26],"glass");slab(u-3.2,u-1.4,11.6,12.5,-1.5,1.5);
  });
  // A rock gallery: solid rock on the land side, pillars and daylight towards the sea.
  if(track.roof){
    const [from,to]=track.roof,inland=track.reverse?-1:1,random=createRandom(61),R=[.74,.69,.59],D=[.50,.46,.39];
    const steps=Math.round((to-from)/4),ring=k=>{
      const c=track.centerline(from+(to-from)*k/steps),y=surface.sampleRoad(from+(to-from)*k/steps,0).y;
      return (u,h)=>[c.x+Math.cos(c.theta)*u*inland,y+h,c.z-Math.sin(c.theta)*u*inland];
    };
    // Where the outline of the rock runs, from the sea edge over the top to the hill.
    const outline=()=>[[-14.2,8.1],[-14.8+random(),10.6+random()*1.2],[-9+random()*2,13+random()*1.6],[0,14+random()*2.2],[10,15.5+random()*2],[21,16+random()*2],[27,13]];
    const inner=[[-14.2,8.1],[-9,8.5],[0,8.8],[9,8.4],[13.2,6.6],[13.6,-1]];
    let P=ring(0),top=outline();
    const cap=(Q,shape)=>{
      m.paint(R);
      for(let i=0;i<shape.length-1;i++){const a=Math.min(i,5),b=Math.min(i+1,4);both(Q(...inner[Math.min(a,4)]),Q(...shape[i]),Q(...shape[i+1]),Q(...inner[b]));}
      both(Q(13.2,6.6),Q(27,13),Q(27,-2),Q(13.6,-1));
      // Boulders break the straight edge of the mouth.
      const boulder=(u,h,r)=>{const [x,y,z]=Q(u,h);m.paint(mixColor(D,[.86,.81,.71],.45+random()*.5)).blob(x,y,z,r*1.2,r,r*1.1,random,.30,0,1);};
      for(const [u,h] of shape)boulder(u,h-.6,1.5+random()*.8);
      for(const [u,h] of [[-12,10.9],[-5,11.4],[2,11.8],[9,11.4],[15.5,9],[16.2,5.4],[16.4,1.6],[-14.6,9]])boulder(u+random(),h,1.1+random()*.7);
    };
    cap(P,top);
    for(let k=0;k<steps;k++){
      const Q=ring(k+1),next=outline();
      for(let i=0;i<top.length-1;i++){m.paint(mixColor(D,R,.45+random()*.55));both(P(...top[i]),Q(...next[i]),Q(...next[i+1]),P(...top[i+1]));}
      for(let i=0;i<inner.length-1;i++){m.paint(D.map(c=>c*(.80+random()*.07)));both(P(...inner[i]),Q(...inner[i]),Q(...inner[i+1]),P(...inner[i+1]));}
      if(k%2===0){
        const [x,y,z]=P(-13.6,0);
        m.paint(R).tube(x,y-2,z,1.25,y+8.4,.95,7);
        solids.push({x,z,r:1.2,top:y+8,foot:-1e3});
      }
      const [x,y,z]=P(14.6,0);solids.push({x,z,r:2.2,top:y+8,foot:-1e3});
      P=Q;top=next;
    }
    cap(P,top);
  }
  // Steel guard rails along the drops.
  for(const [from,to,side] of rails){
    let last=null;
    for(let s=from-8;s<=to+8;s+=2){
      const {x,z}=land.beside(s,side*12.9);
      if(land.clearance(x,z)<12)continue;
      const y=land.base(x,z)+(land.distance(x,z)<land.flat?0:land.relief(x,z));
      solids.push({x,z,r:.4,top:y+1,foot:y-3});
      if((s-from)%4===0)m.paint(STEEL).box(x,y+.35,z,.16,1.1,.16);
      if(last){
        m.paint([.80,.82,.85]);
        const [a,h,b]=last;both([a,h+.62,b],[x,y+.62,z],[x,y+.98,z],[a,h+.98,b]);
      }
      last=[x,y,z];
    }
  }
  // Nothing drives into the end of a deck from below, or in where the land
  // rises too close under it.
  for(const span of spans)for(const [i,row] of span.entries())for(let lateral=-10;(i%2===0||i===span.length-1)&&lateral<=10;lateral+=2.5){
    const [x,y,z]=at(row,lateral);
    if(i&&i<span.length-2&&y-land.base(x,z)>3.6)continue;
    solids.push({x,z,r:1.2,top:y-1.4,foot:-1e3});
  }
  // The bank beside each end is steep as well: stop at its foot, not inside it.
  for(const span of spans)for(const [row,step] of [[span[0],-1],[span.at(-1),1]]){
    const bank=rows[(rows.indexOf(row)+step+rows.length)%rows.length];
    for(let lateral=-22.5;lateral<=22.5;lateral+=2.5){
      if(Math.abs(lateral)<12)continue;
      const [x,,z]=at(row,lateral),y=surface.sampleRoad(bank.s,lateral).y;
      if(y-land.base(x,z)>1.2)solids.push({x,z,r:1.2,top:y-1.4,foot:-1e3});
    }
  }
}
