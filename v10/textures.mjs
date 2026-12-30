// All textures are generated here at start-up: no image downloads.
import {HALF,CENTER,smooth} from "./land.mjs";
import {createRandom,noise} from "./noise.mjs";

export const NOISE_SIZE=256;
// Tileable RGBA noise: R soft fbm, G independent fbm, B pebbles, A broad clouds.
export function noisePixels(){
  const n=NOISE_SIZE,out=new Uint8Array(n*n*4),random=createRandom(4171);
  function layer(cells){
    const grid=Float32Array.from({length:cells*cells},random);
    return (x,y)=>{
      const u=x/n*cells,v=y/n*cells,i=Math.floor(u),j=Math.floor(v),f=u-i,g=v-j;
      const a=f*f*(3-2*f),b=g*g*(3-2*g),i1=(i+1)%cells,j1=(j+1)%cells;
      return (grid[j*cells+i]*(1-a)+grid[j*cells+i1]*a)*(1-b)+(grid[j1*cells+i]*(1-a)+grid[j1*cells+i1]*a)*b;
    };
  }
  const sum=(cells,gain)=>{
    const layers=cells.map(layer);
    return (x,y)=>{let v=0,w=1,t=0;for(const l of layers){v+=l(x,y)*w;t+=w;w*=gain;}return v/t;};
  };
  const r=sum([8,16,32,64],.6),g=sum([12,24,48,96],.65),b=sum([128,64],.45),a=sum([4,8,16],.45);
  const wide=v=>Math.max(0,Math.min(255,((v-.5)*1.7+.5)*255));
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const k=(y*n+x)*4;
    out[k]=wide(r(x,y));out[k+1]=wide(g(x,y));out[k+2]=wide(b(x,y));out[k+3]=wide(a(x,y));
  }
  return out;
}

const CROPS={
  barley:["#a98439","#94702f"],stubble:["#a68b52","#917845"],meadow:["#7c8a47","#6f7f42"]
};
// World albedo map, painted once. Shader noise supplies the fine detail.
export function paintGround(land,size){
  const {theme,lakeAt}=land, snow=theme.look.snow>0;
  const low=192,small=document.createElement("canvas");
  small.width=small.height=low;
  const sc=small.getContext("2d"),image=sc.createImageData(low,low);
  for(let j=0;j<low;j++)for(let i=0;i<low;i++){
    const x=CENTER.x-HALF+(i+.5)/low*HALF*2,z=CENTER.z-HALF+(j+.5)/low*HALF*2;
    const wx=x+(noise(x*.02,z*.02)-.5)*70,wz=z+(noise(x*.02+9,z*.02)-.5)*70;
    const [a,b]=theme.soil[land.section(wx,wz)],t=smooth(.3,.7,noise(x*.035+5,z*.035));
    const shore=smooth(-12,-1,lakeAt(x,z));
    const k=(j*low+i)*4;
    for(let c=0;c<3;c++){
      const v=a[c]*(1-t)+b[c]*t;
      image.data[k+c]=v*(1-shore)+theme.shore[c]*shore;
    }
    image.data[k+3]=255;
  }
  sc.putImageData(image,0,0);
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=size;
  const g=canvas.getContext("2d"),k=size/(HALF*2);
  g.imageSmoothingEnabled=true;g.imageSmoothingQuality="high";
  g.drawImage(small,0,0,size,size);
  g.setTransform(k,0,0,k,(HALF-CENTER.x)*k,(HALF-CENTER.z)*k);
  const random=createRandom(881);
  // Mottled patches break up the flat fills.
  for(let i=0;i<1500;i++){
    const x=CENTER.x+(random()-.5)*HALF*2,z=CENTER.z+(random()-.5)*HALF*2,r=2+random()*8;
    g.fillStyle=snow?(random()<.6?"rgba(150,170,205,.10)":"rgba(255,250,244,.20)"):random()<.5?"rgba(70,84,36,.13)":random()<.6?"rgba(206,170,86,.12)":"rgba(120,84,50,.12)";
    g.beginPath();g.ellipse(x,z,r,r*(.4+random()*.6),random()*3,0,7);g.fill();
  }
  // Heather patches.
  const {heather}=theme;
  if(heather)for(let i=0;i<520;i++){
    const x=heather.x+random()*heather.w,z=heather.z+random()*heather.d,r=1.5+random()*5;
    if(land.section(x,z)!==heather.place)continue;
    g.fillStyle=random()<.6?"rgba(128,70,92,.34)":"rgba(150,128,96,.40)";
    g.beginPath();g.ellipse(x,z,r,r*(.35+random()*.5),random()*3,0,7);g.fill();
  }
  for(const f of theme.fields){
    g.save();g.translate(f.x,f.z);g.rotate(-f.a);
    const [light,dark]=CROPS[f.crop];
    g.fillStyle="rgba(96,92,44,.75)";g.fillRect(-f.w-2.2,-f.d-2.2,f.w*2+4.4,f.d*2+4.4);
    g.fillStyle=light;g.fillRect(-f.w,-f.d,f.w*2,f.d*2);
    g.fillStyle=dark;
    if(f.crop!=="meadow")for(let x=-f.w+1;x<f.w;x+=3.4)g.fillRect(x,-f.d,1.3,f.d*2);
    // Tramlines left by the tractor.
    g.fillStyle="rgba(98,72,38,.55)";
    for(let x=-f.w+12;x<f.w;x+=24){g.fillRect(x,-f.d,.9,f.d*2);g.fillRect(x+2.4,-f.d,.9,f.d*2);}
    g.restore();
  }
  // Farm lanes meet the stage from the yards.
  g.lineCap="round";g.lineJoin="round";
  for(const [color,width] of snow?[["rgba(236,240,248,.9)",6.4],["#bcc6d8",4.4]]:[["rgba(110,92,54,.8)",6.4],["#b79a6c",4.6],["rgba(128,120,62,.75)",.9]]){
    g.strokeStyle=color;g.lineWidth=width;
    for(const path of theme.lanes){g.beginPath();path.forEach(([x,z],i)=>i?g.lineTo(x,z):g.moveTo(x,z));g.stroke();}
  }
  return canvas;
}
// What the road is made of, across the course (u: 24 m) and along the lap (v).
// R asphalt, G mud and from .75 up bog, B ice, A water. Patches keep a soft edge: .5 is the rim.
const MUD=184;
export const ROAD_MAP={width:32,height:2048,span:24};
export function paintRoad(surface){
  const {width,height,span}=ROAD_MAP,out=new Uint8Array(width*height*4),{ground}=surface.track;
  if(!ground)return out;
  const soft=depth=>Math.max(0,Math.min(255,(depth-.08+.5)*255));
  for(let j=0;j<height;j++){
    const s=(j+.5)/height*surface.lap,kind=ground.kindAt(s);
    for(let i=0;i<width;i++){
      const lateral=((i+.5)/width-.5)*span,k=(j*width+i)*4;
      const patch=name=>soft(ground.patchAt(s,lateral,name)),loose=Math.max(patch("gravel"),patch("mud"));
      out[k]=kind==="asphalt"?255-loose:0;
      out[k+1]=Math.max(kind==="mud"||kind==="water"?MUD:patch("mud")*MUD/255,MUD*patch("bog")/255+(255-MUD)*Math.max(0,patch("bog")/255-.3)/.7);
      out[k+2]=kind==="ice"?255:soft(ground.patchAt(s,lateral,"ice"));
      out[k+3]=soft(ground.patchAt(s,lateral,"water"));
    }
  }
  return out;
}

// Lettering and stripes for liveries, banners and boards. Cells are [x,y,w,h] in 1024x512.
export const ATLAS={
  seven:[0,0,128,128],arrow:[128,0,128,128],tape:[256,0,256,64],check:[256,64,256,64],
  kettu:[512,0,256,128],gops:[0,128,512,96],ridge:[512,128,512,96],routa:[0,224,512,96],
  halla:[512,224,512,96],korpi:[0,320,512,96],fox:[768,0,128,128],plate:[896,0,128,64],arrowLeft:[0,416,96,96],
  susi:[96,416,192,96],ilves:[288,416,192,96],karhu:[480,416,192,96],
  susiFace:[672,416,96,96],ilvesFace:[768,416,96,96],karhuFace:[864,416,96,96]
};
export function paintAtlas(sign){
  const c=document.createElement("canvas");c.width=1024;c.height=512;
  const g=c.getContext("2d");
  g.textAlign="center";g.textBaseline="middle";
  const cell=(name,draw)=>{const [x,y,w,h]=ATLAS[name];g.save();g.beginPath();g.rect(x,y,w,h);g.clip();g.translate(x,y);draw(w,h);g.restore();};
  const font=(px,extra="italic 900")=>g.font=`${extra} ${px}px "Arial Black",Inter,Arial,sans-serif`;
  const word=(text,bg,fg,bar)=>(w,h)=>{
    g.fillStyle=bg;g.fillRect(0,0,w,h);
    if(bar){g.fillStyle=bar;for(const x of [0,w-54]){g.beginPath();g.moveTo(x+16,0);g.lineTo(x+54,0);g.lineTo(x+38,h);g.lineTo(x,h);g.fill();}}
    g.fillStyle=fg;font(h*.62);
    const fit=Math.min(1,(w-(bar?130:26))/g.measureText(text).width);
    g.translate(w/2,h*.54);g.scale(fit,1);g.fillText(text,0,0);
  };
  cell("seven",(w,h)=>{
    g.fillStyle="#fff3d8";g.fillRect(0,0,w,h);g.fillStyle="#17233a";font(118);g.fillText("7",w/2-3,h/2+6);
  });
  const chevrons=(w,h)=>{
    g.fillStyle="#ffc52e";g.fillRect(0,0,w,h);g.strokeStyle="#1a1f2b";g.lineWidth=24;
    for(const x of [28,72]){g.beginPath();g.moveTo(x,18);g.lineTo(x+36,64);g.lineTo(x,110);g.stroke();}
  };
  cell("arrow",chevrons);
  cell("arrowLeft",w=>{g.translate(w,0);g.scale(-w/128,w/128);chevrons(128,128);});
  cell("tape",(w,h)=>{
    g.fillStyle="#fff4e4";g.fillRect(0,0,w,h);g.fillStyle="#ec3a22";
    for(let x=-64;x<w+64;x+=64){g.beginPath();g.moveTo(x,h);g.lineTo(x+32,h);g.lineTo(x+64,0);g.lineTo(x+32,0);g.fill();}
  });
  cell("check",(w,h)=>{
    for(let i=0;i<16;i++)for(let j=0;j<4;j++){g.fillStyle=(i+j)%2?"#1b2130":"#fbf1dc";g.fillRect(i*16,j*16,16,16);}
  });
  cell("kettu",word("KETTU","#17233a","#ff6a1f"));
  cell("gops",word("GOPS RALLY","#ff5a1f","#fff3d8","#17233a"));
  cell("ridge",word(sign,"#17233a","#ffc65a","#ff5a1f"));
  cell("routa",word("ROUTA TYRES","#ffc52e","#1a1f2b","#1a1f2b"));
  cell("halla",word("HALLA OIL","#f7efdc","#1c6f86","#1c6f86"));
  cell("korpi",word("KORPI TOOLS","#1f6a55","#f7efdc","#f2b63c"));
  cell("fox",(w,h)=>{
    g.fillStyle="#17233a";g.fillRect(0,0,w,h);
    const poly=(color,points)=>{g.fillStyle=color;g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.fill();};
    poly("#ff6a1f",[[14,12],[46,36],[82,36],[114,12],[110,66],[64,116],[18,66]]);
    poly("#fff3d8",[[18,66],[52,74],[64,116]]);poly("#fff3d8",[[110,66],[76,74],[64,116]]);
    poly("#17233a",[[38,58],[52,64],[42,68]]);poly("#17233a",[[90,58],[76,64],[86,68]]);poly("#17233a",[[56,106],[72,106],[64,118]]);
  });
  cell("susi",word("SUSI","#0d1a42","#dbeaff"));
  cell("ilves",word("ILVES","#17171c","#ffc414"));
  cell("karhu",word("KARHU","#123d28","#f5e0a8"));
  // Faces for the bonnets, drawn on a 128 square like the fox.
  const face=(back,parts)=>w=>{
    g.scale(w/128,w/128);g.fillStyle=back;g.fillRect(0,0,128,128);
    for(const [color,...points] of parts)for(const flip of [1,-1]){
      g.fillStyle=color;g.beginPath();
      points.forEach(([x,y],i)=>g[i?"lineTo":"moveTo"](64+flip*(x-64),y));g.fill();
    }
  };
  cell("susiFace",face("#0d1a42",[["#8fa3c4",[64,34],[44,40],[22,6],[14,60],[34,92],[64,120]],["#eef4ff",[64,70],[36,78],[48,104],[64,120]],
    ["#0d1a42",[34,62],[54,70],[38,74]],["#0d1a42",[64,104],[54,104],[64,118]]]));
  cell("ilvesFace",face("#17171c",[["#17171c",[0,0],[1,0],[1,1]],["#ffc414",[64,34],[46,36],[18,2],[20,40],[12,84],[34,104],[64,114]],["#fff6dc",[64,74],[44,84],[12,84],[34,108],[64,118]],
    ["#17171c",[32,56],[54,64],[38,70]],["#17171c",[64,84],[54,82],[64,94]],["#17171c",[18,2],[28,16],[20,20]]]));
  cell("karhuFace",face("#123d28",[["#c98d3c",[64,26],[46,28],[38,14],[22,14],[14,28],[22,44],[16,72],[30,102],[64,116]],["#f5e0a8",[64,66],[46,72],[42,94],[64,108]],
    ["#123d28",[34,50],[46,52],[40,60]],["#123d28",[64,72],[52,74],[64,86]]]));
  cell("plate",(w,h)=>{g.fillStyle="#f4f1e6";g.fillRect(0,0,w,h);g.fillStyle="#1a1f2b";font(34,"800");g.fillText("GR-07",w/2,h/2+2);});
  return c;
}
