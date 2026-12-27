// A real road as a course: unpacks what tools/stage/build.py packed and gives
// it the same shape as a drawn course. x runs east, z north, both in metres.
// The road is open: it has a start, a finish and real road beyond both.
// Metres above sea level that the game calls zero.
export const SEA=110;
// How much is added to the bumps of the road, as a share of their real height.
const BUMPS=1.2;

// Differences, column by column, back to a table of plain numbers.
function sums(list,rows,columns,scale){
  const out=new Float32Array(rows*columns);
  for(let r=0;r<rows;r++){
    let total=0;
    for(let c=0;c<columns;c++){total+=list[r*columns+c];out[r*columns+c]=total*scale;}
  }
  return out;
}

export function unpackStage(data){
  if(data.version!==2)throw Error("Unknown stage package");
  const {columns,rows,cell}=data, count=data.road.length/3, line=[0,1,2].map(k=>{
    let total=0;return Float64Array.from(data.road.slice(k*count,(k+1)*count),v=>(total+=v)/100);
  });
  const heights=sums(data.heights,rows,columns,.1).map(v=>v-SEA), shore=sums(data.shore,rows,columns,.5);
  const cover=Uint8Array.from(sums(data.cover,rows,columns,1));
  // Bilinear reading of a table; the edge value goes on outside.
  const place=(x,z)=>{
    const u=Math.max(0,Math.min(columns-1.001,(x-data.x)/cell)),v=Math.max(0,Math.min(rows-1.001,(z-data.z)/cell));
    const i=Math.floor(u),j=Math.floor(v);
    return {k:j*columns+i,f:u-i,g:v-j};
  };
  const read=table=>(x,z)=>{
    const {k,f,g}=place(x,z);
    return (table[k]*(1-f)+table[k+1]*f)*(1-g)+(table[k+columns]*(1-f)+table[k+columns+1]*f)*g;
  };
  // The level of every lake is the land height where the map says water; dry
  // land takes the level of the nearest shore.
  const level=new Float32Array(rows*columns).fill(-1e3);
  let edge=[];
  for(let k=0;k<level.length;k++)if(shore[k]>0){level[k]=heights[k];edge.push(k);}
  for(let ring=0;ring<6;ring++){
    const next=[];
    for(const k of edge)for(const [n,ok] of [[k-1,k%columns>0],[k+1,k%columns<columns-1],[k-columns,k>=columns],[k+columns,k<level.length-columns]])
      if(ok&&level[n]<-900){level[n]=level[k];next.push(n);}
    edge=next;
  }
  const land={
    x:data.x,z:data.z,cell,width:(columns-1)*cell,depth:(rows-1)*cell,
    shoreAt:read(shore),
    levelAt(x,z){const {k,f,g}=place(x,z);return level[k+(f>.5?1:0)+(g>.5?columns:0)];},
    coverAt(x,z){const {k,f,g}=place(x,z);return cover[k+(f>.5?1:0)+(g>.5?columns:0)];},
    slope(x,z,out={}){
      const {k,f,g}=place(x,z),a=heights[k],b=heights[k+1],c=heights[k+columns],d=heights[k+columns+1];
      out.y=(a*(1-f)+b*f)*(1-g)+(c*(1-f)+d*f)*g;
      out.gx=((b-a)*(1-g)+(d-c)*g)/cell;out.gz=((c-a)*(1-f)+(d-b)*f)/cell;
      return out;
    }
  };
  land.height=(x,z)=>land.slope(x,z,{}).y;

  // --- The road: a uniform cubic B-spline through the packed points ----------------
  const last=count-1, at=(k,i)=>{
    // Straight on past both ends.
    const v=line[k];return i<0?v[0]+(v[1]-v[0])*i:i>last?v[last]+(v[last]-v[last-1])*(i-last):v[i];
  };
  function spot(k,u){
    const i=Math.floor(u),t=u-i;
    return (at(k,i-1)*(1-t)**3+at(k,i)*(3*t**3-6*t*t+4)+at(k,i+1)*(-3*t**3+3*t*t+3*t+1)+at(k,i+2)*t**3)/6;
  }
  const FINE=4, steps=last*FINE, distances=new Float64Array(steps+1);
  for(let i=1;i<=steps;i++)distances[i]=distances[i-1]+Math.hypot(spot(0,i/FINE)-spot(0,(i-1)/FINE),spot(1,i/FINE)-spot(1,(i-1)/FINE));
  const lap=distances[steps];
  function index(s){
    let lo=0,hi=steps;
    while(hi-lo>1){const middle=(lo+hi)>>1;if(distances[middle]<=s)lo=middle;else hi=middle;}
    return (lo+(s-distances[lo])/(distances[hi]-distances[lo]))/FINE;
  }
  // Points are rounded to a centimetre, so bends are read over a longer stretch.
  const heading=u=>Math.atan2(spot(0,u+1.5)-spot(0,u-1.5),spot(1,u+1.5)-spot(1,u-1.5));
  const turn=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
  const spacing=lap/last;
  function centerline(s){
    const u=index(s);
    return {x:spot(0,u),z:spot(1,u),theta:heading(u),curve:turn(heading(u-2.5),heading(u+2.5))/(5*spacing)};
  }
  // The real road has hardly any camber on the map; bends lean a little for the game.
  const lean=new Float32Array(count);
  for(let i=0;i<count;i++){
    let sum=0;
    for(let k=-8;k<=8;k++)sum+=turn(heading(i+k-2.5),heading(i+k+2.5))/(5*spacing);
    lean[i]=Math.max(-.06,Math.min(.06,-sum/17*2.6));
  }
  // The bumps of the real road, made this much taller for the game: at the real
  // height a car only goes light on them. The hills stay as they are.
  const lift=new Float32Array(count), REACH=16;
  for(let i=0;i<count;i++){
    let sum=0,weight=0;
    for(let k=-REACH;k<=REACH;k++){const w=1+Math.cos(k/(REACH+1)*Math.PI);sum+=at(2,i+k)*w;weight+=w;}
    lift[i]=(at(2,i)-sum/weight)*BUMPS;
  }
  const gate=i=>distances[i*FINE];
  function relief(s){
    const u=index(s),i=Math.min(last-1,Math.floor(u)),f=u-i;
    return {height:spot(2,u)-SEA+lift[i]*(1-f)+lift[i+1]*f,bank:lean[i]*(1-f)+lean[i+1]*f};
  }
  return {lap,start:gate(data.start),finish:gate(data.finish),width:data.width,land,houses:data.houses,lanes:data.lanes,origin:data.origin,centerline,relief,
    jumps:crests(relief,gate(data.start),gate(data.finish))};
}

// Crests where a car goes light below the given speed, in m/s.
function crests(relief,from,to,speed=37.5){
  const step=2,found=[];
  const bend=s=>(relief(s+6).height-2*relief(s).height+relief(s-6).height)/36;
  for(let s=from+40;s<to-40;s+=step){
    const b=bend(s);
    if(b<-9.81/speed**2&&b<=bend(s-step)&&b<bend(s+step)&&!(s-found.at(-1)<50))found.push(s);
  }
  return found;
}
