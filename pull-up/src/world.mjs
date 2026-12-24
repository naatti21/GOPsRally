// The mountain: one height field that drawing and collisions share. No DOM, no Math.random.
// x runs across, z runs down the route, y is up. Cells are 4 m.
export const S=4;
export const NX=769;
export const NZ=1665;
export const X0=-1536;
export const LENGTH=(NZ-1)*S;
export const SUN=(()=>{const v=[-.52,.40,.66],l=Math.hypot(...v);return v.map(a=>a/l);})();
export function random(seed){let s=seed>>>0;return()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
export const clamp=(v,a,b)=>v<a?a:v>b?b:v;
export const mix=(a,b,t)=>a+(b-a)*t;
export const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
// Gradient noise.
const PERM=(()=>{const r=random(77),p=[...Array(256).keys()];for(let i=255;i>0;i--){const j=Math.floor(r()*(i+1));[p[i],p[j]]=[p[j],p[i]];}return Uint8Array.from([...p,...p]);})();
const GX=new Float32Array(256),GY=new Float32Array(256);for(let i=0;i<256;i++){GX[i]=Math.cos(i/256*6.28318);GY[i]=Math.sin(i/256*6.28318);}
export function noise(x,y){
  const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j,a=u*u*u*(u*(u*6-15)+10),b=v*v*v*(v*(v*6-15)+10),X=i&255,Y=j&255;
  const p=PERM[X]+Y,q=PERM[X+1]+Y,h0=PERM[p],h1=PERM[q],h2=PERM[p+1],h3=PERM[q+1];
  const n0=GX[h0]*u+GY[h0]*v,n1=GX[h1]*(u-1)+GY[h1]*v,n2=GX[h2]*u+GY[h2]*(v-1),n3=GX[h3]*(u-1)+GY[h3]*(v-1);
  return (n0+(n1-n0)*a+((n2+(n3-n2)*a)-(n0+(n1-n0)*a))*b)*1.5;
}
export function fbm(x,y,o){let a=.5,s=0;for(let i=0;i<o;i++){s+=a*noise(x,y);const t=x*1.6-y*1.2;y=x*1.2+y*1.6;x=t;a*=.5;}return s;}
export function ridge(x,y,o){let a=.5,s=0,w=1;for(let i=0;i<o;i++){let n=1-Math.abs(noise(x,y));n*=n*w;s+=a*n;w=clamp(n*1.6,0,1);const t=x*1.6-y*1.2;y=x*1.2+y*1.6;x=t;a*=.5;}return s;}

// ---- The route ----
const PROFILE=[[-200,2440],[0,2500],[60,2497],[130,2440],[400,2190],[900,1880],[1500,1545],[2200,1205],[3000,870],[3800,560],[4600,290],[5200,95],[5550,4],[5800,-14],[7000,-16]];
function curve(P,s){let i=1;while(i<P.length-1&&P[i][0]<s)i++;const a=P[i-1],b=P[i],c=P[i+1]||b,z=P[i-2]||a,h=b[0]-a[0],t=clamp((s-a[0])/h,0,1);
  const m0=i>1?(b[1]-z[1])/(b[0]-z[0]):(b[1]-a[1])/h,m1=c!==b?(c[1]-a[1])/(c[0]-a[0]):(b[1]-a[1])/h,t2=t*t,t3=t2*t;return (2*t3-3*t2+1)*a[1]+(t3-2*t2+t)*h*m0+(3*t2-2*t3)*b[1]+(t3-t2)*h*m1;}
export const floorY=s=>curve(PROFILE,s);
export const centre=s=>{const k=smooth(150,900,s)*(1-.8*smooth(4900,5500,s));return k*(150*Math.sin(s/470)+75*Math.sin(s/211+1.3)+18*Math.sin(s/90));};
const WIDTH=[[0,20],[300,45],[700,90],[1500,125],[2100,70],[2450,38],[2800,44],[3050,72],[3300,40],[3700,46],[4000,110],[4700,150],[5300,260],[5700,560],[7000,700]];
export const width=s=>curve(WIDTH,s);
const WALL=[[0,0],[600,40],[1100,90],[1900,140],[2350,300],[3700,280],[4100,120],[4700,70],[5400,50],[7000,40]];
export const SECTIONS=[
  {z:0,name:"The Summit"},{z:1050,name:"The Needles"},{z:2250,name:"The Crack"},{z:3860,name:"The Pines"},{z:5150,name:"The Lake"},
];
// Rock towers in the open part, and a blade of rock that splits the canyon.
export const TOWERS=(()=>{const r=random(5),out=[];for(let s=880;s<2120;s+=112+r()*66){const side=out.length%2?1:-1,w=width(s);out.push({z:s,x:centre(s)+side*(14+r()*w*.6),r:11+r()*12,h:55+r()*75});}
  for(let s=4080;s<4900;s+=150+r()*80)out.push({z:s,x:centre(s)+(r()<.5?-1:1)*(30+r()*70),r:12+r()*8,h:38+r()*22});return out;})();
const BLADE={a:2900,b:3180,h:120};
export function farHeight(x,z){const n=ridge(x/2900+3.1,z/2900+7.7,4),low=smooth(3500,6500,z)*(1-smooth(8200,11000,z));return -80+n*n*4000*(1-.45*low)+fbm(x/900,z/900,3)*130;}
function raw(x,s){
  const wob=fbm(x/160+9,s/160,4),cx=centre(s)+wob*38,dx=x-cx,d=Math.abs(dx),w=width(s)*(1+.35*noise(s/130,dx>0?3.3:8.8)),fy=floorY(s);
  const n1=fbm(x/330,s/330+40,5),rg=ridge(x/860+1.7,s/860,5),t=Math.max(0,d-w);
  // Valley sides: a cliff at the edge of the floor, then rough mountain above it.
  const wall=curve(WALL,s)*(1+.55*noise(s/210,dx>0?20.5:31.5)),run=26+30*(.5+.5*noise(s/90,dx>0?1.5:6.5))+wall*.10;
  let up=wall*smooth(0,run,t)+t*.30*smooth(0,300,t)+(rg*rg*1050+n1*260)*smooth(20,620,t)*(1-.6*smooth(4600,5600,s));
  up+=d*d/w/w*7*(d<w?1:0)+(d<w?0:7);
  // At the summit the ground falls away on both sides instead.
  const top=1-smooth(220,900,s),down=-(d*.78+Math.min(d,600)*.25)+(rg-.45)*260*smooth(20,300,d);
  let h=fy+mix(up,down,top);
  h+=n1*26*smooth(100,500,s)*(1-smooth(5100,5600,s))+fbm(x/42,s/42,4)*(9+5*top)*smooth(40,200,s+d*2)*(1-.8*smooth(5200,5700,s));
  for(const q of TOWERS){const e=Math.hypot(x-q.x,s-q.z);if(e<q.r*3.2){const a=Math.atan2(x-q.x,s-q.z),R=q.r*(1+.28*noise(Math.cos(a)*1.4+q.z,Math.sin(a)*1.4));h+=q.h*(1-smooth(R*.45,R*1.5,e))*(1+.12*noise(x/9,s/9))+6*(1-smooth(R,R*3.1,e));}}
  if(s>BLADE.a-60&&s<BLADE.b+60){const e=Math.abs(x-centre(s)-8*Math.sin(s/40)),k=smooth(BLADE.a-20,BLADE.a+50,s)*(1-smooth(BLADE.b-70,BLADE.b+20,s));h+=BLADE.h*k*(1-smooth(5,17,e))*(1+.3*noise(s/22,4.4));}
  // Behind the start the peak falls off as well.
  if(s<0)h+=s*1.1;
  const edge=smooth(1080,1500,Math.abs(x));if(edge>0)h=mix(h,farHeight(x,s),edge);
  const end=smooth(6250,6640,s);if(end>0)h=mix(h,Math.max(-16,farHeight(x,s)),end*smooth(300,900,Math.abs(x)));
  return h;
}
// Rock breaks into bands on steep ground.
function bands(h,x,s,steep){const T=34,n=h/T+fbm(x/120,s/120,2)*1.4,i=Math.floor(n),f=n-i,q=smooth(.30,.92,f);return mix(h,h+(q-f)*T,.72*steep);}

export function* build(){
  const N=NX*NZ,H=new Float32Array(N);
  for(let j=0;j<NZ;j++){for(let i=0;i<NX;i++)H[j*NX+i]=raw(X0+i*S,j*S);if(j%24===23)yield j/NZ*.62;}
  {const C=H.slice();for(let j=1;j<NZ-1;j++)for(let i=1;i<NX-1;i++){const k=j*NX+i,g=Math.hypot(C[k+1]-C[k-1],C[k+NX]-C[k-NX])/(2*S);if(C[k]>10)H[k]=bands(C[k],X0+i*S,j*S,smooth(.75,1.5,g));}}
  yield .66;
  // Water drops cut gullies and leave fans below them.
  const r=random(11),flow=new Float32Array(N);
  for(let n=0;n<110000;n++){
    let x=2+r()*(NX-5),z=2+r()*(NZ-5),dx=0,dz=0,v=1,water=1,load=0;
    for(let k=0;k<44;k++){
      const i=x|0,j=z|0,u=x-i,w=z-j,c=j*NX+i,a=H[c],b=H[c+1],e=H[c+NX],f=H[c+NX+1];const gx=(b-a)*(1-w)+(f-e)*w,gz=(e-a)*(1-u)+(f-b)*u,h=a*(1-u)*(1-w)+b*u*(1-w)+e*(1-u)*w+f*u*w;
      dx=dx*.35-gx*.65;dz=dz*.35-gz*.65;const l=Math.hypot(dx,dz);if(l<1e-4)break;dx/=l;dz/=l;x+=dx;z+=dz;if(x<2||z<2||x>NX-3||z>NZ-3)break;
      const I=x|0,J=z|0,U=x-I,Q=z-J,m=J*NX+I,h2=H[m]*(1-U)*(1-Q)+H[m+1]*U*(1-Q)+H[m+NX]*(1-U)*Q+H[m+NX+1]*U*Q,dh=h2-h;flow[c]+=water;
      const cap=Math.max(-dh/S,.02)*v*water*3.4;
      if(load>cap||dh>0){const q=dh>0?Math.min(dh,load):(load-cap)*.25;load-=q;H[c]+=q*(1-u)*(1-w);H[c+1]+=q*u*(1-w);H[c+NX]+=q*(1-u)*w;H[c+NX+1]+=q*u*w;}
      else{const q=Math.min((cap-load)*.28,-dh);load+=q;for(let b2=-1;b2<=1;b2++)for(let a2=-1;a2<=1;a2++)H[c+b2*NX+a2]-=q*(a2||b2?(a2&&b2?.07:.11):.28);}
      v=Math.sqrt(Math.max(.1,v*v*.9-dh*.12));if(v>5)v=5;water*=.965;
    }
    if(n%9000===8999)yield .66+.16*n/110000;
  }
  // Light: long shadows from the low sun, swept once across the field, and sky seen from every cell.
  const shade=new Float32Array(N),ray=new Float32Array(N),sx=SUN[0]/SUN[2],drop=SUN[1]/SUN[2]*S;
  for(let j=NZ-1;j>=0;j--)for(let i=0;i<NX;i++){const k=j*NX+i;let q=-1e4;if(j<NZ-1){const u=clamp(i+sx,0,NX-1.001),a=u|0,f=u-a,o=(j+1)*NX+a;q=ray[o]*(1-f)+ray[o+1]*f-drop;}
    const h=H[k];ray[k]=Math.max(h,q);shade[k]=1-smooth(0,9,q-h);}
  yield .86;
  const blur=(A,R)=>{const B=new Float32Array(N),C=new Float32Array(N);for(let j=0;j<NZ;j++){let s=0;const o=j*NX;for(let i=-R;i<=R;i++)s+=A[o+clamp(i,0,NX-1)];for(let i=0;i<NX;i++){B[o+i]=s/(2*R+1);s+=A[o+Math.min(NX-1,i+R+1)]-A[o+Math.max(0,i-R)];}}
    for(let i=0;i<NX;i++){let s=0;for(let j=-R;j<=R;j++)s+=B[clamp(j,0,NZ-1)*NX+i];for(let j=0;j<NZ;j++){C[j*NX+i]=s/(2*R+1);s+=B[Math.min(NZ-1,j+R+1)*NX+i]-B[Math.max(0,j-R)*NX+i];}}return C;};
  const b1=blur(H,3),b2=blur(H,11);yield .93;
  const tex=new Uint8Array(N*4),nor=new Uint8Array(N*4),r2=random(21),trees=[];
  for(let j=0;j<NZ;j++)for(let i=0;i<NX;i++){
    const k=j*NX+i,l=i?k-1:k,q=i<NX-1?k+1:k,u=j?k-NX:k,d=j<NZ-1?k+NX:k,gx=(H[q]-H[l])/(2*S),gz=(H[d]-H[u])/(2*S),L=Math.hypot(gx,gz,1),g=Math.hypot(gx,gz),h=H[k],x=X0+i*S,z=j*S;
    nor[k*4]=127.5-gx/L*127.5;nor[k*4+1]=127.5-gz/L*127.5;nor[k*4+2]=clamp(128+(h-b1[k])*7,0,255);nor[k*4+3]=clamp(Math.log2(1+flow[k])*26,0,255);
    const ao=clamp(1-Math.max(0,b1[k]-h)*.035-Math.max(0,b2[k]-h)*.011,.12,1);
    const lane=Math.abs(x-centre(z)),wood=smooth(1330,1050,h+fbm(x/90,z/90,3)*260)*smooth(1.15,.75,g)*smooth(3,9,h)*(lane<width(z)*.9?smooth(3700,3950,z)*.75:1);
    tex[k*4]=shade[k]*255;tex[k*4+1]=ao*255;tex[k*4+2]=wood*255;tex[k*4+3]=z>1900&&z<5560?255*(1-smooth(3,8,Math.abs(x-centre(z)-10*Math.sin(z/33)))):0;
    if(wood>.12&&j>2&&i>2&&i<NX-3&&Math.abs(x)<1100){const lanek=lane<70?.055:lane<260?.16:.10;if(r2()<wood*lanek){const X=x+(r2()-.5)*S,Z=z+(r2()-.5)*S,t=12+r2()*13;trees.push([X,h-.6,Z,t]);}}
  }
  yield 1;
  return {H,tex,nor,trees};
}
export function createWorld(data){
  const {H,trees}=data,CELL=16,grid=new Map();
  trees.forEach(t=>{const k=Math.floor(t[0]/CELL)*4096+Math.floor(t[2]/CELL);(grid.get(k)||grid.set(k,[]).get(k)).push(t);});
  const height=(x,z)=>{const u=clamp((x-X0)/S,0,NX-1.001),w=clamp(z/S,0,NZ-1.001),i=u|0,j=w|0,a=u-i,b=w-j,k=j*NX+i;return (H[k]*(1-a)+H[k+1]*a)*(1-b)+(H[k+NX]*(1-a)+H[k+NX+1]*a)*b;};
  return {...data,height,
    normal(x,z,o){const e=3,gx=(height(x+e,z)-height(x-e,z))/(2*e),gz=(height(x,z+e)-height(x,z-e))/(2*e),l=Math.hypot(gx,1,gz);o[0]=-gx/l;o[1]=1/l;o[2]=-gz/l;return o;},
    near(x,z,fn){const i=Math.floor(x/CELL),j=Math.floor(z/CELL);for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){const l=grid.get(a*4096+b);if(l)for(const t of l)fn(t);}},
  };
}
export function buildNow(){const g=build();let r;while(!(r=g.next()).done);return createWorld(r.value);}
