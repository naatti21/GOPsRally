// Forest reflections for wet asphalt and puddles, worked out once per course.
//
// The trees, houses and hills beside the road are drawn once into a long strip:
// distance along the lap one way, height the other, the right side of the road
// above the middle and the left side below it. A reflected ray leaves the wet
// road, meets the "wall" of forest beside it and reads one texel there. The strip
// is tied to the road, not to the camera or the car, so nothing can jump when
// the car leans, and there are no probes to change between.
import * as glsl from "./shaders.mjs";

// wall: how far from the middle the forest is taken to stand. tall: metres on the wall.
export const STRIP={width:4096,height:128,wall:16,tall:24};
const REACH=46, FAR=150, SMOOTH=7;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

function once(text,from,to){
  if(text.split(from).length!==2)throw Error("0.9 shader has changed near: "+from.slice(0,60));
  return text.replace(from,()=>to);
}

// --- The ground shader of 0.9 with another reflection on asphalt and water ------
export const wetVS=[
  ["layout(location=2) in vec4 aRoad;","layout(location=2) in vec4 aRoad; layout(location=3) in vec3 aFlow; layout(location=6) in vec2 aLean;"],
  ["out float vAway;","out float vAway; out vec3 vFlow; out vec2 vLean;"],
  ["vRoad=aRoad;","vRoad=aRoad;vFlow=aFlow;vLean=aLean;"]
].reduce((text,[from,to])=>once(text,from,to),glsl.groundVS);

const REFLECT=`
in vec3 vFlow; in vec2 vLean; // direction of the road and its curve; climb and lean
uniform sampler2D uForest; uniform vec3 uForestLight; uniform float uPixel;
const float WALL=${STRIP.wall.toFixed(1)}, TALL=${STRIP.tall.toFixed(1)};
// Metres to the forest on one side, for a ray that drifts r across and bends by a.
float reach(float c,float r,float a){
  float d=r*r-4.*a*c,q=r+sqrt(max(d,0.));
  return d<0.||q<.004?1e4:2.*c/q;
}
uniform float uClose; // 1 in the low camera of the menu
// The colour a wet surface mirrors, and how much of it is forest and not sky.
// "drawn" pulls the forest towards the viewer, as rough wet asphalt does.
vec4 mirrored(vec3 ray,vec3 sky,float rough,float drawn){
  vec2 ahead=normalize(vFlow.xy);float flatly=max(.05,length(ray.xz));
  vec2 dir=ray.xz/flatly;
  float f=dot(dir,ahead),r=dot(dir,vec2(ahead.y,-ahead.x)),climb=ray.y/flatly*drawn;
  float a=.5*vFlow.z*f*f,at=clamp(vRoad.x,-12.,12.);
  float right=reach(WALL-at,r,a),left=reach(WALL+at,-r,-a),t=min(right,left),side=right<left?1.:-1.;
  if(t>400.)return vec4(sky,0.);
  float high=max(0.,t*(climb-vLean.x*f)+vLean.y*at);
  float along=vRoad.y+f*t/max(.35,1.-vFlow.z*.5*(at+side*WALL));
  // The mip level comes from the geometry, so it is as steady as the road itself.
  float wide=(vAway+t)*uPixel+t*rough,slant=max(.12,abs(r-2.*a*t));
  float lod=clamp(log2(max(wide/slant/(uLap.x/${STRIP.width}.),wide/(TALL/${STRIP.height/2}.))),0.,5.);
  vec4 trees=textureLod(uForest,vec2(along/uLap.x,.5+side*.5*min(high/TALL,1.)),lod);
  vec3 c=trees.rgb/max(trees.a,.004)*1.12;
  float haze=.55*(1.-exp(-(t+vAway)*.006));
  return vec4(mix(sky,mix(c*c*uForestLight,uFogNear,haze),trees.a),trees.a);
}
void main(){`;

export const wetFS=[
  ["void main(){",REFLECT],
  ["float gloss=0.; vec3 up=vec3(0.,1.,0.);","float gloss=0.,film=0.,water=0.,brim=0.; vec3 up=vec3(0.,1.,0.);"],
  ["gloss=max(gloss,tar*(.24+.50*smoothstep(.45,.70,broad.g))*wet);",
   "film=tar*(.34+.52*smoothstep(.40,.68,broad.g))*wet*(1.-.75*max(side,mid2));gloss=max(gloss,film);"],
  ["gloss=max(gloss,pool*(.62+.16*deep));","gloss=max(gloss,pool*(.80+.2*deep));water=pool;brim=pool*(1.-smoothstep(.55,.68,patches.a+rim));"],
  ["gloss*=road;","gloss*=road;film*=road;water*=road;brim*=road;"],
  ["  if(gloss>.0){",`  if(max(film,water)>.01){
    // Standing water lies level and ripples; a wet film follows the smooth lean of the road.
    vec3 fwd=normalize(vec3(vFlow.x,0.,vFlow.y)),across=vec3(fwd.z,0.,-fwd.x);
    vec3 lain=normalize(vec3(0.,1.,0.)-fwd*vLean.x-across*vLean.y);
    float calm=exp(-away*.03);
    vec3 rn=normalize(mix(lain,vec3(0.,1.,0.),water)+(up-vec3(0.,1.,0.))*calm*.9);
    vec3 ray=reflect(-eye,rn);ray.y=abs(ray.y);
    float graze=1.-max(0.,dot(eye,rn));
    vec3 above=skyAt(ray);
    vec4 found=mirrored(ray,above,mix(.03,.004,water)+.05*uClose,mix(mix(.40,.55,water),1.,uClose));
    // Asphalt mirrors the sky as in 0.9 and the forest more strongly: a stronger
    // sky would wash the road grey and hide the puddles on it.
    float plain=.10+.90*pow(graze,3.),strong=.10+.90*pow(graze,1.8);
    float fres=gloss*mix(mix(plain,strong,.12+.88*found.a),.30+.70*pow(graze,1.8),water);
    // Water keeps part of the sky, so a puddle never sinks into the dark road.
    vec3 seen=mix(found.rgb,max(found.rgb,above),.42*water);
    c=mix(c,seen*(.72+.28*sun),clamp(fres,0.,.92)*(1.-.45*uClose));
    // The rim of standing water always catches the sky, so a puddle reads as water under dark trees too.
    c+=uZenith*.22*brim*(.6+.4*sun);
    c+=SUN*pow(max(0.,dot(rn,normalize(uSun+eye))),90.)*gloss*sun*.45;
  } else if(gloss>.0){`]
].reduce((text,[from,to])=>once(text,from,to),glsl.groundFS);

// --- Painting the strip ----------------------------------------------------------
const HEAD="#version 300 es\nprecision highp float;\n";
export const stripVS=HEAD+`
layout(location=0) in vec3 aPos; layout(location=1) in vec4 aNormal; layout(location=2) in vec4 aColor; layout(location=3) in vec2 aUv;
layout(location=4) in vec4 aSpot; layout(location=5) in vec4 aTurn; layout(location=7) in vec2 aSun;
uniform float uLap,uShift; out vec3 vC; out vec2 vUv; out vec3 vN; flat out int vM; flat out vec2 vSun;
void main(){
  // aSpot: s, height over the road, metres across, scale. aTurn: turn in the road's own frame, tint.
  vec3 p=aPos*aSpot.w;
  float along=-p.x*aTurn.y+p.z*aTurn.x,away=abs(aSpot.z),near=${STRIP.wall.toFixed(1)}/away;
  float s=aSpot.x+along*near+uShift,h=(p.y+aSpot.y)*near;
  vM=int(aNormal.w+.5);vUv=aUv;vC=aColor.rgb;
  if(vM==5)vC*=mix(vec3(.70,.86,.86),vec3(1.12,1.0,.86),aTurn.z);
  if(vM==10)vC*=mix(vec3(.95,.45,.20),vec3(.30,.45,.55),aTurn.z);
  vec3 n=aNormal.xyz/127.;
  vN=vec3(n.x*aTurn.x+n.z*aTurn.y,n.y,-n.x*aTurn.y+n.z*aTurn.x);vSun=aSun;
  gl_Position=vec4(s/uLap*2.-1.,sign(aSpot.z)*max(h,0.)/${STRIP.tall.toFixed(1)},away/${FAR+10}.*2.-1.,1.);
}`;
export const stripFS=HEAD+`
in vec3 vC; in vec2 vUv; in vec3 vN; flat in int vM; flat in vec2 vSun; out vec4 frag;
uniform sampler2D uAtlas; uniform vec3 uSun,uDaySun,uDaySky,uDayGround;
void main(){
  vec3 albedo=vM==6||vM==8?pow(texture(uAtlas,vUv).rgb,vec3(2.)):vC*vC;
  vec3 n=normalize(vN);
  float lit=max(0.,(n.x*vSun.x+n.z*vSun.y+n.y*uSun.y+.45)/1.45);
  vec3 c=albedo*(uDaySun*lit*.85+mix(uDayGround,uDaySky,n.y*.5+.5)*.85);
  frag=vec4(sqrt(clamp(c,0.,1.)),1.);
}`;
const bandVS=HEAD+`
layout(location=0) in vec3 aAt; layout(location=1) in vec3 aTone; out vec3 vC;
void main(){vC=aTone;gl_Position=vec4(aAt,1.);}`;
const bandFS=HEAD+`in vec3 vC; out vec4 frag; void main(){frag=vec4(sqrt(vC),1.);}`;

// Direction, curve, climb and lean of the road for every vertex of its ribbon.
export function createFlow(surface){
  const {rows}=surface,n=rows.length,step=surface.lap/n,data=[];
  const row=k=>rows[((k%n)+n)%n];
  const mean=(k,pick)=>{let sum=0;for(let i=-SMOOTH;i<=SMOOTH;i++)sum+=pick(row(k+i),k+i);return sum/(2*SMOOTH+1);};
  const memo=new Map();
  const at=k=>{
    if(!memo.has(k))memo.set(k,{curve:mean(k,r=>r.curve),bank:mean(k,r=>r.bank),climb:(mean(k+4,r=>r.height)-mean(k-4,r=>r.height))/(8*step)});
    return memo.get(k);
  };
  return {data,
    road(k,lat){
      const r=row(k),{curve,bank,climb}=at(k),{crown=0}=surface.track.relief(r.s);
      data.push(Math.sin(r.theta),Math.cos(r.theta),curve,climb,bank-Math.sign(lat)*crown*Math.min(1,Math.abs(lat)/3));
    },
    land(){data.push(0,1,0,0,0);}
  };
}

// Where each thing beside the road shows on the strip. A tree between two
// stretches of road shows on both.
function along(surface,land,items){
  const {rows}=surface,n=rows.length,out=[],SKIP=6;
  for(const o of items){
    if(land.distance(o.x,o.z)>REACH+4)continue;
    const far=k=>{const r=rows[((k%n)+n)%n];return (r.x-o.x)**2+(r.z-o.z)**2;};
    let before=far(-SKIP),here=far(0);
    for(let k=0;k<n;k+=SKIP){
      const after=far(k+SKIP);
      if(here<=before&&here<after&&here<(REACH+8)**2){
        let best=k;
        for(let j=k-SKIP;j<=k+SKIP;j++)if(far(j)<far(best))best=j;
        const r=rows[((best%n)+n)%n],lat=(o.x-r.x)*Math.cos(r.theta)-(o.z-r.z)*Math.sin(r.theta);
        if(Math.abs(lat)>11&&Math.abs(lat)<REACH)out.push({s:r.s,up:o.y-r.height,lat,scale:o.scale,turn:o.angle-r.theta,tint:o.tint,theta:r.theta});
      }
      before=here;here=after;
    }
  }
  return out;
}

const SKIPPED=/^(tuft|flowers|fern|pebbles|reeds|crop|heather|jetty|blades|shrub|shrubRed|rock|rockMoss|stump|tyres|marker)$/;

export function bakeForest({gl,program,texture,upload,kinds,course,sun}){
  const {surface,land,theme,lists}=course,{look}=theme,{lap}=surface,{width,height,tall,wall}=STRIP;
  const paint=program(stripVS,stripFS),band=program(bandVS,bandFS),trash=[];
  const keep=(make)=>{const b=gl.createBuffer();trash.push(b);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,make,gl.STATIC_DRAW);return b;};
  const levels=6;
  const strip=texture(10,()=>gl.texStorage2D(gl.TEXTURE_2D,levels,gl.RGBA8,width,height),{min:gl.LINEAR});
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  const depth=gl.createRenderbuffer(),frame=gl.createFramebuffer();
  gl.bindRenderbuffer(gl.RENDERBUFFER,depth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,width,height);
  gl.bindFramebuffer(gl.FRAMEBUFFER,frame);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,strip,0);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
  gl.viewport(0,0,width,height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);

  // Hills: the far wooded skyline first, then the bank beside the road.
  const points=[],light=v=>look.sky.map((c,i)=>v[i]*(c*.9+look.sun[i]*.32));
  const wood=light([.040,.062,.034]),turf=light([.075,.092,.040]);
  const n=Math.ceil(lap/4),line=[];
  for(let i=0;i<=n;i++){
    const s=i%n/n*lap,road=surface.sampleRoad(s).y,both=[];
    for(const side of [-1,1]){
      let near=0,far=0;
      for(let lat=13;lat<FAR;lat+=lat<REACH?4:9){
        const p=land.beside(land.theme&&surface.track.reverse?lap-s:s,surface.track.reverse?-side*lat:side*lat),up=land.height(p.x,p.z)-road;
        if(lat<REACH)near=Math.max(near,up*wall/lat);
        else far=Math.max(far,(up+(theme.woods[land.section(p.x,p.z)]?.[0]>.2?5.5+3*Math.sin(i*2.4+side)*Math.sin(i*.9):0))*wall/lat);
      }
      both.push([near,Math.max(near,far)]);
    }
    line.push({x:i/n*2-1,both});
  }
  for(let i=0;i<n;i++)for(const k of [0,1])for(const [which,tone,z] of [[1,wood,.98],[0,turf,.96]]){
    const a=line[i],b=line[i+1],sign=k?1:-1,y=p=>sign*clamp(p.both[k][which]/tall,0,.98);
    for(const [x,h] of [[a.x,0],[b.x,0],[b.x,y(b)],[a.x,0],[b.x,y(b)],[a.x,y(a)]])points.push(x,h,z,...tone);
  }
  const bandVao=gl.createVertexArray();gl.bindVertexArray(bandVao);keep(new Float32Array(points));
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,24,0);
  gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.FLOAT,false,24,12);
  gl.useProgram(band.p);gl.drawArrays(gl.TRIANGLES,0,points.length/6);

  gl.useProgram(paint.p);const {u}=paint;
  gl.uniform1f(u.uLap,lap);gl.uniform3fv(u.uSun,sun);
  gl.uniform3fv(u.uDaySun,look.sun);gl.uniform3fv(u.uDaySky,look.sky);gl.uniform3fv(u.uDayGround,look.ground);
  let shown=0;
  for(const [name,items] of Object.entries(lists)){
    const kind=kinds[name];
    if(!kind||kind.flat||SKIPPED.test(name))continue;
    const spots=along(surface,land,items);
    if(!spots.length)continue;
    shown+=spots.length;
    const data=new Float32Array(spots.length*10);
    spots.forEach((o,i)=>{
      // The sun in the road's frame there: across and ahead.
      const c=Math.cos(o.theta),s=Math.sin(o.theta);
      data.set([o.s,o.up,o.lat,o.scale,Math.cos(o.turn),Math.sin(o.turn),o.tint,0,sun[0]*c-sun[2]*s,sun[0]*s+sun[2]*c],i*10);
    });
    const model=upload((kind.low??kind.mesh).verts);
    gl.bindVertexArray(model.vao);keep(data);
    for(const [slot,size,offset] of [[4,4,0],[5,4,16],[7,2,32]]){
      gl.enableVertexAttribArray(slot);gl.vertexAttribPointer(slot,size,gl.FLOAT,false,40,offset);gl.vertexAttribDivisor(slot,1);
    }
    // Whatever stands across the line shows at both ends of the strip.
    for(const shift of [0,-lap,lap]){gl.uniform1f(u.uShift,shift);gl.drawArraysInstanced(gl.TRIANGLES,0,model.count,spots.length);}
    gl.bindVertexArray(null);gl.deleteVertexArray(model.vao);gl.deleteBuffer(model.buffer);
  }
  gl.bindVertexArray(null);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  gl.activeTexture(gl.TEXTURE10);gl.bindTexture(gl.TEXTURE_2D,strip);gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.deleteVertexArray(bandVao);gl.deleteFramebuffer(frame);gl.deleteRenderbuffer(depth);
  for(const b of trash)gl.deleteBuffer(b);
  for(const x of [paint,band])gl.deleteProgram(x.p);
  return {strip,shown};
}
