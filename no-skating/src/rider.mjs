// The skater: a posed figure built from a few stretched shapes every frame.
const S=3.1,SKIN=[.10,.12,0],HOOD=[0,0,.97],PANTS=[.25,.95,.1],SHOE=[0,0,0],GLASS=[.12,.0,.0],WING=[0,.12,0],BLACK=[0,0,1];
const V=()=>[0,0,0],set=(o,x,y,z)=>{o[0]=x;o[1]=y;o[2]=z;return o;},unit=o=>{const l=Math.hypot(o[0],o[1],o[2])||1;o[0]/=l;o[1]/=l;o[2]/=l;return o;};
const cross=(o,a,b)=>set(o,a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]);
export function createRider(g){
  const m=new Float32Array(16),F=[1,0],U=[0,1],f=V(),u=V(),r=V(),pos=V(),a=V(),b=V(),c=V(),pole=V();
  const pose={crouch:.4,wing:0,grab:0,arms:0,tuck:0},pt={};for(const k of ["ff","bf","hip","chest","neck","head","fk","bk","fs","bs","fe","be","fh","bh","hf","hb","tmp"])pt[k]=V();
  const at=(o,x,y,z)=>{for(let i=0;i<3;i++)o[i]=pos[i]+(f[i]*x+u[i]*y+r[i]*z)*S;return o;};
  function part(name,p,q,rad,rad2=rad){
    set(a,q[0]-p[0],q[1]-p[1],q[2]-p[2]);const len=Math.hypot(...a)||1e-4;a[0]/=len;a[1]/=len;a[2]/=len;cross(b,a,f);if(Math.hypot(...b)<.05)cross(b,a,r);unit(b);cross(c,b,a);
    for(let i=0;i<3;i++){m[i]=c[i]*rad2*S;m[4+i]=a[i]*len;m[8+i]=b[i]*rad*S;m[12+i]=p[i];}m[3]=m[7]=m[11]=0;m[15]=1;g.draw(name,m);
  }
  const ball=(p,rad)=>{m.fill(0);m[0]=m[5]=m[10]=rad*S;m[15]=1;m[12]=p[0];m[13]=p[1];m[14]=p[2];g.draw("ball",m);};
  function joint(o,p,q,len,w){len*=S;set(a,q[0]-p[0],q[1]-p[1],q[2]-p[2]);const d=Math.hypot(...a),h=Math.sqrt(Math.max(.002,len*len-d*d/4)),k=(w[0]*a[0]+w[1]*a[1]+w[2]*a[2])/(d*d||1);set(b,w[0]-a[0]*k,w[1]-a[1]*k,w[2]-a[2]*k);unit(b);for(let i=0;i<3;i++)o[i]=p[i]+a[i]/2+b[i]*h;return o;}
  return {
    update(s,dt){
      const q=Math.min(1,dt*13),air=s.mode==="air",ease=(k,v)=>{pose[k]+=(v-pose[k])*q;};
      const v=Math.hypot(s.vx,s.vy)||1,d=s.mode==="ride"?s.dir:Math.sign(s.vx*s.ny-s.vy*s.nx)||1;
      // Along the ground the board follows it; in flight it eases toward the direction of travel.
      let nx=s.nx,ny=s.ny,fx=ny*d,fy=-nx*d;if(air&&s.flight>.25){const w=.45;fx=fx*(1-w)+s.vx/v*w;fy=fy*(1-w)+s.vy/v*w;const l=Math.hypot(fx,fy)||1;fx/=l;fy/=l;nx=-fy*d;ny=fx*d;}
      const k=1-Math.exp(-dt*(s.mode==="ride"?26:8));F[0]+=(fx-F[0])*k;F[1]+=(fy-F[1])*k;let l=Math.hypot(...F);if(l<.05){F[0]=fx;F[1]=fy;l=1;}F[0]/=l;F[1]/=l;U[0]=-F[1]*d;U[1]=F[0]*d;
      ease("wing",air&&!s.trick&&s.flight>.55&&!s.grip&&s.bail<=0?1:0);ease("crouch",s.trick?.8:s.grip?.78:air?.5:.32);ease("grab",s.trick?.dir==="down"?1:0);ease("arms",s.trick?.dir==="left"?1:0);
    },
    draw(s,time){
      const d=Math.sign(F[0]*U[1]-F[1]*U[0])||1,k=s.trick?Math.min(1,s.trick.t/s.trick.def.time):0,e=k*k*(3-2*k),kind=s.trick?.dir;
      set(f,F[0],F[1],0);set(u,U[0],U[1],0);cross(r,f,u);
      let turn=0,flip=0,roll=0,hop=0;if(kind==="left")flip=e*6.283;if(kind==="right")turn=e*6.283;if(kind==="up"){roll=e*6.283;hop=Math.sin(k*3.14)*.42;}
      if(s.bail>0)flip=-(.85-s.bail)*9;
      let cc=Math.cos(turn),sn=Math.sin(turn);for(let i=0;i<3;i++){const x=f[i]*cc-r[i]*sn;r[i]=r[i]*cc+f[i]*sn;f[i]=x;}
      cc=Math.cos(flip);sn=Math.sin(flip);for(let i=0;i<3;i++){const x=f[i]*cc+u[i]*sn;u[i]=u[i]*cc-f[i]*sn;f[i]=x;}
      const lift=flip?.55:0;set(pos,s.x+U[0]*.42,s.y+U[1]*.42,1.2);if(lift)for(let i=0;i<3;i++)pos[i]+=((i<2?U[i]:0)-u[i])*lift*S;
      // Board
      const br=Math.cos(roll),bsn=Math.sin(roll),off=s.bail>0?(.85-s.bail)*3:0;
      for(let i=0;i<3;i++){m[i]=f[i]*S;m[4+i]=(u[i]*br+r[i]*bsn)*S;m[8+i]=(r[i]*br-u[i]*bsn)*S;m[12+i]=pos[i]+f[i]*off;}m[3]=m[7]=m[11]=0;m[15]=1;g.tint(null);g.draw("board",m);
      const si=(r[2]*d>=0?1:-1)*d*(Math.abs(turn)>0?1:1),face=turn||flip?d:si,cr=pose.crouch,wg=pose.wing,gr=pose.grab,P=pt,side=face>0?1:-1;
      at(P.ff,.42,.10+hop,0);at(P.bf,-.42,.10+hop,0);
      const hy=.92-.42*cr+hop*.8,hz=-side*(.05+.22*cr);at(P.hip,-.04,hy,hz);const cx=.08+.12*cr,cy=hy+.46-.12*cr,cz=hz+side*(.05+.30*cr);
      at(P.chest,cx,cy,cz);at(P.neck,cx+.03,cy+.12,cz);at(P.head,cx+.10,cy+.36-.04*cr,cz+side*.05);
      at(P.fs,cx+.17,cy+.02,cz);at(P.bs,cx-.17,cy+.02,cz);at(P.hf,.07,hy,hz);at(P.hb,-.15,hy,hz);
      const w=1-wg,wob=Math.sin(time*7)*.04;
      const mixp=(o,x,y,z,x2,y2,z2)=>{x=x*w+(cx+x2)*wg;y=y*w+(cy+y2)*wg;z=z*w+(cz+z2)*wg;at(o,x*(1-gr)+.1*gr,y*(1-gr)+(.22+hop)*gr,z*(1-gr)+side*.2*gr);};
      mixp(P.fh,cx+.54,cy-.06+wob,cz+side*.1,.80,.24+wob,0);at(P.bh,(cx-.56)*w+(cx-.80)*wg,(cy+.10+.35*gr-wob)*w+(cy+.24-wob)*wg,cz*1);
      set(pole,r[0]*side+f[0]*.5,r[1]*side+f[1]*.5,r[2]*side+f[2]*.5);joint(P.fk,P.hf,P.ff,.46,pole);set(pole,r[0]*side-f[0]*.5,r[1]*side-f[1]*.5,r[2]*side-f[2]*.5);joint(P.bk,P.hb,P.bf,.46,pole);
      set(pole,-u[0],-u[1],-u[2]);joint(P.fe,P.fs,P.fh,.34,pole);joint(P.be,P.bs,P.bh,.34,pole);
      if(wg>.08){const D=g.wings;let o=0;const v=p=>{D[o++]=p[0];D[o++]=p[1];D[o++]=p[2]-.1;D[o++]=-.3;D[o++]=.7;D[o++]=.5;D[o++]=WING[0];D[o++]=WING[1];D[o++]=WING[2];};
        for(const [sh,ha,hi,ft] of [[P.fs,P.fh,P.hf,P.fk],[P.bs,P.bh,P.hb,P.bk]]){v(sh);v(ha);v(hi);v(ha);v(ft);v(hi);}m.fill(0);m[0]=m[5]=m[10]=m[15]=1;g.tint(null);g.fabric(12,m);}
      g.tint(PANTS);part("limb",P.hf,P.fk,.115);part("limb",P.hb,P.bk,.115);part("limb",P.fk,P.ff,.105);part("limb",P.bk,P.bf,.105);ball(P.hip,.17);
      g.tint(SHOE);at(P.tmp,.47,.11+hop,side*.05);ball(P.tmp,.105);at(P.tmp,-.37,.11+hop,side*.05);ball(P.tmp,.105);
      g.tint(HOOD);part("torso",P.hip,P.neck,.17,.235);part("limb",P.fs,P.fe,.085);part("limb",P.bs,P.be,.085);part("limb",P.fe,P.fh,.07);part("limb",P.be,P.bh,.07);
      g.tint(SKIN);ball(P.fh,.07);ball(P.bh,.07);
      // Helmet with a dark visor stripe.
      g.tint(SHOE);ball(P.head,.235);g.tint(BLACK);at(P.tmp,cx+.17,cy+.36-.04*cr,cz+side*.12);ball(P.tmp,.165);g.tint(GLASS);at(P.tmp,cx+.23,cy+.42-.04*cr,cz+side*.24);ball(P.tmp,.045);g.tint(null);
    },
  };
}
