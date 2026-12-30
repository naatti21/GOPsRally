// GLSL for the evening-light renderer. Colours are lit in linear space.
const HEAD="#version 300 es\nprecision highp float;\nprecision highp int;\n";
// Shared light, haze and film curve.
const LIGHT=`
uniform vec3 uSun,uSunC,uSkyC,uGroundC,uFogNear,uFogFar,uZenith,uGlow; uniform float uTime; uniform vec2 uWeather; // snow, wet
#define SUN uSunC
uniform float uNight; uniform vec4 uLamp; uniform vec3 uLampDir; // lamp: place and power
// The car's own headlights: a long beam inside a wide, faint one.
vec3 headlight(vec3 w,vec3 n){
  if(uLamp.w<=0.)return vec3(0.);
  vec3 d=w-uLamp.xyz;float l=length(d);d/=l;
  float c=dot(d,uLampDir),beam=smoothstep(.86,.985,c)+smoothstep(.45,.95,c)*.22;
  return vec3(1.,.90,.72)*uLamp.w*beam*smoothstep(.5,3.,l)/(1.+l*.03+l*l*.0016)*(.42+.58*max(0.,dot(n,-d)));
}
vec3 ambient(vec3 n){return mix(uGroundC,uSkyC,n.y*.5+.5);}
vec3 skyAt(vec3 d){
  float glow=pow(max(0.,dot(d,normalize(vec3(uSun.x,.10,uSun.z)))),6.);
  return mix(uFogFar,uZenith,smoothstep(.02,.24,max(0.,d.y)))+uGlow*glow*.6;
}
vec3 finish(vec3 c,float away){
  float h=.90*(1.-exp(-pow(max(0.,away-34.)*.0078,1.35)));
  c=mix(c,mix(uFogNear,uFogFar,clamp(h*1.1,0.,1.)),clamp(h,0.,.94));
  c*=.80;
  c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);
  c=pow(clamp(c,0.,1.),vec3(.4545));
  float l=dot(c,vec3(.3,.55,.15));
  return mix(vec3(l),c,1.10);
}`;
const CARSHADOW=`
uniform highp sampler2DShadow uCarMap; uniform mat4 uCarLight;
float carShade(vec3 w,float bias){
  vec3 p=(uCarLight*vec4(w,1.)).xyz*.5+.5;
  if(p.x<.01||p.x>.99||p.y<.01||p.y>.99||p.z>1.)return 1.;
  p.z-=bias;float t=1./512.;
  return .25*(texture(uCarMap,p+vec3(-t,-t,0))+texture(uCarMap,p+vec3(t,-t,0))+texture(uCarMap,p+vec3(-t,t,0))+texture(uCarMap,p+vec3(t,t,0)));
}`;
const WORLD=`uniform vec3 uArea; uniform vec2 uCenter;`; // half world, half light map

export const groundVS=HEAD+`
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNormal; layout(location=2) in vec4 aRoad;
uniform mat4 uViewProj; uniform vec3 uEye;
out vec3 vW; out vec3 vN; out vec4 vRoad; out float vAway;
void main(){vW=aPos;vN=aNormal;vRoad=aRoad;vAway=distance(aPos,uEye);gl_Position=uViewProj*vec4(aPos,1.);}`;

export const groundFS=HEAD+LIGHT+CARSHADOW+WORLD+`
in vec3 vW; in vec3 vN; in vec4 vRoad; in float vAway; out vec4 frag;
uniform sampler2D uNoise,uGround,uLightMap,uRoadMap; uniform vec3 uEye; uniform vec2 uLap; uniform vec2 uRoof; uniform vec3 uSea,uShoal,uCliff; uniform vec3 uDress; uniform float uCalm; uniform vec4 uDecks; // length, finish; bridges from, to
void main(){
  vec2 w=vW.xz;
  vec4 broad=texture(uNoise,w*.0071), mid=texture(uNoise,w*.041);
  vec2 turned=vec2(w.x*.8-w.y*.6,w.x*.6+w.y*.8);
  vec4 fine=texture(uNoise,turned*.103);
  float away=vAway;
  vec2 light=texture(uLightMap,(w-uCenter)/(uArea.y*2.)+.5).rg;
  float edgeLight=smoothstep(uArea.y,uArea.y-20.,max(abs(w.x-uCenter.x),abs(w.y-uCenter.y)));
  light=mix(vec2(1),light,edgeLight);
  // The light map holds the ground below a bridge, not its deck.
  float along=vRoad.y;
  bool deck=abs(vRoad.x)<13.&&(along>uDecks.x&&along<uDecks.y||along>uDecks.z&&along<uDecks.w);
  if(deck)light=vec2(1);
  // Under the rock gallery the light only comes in from the sides.
  if(abs(vRoad.x)<14.)light*=1.-.72*smoothstep(uRoof.x-2.,uRoof.x+5.,along)*(1.-smoothstep(uRoof.y-5.,uRoof.y+2.,along));
  float cloud=mix(.62,1.,smoothstep(.30,.52,texture(uNoise,w*.0017+vec2(uTime*.0009,uTime*.0004)).a));
  float sun=light.r*cloud*carShade(vW,.004);
  vec3 n=normalize(vN);

  // Land: painted map, broken up by three scales of noise.
  vec3 land=texture(uGround,(w+(mid.rg-.5)*7.+(fine.rg-.5)*1.4-uCenter)/(uArea.x*2.)+.5).rgb;
  land*=land;
  float snow=uWeather.x, wet=uWeather.y;
  land*=mix(.66+.36*mid.g+.42*fine.r,.74+.12*mid.g+.16*fine.r,snow);
  land=mix(land,land*vec3(1.35,1.02,.62),smoothstep(.55,.85,broad.g)*.7*(1.-snow)*(1.-wet*.6));
  float relief=fine.r-texture(uNoise,(turned+vec2(uSun.x*.8-uSun.z*.6,uSun.x*.6+uSun.z*.8)*.8)*.103).r;
  vec3 albedo=land; float lift=relief*mix(1.15,.55,snow);
  float gloss=0.; vec3 up=vec3(0.,1.,0.);

  vec4 grit=texture(uNoise,turned.yx*.21);
  albedo*=mix(.78+.44*grit.b,.93+.14*grit.b,snow);
  // Steep land is bare rock.
  float steep=1.-smoothstep(.66,.80,n.y+(fine.g-.5)*.16);
  if(!deck)albedo=mix(albedo,mix(vec3(.16,.145,.135),vec3(.33,.30,.27),mid.r*.5+grit.b*.5)*uCliff*(.75+.5*fine.r),steep*.85);
  else albedo=vec3(.30,.29,.28)*(.8+.4*grit.b);
  float a=abs(vRoad.x);
  if(a<20.){
    float ragged=(mid.r-.5)*2.6+(fine.g-.5)*1.5;
    float edge=10.35+ragged;
    float road=1.-smoothstep(edge-.55,edge+.35,a);
    float verge=1.-smoothstep(edge+.2,edge+2.8+mid.g*1.6,a);
    vec3 dry=mix(vec3(.15,.095,.052),vec3(.255,.18,.085),fine.g);
    albedo=mix(albedo,mix(dry*(1.-.35*wet),vec3(.27,.34,.50),snow),verge*mix(.72,.62,snow)*(deck?.25:1.));
    // Streaks follow the direction of travel.
    float streak=texture(uNoise,vec2(vRoad.x*.115,vRoad.y*.0095)).r;
    float streak2=texture(uNoise,vec2(vRoad.x*.31+.4,vRoad.y*.021)).g;
    vec3 gravel=mix(vec3(.295,.195,.130),vec3(.40,.285,.195),broad.r*.55+mid.r*.45);
    gravel=mix(gravel,vec3(.335,.245,.205),smoothstep(.45,.8,broad.g)*.6);
    // Packed wheel paths wander along the racing line; loose stone banks up beside them.
    float line=vRoad.x-vRoad.z+(streak-.5)*1.3;
    float packed=exp(-pow((abs(line)-1.55)/.72,2.));
    float outer=exp(-pow((abs(line+.9)-4.3)/.85,2.))*.55;
    packed=max(packed,outer)*(.55+.75*streak2);
    float wear=vRoad.w;
    float loose=smoothstep(3.2,8.6,abs(line))*(.35+.65*mid.b)+smoothstep(7.8,9.6,a)*.5;
    gravel*=1.-.33*packed*(1.+wear*.5);
    gravel=mix(gravel,vec3(.17,.105,.072),wear*packed*.45);
    gravel=mix(gravel,vec3(.50,.385,.28),clamp(loose,0.,1.)*.42);
    gravel*=.80+.38*streak*.6+.30*(grit.b-.5)*(1.+loose*1.6)+.16*fine.r;
    gravel+=vec3(.13,.105,.085)*smoothstep(.80,.93,grit.b)*(.25+loose);
    gravel*=1.-.34*smoothstep(.83,.96,grit.r)*(.3+loose);
    // Damp patches linger in the ruts.
    gravel*=1.-.42*smoothstep(.50,.66,broad.r*.3+mid.a*.7)*packed;
    gravel*=1.-.30*wet;
    float loud=1.;
    if(snow>.5){
      // Packed snow: polished grey-blue wheel paths between loose white ridges.
      vec3 pack=mix(vec3(.215,.25,.325),vec3(.30,.34,.42),broad.r*.5+mid.r*.5);
      pack=mix(pack,vec3(.135,.16,.215),packed*(.60+.35*streak2)*(1.+.3*wear));
      pack=mix(pack,vec3(.60,.65,.74),clamp(loose,0.,1.)*.42);
      pack*=.90+.16*streak+.08*fine.r;
      pack=mix(pack,vec3(.24,.20,.17),smoothstep(.56,.74,mid.b*.45+streak*.55)*.40);
      gravel=pack;loud=.45;gloss=packed*.10;
    }
    // Asphalt, mud and patches come from the map; noise frays every edge.
    vec4 kind=texture(uRoadMap,vec2(vRoad.x/24.+.5,(vRoad.y+(mid.r-.5)*7.+(fine.g-.5)*3.)/uLap.x));
    vec4 patches=texture(uRoadMap,vec2(vRoad.x/24.+.5,(vRoad.y+(mid.r-.5)*2.4)/uLap.x));
    float tar=smoothstep(.35,.65,kind.r), mud=smoothstep(.3,.7,kind.g);
    if(tar>0.){
      vec3 t=mix(vec3(.050,.053,.062),vec3(.088,.088,.094),broad.r*.6+fine.r*.4);
      t*=.86+.34*grit.b;
      t=mix(t,t*.62,packed*.5);
      t=mix(t,vec3(.030,.031,.036),smoothstep(.62,.70,broad.g)*.55);
      float worn=.55+.45*smoothstep(.25,.6,grit.r), soft=fwidth(vRoad.x)+.02;
      float side=1.-smoothstep(.09,.09+soft,abs(a-8.7));
      float mid2=(1.-smoothstep(.08,.08+soft,a))*step(mod(vRoad.y,9.),3.4);
      t=mix(t,vec3(.62,.60,.54),max(side,mid2)*worn);
      // Gravel dragged on to the road thins out along the edge.
      t=mix(t,gravel*.8,smoothstep(8.9,10.,a+(mid.b-.5)*1.2)*.8);
      gravel=mix(gravel,t,tar);loud=mix(loud,.25,tar);
      gloss=max(gloss,tar*(.24+.50*smoothstep(.45,.70,broad.g))*wet);
    }
    if(mud>0.){
      vec3 m=mix(vec3(.060,.036,.022),vec3(.115,.070,.042),mid.r*.5+streak*.5);
      m*=.70+.5*fine.r;m*=1.-.45*packed;
      // Bog: black, wet and churned up, so it can be seen from far off.
      float bog=smoothstep(.80,.90,patches.g+(fine.g-.5)*.10+(mid.r-.5)*.08);
      m=mix(m,mix(vec3(.018,.013,.009),vec3(.050,.033,.020),grit.r),bog*.92);
      gravel=mix(gravel,m,mud);loud=mix(loud,1.35+.5*bog,mud);gloss=max(gloss,mud*(.10+.42*packed)*(1.-bog)+bog*.38*smoothstep(.45,.6,mid.b));
    }
    // One stretch of a course may be laid by hand: 1 cobbles, 2 a causeway of logs.
    if(uDress.z>.5){
      float on=step(uDress.x,vRoad.y+(mid.r-.5)*3.)*step(vRoad.y+(mid.g-.5)*3.,uDress.y);
      if(on>0.){
        float clear=1.-smoothstep(.25,.8,fwidth(vRoad.y)*2.4);
        if(uDress.z<1.5){
          // Setts in arcs across the street, a gutter of darker stone along each side.
          vec2 q=vec2(vRoad.x*2.7,vRoad.y*2.4+a*a*.045);q.x+=.5*mod(floor(q.y),2.);
          vec2 cell=floor(q),f=abs(fract(q)-.5);
          float tone=fract(sin(dot(cell,vec2(12.9898,78.233)))*43758.55), joint=smoothstep(.36,.47,max(f.x,f.y));
          vec3 c=mix(vec3(.205,.190,.170),vec3(.335,.315,.285),mix(.5,tone,clear))*(.80+.36*fine.r);
          c=mix(c,vec3(.085,.078,.066),joint*clear*.85+(1.-clear)*.22);
          c=mix(c,c*.62,smoothstep(7.4,7.7,a)*(1.-smoothstep(8.5,8.8,a)));
          c*=1.-.35*packed;
          gravel=mix(gravel,c,on);loud=mix(loud,.5*clear,on);gloss=mix(gloss,.10*(1.-joint),on);
        } else {
          float k=vRoad.y*2.3,row=floor(k),f=fract(k)-.5;
          float tone=fract(sin(row*78.233)*43758.55), round=sqrt(max(0.,1.-f*f*3.7));
          vec3 c=mix(vec3(.150,.105,.072),vec3(.330,.245,.165),mix(.5,tone,clear));
          c*=.72+.5*texture(uNoise,vec2(vRoad.x*.035+row*.31,row*.17)).r;
          c*=mix(.78,.34+.80*round,clear);
          c=mix(c,vec3(.075,.048,.030),packed*.55+smoothstep(.62,.72,broad.g)*.35);
          gravel=mix(gravel,c,on);loud=mix(loud,.25,on);gloss=mix(gloss,.10*round,on);
        }
      }
    }
    float rim=(fine.r-.5)*.10+(mid.g-.5)*.06;
    float ice=smoothstep(.46,.60,patches.b+rim), pool=smoothstep(.47,.55,patches.a+rim);
    if(ice>0.){
      vec3 i=mix(vec3(.060,.115,.165),vec3(.150,.235,.300),fine.g*.6+broad.g*.4);
      float scratch=smoothstep(.66,.80,texture(uNoise,vec2(vRoad.x*.55,vRoad.y*.03)).g)+smoothstep(.70,.80,grit.r)*.5;
      i=mix(i,vec3(.50,.58,.66),clamp(scratch,0.,1.)*.45);
      gravel=mix(gravel,i,ice);loud=mix(loud,.08,ice);gloss=max(gloss,ice*.75);
    }
    if(pool>0.){
      float deep=smoothstep(.50,1.,patches.a);
      gravel=mix(gravel*.42,vec3(.050,.038,.026),.35+.45*deep);gravel*=mix(1.,.45,pool);
      gloss=max(gloss,pool*(.62+.16*deep));loud*=1.-pool;
      vec2 q=w*.19+uTime*vec2(.021,.013);
      float wave=texture(uNoise,q).r-texture(uNoise,w*.31-uTime*vec2(.017,-.023)).g;
      up=normalize(vec3(wave*.10,1.,wave*.13));
    }
    // A damp halo around standing water.
    gravel*=1.-.35*smoothstep(.26,.47,patches.a)*(1.-pool);
    float line0=uLap.y-1.6;
    if(vRoad.y>line0&&vRoad.y<line0+3.2&&a<9.5){
      gloss*=.4;
      float c=mod(floor((vRoad.y-line0)/1.6)+floor((vRoad.x+9.6)/1.6),2.);
      gravel=mix(gravel,c>.5?vec3(.86,.80,.68):vec3(.045,.05,.07),.90-.45*packed*streak);
    }
    albedo=mix(albedo,gravel,road);
    float ruts=(grit.b-texture(uNoise,(turned+vec2(uSun.x*.8-uSun.z*.6,uSun.x*.6+uSun.z*.8)*.16).yx*.21).b)*.55;
    lift=mix(lift,(relief*.35+ruts*(.5+loose))*loud,road);gloss*=road;
    // Shaded lip where the shoulder drops into the grass.
    albedo*=1.-mix(.30,.08,snow)*smoothstep(.0,.9,a-edge)*(1.-smoothstep(.9,2.4,a-edge));
  }
  float ndl=max(0.,dot(n,uSun)/uSun.y);
  float ao=light.g;
  vec3 c=albedo*(SUN*uSun.y*1.42*max(0.,ndl+lift)*sun+ambient(n)*ao*(.74+.26*sun));
  vec3 lamp=headlight(vW,n);
  c+=albedo*lamp;
  vec3 eye=normalize(uEye-vW);
  if(gloss>.0){
    vec3 rn=normalize(n+up-vec3(0.,1.,0.)), ray=reflect(-eye,rn);
    ray.y=abs(ray.y);
    float fres=gloss*(.10+.90*pow(1.-max(0.,dot(eye,rn)),3.));
    c=mix(c,skyAt(ray)*(.55+.45*sun),clamp(fres,0.,.92));
    c+=SUN*pow(max(0.,dot(rn,normalize(uSun+eye))),90.)*gloss*sun*.45;
  }
  float depth=vRoad.w<-.001?-vRoad.w:0.;
  if(depth>.0){
    // Water: shallow amber to deep teal, sky sheen, drifting glints and a bright shoreline.
    vec2 q=w*.085+vec2(uTime*.013,uTime*.007), r=w*.21-vec2(uTime*.018,-uTime*.011);
    float wave=texture(uNoise,q).r-texture(uNoise,r).g;
    vec3 deep=mix(uShoal,uSea,smoothstep(.0,1.3,depth));
    vec3 rn=normalize(vec3(wave*.22,1.,wave*.30));
    float fres=mix(.07,.44,uCalm)+mix(.75,.60,uCalm)*pow(1.-max(0.,dot(eye,rn)),3.);
    vec3 refl=mix(mix(uFogNear,uFogFar,.4),uZenith,clamp(eye.y*1.1+wave*mix(.5,.22,uCalm),0.,1.));
    // Thin ripples drawn out by the current, light on their near side and dark behind.
    float rill=texture(uNoise,vec2(w.x*.05+uTime*.05,w.y*.34)).g-texture(uNoise,vec2(w.x*.07+uTime*.08,w.y*.41+.3)).r;
    refl*=mix(vec3(1.),vec3(.66,.76,.92)*(1.+rill*.62),uCalm);
    vec3 h=normalize(uSun+eye);
    float glint=pow(max(0.,dot(rn,h)),80.)*1.1+smoothstep(.40,.56,wave)*mix(.20,.03,uCalm);
    vec3 water=deep*(.6+.9*sun)*(1.-.75*uNight)+refl*fres*(.6+.4*sun)+SUN*glint*sun*.5;
    // Still black water has a thin wet rim instead of surf.
    float foam=smoothstep(mix(.30,.07,uCalm),.0,depth+wave*mix(.22,.05,uCalm))*mix(.55,.30,uCalm);
    water=mix(water,vec3(.86,.78,.66)*(.35+.65*sun)*(1.-.88*uNight),foam)+deep*lamp;
    if(snow>.5){
      // Frozen lake: wind-swept snow over dark ice.
      float bare=smoothstep(.50,.66,broad.r*.55+mid.r*.45);
      vec3 lake=mix(vec3(.58,.63,.72),vec3(.13,.21,.28),bare*.85)*(.92+.16*fine.r);
      water=lake*(SUN*uSun.y*1.42*sun+ambient(vec3(0.,1.,0.))+lamp);
      water=mix(water,skyAt(vec3(-eye.x,abs(eye.y),-eye.z)),bare*(.10+.55*pow(1.-max(0.,eye.y),3.)));
    }
    // A ragged, wet shoreline, and a bed that shows through where it is shallow.
    float rag=smoothstep(.0,.13,depth-(fine.r*.6+mid.g*.4)*.10);
    c=mix(c*(1.-.45*smoothstep(0.,.03,depth)),water,rag*mix(.80,1.,smoothstep(.15,.9,depth)));
  }
  frag=vec4(finish(c,away),1.);
}`;

export const objectVS=HEAD+WORLD+`
layout(location=0) in vec3 aPos; layout(location=1) in vec4 aNormal; layout(location=2) in vec4 aColor; layout(location=3) in vec2 aUv;
layout(location=4) in vec4 aSpot; layout(location=5) in vec4 aTurn;
uniform mat4 uViewProj,uModel; uniform vec3 uEye; uniform float uTime2; uniform vec3 uSun2; uniform float uCheer,uCrowd,uOpen; uniform int uMotion; uniform vec3 uCarAt;
uniform sampler2D uGround,uLightMap;
out vec3 vW; out vec3 vN; out vec3 vC; out vec2 vUv; out float vShade; out float vAway; out vec3 vLocal; flat out int vM;
void main(){
  int m=int(aNormal.w+.5);
  vec3 p=aPos*aSpot.w;
  vLocal=aPos;
  // 1 turbine blades, 2 wings, 3 legs, 4 rotor, 5 a boat on the swell.
  if(uMotion==1){
    float a=uTime2*.9+aTurn.w,h=30.4*aSpot.w,c=cos(a),s=sin(a);vec2 b=vec2(p.x,p.y-h);
    p.xy=vec2(b.x*c-b.y*s,b.x*s+b.y*c+h);
  } else if(uMotion==2){
    // aTurn.z: 0 sits with folded wings, .5 glides, 1 beats them.
    float side=abs(p.x)-.10,beat=aTurn.z>.75?sin(uTime2*17.+aTurn.w)*.75:.22+.06*sin(uTime2*2.+aTurn.w);
    if(side>0.){if(aTurn.z<.25){p.x=sign(p.x)*(.10+side*.10);p.z-=side*.35;}else p.y+=side*beat;}
  } else if(uMotion==3){
    float low=max(0.,.55*aSpot.w-p.y);
    p.z+=low*sin(uTime2*15.+aTurn.w+(p.z>0.?2.4:0.)+(p.x>0.?.7:0.))*1.1*aTurn.z;
  } else if(uMotion==4){
    float a=uTime2*31.,c=cos(a),s=sin(a);p.xz=vec2(p.x*c-p.z*s,p.x*s+p.z*c);
  } else if(uMotion==5){
    float a=sin(uTime2*1.1+aTurn.w)*.07;p.x+=p.y*a;p.y+=sin(uTime2*.9+aTurn.w*2.)*.22-p.x*a;
  }
  if(m==5||m==11){
    float bend=m==5?.012*p.y:.10*p.y;
    p.x+=sin(uTime2*1.5+aTurn.w+p.y*.35)*bend;p.z+=cos(uTime2*1.13+aTurn.w*1.7)*bend*.6;
  } else if(m==8){
    p.z+=sin(uTime2*5.+aTurn.w+aPos.x*3.2+aPos.y*.6)*.16*aPos.x;
  }
  if(uCheer>.5)p.y+=max(0.,sin(uTime2*7.+aTurn.w*3.))*.22;
  vec3 q=vec3(p.x*aTurn.x+p.z*aTurn.y,p.y,-p.x*aTurn.y+p.z*aTurn.x)+aSpot.xyz;
  if(uCrowd>.5){
    // People get out of the way of the car.
    vec2 away=aSpot.xz-uCarAt.xz;float gap=max(.01,length(away)),flee=max(0.,5.2-gap)*step(abs(aSpot.y-uCarAt.y),4.);
    q.xz+=away/gap*flee;q.y+=min(flee,1.)*.35*abs(sin(uTime2*11.+aTurn.w));
  }
  vec4 w=uModel*vec4(q,1.);
  vec3 n=vec3(aNormal.x*aTurn.x+aNormal.z*aTurn.y,aNormal.y,-aNormal.x*aTurn.y+aNormal.z*aTurn.x);
  vN=mat3(uModel)*n/127.;vW=w.xyz;vM=m;vUv=aUv;
  vec3 c=aColor.rgb;
  if(m==11){
    vec3 g=texture(uGround,(aSpot.xz-uCenter)/(uArea.x*2.)+.5).rgb;
    c*=mix(g,vec3(.78,.62,.30),.22+aTurn.z*.25)*1.22;
  } else if(m==10){
    float t=aTurn.z*8.;
    c*=t<1.?vec3(.96,.30,.12):t<2.?vec3(.98,.78,.25):t<3.?vec3(.16,.42,.55):t<4.?vec3(.93,.88,.78):t<5.?vec3(.22,.44,.30):t<6.?vec3(.72,.16,.20):t<7.?vec3(.20,.24,.42):vec3(.55,.70,.78);
  } else if(m==5){
    c*=mix(vec3(.70,.86,.86),vec3(1.12,1.0,.86),aTurn.z);
  }
  vC=c;
  // Shade from neighbours: read the light map one step towards the sun.
  vec2 spot=w.xz+uSun2.xz*(m==11?.4:2.2*max(1.,aSpot.w));
  float s=texture(uLightMap,(spot-uCenter)/(uArea.y*2.)+.5).r;
  vShade=mix(mix(.18,1.,s),1.,max(uOpen,smoothstep(1.5,8.5,q.y-aSpot.y)));
  vAway=distance(w.xyz,uEye);
  gl_Position=uViewProj*w;
}`;

export const objectFS=HEAD+LIGHT+CARSHADOW+`
in vec3 vW; in vec3 vN; in vec3 vC; in vec2 vUv; in float vShade; in float vAway; in vec3 vLocal; flat in int vM; out vec4 frag;
uniform sampler2D uAtlas,uNoise; uniform vec3 uEye,uDirtC; uniform float uCar,uDirt,uBrake,uGhost;
void main(){
  vec3 n=normalize(vN), eye=normalize(uEye-vW);
  vec3 albedo=vC*vC;
  if(vM==6||vM==8)albedo=pow(texture(uAtlas,vUv).rgb,vec3(2.));
  // Fresh snow settles on whatever faces the sky.
  if(uCar<.5&&uWeather.x>0.){
    float cap=vM==5?smoothstep(.10,.80,n.y)*.78:vM==11?.45:vM==8?0.:smoothstep(.35,.75,n.y)*.92;
    albedo=mix(albedo,vec3(.66,.71,.81),cap*uWeather.x);
  }
  float sun=vShade;
  if(uCar>.5)sun*=carShade(vW+n*.05,.006);
  float ndl=dot(n,uSun);
  vec3 lamp=uCar>.5?vec3(0.):headlight(vW,n);
  float gloss=vM==1?1.:vM==6&&uCar>.5?.7:vM==9?.8:0.;
  if(uCar>.5&&vM!=3&&vM!=4){
    // Road dust: heavy along the sills and tail, streaked by noise.
    float g=texture(uNoise,vLocal.zy*vec2(.10,.16)+vLocal.x*.06).r;
    float low=smoothstep(.55,-.65,vLocal.y)+smoothstep(-1.5,-3.1,vLocal.z)*.55;
    float d=clamp(uDirt*(low*1.15+.16)*(.35+1.1*g),0.,.86);
    albedo=mix(albedo,uDirtC,d);gloss*=1.-d;
  }
  if(vM==5){
    // Leaves let the low sun through from behind.
    float wrap=max(0.,(ndl+.45)/1.45);
    float through=pow(max(0.,dot(-eye,uSun)),3.)*.5+.16;
    vec3 c=albedo*(SUN*(wrap*1.05+through*.5)*sun+ambient(n)*.80+lamp);
    frag=vec4(finish(c,vAway),1.);return;
  }
  if(vM==11){
    vec3 c=albedo*(SUN*.78*sun+ambient(vec3(0,1,0))*.9+lamp);
    frag=vec4(finish(c,vAway),1.);return;
  }
  vec3 c=albedo*(SUN*max(0.,ndl)*sun+ambient(n)*(uCar>.5?.95:.88)+lamp*(vM==6?2.6:1.));
  vec3 r=reflect(-eye,n);
  if(vM==2){
    float f=.10+.65*pow(1.-max(0.,dot(eye,n)),3.);
    vec3 sky=mix(uFogNear*.85,uZenith*1.25,smoothstep(-.1,.8,r.y));
    c=albedo*.6+sky*(f+.12)+SUN*pow(max(0.,dot(r,uSun)),40.)*sun*.9;
  } else if(gloss>0.){
    float f=.05+.45*pow(1.-max(0.,dot(eye,n)),4.);
    vec3 sky=mix(uFogFar*.64,uZenith*1.4,smoothstep(-.1,.7,r.y));
    c+=gloss*(sky*f+SUN*pow(max(0.,dot(r,uSun)),28.)*.38*sun);
  } else if(vM==3)c=albedo*(uCar>.5?1.5+3.*uNight:1.35+4.*uNight);
  else if(vM==4)c=albedo*(.55+1.6*uNight+3.8*uBrake);
  if(uCar>.5&&vM!=3&&vM!=4)c+=uSunC*.38*pow(1.-max(0.,dot(eye,n)),3.)*.16*sun;
  frag=vec4(finish(c,vAway),1.);
  if(uGhost>0.)frag=vec4(mix(frag.rgb,vec3(.50,.80,1.),.55)+pow(1.-max(0.,dot(eye,n)),2.)*.35,uGhost);
}`;

export const depthVS=HEAD+`
layout(location=0) in vec3 aPos; uniform mat4 uCarLight,uModel;
void main(){gl_Position=uCarLight*uModel*vec4(aPos,1.);}`;
export const depthFS=HEAD+`void main(){}`;

// Bakes static shadows: slide every vertex down the sun ray until it meets the terrain.
export const bakeVS=HEAD+WORLD+`
layout(location=0) in vec3 aPos; layout(location=4) in vec4 aSpot; layout(location=5) in vec4 aTurn;
uniform sampler2D uHeight; uniform vec3 uSun; uniform float uCells;
float ground(vec2 p){
  vec2 u=clamp((p-uCenter)/(uArea.x*2.)+.5,0.,.999)*(uCells-1.);ivec2 i=ivec2(u);vec2 f=fract(u);
  float a=texelFetch(uHeight,i,0).r,b=texelFetch(uHeight,i+ivec2(1,0),0).r,c=texelFetch(uHeight,i+ivec2(0,1),0).r,d=texelFetch(uHeight,i+ivec2(1,1),0).r;
  return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);
}
void main(){
  vec3 p=aPos*aSpot.w;
  vec3 w=vec3(p.x*aTurn.x+p.z*aTurn.y,p.y,-p.x*aTurn.y+p.z*aTurn.x)+aSpot.xyz;
  vec2 g=w.xz;
  for(int i=0;i<4;i++)g=w.xz-uSun.xz/uSun.y*max(0.,w.y-ground(g));
  gl_Position=vec4((g-uCenter)/uArea.y,0.,1.);
}`;
export const bakeFS=HEAD+`out vec4 frag; void main(){frag=vec4(0,0,0,1);}`;
export const discVS=HEAD+WORLD+`
layout(location=0) in vec2 aCorner; layout(location=4) in vec4 aSpot; uniform float uRadius; out vec2 vC;
void main(){vC=aCorner;gl_Position=vec4((aSpot.xz+aCorner*uRadius*aSpot.w-uCenter)/uArea.y,0.,1.);}`;
export const discFS=HEAD+`in vec2 vC; out vec4 frag; void main(){float k=1.-.52*pow(max(0.,1.-dot(vC,vC)),1.4);frag=vec4(1.,k,1.,1.);}`;
export const blurVS=HEAD+`out vec2 vUv; void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);vUv=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;
export const blurFS=HEAD+`in vec2 vUv; out vec4 frag; uniform sampler2D uMap; uniform float uTexel;
void main(){vec4 s=texture(uMap,vUv)*.28;
for(int i=0;i<8;i++){float a=float(i)*.7854;s+=texture(uMap,vUv+vec2(cos(a),sin(a))*uTexel*(i%2==0?1.1:1.5))*.09;}frag=s;}`;

export const markVS=HEAD+`
layout(location=0) in vec2 aCorner; layout(location=4) in vec4 aFrom; layout(location=5) in vec4 aTo;
uniform mat4 uViewProj; out vec2 vC; out float vA; out vec2 vXZ; flat out int vTone;
void main(){
  vec3 a=aFrom.xyz,b=aTo.xyz;vec2 d=b.xz-a.xz;float l=max(.001,length(d));d/=l;
  vec3 p=mix(a,b,aCorner.y*1.04-.02);p.xz+=vec2(d.y,-d.x)*aCorner.x*aTo.w;
  // Strength carries the kind of mark in its whole part.
  vTone=int(aFrom.w*.5);vC=aCorner;vA=aFrom.w-2.*float(vTone);vXZ=p.xz;
  gl_Position=aFrom.w>0.?uViewProj*vec4(p.x,p.y+.035,p.z,1.):vec4(3.);
}`;
export const markFS=HEAD+`in vec2 vC; in float vA; in vec2 vXZ; flat in int vTone; out vec4 frag; uniform sampler2D uNoise; uniform float uNight;
void main(){
  float n=texture(uNoise,vXZ*.5).b, x=abs(vC.x);
  float core=1.-smoothstep(.45,.72,x), lip=smoothstep(.62,.80,x)*(1.-smoothstep(.86,1.,x));
  // 0 gravel, 1 mud, 2 snow, 3 rubber or scraped ice.
  vec3 c=vTone==1?mix(vec3(.36,.25,.17),vec3(.13,.08,.05),core):vTone==2?mix(vec3(.95,.96,.98),vec3(.52,.58,.68),core)
    :vTone==3?vec3(.09,.09,.10):mix(vec3(.80,.62,.43),vec3(.25,.15,.10),core);
  if(vTone==3)lip=0.;
  frag=vec4(c*(1.-.80*uNight),(core*.62+lip*.42)*vA*(.62+.62*n));
}`;

export const puffVS=HEAD+WORLD+`
layout(location=0) in vec2 aCorner; layout(location=4) in vec4 aSpot; layout(location=5) in vec4 aInfo;
uniform mat4 uViewProj; uniform vec3 uRight,uUp,uEye; uniform sampler2D uLightMap;
out vec2 vC; out vec4 vI; out float vSun; out float vAway; out vec2 vSeed; flat out int vTone;
void main(){
  // aSpot: position, size. aInfo: life, density, tone + seed, kind (1 = stone).
  float seed=fract(aInfo.z);vTone=int(aInfo.z);
  float a=seed*6.283+(1.-aInfo.x)*(seed-.5)*2.2;
  vC=aCorner;vI=aInfo;vSeed=vec2(seed*7.1,seed*3.3);
  vec2 r=aInfo.w>.5?vec2(aCorner.x*cos(a*9.)-aCorner.y*sin(a*9.),aCorner.x*sin(a*9.)+aCorner.y*cos(a*9.)):aCorner;
  vec3 p=aSpot.xyz+(uRight*r.x+uUp*r.y)*aSpot.w;
  vSun=mix(.35,1.,texture(uLightMap,(aSpot.xz-uCenter)/(uArea.y*2.)+.5).r);
  vAway=distance(p,uEye);
  gl_Position=aInfo.x>0.?uViewProj*vec4(p,1.):vec4(3.,3.,3.,1.);
  // Depth of a point nearer the eye, so clouds do not end in a hard line on the road.
  if(aInfo.w<.5&&aInfo.x>0.){
    vec4 near=uViewProj*vec4(p+normalize(uEye-p)*aSpot.w*.85,1.);
    gl_Position.z=near.z/near.w*gl_Position.w;
  }
}`;
export const puffFS=HEAD+LIGHT+`
in vec2 vC; in vec4 vI; in float vSun; in float vAway; in vec2 vSeed; flat in int vTone; out vec4 frag;
uniform sampler2D uNoise; uniform vec3 uRight,uUp;
// In the order of TONES in dust.mjs.
const vec3 SHADE[14]=vec3[14](vec3(.235,.170,.120),vec3(.10,.062,.040),vec3(.42,.49,.62),vec3(.30,.36,.42),vec3(.34,.34,.37),
  vec3(.30,.19,.11),vec3(.48,.20,.05),vec3(.12,.18,.06),vec3(.45,.33,.14),vec3(.28,.20,.44),vec3(.50,.05,.04),vec3(.05,.16,.42),vec3(4.),vec3(3.,1.1,.2));
const vec3 LIT[14]=vec3[14](vec3(.90,.60,.365),vec3(.30,.195,.125),vec3(1.05,1.02,1.02),vec3(.95,.97,.98),vec3(.72,.71,.72),
  vec3(.92,.66,.42),vec3(1.15,.62,.16),vec3(.42,.52,.18),vec3(1.05,.86,.46),vec3(.72,.58,1.),vec3(1.15,.22,.14),vec3(.20,.50,1.15),vec3(6.),vec3(5.,3.,.9));
void main(){
  // Fire and flashes shine by themselves; everything else needs light.
  float dark=vTone>11?1.:vTone>9?1.-.45*uNight:1.-.88*uNight;
  if(vI.w>.5){
    if(max(abs(vC.x)*1.2,abs(vC.y))+abs(vC.x*vC.y)*.6>.82)discard;
    frag=vec4(finish(mix(SHADE[vTone]*.75,LIT[vTone]*.70,step(.0,vC.y-vC.x*.4))*(.5+vSun)*dark,vAway),1.);return;
  }
  float r=dot(vC,vC);if(r>1.)discard;
  // A lit, billowing ball: warm on the sun side, violet-brown in its own shade.
  float n=texture(uNoise,vC*.115+vSeed+vec2(0.,vI.x*.05)).r, d=texture(uNoise,vC*.27+vSeed.yx).g;
  vec3 b=uRight*vC.x+uUp*vC.y+cross(uUp,uRight)*sqrt(1.-r)*.7;
  float lit=clamp(dot(normalize(b),uSun)*.55+.48+(n-.5)*.9,0.,1.);
  lit=smoothstep(.16,.96,lit);
  float hole=(1.-vI.x)*.62;
  float alpha=smoothstep(hole,hole+.42,(1.-r)*.78+(n-.5)*.75+(d-.5)*.35);
  alpha*=smoothstep(0.,.35,vI.x)*vI.y;
  vec3 c=mix(SHADE[vTone],LIT[vTone],lit)*(.50+.55*vSun)*dark*mix(vec3(1.),vec3(.75,1.,1.5),vTone>9?0.:uNight);
  frag=vec4(finish(c,vAway),alpha);
}`;

export const skyVS=HEAD+`out vec2 vP; void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;vP=p;gl_Position=vec4(p,.9999,1.);}`;
export const skyFS=HEAD+LIGHT+`in vec2 vP; out vec4 frag; uniform vec3 uRight,uUp,uForward; uniform vec2 uTan; uniform vec4 uCloud; uniform sampler2D uNoise;
void main(){
  vec3 d=normalize(uForward+uRight*vP.x*uTan.x+uUp*vP.y*uTan.y);
  float h=max(0.,d.y);
  vec3 c=skyAt(d);
  float cl=texture(uNoise,d.xz/(h+.16)*.045+uTime*.0006).a;
  // Two ranges of hills stand on the horizon.
  vec2 way=normalize(d.xz);
  float far=.040+.15*texture(uNoise,way*.21).r+.030*texture(uNoise,way*.93+.4).g;
  float mid=.012+.10*texture(uNoise,way*.29+.37).g+.022*texture(uNoise,way*1.7).r;
  vec3 haze=mix(uFogNear,uFogFar,.35);
  float hills=max(1.-smoothstep(far-.004,far+.004,d.y),0.);
  c=mix(c,uCloud.rgb,smoothstep(uCloud.a,uCloud.a+.26,cl)*smoothstep(.02,.22,h)*.6);
  c=mix(c,mix(haze,uZenith,.40),hills*smoothstep(-.02,.05,d.y)*.75);
  c=mix(c,mix(haze,uZenith*.62,.62),(1.-smoothstep(mid-.003,mid+.003,d.y))*smoothstep(-.03,.03,d.y)*.70);
  if(uNight>0.&&hills<.5){
    vec3 q=floor(d*170.);float star=fract(sin(dot(q,vec3(12.99,78.23,37.72)))*43758.54);
    c+=vec3(.75,.85,1.)*step(.9965,star)*smoothstep(.05,.3,h)*(1.-.8*smoothstep(uCloud.a,uCloud.a+.2,cl))*(.5+.5*sin(uTime*2.+star*900.))*uNight;
  }
  frag=vec4(finish(c,0.),1.);
}`;

// Weather in the air: points in a box that travels with the camera.
// uAir: 0 snow, 1 leaves, 2 rain, 3 pollen.
export const flakeVS=HEAD+`
uniform mat4 uViewProj; uniform vec3 uEye; uniform float uTime,uScale; uniform int uAir; out float vA; flat out vec2 vSeed;
float h(float n){return fract(sin(n*12.9898)*43758.5453);}
void main(){
  float i=float(gl_VertexID);vec3 box=vec3(46.,26.,46.);
  vec3 p=vec3(h(i),h(i+.37),h(i+.71))*box;vSeed=vec2(h(i+.53),uTime*(1.5+3.*h(i+.29))+i);
  if(uAir==2)p+=vec3(uTime*3.,-uTime*(23.+5.*h(i+.13)),uTime*1.2);
  else if(uAir==3)p+=vec3(uTime*.5+sin(uTime*.6+i)*1.1,sin(uTime*.4+i*2.)*.8,cos(uTime*.5+i)*1.1);
  else p+=vec3(uTime*1.5+sin(uTime*.9+i)*.7,-uTime*(1.7+h(i+.13)),uTime*.6+cos(uTime*.7+i)*.7);
  p=mod(p-uEye,box)-box*.5+uEye;
  gl_Position=uViewProj*vec4(p,1.);
  float w=max(1.,gl_Position.w),size=uAir==2?1.25:uAir==1?.20+.12*h(i+.9):uAir==3?.05:.045+.05*h(i+.9);
  gl_PointSize=clamp(uScale*size/w,1.,uScale*(uAir==2?.11:uAir==1?.026:.012));
  vA=smoothstep(2.,6.,w)*(1.-smoothstep(16.,23.,w))*(uAir==2?.34:uAir==3?.55:.8);
}`;
export const flakeFS=HEAD+`in float vA; flat in vec2 vSeed; uniform int uAir; uniform float uNight; out vec4 frag;
void main(){
  vec2 c=gl_PointCoord*2.-1.;float dark=1.-.62*uNight;
  if(uAir==2){
    float line=1.-smoothstep(.012,.05,abs(c.x+c.y*.13));if(line<=0.)discard;
    frag=vec4(vec3(.80,.87,.95)*dark,vA*line*(1.-c.y*c.y));return;
  }
  if(uAir==1){
    // A leaf turns as it falls: its width breathes.
    float a=vSeed.y;vec2 r=vec2(c.x*cos(a)-c.y*sin(a),c.x*sin(a)+c.y*cos(a));r.x/=.18+.42*abs(sin(a*1.7));
    if(abs(r.x)+r.y*r.y>.95)discard;
    frag=vec4(mix(vec3(.93,.56,.14),vec3(.72,.26,.10),vSeed.x)*(.7+.3*abs(sin(a*1.7)))*dark,vA);return;
  }
  float r=length(c);
  frag=vec4((uAir==3?vec3(1.,.93,.70):vec3(.97,.97,1.))*dark,vA*(1.-smoothstep(.4,1.,r)));
}`;

// --- After the scene: glow and rush -------------------------------------------
const FULL=HEAD+`out vec2 vUv; void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);vUv=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;
export const glowVS=FULL, mixVS=FULL;
// Pass 0 keeps what is brighter than the threshold, the later ones blur it.
export const glowFS=HEAD+`in vec2 vUv; out vec4 frag; uniform sampler2D uImage; uniform vec2 uStep; uniform float uKeep;
void main(){
  if(uKeep>0.){
    vec3 c=vec3(0.);
    for(int i=0;i<4;i++)c+=texture(uImage,vUv+uStep*(vec2(i&1,i>>1)*2.-1.)).rgb*.25;
    float l=max(c.r,max(c.g,c.b));
    frag=vec4(c*smoothstep(uKeep,1.02,l),1.);return;
  }
  vec3 c=texture(uImage,vUv).rgb*.227;
  c+=(texture(uImage,vUv+uStep*1.385).rgb+texture(uImage,vUv-uStep*1.385).rgb)*.316;
  c+=(texture(uImage,vUv+uStep*3.231).rgb+texture(uImage,vUv-uStep*3.231).rgb)*.070;
  frag=vec4(c,1.);
}`;
export const mixFS=HEAD+`in vec2 vUv; out vec4 frag; uniform sampler2D uImage,uGlowMap; uniform float uRush,uShine;
void main(){
  vec3 c=texture(uImage,vUv).rgb;
  if(uRush>0.){
    // Only the edges of the picture stream past; the road ahead stays sharp.
    vec2 out2=vUv-vec2(.5,.56);float edge=smoothstep(.14,.52,dot(out2,out2)*1.4)*uRush;
    if(edge>.01){
      for(int i=1;i<5;i++)c+=texture(uImage,vUv-out2*edge*.019*float(i)).rgb;
      c*=.2;
    }
  }
  if(uShine>0.){vec3 g=texture(uGlowMap,vUv).rgb*uShine;c=1.-(1.-c)*(1.-clamp(g,0.,1.));}
  frag=vec4(c,1.);
}`;
