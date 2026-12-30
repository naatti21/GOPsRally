import {createDust,TONES} from "./dust.mjs";
import {HALF,CENTER,smooth} from "./land.mjs";
import {buildProps} from "./props.mjs";
import {RIMS,BODIES,buildCar,buildWheel,WHEEL_VISUAL,WHEEL_REST,CAR_SCALE,WHEEL_X,WHEEL_Z,SEAT} from "./car.mjs";
import {createSuspension} from "./suspension.mjs";
import {STRIDE,packVertices} from "./mesh.mjs";
import {noisePixels,NOISE_SIZE,paintGround,paintRoad,paintAtlas,ROAD_MAP} from "./textures.mjs";
import {createWreck,SOFT} from "./wreck.mjs";
import {createAlive} from "./alive.mjs";
import {createViews} from "./views.mjs";
import * as glsl from "./shaders.mjs";
import {bakeForest,createFlow,wetVS,wetFS} from "./forest.mjs";
import {fineProp,fineCar,fineWheel,fineVS,fineFS} from "./fine.mjs";
import {fineAlive,fineObject,FLYER} from "./objects.mjs";
import {createFlight} from "./flight.mjs";

const SUN=(()=>{const v=[-.80,.50,-.34],d=Math.hypot(...v);return v.map(n=>n/d);})();
const LIGHT_HALF=340, CELL=40, CELLS=Math.ceil(HALF*2/CELL), CAR_MAP=512;
const LATERALS=[0,3.2,6.5,9.5,10.3,11.2,12,13,14.6,15.8,18,20.5,23.5,27,31,36,42];
const DECK_EDGE=11.98;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

// One renderer lives as long as the page; load() builds a course into it.
export function createRenderer(canvas){
const gl=canvas.getContext("webgl2",{antialias:false,alpha:false,powerPreference:"high-performance"});
if(!gl)return null;
let surface,land,ground,props=[],wireMesh,dust,wetCourse=false;
const touch=matchMedia("(pointer:coarse)").matches;

// --- Programs ---------------------------------------------------------------
function program(vs,fs){
  const p=gl.createProgram();
  for(const [type,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
    const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);gl.attachShader(p,s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
  }
  gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
  const u={};
  for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
    const {name}=gl.getActiveUniform(p,i);u[name]=gl.getUniformLocation(p,name);
  }
  // Fixed texture units and world constants.
  gl.useProgram(p);
  [["uNoise",0],["uGround",1],["uLightMap",2],["uCarMap",3],["uAtlas",4],["uHeight",5],["uMap",6],["uRoadMap",7],["uImage",8],["uGlowMap",9],["uForest",10]].forEach(([n,k])=>u[n]&&gl.uniform1i(u[n],k));
  if(u.uArea)gl.uniform3f(u.uArea,HALF,LIGHT_HALF,0);
  if(u.uCenter)gl.uniform2f(u.uCenter,CENTER.x,CENTER.z);
  for(const n of ["uSun","uSun2"])if(u[n])gl.uniform3fv(u[n],SUN);
  return {p,u};
}
let P;
try{
  P={ground:program(glsl.groundVS,glsl.groundFS),wet:program(wetVS,wetFS),object:program(fineVS,fineFS),depth:program(glsl.depthVS,glsl.depthFS),
    mark:program(glsl.markVS,glsl.markFS),puff:program(glsl.puffVS,glsl.puffFS),sky:program(glsl.skyVS,glsl.skyFS),flake:program(glsl.flakeVS,glsl.flakeFS),
    glow:program(glsl.glowVS,glsl.glowFS),mix:program(glsl.mixVS,glsl.mixFS)};
}catch(error){console.error("WebGL2 initialization failed",error);return null;}

// --- Textures ---------------------------------------------------------------
function texture(unit,upload,{wrap=gl.REPEAT,min=gl.LINEAR_MIPMAP_LINEAR,mag=gl.LINEAR}={}){
  const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t);upload();
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,wrap);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,wrap);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,min);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,mag);
  if(min===gl.LINEAR_MIPMAP_LINEAR)gl.generateMipmap(gl.TEXTURE_2D);
  return t;
}
const aniso=gl.getExtension("EXT_texture_filter_anisotropic");
const sharpen=()=>aniso&&gl.texParameterf(gl.TEXTURE_2D,aniso.TEXTURE_MAX_ANISOTROPY_EXT,4);
texture(0,()=>gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,NOISE_SIZE,NOISE_SIZE,0,gl.RGBA,gl.UNSIGNED_BYTE,noisePixels()));sharpen();
const mapSize=Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE),2048);
const carMap=texture(3,()=>gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT16,CAR_MAP,CAR_MAP),{wrap:gl.CLAMP_TO_EDGE,min:gl.LINEAR});
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL);
const carTarget=gl.createFramebuffer();
gl.bindFramebuffer(gl.FRAMEBUFFER,carTarget);
gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,carMap,0);
gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
gl.bindFramebuffer(gl.FRAMEBUFFER,null);

// --- Ground: the road ribbon plus a wide landscape grid ----------------------
function buildGround(){
  const pos=[],road=[],index=[],parts=[],flow=createFlow(surface);
  const reach=land.reach, half=LATERALS.filter(n=>n<=reach);
  const lats=[...half.slice(1).map(n=>-n).reverse(),...half], cols=lats.length;
  const rows=surface.rows, stride=2, count=Math.floor(rows.length/stride);
  const curve=k=>rows[((Math.round(k)%rows.length)+rows.length)%rows.length].curve;
  const average=(k,reach)=>{let t=0;for(let i=-6;i<=6;i++)t+=clamp(curve(k+i*reach/6)/.0125,-1.2,1.2);return t/13;};
  const vertex=(x,y,z,lat,s,line,extra)=>{pos.push(x,y,z);road.push(lat,s,line,extra);};
  for(let r=0;r<=count;r++){
    const k=r===count?0:r*stride,row=rows[k],s=r===count?surface.lap:row.s;
    const near=average(k,26),line=near*4.3-average(k,95)*2.4,wear=Math.min(1,Math.abs(near)*1.1);
    for(const lat of lats){
      // On a bridge only the deck is drawn here; the land below is the grid's.
      const side=row.deck?DECK_EDGE:reach-.001;
      const p=surface.sampleRoad(row.s,clamp(lat,-side,side)),rise=Math.abs(lat)<land.flat||row.deck?0:land.relief(p.x,p.z);
      const level=row.deck?-1e3:land.water(p.x,p.z),depth=level-p.y-rise;
      vertex(p.x,depth>0?level:p.y+rise,p.z,lat,s,line,depth>0?Math.max(-20,-depth):Math.abs(lat)<20?wear:0);flow.road(k,lat);
    }
  }
  const part=(from,to,build)=>{
    const start=index.length;build();
    if(index.length===start)return;
    const box={start,count:index.length-start,minX:1e9,maxX:-1e9,minZ:1e9,maxZ:-1e9};
    for(let i=start;i<index.length;i++){
      const x=pos[index[i]*3],z=pos[index[i]*3+2];
      box.minX=Math.min(box.minX,x);box.maxX=Math.max(box.maxX,x);box.minZ=Math.min(box.minZ,z);box.maxZ=Math.max(box.maxZ,z);
    }
    parts.push(box);
  };
  const face=(a,b,c,d)=>index.push(a,c,b,a,d,c); // a,b near row; d,c far row
  for(let r=0;r<count;r+=16)part(0,0,()=>{
    for(let i=r;i<Math.min(count,r+16);i++)for(let c=0;c<cols-1;c++){
      const deck=rows[i*stride].deck||rows[(i+1)%count*stride].deck;
      if(deck&&(lats[c]<-12||lats[c+1]>12))continue;
      const a=i*cols+c;face(a,a+1,a+cols+1,a+cols);
    }
  });
  const under={},step=6,n=HALF*2/step,first=pos.length/3,near=new Float32Array((n+1)*(n+1));
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
    const x=CENTER.x-HALF+i*step,z=CENTER.z-HALF+j*step;
    // How far inside the ribbon this point is; beside a bridge it is outside.
    const d=Math.abs(surface.sample(x,z,under).lateral);
    near[j*(n+1)+i]=d;
    const y=land.base(x,z)+land.relief(x,z),level=land.water(x,z),depth=d>reach-12?level-y:-1;
    vertex(x,(depth>0?level:y)-1.7*(1-smooth(reach-7,reach-.5,d)),z,999,0,0,Math.max(-20,Math.min(0,-depth)));flow.land();
  }
  for(let J=0;J<n;J+=10)for(let I=0;I<n;I+=10)part(0,0,()=>{
    for(let j=J;j<Math.min(n,J+10);j++)for(let i=I;i<Math.min(n,I+10);i++){
      const k=j*(n+1)+i;
      if(Math.max(near[k],near[k+1],near[k+n+1],near[k+n+2])<reach-9)continue;
      face(first+k,first+k+1,first+k+n+2,first+k+n+1);
    }
  });
  // Smooth normals.
  const total=pos.length/3,normal=new Float32Array(total*3);
  for(let i=0;i<index.length;i+=3){
    const a=index[i]*3,b=index[i+1]*3,c=index[i+2]*3;
    const ux=pos[b]-pos[a],uy=pos[b+1]-pos[a+1],uz=pos[b+2]-pos[a+2],vx=pos[c]-pos[a],vy=pos[c+1]-pos[a+1],vz=pos[c+2]-pos[a+2];
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
    for(const k of [a,b,c]){normal[k]+=nx;normal[k+1]+=ny;normal[k+2]+=nz;}
  }
  for(let c=0;c<cols;c++)for(let k=0;k<3;k++){
    const a=c*3+k,b=(count*cols+c)*3+k,t=normal[a]+normal[b];normal[a]=normal[b]=t;
  }
  const bytes=new ArrayBuffer(total*32),v=new DataView(bytes);
  for(let i=0;i<total;i++){
    const d=Math.hypot(normal[i*3],normal[i*3+1],normal[i*3+2])||1;
    for(let k=0;k<3;k++){v.setFloat32(i*32+k*4,pos[i*3+k],true);v.setInt8(i*32+12+k,Math.round(normal[i*3+k]/d*127));}
    for(let k=0;k<4;k++)v.setFloat32(i*32+16+k*4,road[i*4+k],true);
  }
  const vao=gl.createVertexArray();gl.bindVertexArray(vao);
  const buffers=[gl.createBuffer(),gl.createBuffer(),gl.createBuffer()];
  gl.bindBuffer(gl.ARRAY_BUFFER,buffers[2]);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(flow.data),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(3);gl.vertexAttribPointer(3,3,gl.FLOAT,false,20,0);
  gl.enableVertexAttribArray(6);gl.vertexAttribPointer(6,2,gl.FLOAT,false,20,12);
  gl.bindBuffer(gl.ARRAY_BUFFER,buffers[0]);gl.bufferData(gl.ARRAY_BUFFER,bytes,gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,buffers[1]);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(index),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,32,0);
  gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.BYTE,true,32,12);
  gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,4,gl.FLOAT,false,32,16);
  gl.bindVertexArray(null);
  return {vao,buffers,parts,triangles:index.length/3};
}

// --- Meshes and instances ----------------------------------------------------
function upload(verts){
  const vao=gl.createVertexArray();gl.bindVertexArray(vao);
  const buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,packVertices(verts),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,STRIDE,0);
  // The normal is normalised per axis; material travels as a plain number.
  gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,4,gl.BYTE,false,STRIDE,12);
  gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,4,gl.UNSIGNED_BYTE,true,STRIDE,16);
  gl.enableVertexAttribArray(3);gl.vertexAttribPointer(3,2,gl.UNSIGNED_SHORT,true,STRIDE,20);
  gl.bindVertexArray(null);
  return {vao,buffer,count:verts.length};
}
function instanceSlots(vao,buffer,stride=32){
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  for(const [slot,offset] of [[4,0],[5,16]]){
    gl.enableVertexAttribArray(slot);gl.vertexAttribPointer(slot,4,gl.FLOAT,false,stride,offset);gl.vertexAttribDivisor(slot,1);
  }
  gl.bindVertexArray(null);
}
const kinds=buildProps(),fineModels={};
for(const [name,{mesh,low}] of Object.entries(kinds)){const verts=fineProp(name,mesh,low),made=verts?{verts,every:verts.length===mesh.verts.length}:fineObject(name,mesh);if(made)fineModels[name]=made;}
const cellOf=(x,z)=>clamp(Math.floor((z-CENTER.z+HALF)/CELL),0,CELLS-1)*CELLS+clamp(Math.floor((x-CENTER.x+HALF)/CELL),0,CELLS-1);
function plant(lists){
props=[];
for(const [name,items] of Object.entries(lists)){
  const {mesh,low,shadow,flat=false,motion=0}=kinds[name];
  // Random order inside a cell, so thinning the cover stays even.
  items.forEach(o=>{o.cell=cellOf(o.x,o.z);o.key=o.cell+o.phase/6.2832*.99;});
  items.sort((a,b)=>a.key-b.key);
  const data=new Float32Array(items.length*8),runs=[];
  items.forEach((o,i)=>{
    o.index=i;
    data.set([o.x,o.y,o.z,o.scale,Math.cos(o.angle),Math.sin(o.angle),o.tint,o.phase],i*8);
    const last=runs.at(-1);
    if(last?.cell===o.cell)last.count++;else runs.push({cell:o.cell,start:i,count:1});
  });
  // Trees exist twice: a full mesh near the chase camera and a light one elsewhere.
  for(const [lod,shape] of low?[["near",mesh],["far",low]]:[["",mesh]]){
    const buffer=gl.createBuffer(),model=upload(shape.verts);
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW);
    instanceSlots(model.vao,buffer);
    const fine=lod!=="far"&&fineModels[name]?upload(fineModels[name].verts):null;
    if(fine){fine.spots=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,fine.spots);gl.bufferData(gl.ARRAY_BUFFER,data.byteLength,gl.DYNAMIC_DRAW);instanceSlots(fine.vao,fine.spots);fine.live=0;fine.every=fineModels[name].every;}
    props.push({name,lod,fine,...model,verts:model.buffer,buffer,data,runs,total:items.length,live:0,shadow,flat,motion,thin:flat||name==="reeds",cheer:name==="fanCheer",crowd:name.startsWith("fan"),packed:new Float32Array(data.length)});
  }
}
}
// Props the car knocks over and everything that moves by itself.
const wreck=createWreck(kinds), alive=createAlive(), flight=createFlight();
const flyer=Object.entries(FLYER).map(([name,make])=>{
  const model=upload(make().verts),buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,32,gl.DYNAMIC_DRAW);instanceSlots(model.vao,buffer);
  return {...model,buffer,motion:name==="body"?7:6,through:name==="discs"};
});
function drawFlyer(u,through){
  if(!flight.shown)return;
  for(const p of flyer){
    if(p.through!==through)continue;
    gl.bindBuffer(gl.ARRAY_BUFFER,p.buffer);gl.bufferSubData(gl.ARRAY_BUFFER,0,flight.data);gl.uniform1i(u.uMotion,p.motion);draw(p,1);
  }
  gl.uniform1i(u.uMotion,0);
}
const AIR=["snow","leaf","rain","pollen"];
const wreckVao=gl.createVertexArray(), wreckBuffer=gl.createBuffer();
gl.bindVertexArray(wreckVao);gl.bindBuffer(gl.ARRAY_BUFFER,wreckBuffer);gl.bufferData(gl.ARRAY_BUFFER,wreck.buffer,gl.DYNAMIC_DRAW);
for(const [slot,size,type,normalized,offset] of [[0,3,gl.FLOAT,false,0],[1,4,gl.BYTE,false,12],[2,4,gl.UNSIGNED_BYTE,true,16],[3,2,gl.UNSIGNED_SHORT,true,20]]){
  gl.enableVertexAttribArray(slot);gl.vertexAttribPointer(slot,size,type,normalized,STRIDE,offset);
}
gl.bindVertexArray(null);
const movers=Object.entries(fineAlive()).map(([name,{mesh,motion}])=>{
  const model=upload(mesh.verts),buffer=gl.createBuffer(),group=alive.groups[name];
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,group.data.byteLength,gl.DYNAMIC_DRAW);
  instanceSlots(model.vao,buffer);
  return {...model,buffer,motion,group};
});
// A prop that is down is drawn at no size, a flattened plant at a low one.
function resize(name,item,scale){
  for(const p of props)if(p.name===name)p.data[item.index*8+3]=scale;
  dirty=true;
}
// Each car is built when it is first needed and then kept.
const garage=new Map();
function carOf(id){
  if(!garage.has(id))garage.set(id,{body:upload(buildCar(id).verts),wheel:upload(buildWheel(id).verts),
    fineBody:upload(fineCar(buildCar(id),id,BODIES[id].number).verts),fineWheel:upload(fineWheel(id,RIMS[id],WHEEL_VISUAL).verts)});
  return garage.get(id);
}
let ownCar=carOf("kettu");

// Static shadows and contact shade for the whole course, rendered once.
function bakeLight(){
  const size=Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE),touch?3072:4096);
  const bake=program(glsl.bakeVS,glsl.bakeFS),disc=program(glsl.discVS,glsl.discFS),blur=program(glsl.blurVS,glsl.blurFS);
  const cells=241,heights=new Float32Array(cells*cells);
  for(let j=0;j<cells;j++)for(let i=0;i<cells;i++)
    heights[j*cells+i]=land.height(CENTER.x-HALF+i/(cells-1)*HALF*2,CENTER.z-HALF+j/(cells-1)*HALF*2);
  const clampTo={wrap:gl.CLAMP_TO_EDGE,min:gl.NEAREST,mag:gl.NEAREST};
  const heightMap=texture(5,()=>gl.texImage2D(gl.TEXTURE_2D,0,gl.R32F,cells,cells,0,gl.RED,gl.FLOAT,heights),clampTo);
  const raw=texture(6,()=>gl.texStorage2D(gl.TEXTURE_2D,1,gl.RG8,size,size),{wrap:gl.CLAMP_TO_EDGE,min:gl.LINEAR});
  const target=gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER,target);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,raw,0);
  gl.viewport(0,0,size,size);gl.clearColor(1,1,1,1);gl.clear(gl.COLOR_BUFFER_BIT);
  gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);
  gl.useProgram(bake.p);gl.uniform1f(bake.u.uCells,cells);gl.colorMask(true,false,false,false);
  for(const p of props)if(!p.flat&&p.lod!=="far"&&p.name!=="reeds"&&p.motion!==1){gl.bindVertexArray(p.vao);gl.drawArraysInstanced(gl.TRIANGLES,0,p.count,p.total);}
  // Bridges shade what lies under them.
  gl.bindVertexArray(wireMesh.vao);gl.vertexAttrib4f(4,0,0,0,1);gl.vertexAttrib4f(5,1,0,0,0);gl.drawArrays(gl.TRIANGLES,0,wireMesh.count);
  const square=gl.createBuffer(),vao=gl.createVertexArray();
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,square);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  gl.useProgram(disc.p);gl.colorMask(false,true,false,false);gl.enable(gl.BLEND);gl.blendFunc(gl.ZERO,gl.SRC_COLOR);
  for(const p of props)if(p.shadow&&p.lod!=="far"){
    gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,p.buffer);
    gl.enableVertexAttribArray(4);gl.vertexAttribPointer(4,4,gl.FLOAT,false,32,0);gl.vertexAttribDivisor(4,1);
    gl.uniform1f(disc.u.uRadius,p.shadow*1.5);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,p.total);
  }
  gl.disable(gl.BLEND);gl.colorMask(true,true,true,true);
  const levels=Math.floor(Math.log2(size))+1;
  const soft=texture(2,()=>gl.texStorage2D(gl.TEXTURE_2D,levels,gl.RG8,size,size),{wrap:gl.CLAMP_TO_EDGE,min:gl.LINEAR});
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,soft,0);
  gl.useProgram(blur.p);gl.uniform1f(blur.u.uTexel,1/size);gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLES,0,3);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  gl.activeTexture(gl.TEXTURE2);gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.deleteFramebuffer(target);gl.deleteTexture(raw);gl.deleteTexture(heightMap);gl.deleteBuffer(square);gl.deleteVertexArray(vao);
  for(const x of [bake,disc,blur])gl.deleteProgram(x.p);
  return soft;
}

// --- Particles and tracks -----------------------------------------------------
let onDeck=false;
const lift=(x,z)=>onDeck||land.distance(x,z)<land.flat?0:land.extra(x,z);
// A car in open water runs along the bed until it floats; ice carries it.
const DRAFT=1.05;
const sunk=(x,z)=>onDeck||land.theme.look.snow||land.distance(x,z)<land.flat?lift(x,z):Math.max(land.relief(x,z),land.water(x,z)-land.base(x,z)-DRAFT);
dust=createDust(lift);
const corners=gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER,corners);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
const strip=gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER,strip);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,0,1,0,-1,1,1,1]),gl.STATIC_DRAW);
function pool(corner,count){
  const vao=gl.createVertexArray(),buffer=gl.createBuffer(),data=new Float32Array(count*8);
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,corner);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,data.byteLength,gl.DYNAMIC_DRAW);
  instanceSlots(vao,buffer);
  return {vao,buffer,data};
}
const SMOKE=150;
const puffs=pool(corners,(dust.data.length+dust.stones.length)/9+SMOKE), tracks=pool(strip,dust.marks.length/9);

// --- Courses -------------------------------------------------------------------
// GPU objects made for one course are listed here and freed before the next.
let courseTextures=[],courseLook=null,night=false;
// Moonlight for any course: the same land with other light.
const MOON={sun:[.17,.24,.42],sky:[.050,.072,.145],ground:[.030,.036,.060],fogNear:[.030,.044,.090],fogFar:[.055,.085,.165],
  zenith:[.010,.018,.050],glow:[.02,.03,.07],cloud:[.045,.06,.11]};
function freeMesh(vao,...buffers){gl.deleteVertexArray(vao);for(const buffer of buffers)gl.deleteBuffer(buffer);}
function load(course){
  const {theme,lists,fixed:standing}=course;
  for(const t of courseTextures)gl.deleteTexture(t);
  if(ground)freeMesh(ground.vao,...ground.buffers);
  if(wireMesh)freeMesh(wireMesh.vao,wireMesh.buffer);
  for(const p of props){freeMesh(p.vao,p.verts,p.buffer);if(p.fine)freeMesh(p.fine.vao,p.fine.buffer,p.fine.spots);}
  surface=course.surface;land=course.land;courseLook=theme.look;
  courseTextures=[
    texture(1,()=>gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,paintGround(land,mapSize)),{wrap:gl.CLAMP_TO_EDGE}),
    texture(4,()=>gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,paintAtlas(theme.sign)),{wrap:gl.CLAMP_TO_EDGE})
  ];
  sharpen();
  courseTextures.push(texture(7,()=>gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,ROAD_MAP.width,ROAD_MAP.height,0,gl.RGBA,gl.UNSIGNED_BYTE,paintRoad(surface))));
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  ground=buildGround();
  plant(lists.turbine?{...lists,blades:lists.turbine.map(o=>({...o}))}:lists);wireMesh=upload(standing.verts);
  courseTextures.push(bakeLight());
  wetCourse=theme.look.wet>0;
  {const from=performance.now(),made=bakeForest({gl,program,texture,upload,kinds,course,sun:SUN});courseTextures.push(made.strip);stats.bakeMs=performance.now()-from;stats.mirrored=made.shown;}
  dust.reset(theme.look);life.owner=null;
  wreck.load(lists,(x,z)=>Math.max(land.height(x,z),land.water(x,z)));alive.load(course);flight.load(course);dirty=true;
  light(night);
  Object.assign(stats,{terrainTriangles:ground.triangles,batches:ground.parts.length,instances:props.reduce((n,p)=>n+(p.lod==="far"?0:p.total),0)});
}

// Day or night, on the course that is loaded.
function light(on){
  night=on;
  const {theme}=land,look=on?{...theme.look,...MOON,sky:MOON.sky.map(v=>v*(theme.look.snow?1.5:1))}:theme.look;
  for(const {p,u} of Object.values(P)){
    gl.useProgram(p);

    for(const [name,value] of [["uSunC",look.sun],["uSkyC",look.sky],["uGroundC",look.ground],["uFogNear",look.fogNear],["uFogFar",look.fogFar],
      ["uZenith",look.zenith],["uGlow",look.glow],["uDirtC",look.dirt]])if(u[name])gl.uniform3fv(u[name],value);
    if(u.uNight)gl.uniform1f(u.uNight,on?1:0);
    if(u.uForestLight)gl.uniform3fv(u.uForestLight,look.sky.map((v,i)=>v/theme.look.sky[i]));
    if(u.uWeather)gl.uniform2f(u.uWeather,look.snow,look.wet);
    if(u.uCloud)gl.uniform4f(u.uCloud,...look.cloud,look.cover);
    if(u.uLap)gl.uniform2f(u.uLap,surface.lap,surface.finish);
    if(u.uRoof)gl.uniform2f(u.uRoof,...surface.track.roof??[-9,-9]);
    if(u.uCalm)gl.uniform1f(u.uCalm,look.calm??0);
    if(u.uDress){const [kind,from,to]=surface.track.dress??[0,-9,-9];gl.uniform3f(u.uDress,from,to,kind);}
    if(u.uSea)gl.uniform3fv(u.uSea,look.sea??[.012,.085,.115]);
    if(u.uCliff)gl.uniform3fv(u.uCliff,look.cliff??[1,1,1]);
    if(u.uShoal)gl.uniform3fv(u.uShoal,look.shoal??[.17,.19,.10]);
    if(u.uDecks){const [a=[-9,-9],b=[-9,-9]]=surface.track.bridges??[];gl.uniform4f(u.uDecks,...a,...b);}
  }
}

// --- The picture is drawn aside first, then glows and streaks on its way out ------
const screen={width:0,height:0,samples:Math.min(4,gl.getParameter(gl.MAX_SAMPLES)),drawn:gl.createFramebuffer(),flat:gl.createFramebuffer(),
  color:gl.createRenderbuffer(),depth:gl.createRenderbuffer(),image:null,glow:[0,1].map(()=>({frame:gl.createFramebuffer(),image:null}))};
function sizeScreen(width,height){
  if(screen.width===width&&screen.height===height)return;
  Object.assign(screen,{width,height});
  const plain={wrap:gl.CLAMP_TO_EDGE,min:gl.LINEAR};
  gl.bindFramebuffer(gl.FRAMEBUFFER,screen.drawn);
  for(const [store,format,slot] of [[screen.color,gl.RGBA8,gl.COLOR_ATTACHMENT0],[screen.depth,gl.DEPTH_COMPONENT24,gl.DEPTH_ATTACHMENT]]){
    gl.bindRenderbuffer(gl.RENDERBUFFER,store);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,screen.samples,format,width,height);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER,slot,gl.RENDERBUFFER,store);
  }
  gl.deleteTexture(screen.image);screen.image=texture(8,()=>gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,width,height),plain);
  gl.bindFramebuffer(gl.FRAMEBUFFER,screen.flat);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,screen.image,0);
  screen.w=Math.max(2,width>>2);screen.h=Math.max(2,height>>2);
  for(const half of screen.glow){
    gl.deleteTexture(half.image);half.image=texture(9,()=>gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,screen.w,screen.h),plain);
    gl.bindFramebuffer(gl.FRAMEBUFFER,half.frame);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,half.image,0);
  }
}
function showScreen(rush){
  const {width,height,w,h,glow}=screen,rich=LADDER[rung][3];
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,screen.drawn);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,screen.flat);
  gl.blitFramebuffer(0,0,width,height,0,0,width,height,gl.COLOR_BUFFER_BIT,gl.NEAREST);
  gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER,[gl.COLOR_ATTACHMENT0,gl.DEPTH_ATTACHMENT]);
  gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.bindVertexArray(null);
  gl.activeTexture(gl.TEXTURE8);gl.bindTexture(gl.TEXTURE_2D,screen.image);
  if(rich){
    const {u}=P.glow;gl.useProgram(P.glow.p);gl.viewport(0,0,w,h);
    const pass=(source,target,x,y,keep)=>{
      gl.bindTexture(gl.TEXTURE_2D,source);gl.bindFramebuffer(gl.FRAMEBUFFER,target.frame);
      gl.uniform2f(u.uStep,x,y);gl.uniform1f(u.uKeep,keep);gl.drawArrays(gl.TRIANGLES,0,3);stats.drawCalls++;
    };
    pass(screen.image,glow[0],1/width,1/height,night?.55:.80);
    for(const reach of [1,2.3]){pass(glow[0].image,glow[1],reach/w,0,0);pass(glow[1].image,glow[0],0,reach/h,0);}
    gl.bindTexture(gl.TEXTURE_2D,screen.image);gl.activeTexture(gl.TEXTURE9);gl.bindTexture(gl.TEXTURE_2D,glow[0].image);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,width,height);
  gl.useProgram(P.mix.p);gl.uniform1f(P.mix.u.uRush,rich?rush:0);gl.uniform1f(P.mix.u.uShine,rich?(night?.95:.24):0);
  gl.drawArrays(gl.TRIANGLES,0,3);stats.drawCalls++;
}

// --- Matrices (reused, never allocated while driving) --------------------------
const matrices=Array.from({length:72},()=>new Float32Array(16));
let cursor=0;
function identity(){const m=matrices[cursor++];m.fill(0);m[0]=m[5]=m[10]=m[15]=1;return m;}
function multiply(a,b){const o=matrices[cursor++];for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o;}
function translate(x,y,z){const m=identity();m[12]=x;m[13]=y;m[14]=z;return m;}
function yaw(t){const m=identity(),c=Math.cos(t),s=Math.sin(t);m[0]=c;m[2]=-s;m[8]=s;m[10]=c;return m;}
function grow(m){for(let i=0;i<11;i++)m[i]*=CAR_SCALE;return m;}
function roll(t){const m=identity(),c=Math.cos(t),s=Math.sin(t);m[0]=c;m[1]=s;m[4]=-s;m[5]=c;return m;}
function pitch(t){const m=identity(),c=Math.cos(t),s=Math.sin(t);m[5]=c;m[6]=s;m[9]=-s;m[10]=c;return m;}
const I=identity(), carLight=new Float32Array(16), wheelModels=[null,null,null,null];

// --- Car life: everything here is drawing only ----------------------------------
const views=createViews(), life={owner:null,spin:0,steer:0,brake:0,dirt:0,speed:0,time:0,clock:0,hit:0,braked:false};
const under={}, springs=createSuspension((x,z,y)=>surface.sample(x,z,under,y)?.y), {ride}=springs;
// A puddle is drawn flat, so the wheels sink into it instead: it looks as deep as it drags.
const PUDDLE=.13;
const wheelRise=wheel=>sunk(wheel.x,wheel.z)-((wheel.ground==="water"||wheel.ground==="bog")&&wheel.load>0?PUDDLE:0);
function advance(state,body,dt){
  onDeck=Boolean(state.deck);
  dust.step(state,body,dt);views.step(state,dt,Math.max(dust.impact,state.hit*.8));
  if(life.owner!==state){Object.assign(life,{owner:state,spin:0,steer:0,brake:0,speed:state.speed});}
  if(!dt)return;
  knock(state,body);wreck.step(dt);
  life.clock+=dt;
  flight.step(state,surface.sample(state.x,state.z,below,body.y)?.s,dt);
  if(life.clock>=1/121){alive.step(state,surface.sample(state.x,state.z,below,body.y)?.s,life.clock);life.clock=0;snap(state);if(alive.took())wreck.events.push("birds");}
  const fx=Math.sin(state.theta),fz=Math.cos(state.theta),forward=state.vx*fx+state.vz*fz,side=state.vx*fz-state.vz*fx;
  const push=(state.speed-life.speed)/dt;life.speed=state.speed;life.time+=dt;
  life.spin=(life.spin+forward/WHEEL_VISUAL*dt)%(Math.PI*2);
  // Front wheels follow the input and point into the slide.
  const slide=state.speed>5?Math.atan2(side,Math.abs(forward)):0;
  life.steer+=(clamp(state.steer*.34+slide*.75,-.45,.45)-life.steer)*(1-Math.exp(-dt*16));
  ride.push+=(push-ride.push)*(1-Math.exp(-dt*30));springs.step(state,body,dt,wheelRise);
  life.brake+=((push<-14&&state.material==="road"?1:0)-life.brake)*(1-Math.exp(-dt*20));
  life.dirt=Math.min(1,life.dirt+dt*(state.speed>6?.007+dust.slip*.035+(state.material==="grass"?.03:0):0)+dust.impact*dt*.12);
}

const LEAVES={leaf:[TONES.gold,TONES.green],rain:[TONES.green],snow:[TONES.snow],pollen:[TONES.green,TONES.straw]};
function knock(state,body){
  const y=body.y+land.extra(state.x,state.z)*(onDeck?0:1);
  for(const {type,item} of wreck.hit(state,y)){
    const soft=SOFT[type];
    if(soft){
      resize(type,item,item.scale*.42);
      if(type!=="crop"||Math.random()<.35)dust.scatter(TONES[soft],item.x,item.y+.5,item.z,state.vx*.35,state.vz*.35,type==="crop"?2:7,3+state.speed*.09);
    }else{
      resize(type,item,0);
      dust.scatter(type==="tyres"?TONES.smoke:type==="marker"||type==="board"||type==="boardLeft"||type==="fence"?TONES.wood:TONES.straw,item.x,item.y+.9,item.z,state.vx*.6,state.vz*.6,9,3+state.speed*.14,false);
    }
  }
  // A tree that is hit shakes its leaves, or its snow, down on the car.
  if(state.hit>life.hit+.2){
    const tones=LEAVES[courseLook.air],n=Math.round(10+state.hit*26);
    for(const tone of tones)dust.scatter(tone,state.x,body.y+4.5,state.z,state.vx*.1,state.vz*.1,n/tones.length,2.6);
    if(courseLook.snow)for(let k=0;k<8;k++)dust.puff(TONES.snow,state.x+(Math.random()-.5)*4,body.y+4,state.z+(Math.random()-.5)*4,0,0,-1.6,.5,1,1.1,1.5);
    wreck.events.push("thud");
  }
  life.hit=state.hit;
}
// Photographers flash as the car goes by, and the exhaust pops off the throttle.
function snap(state){
  if(Math.random()<alive.cheer*.16){
    const crowd=alive.crowds.reduce((a,b)=>b.near>a.near?b:a),a=crowd.theta;
    const along=(Math.random()-.5)*20,x=crowd.x+Math.sin(a)*along,z=crowd.z+Math.cos(a)*along;
    dust.puff(TONES.flash,x,land.height(x,z)+1.9,z,0,0,0,1,.55,.10,0);
  }
}
// Everything stands again and nobody has been scared yet.
function tidy(){
  for(const {type,item} of wreck.mend())resize(type,item,item.scale);
  alive.mend();flight.reset();
}
// Paper and stars from both sides of the finish arch.
function celebrate(){
  for(const side of [-1,1]){
    const c=surface.track.centerline((surface.finish+40)%surface.lap),x=c.x+Math.cos(c.theta)*side*11,z=c.z-Math.sin(c.theta)*side*11,y=land.height(x,z);
    for(const tone of [TONES.red,TONES.blue,TONES.gold,TONES.snow])dust.scatter(tone,x,y+5,z,-Math.cos(c.theta)*side*3,Math.sin(c.theta)*side*3,16,9);
  }
  wreck.events.push("cheer");
}

// --- Adaptive quality ------------------------------------------------------------
// Controls stay at full CSS resolution; only the drawing buffer,
// cover density and draw distances change:
// [pixel ratio, cover, metres in the chase view, glow, metres of full trees].
const TOP=Math.min(window.devicePixelRatio||1,2.5), LADDER=[[2.5,1,300,1,115],[2,1,300,1,115],[1.75,.85,280,1,100],[1.5,.7,250,1,90],[1.25,.5,225,1,80],[1,.36,200,0,70],[.85,.2,170,0,60],[.7,.1,140,0,50]];
const fixed=new URLSearchParams(location.search).get("quality");
let rung=fixed!==null?clamp(Number(fixed)||0,0,LADDER.length-1):touch?2:TOP>1.5?1:2, ceiling=0;
let samples=0,late=0,quick=0,calm=0;
function sampleFrame(ms){
  if(fixed!==null||ms<=0||ms>250)return;
  samples++;if(ms>21)late++;if(ms<17.6)quick++;
  if(samples<90)return;
  if(late>=26&&rung<LADDER.length-1){ceiling=Math.max(ceiling,rung+1);rung++;calm=0;dirty=true;}
  else if(quick>=86){if(++calm>=5&&rung>ceiling){rung--;calm=0;dirty=true;}}
  else calm=0;
  samples=late=quick=0;
}

// --- Visibility --------------------------------------------------------------------
const seen=new Uint8Array(CELLS*CELLS), close=new Uint8Array(CELLS*CELLS), beside=new Uint8Array(CELLS*CELLS);
// seen: anything at all, close: full shapes, beside: the finest, listed last.
let dirty=true;
const stats={terrainTriangles:0,batches:0,instances:0,drawCalls:0,vertices:0,quality:0};
function inside(x,z,r,view,reach){
  if(x+r<view.minX||x-r>view.maxX||z+r<view.minZ||z-r>view.maxZ)return false;
  const dx=x-view.eye[0],dz=z-view.eye[2],flat=Math.hypot(view.forward[0],view.forward[2]);
  const d=(dx*view.forward[0]+dz*view.forward[2])/flat,w=Math.abs(dx*view.right[0]+dz*view.right[2]);
  // Looking down widens the strip on the ground near the eye.
  return d>-r&&d<reach+r&&w<(Math.max(0,d)+14)*view.tanX*1.45+r;
}
function cull(view){
  for(let j=0;j<CELLS;j++)for(let i=0;i<CELLS;i++){
    const x=CENTER.x-HALF+(i+.5)*CELL,z=CENTER.z-HALF+(j+.5)*CELL,k=j*CELLS+i,r=CELL*.72;
    const a=inside(x,z,r,view,view.far)?1:0,b=a&&inside(x,z,r,view,LADDER[rung][4])?1:0;
    const c=b&&rung<5&&inside(x,z,r,view,view.tanX>view.tanY?20:42)?1:0;
    if(a!==seen[k]||b!==close[k]||c!==beside[k]){seen[k]=a;close[k]=b;beside[k]=c;dirty=true;}
  }
  if(!dirty)return;
  dirty=false;
  const cover=LADDER[rung][1];
  for(const p of props){
    let n=0,plain=0;
    for(let pass=p.fine?0:2;pass<3;pass+=p.fine&&pass===1?2:1){if(pass===1)plain=n;
    for(let i=0;i<p.runs.length;i++){
      const run=p.runs[i];
      if(pass<2&&(p.fine.every?1:beside[run.cell])!==pass)continue;
      const near=close[run.cell],visible=p.flat?near:p.lod==="near"?near:p.lod==="far"?seen[run.cell]&&!near:seen[run.cell];
      if(!visible)continue;
      const take=p.flat?Math.ceil(run.count*cover):run.count,from=run.start*8,to=(run.start+take)*8;
      for(let k=from;k<to;k++)p.packed[n++]=p.data[k];
    }}
    if(p.fine){p.fine.live=(n-plain)/8;if(n>plain){gl.bindBuffer(gl.ARRAY_BUFFER,p.fine.spots);gl.bufferSubData(gl.ARRAY_BUFFER,0,p.packed,plain,n-plain);}}
    p.live=n/8;
    if(n){gl.bindBuffer(gl.ARRAY_BUFFER,p.buffer);gl.bufferSubData(gl.ARRAY_BUFFER,0,p.packed,0,n);}
  }
}

function frame(shader,view,time){
  gl.useProgram(shader.p);const u=shader.u;
  if(u.uViewProj)gl.uniformMatrix4fv(u.uViewProj,false,view.matrix);
  if(u.uEye)gl.uniform3fv(u.uEye,view.eye);
  if(u.uLamp){gl.uniform4fv(u.uLamp,lamp);gl.uniform3fv(u.uLampDir,beam);}
  if(u.uTime)gl.uniform1f(u.uTime,time);if(u.uTime2)gl.uniform1f(u.uTime2,time);
  if(u.uCarLight)gl.uniformMatrix4fv(u.uCarLight,false,carLight);
  if(u.uRight)gl.uniform3fv(u.uRight,view.right);if(u.uUp)gl.uniform3fv(u.uUp,view.up);
  return u;
}
function draw(mesh,instances){
  gl.bindVertexArray(mesh.vao);
  if(instances)gl.drawArraysInstanced(gl.TRIANGLES,0,mesh.count,instances);else gl.drawArrays(gl.TRIANGLES,0,mesh.count);
  stats.drawCalls++;stats.vertices+=mesh.count*(instances||1);
}
// Wheels hang on the body, so they tilt and move with it.
function placeWheel(i,pose,height,steer,spin){
  const left=i%2===0;
  wheelModels[i]=multiply(pose,multiply(multiply(translate(left?-WHEEL_X:WHEEL_X,height,i>1?WHEEL_Z:-WHEEL_Z),yaw(steer+(left?Math.PI:0))),pitch(left?-spin:spin)));
}
function drawCar(shader,pose,car){
  gl.uniformMatrix4fv(shader.u.uModel,false,pose);draw(shader===P.object?car.fineBody:car.body);
  for(let i=0;i<4;i++){gl.uniformMatrix4fv(shader.u.uModel,false,wheelModels[i]);draw(shader===P.object?car.fineWheel:car.wheel);}
}
// Orthographic light camera around the car, following the sun.
// The sun never moves, so its axes are set once and only the offset changes per frame.
const LIGHT_BOX=5.1, LIGHT_DEPTH=26, SUN_FLAT=Math.hypot(SUN[0],SUN[2]);
const RIGHT_X=SUN[2]/SUN_FLAT, RIGHT_Z=-SUN[0]/SUN_FLAT;
const UP_X=SUN[1]*RIGHT_Z, UP_Y=SUN[2]*RIGHT_X-SUN[0]*RIGHT_Z, UP_Z=-SUN[1]*RIGHT_X;
carLight.set([RIGHT_X/LIGHT_BOX,UP_X/LIGHT_BOX,-SUN[0]/LIGHT_DEPTH,0,0,UP_Y/LIGHT_BOX,-SUN[1]/LIGHT_DEPTH,0,
  RIGHT_Z/LIGHT_BOX,UP_Z/LIGHT_BOX,-SUN[2]/LIGHT_DEPTH,0,0,0,0,1]);
function aimCarLight(x,y,z){
  carLight[12]=-(RIGHT_X*x+RIGHT_Z*z)/LIGHT_BOX;
  carLight[13]=-(UP_X*x+UP_Y*y+UP_Z*z)/LIGHT_BOX;
  carLight[14]=(SUN[0]*x+SUN[1]*y+SUN[2]*z)/LIGHT_DEPTH;
}
// The camera drops low where something crosses above the road.
function duckAt(s){
  let low=0;
  if(s!=null)for(const at of surface.track.unders??[]){
    const d=(s-at+surface.lap*1.5)%surface.lap-surface.lap/2;
    low=Math.max(low,smooth(-78,-34,d)*(1-smooth(34,70,d)));
  }
  return low;
}
let ghost=null;

const lamp=new Float32Array(4), beam=new Float32Array(3);
const below={}, heights={car:0,duck:0,eye:(x,z)=>land.height(x,z)};

function render(state,body,mode="chase",now=performance.now()){
  const w=window.innerWidth,h=window.innerHeight,ratio=Math.min(TOP,LADDER[rung][0]);
  const dw=Math.max(2,Math.round(w*ratio)),dh=Math.max(2,Math.round(h*ratio));
  if(canvas.width!==dw||canvas.height!==dh){canvas.width=dw;canvas.height=dh;}
  const time=now/1000%3600,aspect=w/h;
  cursor=1;stats.drawCalls=0;stats.vertices=0;stats.quality=ratio;
  onDeck=Boolean(state.deck);
  // Sets the springs when the car is new and otherwise leaves them alone.
  springs.step(state,body,0,wheelRise);
  let up=ride.up;
  // Afloat it lies level, rocks on the waves and settles deeper.
  const swim=smooth(0,.7,state.afloat),sway=swim*(Math.sin(life.time*2.6)*.10-.22*smooth(1.2,2.5,state.afloat));
  if(swim)up=up*(1-swim)+(land.water(state.x,state.z)-land.base(state.x,state.z)-DRAFT)*swim;
  up+=sway;
  // The camera follows the chassis, so the body is seen to move on its springs.
  const y=body.y+up,dry=1-swim;
  const place=surface.sample(state.x,state.z,below,body.y);
  heights.car=(place?.y??body.y)+up+1;heights.duck=duckAt(place?.s);
  if(mode==="hero")views.hero(state,y,heights,aspect,time);
  else views.chase(state,y,heights,aspect,LADDER[rung][2]);
  const view=views.view;
  cull(view);
  const fx=Math.sin(state.theta),fz=Math.cos(state.theta),dip=-.085+Math.sin(body.pitch*(1-swim))*-.8,flat=Math.hypot(1,dip);
  lamp[0]=state.x+fx*2.6;lamp[1]=y+.35;lamp[2]=state.z+fz*2.6;lamp[3]=night?5.2:0;
  beam[0]=fx/flat;beam[1]=dip/flat;beam[2]=fz/flat;

  const pose=multiply(multiply(translate(state.x,y+ride.heave*dry+SEAT,state.z),grow(yaw(state.theta))),multiply(roll((body.roll+ride.roll)*dry+swim*Math.sin(life.time*2.1)*.06),pitch((body.pitch+ride.pitch)*dry+swim*(.05+Math.sin(life.time*1.7+1)*.05))));
  for(let i=0;i<4;i++)placeWheel(i,pose,ride.wheels[i]*dry+(WHEEL_REST-.12)*swim,i>1?life.steer:0,life.spin);
  aimCarLight(state.x,y,state.z);
  gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);gl.enable(gl.CULL_FACE);
  gl.bindFramebuffer(gl.FRAMEBUFFER,carTarget);gl.viewport(0,0,CAR_MAP,CAR_MAP);gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.disable(gl.CULL_FACE);
  gl.useProgram(P.depth.p);gl.uniformMatrix4fv(P.depth.u.uCarLight,false,carLight);drawCar(P.depth,pose,ownCar);
  sizeScreen(dw,dh);
  gl.bindFramebuffer(gl.FRAMEBUFFER,screen.drawn);gl.viewport(0,0,dw,dh);
  gl.clearColor(.62,.48,.38,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.CULL_FACE);

  // Objects first: they hide much of the more expensive ground shader.
  const u=frame(P.object,view,time);
  if(u.uCarRoad){gl.uniform4f(u.uCarRoad,Math.sin(place?.theta??0),Math.cos(place?.theta??0),place?.s??0,wetCourse?1:0);gl.uniform1f(u.uLapLength,surface.lap);}
  gl.uniform1f(u.uCar,1);gl.uniform1f(u.uDirt,life.dirt);gl.uniform1f(u.uBrake,life.brake);gl.uniform1f(u.uCheer,0);gl.uniform1f(u.uCrowd,0);
  gl.uniform1f(u.uOpen,onDeck?1:0);gl.uniform3f(u.uCarAt,state.x,y,state.z);
  gl.vertexAttrib4f(4,0,0,0,1);gl.vertexAttrib4f(5,1,0,.5,0);
  drawCar(P.object,pose,ownCar);
  gl.uniform1f(u.uOpen,0);gl.uniform1f(u.uCar,0);gl.uniformMatrix4fv(u.uModel,false,I);
  draw(wireMesh);
  if(wreck.used){
    const fresh=wreck.pose();
    if(fresh){
      const from=fresh[0]*wreck.bytesPerPiece,size=(fresh[1]-fresh[0])*wreck.bytesPerPiece;
      gl.bindBuffer(gl.ARRAY_BUFFER,wreckBuffer);gl.bufferSubData(gl.ARRAY_BUFFER,from,new Uint8Array(wreck.buffer,from,size));
    }
    gl.disable(gl.CULL_FACE);gl.uniform1f(u.uOpen,1);
    draw({vao:wreckVao,count:wreck.used*wreck.ROOM});
    gl.uniform1f(u.uOpen,0);
  }
  gl.enable(gl.CULL_FACE);
  drawFlyer(u,false);
  for(const {vao,buffer,count,motion,group} of movers){
    if(!group.count)continue;
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferSubData(gl.ARRAY_BUFFER,0,group.data,0,group.count*8);
    gl.uniform1i(u.uMotion,motion);draw({vao,count},group.count);
  }
  gl.uniform1i(u.uMotion,0);
  for(const p of props){
    if(!p.live)continue;
    if(p.motion)gl.uniform1i(u.uMotion,p.motion);
    if(p.thin)gl.disable(gl.CULL_FACE);else gl.enable(gl.CULL_FACE);
    if(p.cheer)gl.uniform1f(u.uCheer,1);
    if(p.crowd)gl.uniform1f(u.uCrowd,1);
    const best=p.fine?p.fine.live:0;
    if(p.live>best)draw(p,p.live-best);
    if(best)draw(p.fine,best);
    if(p.motion)gl.uniform1i(u.uMotion,0);
    if(p.crowd)gl.uniform1f(u.uCrowd,0);
    if(p.cheer)gl.uniform1f(u.uCheer,0);
  }
  gl.enable(gl.CULL_FACE);
  const soil=frame(wetCourse?P.wet:P.ground,view,time);if(soil.uPixel){gl.uniform1f(soil.uPixel,2*view.tanY/dh);gl.uniform1f(soil.uClose,mode==="hero"?1:0);}gl.bindVertexArray(ground.vao);
  for(const part of ground.parts){
    const rx=(part.maxX-part.minX)/2,rz=(part.maxZ-part.minZ)/2;
    if(!inside(part.minX+rx,part.minZ+rz,Math.hypot(rx,rz),view,view.far))continue;
    gl.drawElements(gl.TRIANGLES,part.count,gl.UNSIGNED_INT,part.start*4);
    stats.drawCalls++;stats.vertices+=part.count;
  }
  {
    const s=frame(P.sky,view,time);
    gl.uniform3fv(s.uForward,view.forward);gl.uniform2f(s.uTan,view.tanX,view.tanY);
    gl.bindVertexArray(null);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);gl.drawArrays(gl.TRIANGLES,0,3);stats.drawCalls++;
  }
  if(ghost)drawGhost(ghost,state,view,time);
  gl.disable(gl.CULL_FACE);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
  if(flight.shown)drawFlyer(frame(P.object,view,time),true);
  let n=fillTracks();
  if(n){frame(P.mark,view,time);sprites(tracks,n);}
  n=fillPuffs(time);
  if(n){frame(P.puff,view,time);sprites(puffs,n);}
  {
    const air=AIR.indexOf(courseLook.air),f=frame(P.flake,view,time),count=Math.round([380,34,420,90][air]*(.35+.65*LADDER[rung][1]));
    gl.uniform1i(f.uAir,air);
    gl.uniform1f(f.uScale,canvas.height);gl.bindVertexArray(null);gl.drawArrays(gl.POINTS,0,count);stats.drawCalls++;stats.vertices+=count;
  }
  gl.depthMask(true);gl.disable(gl.BLEND);
  showScreen(mode==="hero"?0:smooth(26,58,state.speed));
}
// The ghost is glass: its nearest faces first go to the depth buffer, then its colour once.
function drawGhost(pose,state,view,time){
  const away=Math.hypot(pose.x-state.x,pose.z-state.z);
  if(away>220||away<1.5)return;
  const up=pose.deck?0:Math.max(lift(pose.x,pose.z),0),y=pose.y+up;
  const base=multiply(multiply(translate(pose.x,y+SEAT,pose.z),grow(yaw(pose.theta))),multiply(roll(pose.roll),pitch(pose.pitch)));
  for(let i=0;i<4;i++)placeWheel(i,base,WHEEL_REST,0,life.time*24%6.283);
  const car=carOf(pose.car);
  const u=frame(P.object,view,time);
  gl.uniform1f(u.uCar,1);gl.uniform1f(u.uDirt,0);gl.uniform1f(u.uBrake,0);gl.uniform1f(u.uOpen,1);
  gl.uniform1f(u.uGhost,.14+.50*smooth(3,14,away));
  gl.vertexAttrib4f(4,0,0,0,1);gl.vertexAttrib4f(5,1,0,.5,0);
  gl.enable(gl.CULL_FACE);gl.colorMask(false,false,false,false);drawCar(P.object,base,car);
  gl.colorMask(true,true,true,true);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);drawCar(P.object,base,car);
  gl.disable(gl.BLEND);gl.uniform1f(u.uGhost,0);gl.uniform1f(u.uOpen,0);
  // What is drawn next with this program stands in the world, not on the ghost's last wheel.
  gl.uniform1f(u.uCar,0);gl.uniformMatrix4fv(u.uModel,false,I);
}
function sprites(target,n){
  gl.bindVertexArray(target.vao);gl.bindBuffer(gl.ARRAY_BUFFER,target.buffer);
  gl.bufferSubData(gl.ARRAY_BUFFER,0,target.data,0,n*8);
  gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,n);stats.drawCalls++;stats.vertices+=n*4;
}
function fillTracks(){
  const {marks}=dust,{data}=tracks,{minX,maxX,minZ,maxZ}=views.view;let o=0;
  for(let i=0;i<marks.length;i+=9){
    if(marks[i+3]<=0||marks[i]<minX||marks[i]>maxX||marks[i+2]<minZ||marks[i+2]>maxZ)continue;
    data[o]=marks[i+4];data[o+1]=marks[i+5];data[o+2]=marks[i+6];data[o+3]=marks[i+3];
    data[o+4]=marks[i];data[o+5]=marks[i+1];data[o+6]=marks[i+2];data[o+7]=marks[i+7];o+=8;
  }
  return o/8;
}
function fillPuffs(time){
  const {data}=puffs,{view}=views;let o=0;
  // Chimneys, camp fires and flares: each cloud's place follows from the time alone.
  for(const c of alive.smoke){
    if(c.show<=0||o>=SMOKE*8-48||!inside(c.x,c.z,12,view,170))continue;
    for(let k=0;k<6;k++){
      const t=(time*c.slow+c.phase+k/6)%1,age=t/c.slow;
      data[o]=c.x+age*.9+Math.sin(age*1.3+c.phase*9)*.3*t;data[o+1]=c.y+c.rise*age*(1-.25*t);data[o+2]=c.z+age*.4;data[o+3]=c.size*(.7+t*4.2);
      data[o+4]=1-t;data[o+5]=c.thick*c.show*Math.min(1,t*8);data[o+6]=c.tone+(k*.37+c.phase)%1*.98;data[o+7]=0;o+=8;
    }
  }
  for(let kind=1;kind>=0;kind--){
    const source=kind?dust.stones:dust.data;
    for(let i=0;i<source.length;i+=9){
      if(source[i+3]<=0)continue;
      data[o]=source[i];data[o+1]=source[i+1];data[o+2]=source[i+2];data[o+3]=source[i+7];
      data[o+4]=source[i+3];data[o+5]=source[i+6];data[o+6]=source[i+8];data[o+7]=kind;o+=8;
    }
  }
  return o/8;
}
gl.frontFace(gl.CW);gl.cullFace(gl.BACK);gl.depthFunc(gl.LEQUAL);
return {flight,load,render,advance,setGhost(pose){ghost=pose;},setNight(on){if(on!==night)light(on);},setCar(id){ownCar=carOf(id);},tidy,celebrate,stats,ride,dust,wreck,alive,sampleFrame,get land(){return land;}};
}
