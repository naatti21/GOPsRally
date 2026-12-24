// The rider: a posed figure on a board, built from a few stretched shapes each frame.
import {frame} from "./wave.mjs";
const SKIN=[.62,.36,.22],HAIR=[.13,.07,.05],SUIT=[.07,.16,.24],SHORT=[.92,.25,.12],WING=[1,.62,.10],WINGB=[.90,.20,.14],WHITE=[1,1,1];
const V=()=>[0,0,0],set=(o,x,y,z)=>{o[0]=x;o[1]=y;o[2]=z;return o;};
const unit=o=>{const l=Math.hypot(o[0],o[1],o[2])||1;o[0]/=l;o[1]/=l;o[2]/=l;return o;};
const cross=(o,a,b)=>set(o,a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]);
export function createRider(g){
  const m=new Float32Array(16),fr={},F=[1,0,0],U=[0,1,0],R=[0,0,1],f=V(),u=V(),r=V(),t=V(),tf=V(),tu=V(),pos=V();
  const pose={crouch:.4,wing:0,lean:0,side:1,tuck:0,reach:0};
  const pt={ff:V(),bf:V(),hip:V(),chest:V(),neck:V(),head:V(),fk:V(),bk:V(),fs:V(),bs:V(),fe:V(),be:V(),fh:V(),bh:V(),fh2:V(),hipF:V(),hipB:V()};
  const world=(o,x,y,z)=>{for(let i=0;i<3;i++)o[i]=pos[i]+f[i]*x+u[i]*y+r[i]*z;return o;};
  const a=V(),b=V(),c=V();
  function part(name,p,q,rad,rad2){ // stretch a shape from p to q
    set(a,q[0]-p[0],q[1]-p[1],q[2]-p[2]);const len=Math.hypot(...a)||1e-4;a[0]/=len;a[1]/=len;a[2]/=len;
    cross(b,a,f);if(Math.hypot(...b)<.05)cross(b,a,r);unit(b);cross(c,b,a);rad2=rad2||rad;
    for(let i=0;i<3;i++){m[i]=c[i]*rad2;m[4+i]=a[i]*len;m[8+i]=b[i]*rad;m[12+i]=p[i];}m[15]=1;g.draw(name,m);
  }
  function ball(p,rad){m.fill(0);m[0]=m[5]=m[10]=rad;m[15]=1;m[12]=p[0];m[13]=p[1];m[14]=p[2];g.draw("ball",m);}
  function joint(o,p,q,len,pole){ // middle joint of a two-bone limb with equal bones
    set(a,q[0]-p[0],q[1]-p[1],q[2]-p[2]);const d=Math.hypot(...a),h=Math.sqrt(Math.max(.0004,len*len-d*d/4));
    const k=(pole[0]*a[0]+pole[1]*a[1]+pole[2]*a[2])/(d*d||1);set(b,pole[0]-a[0]*k,pole[1]-a[1]*k,pole[2]-a[2]*k);unit(b);
    for(let i=0;i<3;i++)o[i]=p[i]+a[i]/2+b[i]*h;return o;
  }
  const ease=(k,v,s)=>{pose[k]+=(v-pose[k])*s;};
  const pole=V();
  return {
    reset(){set(F,1,0,0);set(U,0,1,0);},
    draw(s,dt){
      const q=Math.min(1,dt*10);
      if(s.mode==="air"){
        const climb=Math.atan2(s.vy,s.vx+3)*(.75-.5*s.wing);
        set(tf,Math.cos(climb),Math.sin(climb),.12);set(tu,-Math.sin(climb)*.8,Math.cos(climb),.35);
        ease("crouch",s.flipT>0?1:s.wing>.3?.28:.62,q);ease("lean",0,q);
      }else if(s.mode==="wipe"){
        const w=s.wipe*7;set(tf,Math.cos(w),Math.sin(w),.3);set(tu,-Math.sin(w),Math.cos(w),.2);ease("crouch",.7,q);
      }else{
        frame(s.d,s.p,s.H,s.k,fr);const ch=Math.cos(s.h),sh=Math.sin(s.h);
        set(tf,fr.X*ch,fr.Y*ch+fr.ty*sh,fr.Z*ch+fr.tz*sh);set(tu,fr.nx,fr.ny,fr.nz);
        ease("lean",Math.max(-1,Math.min(1,s.w/3)),q);ease("crouch",s.covered?.95:.35+.4*Math.abs(pose.lean)+.35*s.stall,q);
      }
      const k=1-Math.exp(-dt*(s.mode==="ride"?20:9));for(let i=0;i<3;i++){F[i]+=(tf[i]-F[i])*k;U[i]+=(tu[i]-U[i])*k;}
      unit(F);cross(R,F,U);unit(R);cross(U,R,F);unit(U);
      ease("wing",s.wing,q);ease("reach",s.covered?1:0,q);ease("side",s.switch,Math.min(1,dt*7));
      // Spin about the rider's up axis, flip about the right axis, lean into turns.
      const yaw=s.mode==="air"?s.spin:s.yaw,cy=Math.cos(yaw),sy=Math.sin(yaw);
      for(let i=0;i<3;i++){f[i]=F[i]*cy-R[i]*sy;r[i]=R[i]*cy+F[i]*sy;u[i]=U[i];}
      const cf=Math.cos(s.flip),sf=Math.sin(s.flip);for(let i=0;i<3;i++){const x=f[i]*cf+u[i]*sf;u[i]=u[i]*cf-f[i]*sf;f[i]=x;}
      const roll=-pose.lean*.42;if(s.mode==="ride"){const cr=Math.cos(roll),sr=Math.sin(roll);for(let i=0;i<3;i++){const x=u[i]*cr+r[i]*sr;r[i]=r[i]*cr-u[i]*sr;u[i]=x;}}
      const lift=s.mode==="air"?.55*Math.sin(Math.min(1,s.air*2)*1.57):.06;
      set(pos,s.d,s.y+(s.mode==="wipe"?Math.sin(Math.min(1,s.wipe*1.1)*3.14)*1.6-s.wipe*.8:0),s.z);
      if(s.mode==="air")for(let i=0;i<3;i++)pos[i]-=(u[i]-(i===1?1:0))*.7;
      const by=s.mode==="air"?0:lift;
      // Board
      if(s.mode==="wipe"){m.fill(0);const w=s.wipe*9;m[0]=Math.cos(w);m[1]=Math.sin(w);m[4]=-Math.sin(w);m[5]=Math.cos(w);m[10]=1;m[15]=1;m[12]=s.d+1.2+s.wipe;m[13]=s.y+Math.sin(Math.min(1,s.wipe)*3.14)*2.6-s.wipe*.6;m[14]=s.z+.8;}
      else{for(let i=0;i<3;i++){m[i]=f[i];m[4+i]=u[i];m[8+i]=r[i];m[12+i]=pos[i]+u[i]*by;}m[3]=m[7]=m[11]=0;m[15]=1;}
      g.tint(WHITE,0);g.draw("board",m);
      // Body
      const cr=pose.crouch,si=pose.side,L=pose.lean,wg=pose.wing,y0=by+.05,P=pt;
      world(P.ff,.40,y0+.05,0);world(P.bf,-.44,y0+.05,0);
      const hy=y0+.84-.40*cr,hz=-si*(.06+.24*cr)*(1-wg*.6);world(P.hip,-.06,hy,hz);
      const cx=.10+.10*cr,cyy=hy+.46-.13*cr,cz=hz+si*(.05+.34*cr)*(1-wg*.5);world(P.chest,cx,cyy,cz);
      world(P.neck,cx+.05,cyy+.13,cz+si*.03);world(P.head,cx+.13,cyy+.30-.04*cr,cz+si*.05);
      const tw=.45+1.1*wg,ax=Math.cos(tw)*.21,az=-si*Math.sin(tw)*.21;
      world(P.fs,cx+ax,cyy+.02,cz+az);world(P.bs,cx-ax,cyy+.02,cz-az);
      world(P.hipF,.05,hy,hz-si*.05*wg);world(P.hipB,-.17,hy,hz+si*.05*wg);
      const w1=1-wg,re=pose.reach;
      world(P.fh,(cx+.56-.1*re)*w1+(cx-.05+ax*1.2)*wg,(cyy-.12+.26*Math.abs(L)-.10*re)*w1+(cyy+.10)*wg,(cz+si*.10-L*.38)*w1+(cz-si*.80)*wg);
      world(P.bh,(cx-.58)*w1+(cx-.05-ax*1.2)*wg,(cyy+.05+.24*Math.abs(L)-.1*re)*w1+(cyy+.10)*wg,(cz-si*.12-L*.30-.34*re)*w1+(cz+si*.80)*wg);
      set(pole,r[0]*si+f[0]*.35,r[1]*si+f[1]*.35,r[2]*si+f[2]*.35);joint(P.fk,P.hipF,P.ff,.46,pole);
      set(pole,r[0]*si-f[0]*.1,r[1]*si-f[1]*.1,r[2]*si-f[2]*.1);joint(P.bk,P.hipB,P.bf,.46,pole);
      set(pole,-u[0],-u[1],-u[2]);joint(P.fe,P.fs,P.fh,.31,pole);joint(P.be,P.bs,P.bh,.31,pole);
      g.tint(SHORT,.02);part("limb",P.hipF,P.fk,.105);part("limb",P.hipB,P.bk,.105);ball(P.hip,.155);
      g.tint(SKIN,.02);part("limb",P.fk,P.ff,.068);part("limb",P.bk,P.bf,.068);ball(P.ff,.075);ball(P.bf,.075);
      g.tint(SUIT,.02);part("torso",P.hip,P.neck,.155,.215);part("limb",P.fs,P.fe,.066);part("limb",P.bs,P.be,.066);
      g.tint(SKIN,.02);part("limb",P.fe,P.fh,.050);part("limb",P.be,P.bh,.050);ball(P.fh,.058);ball(P.bh,.058);part("limb",P.chest,P.head,.055);ball(P.head,.135);
      g.tint(HAIR,.02);world(P.fh2,cx+.09,cyy+.345-.04*cr,cz+si*.035);ball(P.fh2,.142);world(P.fh2,cx-.02,cyy+.27-.04*cr,cz-si*.03);ball(P.fh2,.09);
      if(wg>.06){ // wings between wrist, hip and ankle
        const D=g.wings;let o=0;const v=(p,col)=>{D[o++]=p[0];D[o++]=p[1];D[o++]=p[2];D[o++]=u[0]*.6-f[0]*.6;D[o++]=u[1]*.6-f[1]*.6;D[o++]=u[2]*.6-f[2]*.6;D[o++]=col[0];D[o++]=col[1];D[o++]=col[2];};
        for(const [sh,ha,hi,kn] of [[P.fs,P.fh,P.hipF,P.ff],[P.bs,P.bh,P.hipB,P.bf]]){v(sh,WING);v(ha,WING);v(hi,WING);v(ha,WINGB);v(kn,WINGB);v(hi,WINGB);}
        m.fill(0);m[0]=m[5]=m[10]=m[15]=1;g.tint(WHITE,.25);g.fabric(12,m);
      }
      return pos;
    },
  };
}
