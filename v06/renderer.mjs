import {createDust} from "./dust.mjs";
import {dressCourse} from "./scenery.mjs";
import { TYRE_RADIUS } from "./contact.mjs";

export function createRenderer(canvas,surface) {
const gl=canvas.getContext("webgl2",{antialias:false,alpha:false,powerPreference:"high-performance"});
if (!gl) return null;
const vs = `#version 300 es
precision highp float;
in vec3 aPos; in vec3 aNormal; in vec3 aColor;
uniform mat4 uProj,uView,uModel;
uniform float uDust;
out vec3 vColor; out float vFog; out vec2 terrain;
void main(){
 vec4 world=uModel*vec4(aPos,1.);
 vec4 eye=uView*world;
 terrain=world.xz;
 if(uDust<0.){
   gl_PointSize=max(2.,-uDust);
   gl_Position=aNormal.x>0.?uProj*eye:vec4(3.,3.,3.,1.);
   vFog=aNormal.x;
   vColor=vec3(.21,.105,.055);
   return;
 }
 if(uDust>0.){
   vColor=vec3(.95,.80,.57);
   vFog=aNormal.x*aColor.x;
   gl_PointSize=max(1.,uDust*(1.+(1.-aNormal.x)*2.8+aColor.y));
   gl_Position=aNormal.x>0.?uProj*eye:vec4(3.,3.,3.,1.);
   return;
 }
 vec3 n=normalize(mat3(uModel)*aNormal);
 float sun=max(.0,dot(n,normalize(vec3(-.72,.74,.50))));
 vColor=aColor*(.54+.65*sun)*clamp(.96+world.y*.022,.88,1.20);
 vFog=clamp((-eye.z-172.)/680.,0.,.48);
 gl_Position=uProj*eye;
}`;
const fs = `#version 300 es
precision highp float;
in vec3 vColor; in float vFog; in vec2 terrain; out vec4 frag;
uniform float uDust;
float noiseAt(vec2 xy){
 vec3 p=fract(vec3(xy.xyx)*.1031);
 p+=dot(p,p.yzx+33.33);
 return fract((p.x+p.y)*p.z);
}
void main(){
 if(uDust!=0.){
   vec2 offset=gl_PointCoord-.5;
   float alpha=max(0.,1.-4.*dot(offset,offset));
   frag=vec4(vColor,uDust<0.?smoothstep(.0,.6,alpha)*vFog:alpha*alpha*vFog*.68);
   return;
 }
 float grain=noiseAt(floor(terrain*2.7))-.5;

 float mixLight=1.+grain*.17;
 frag=vec4(mix(vColor*mixLight*vec3(1.09,1.02,.92),vec3(.98,.70,.41),vFog*.48),1.);
}`;
function shader(type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
let program;
try {program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vs));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fs));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));}
catch(e){console.error('WebGL2 initialization failed',e);return null;}
const loc={pos:gl.getAttribLocation(program,'aPos'),normal:gl.getAttribLocation(program,'aNormal'),color:gl.getAttribLocation(program,'aColor'),projection:gl.getUniformLocation(program,'uProj'),view:gl.getUniformLocation(program,'uView'),model:gl.getUniformLocation(program,'uModel')};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>{const d=Math.hypot(...a)||1;return a.map(x=>x/d);};
// Reuse model matrices across frames. Draw uploads each matrix immediately.
const matrices=Array.from({length:24},()=>new Float32Array(16));
let cursor=0;
function identity(){const m=matrices[cursor++];m.fill(0);m[0]=m[5]=m[10]=m[15]=1;return m;}
function multiply(a,b){const o=matrices[cursor++];o.fill(0);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)o[c*4+r]+=a[k*4+r]*b[c*4+k];return o;}
function translate(x,y,z){const m=identity();m[12]=x;m[13]=y;m[14]=z;return m;}
function yaw(t){const m=identity(),c=Math.cos(t),s=Math.sin(t);m[0]=c;m[2]=-s;m[8]=s;m[10]=c;return m;}
function roll(t){const m=identity(),c=Math.cos(t),s=Math.sin(t);m[0]=c;m[1]=s;m[4]=-s;m[5]=c;return m;}
function pitch(t){const m=identity(),c=Math.cos(t),s=Math.sin(t);m[5]=c;m[6]=s;m[9]=-s;m[10]=c;return m;}
function ortho(left,right,bottom,top,near,far){const m=identity();m[0]=2/(right-left);m[5]=2/(top-bottom);m[10]=-2/(far-near);m[12]=-(right+left)/(right-left);m[13]=-(top+bottom)/(top-bottom);m[14]=-(far+near)/(far-near);return m;}
const distance=Math.hypot(146,156),up=156/distance,forward=146/distance;
function meshBuilder(data=[]){
 function tri(a,b,c,color){const n=norm(cross(sub(b,a),sub(c,a)));for(const p of [a,b,c])data.push(...p,...n,...color);}
 function quad(a,b,c,d,color){tri(a,c,b,color);tri(a,d,c,color);}
 function box(cx,cy,cz,w,h,d,color){const x=cx-w/2,X=cx+w/2,y=cy-h/2,Y=cy+h/2,z=cz-d/2,Z=cz+d/2;
 const A=[x,y,z],B=[X,y,z],C=[X,Y,z],D=[x,Y,z],E=[x,y,Z],F=[X,y,Z],G=[X,Y,Z],H=[x,Y,Z];
 quad(A,B,C,D,color);quad(F,E,H,G,color);quad(E,A,D,H,color);quad(B,F,G,C,color);quad(D,C,G,H,color);quad(E,F,B,A,color);
 }
 return {data,tri,quad,box};}
function gpu(builder,dynamic=false){const vao=gl.createVertexArray(),buf=gl.createBuffer();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(builder.data),dynamic?gl.DYNAMIC_DRAW:gl.STATIC_DRAW);
 const stride=9*4;for(const [idx,offset] of [[loc.pos,0],[loc.normal,12],[loc.color,24]]){gl.enableVertexAttribArray(idx);gl.vertexAttribPointer(idx,3,gl.FLOAT,false,stride,offset);}gl.bindVertexArray(null);return {vao,buf,count:builder.data.length/9};}
const floor=meshBuilder(), batches=new Map();
const batchLength=140;
for(const tri of surface.triangles){
 const {a,b,c,nx,ny,nz,color,row}=tri;
 let target=floor;
 if(row){
  const key=Math.floor(row.s/batchLength);
  if(!batches.has(key))batches.set(key,{data:[],minX:Infinity,maxX:-Infinity,minZ:Infinity,maxZ:-Infinity});
  target=batches.get(key);
  target.minX=Math.min(target.minX,a.x,b.x,c.x);
  target.maxX=Math.max(target.maxX,a.x,b.x,c.x);
  target.minZ=Math.min(target.minZ,a.z,b.z,c.z);
  target.maxZ=Math.max(target.maxZ,a.z,b.z,c.z);
 }
 for(const v of [a,b,c])target.data.push(v.x,v.y,v.z,nx,ny,nz,...color);
}
dressCourse(surface,batches,batchLength,meshBuilder);
const world=Array.from(batches.values(),({data,...bounds})=>({...gpu({data}),...bounds}));
const floorGpu=gpu(floor);
const colors={car:[.96,.29,.12],hood:[.98,.54,.12],roof:[.98,.91,.70],glass:[.10,.22,.28],stripe:[.94,.91,.71]};
const car=meshBuilder();
car.box(0,-.10,0,3.45,.73,5.80,colors.car);
car.box(0,.41,1.75,3.13,.23,1.54,colors.hood);
car.box(0,.82,-.30,2.65,.49,2.85,colors.roof);
car.box(0,.58,1.06,2.53,.26,.32,colors.glass);
car.box(0,.61,-1.51,2.53,.20,.25,colors.glass);
for(const side of [-1,1]){car.box(side*1.48,-.09,-1.9,.24,.21,.30,colors.stripe);car.box(side*1.43,-.03,2.7,.25,.16,.17,[.95,.88,.64]);}

// Contrasting bonnet, rally stripe, glass, wing and tail lights mark direction.
car.box(0,1.09,-.30,.72,.07,2.85,colors.car);
car.box(0,.565,1.84,.72,.08,1.50,colors.stripe);
car.box(0,.54,-2.62,3.54,.18,.46,[.065,.105,.10]);
for(const side of [-1,1]){
 car.box(side*1.35,.73,-.30,.15,.45,2.16,colors.glass);
 car.box(side*1.25,.04,-2.91,.73,.32,.12,[1,.08,.04]);
 car.box(side*1.14,.20,2.90,.84,.30,.15,[1,.99,.78]);
}
// Twin roof vents, mirrors, grille and auxiliary lights.
car.box(0,.01,2.92,1.42,.37,.09,colors.glass);
for(const side of [-1,1]){
 car.box(side*.31,1.17,.54,.42,.14,.55,colors.glass);
 car.box(side*1.85,.48,.84,.42,.25,.32,colors.car);
 car.box(side*.45,.09,3.02,.31,.29,.12,[1,1,.78]);
 car.box(side*1.28,.35,-2.62,.12,.43,.22,colors.glass);
}
const tyre=meshBuilder();
const rubber=[.065,.07,.07], rim=[.34,.36,.36];
for(let i=0;i<12;i++){
 const a=i*Math.PI/6,b=(i+1)*Math.PI/6;
 const side=(x,t)=>[x,TYRE_RADIUS*Math.cos(t),TYRE_RADIUS*Math.sin(t)];
 const A=side(-.39,a), B=side(.39,a), C=side(.39,b), D=side(-.39,b);
 tyre.quad(A,B,C,D,rubber);
 tyre.tri([-.39,0,0],A,D,rim);
 tyre.tri([.39,0,0],C,B,rim);
}
const carGpu=gpu(car), tyreGpu=gpu(tyre);
const shadow=meshBuilder();
shadow.quad([-2,0,-3.3],[2,0,-3.3],[2,0,3.3],[-2,0,3.3],[.11,.13,.10]);
const shadowGpu=gpu(shadow);
const dust=createDust(), dustGpu=gpu(dust,true);
const tracks=gpu({data:dust.marks},true);
const dustSize=gl.getUniformLocation(program,"uDust");
const I=identity();
// Keep controls at full CSS resolution. Reduce only the drawing buffer
// when sustained frame times exceed the 30 Hz budget. Hysteresis prevents
// reallocating buffers when timing hovers near a single threshold.
let quality=1, samples=0, slow=0, fast=0;
function sampleFrame(ms){
 if(ms<=0||ms>250)return;
 samples++;
 if(ms>35)slow++;
 if(ms<21)fast++;
 if(samples===60){
   if(slow>=10)quality=Math.max(.85,quality-.2);
   else if(fast>=57)quality=Math.min(1.25,quality+.1);
   samples=slow=fast=0;
 }
}
const shadowHit={};
const stats={terrainTriangles:surface.triangles.length,batches:world.length,drawCalls:0,vertices:0};

function draw(mesh,matrix){
 stats.drawCalls++;stats.vertices+=mesh.count;
 gl.uniformMatrix4fv(loc.model,false,matrix);
 gl.bindVertexArray(mesh.vao);
 gl.drawArrays(gl.TRIANGLES,0,mesh.count);
}

function render(state,body,camera) {
 const w=window.innerWidth,h=window.innerHeight,ratio=Math.min(window.devicePixelRatio||1,quality);
 const dw=Math.max(2,Math.round(w*ratio)),dh=Math.max(2,Math.round(h*ratio));
 if(canvas.width!==dw||canvas.height!==dh){
  canvas.width=dw;canvas.height=dh;gl.viewport(0,0,dw,dh);
 }
 cursor=1;
 stats.drawCalls=0;stats.vertices=0;
 gl.clearColor(.17,.28,.21,1);
 gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 const aspect=w/h;
 const span=(aspect>1?78:99)+clamp(state.speed/55,0,1)*21;
 // Limit lead on narrow screens so the car stays in frame on east-west legs.
 const edge=span*aspect*.255;
 const cx=state.x+clamp(camera.x-state.x,-edge,edge);
 const cz=state.z+clamp(camera.z-state.z,-span*.21,span*.21);
 const proj=ortho(-span*aspect/2,span*aspect/2,-span/2,span/2,5,850);
 proj[0]*=-1;
 // Constant basis, north up. Avoid allocating and normalising
 // per-frame camera vectors on the render path.
 const view=identity();
 view[0]=-1;view[5]=up;view[6]=forward;view[9]=forward;view[10]=-up;
 view[12]=cx;view[13]=-up*camera.y-forward*cz;
 view[14]=-forward*camera.y+up*cz-distance;
 gl.uniformMatrix4fv(loc.projection,false,proj);
 gl.uniformMatrix4fv(loc.view,false,view);
 // The flat floor overlaps the ribbon footprint at y=0. Draw it first
 // without writing depth so precision cannot hide the coplanar ribbon.
 gl.depthMask(false);
 draw(floorGpu,I);
 gl.depthMask(true);
 const limitX=span*aspect/2+1;
 // Conservative world-space culling for this fixed compass camera.
 const limitZ=span*.76+28;
 for(const part of world) {
  if(part.minX>cx+limitX || part.maxX<cx-limitX ||
     part.minZ>cz+limitZ || part.maxZ<cz-limitZ)continue;
  draw(part,I);
 }
 gl.bindVertexArray(tracks.vao);
 gl.bindBuffer(gl.ARRAY_BUFFER,tracks.buf);
 gl.bufferSubData(gl.ARRAY_BUFFER,0,dust.marks);
 gl.uniform1f(dustSize,-dh/span*1.14);
 gl.uniformMatrix4fv(loc.model,false,I);
 gl.enable(gl.BLEND);
 gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
 gl.depthMask(false);
 gl.drawArrays(gl.POINTS,0,tracks.count);
 gl.depthMask(true);
 gl.disable(gl.BLEND);
 gl.uniform1f(dustSize,0);
 stats.drawCalls++;stats.vertices+=tracks.count;
 const hgt=surface.sample(state.x,state.z,shadowHit);
 if(hgt) {
  const sloped=rotationToSurface(hgt.nx,hgt.ny,hgt.nz,state.theta);
  sloped[12]=state.x;sloped[13]=hgt.y+.055;sloped[14]=state.z;
  draw(shadowGpu,sloped);
 }
 const pose=multiply(multiply(translate(state.x,body.y,state.z),yaw(state.theta)),
   multiply(roll(body.roll),pitch(body.pitch)));
 draw(carGpu,pose);
 for(const wheel of body.wheels) draw(tyreGpu,multiply(translate(wheel.x,wheel.y,wheel.z),yaw(state.theta)));
 gl.bindVertexArray(dustGpu.vao);
 gl.bindBuffer(gl.ARRAY_BUFFER,dustGpu.buf);
 gl.bufferSubData(gl.ARRAY_BUFFER,0,dust.data);
 gl.uniform1f(dustSize,dh/span);
 gl.uniformMatrix4fv(loc.model,false,I);
 gl.enable(gl.BLEND);
 gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
 gl.depthMask(false);
 gl.drawArrays(gl.POINTS,0,dustGpu.count);
 gl.depthMask(true);
 gl.disable(gl.BLEND);
 gl.uniform1f(dustSize,0);
 stats.drawCalls++;stats.vertices+=dustGpu.count;
}

function rotationToSurface(nx,ny,nz,theta) {
 const c=Math.cos(theta),s=Math.sin(theta);
 const x=ny*c,y=nz*s-nx*c,z=-ny*s;
 const k=1/(Math.hypot(x,y,z)||1);
 const m=identity();
 m[0]=x*k;m[1]=y*k;m[2]=z*k;
 m[4]=nx;m[5]=ny;m[6]=nz;
 m[8]=(y*nz-z*ny)*k;m[9]=(z*nx-x*nz)*k;m[10]=(x*ny-y*nx)*k;
 return m;
}

gl.enable(gl.DEPTH_TEST);
gl.depthFunc(gl.LEQUAL);
gl.useProgram(program);
return {render,stats,dust,sampleFrame};
}
