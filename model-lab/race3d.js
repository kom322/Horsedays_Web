// HORSEDAYS_FALL_AND_PACK_V13: WebGL rider fall + riderless horse (visual only).
// HORSEDAYS_MOMENTS_V11: player-tracking arrow and probability-based winner celebration.
// HORSEDAYS_RENDER_V10: horse mesh, contact/suspension gait, performance LOD and improved coat light.
// HORSEDAYS_JOCKEY_VISUAL_V17: articulated rider hands/boots, near-face geometry and helmet/goggle profiles.
// HORSEDAYS_JOCKEY_WEB_V16: fixed rider appearance, dynamic posture and named jockey captions.
'use strict';
(async()=>{
const LIVE=window.HorseDaysLiveRace;
const JOCKEY_V16=window.HorseDaysJockeyIdentityV16;
const JOCKEY_V17=window.HorseDaysJockeyVisualV17;
const D=HorseDaysSolid,M=HorseDaysSolidModel,$=id=>document.getElementById(id),canvas=$('race3d'),stage=$('race-stage');
const gl=canvas.getContext('webgl',{alpha:true,antialias:true,powerPreference:'high-performance'});if(!gl){$('error').hidden=false;$('error').textContent='立体表示を開けませんでした。SafariやChromeで開き直してください。';return;}
const vs=`// HORSEDAYS_RENDER_V10: material-aware gallop, four independent contacts and LOD.
attribute vec3 aP,aN,aC;
attribute float aB,aM;
attribute vec2 aUV;
uniform mat4 uVP,uRoot;
uniform float uT,uHorse,uRun,uDash,uShadow,uGaitStyle,uGaitDetail,uCelebrate,uFallMode,uFallAge,uJockeySeed,uJockeyMotion,uJockeyAttack,uJockeyLean;
uniform mediump float uOutline;
varying vec3 vC;
varying float vM,vFog,vLight;
varying vec2 vUV;
varying vec3 vLocal,vWorld,vNormal;
const float TAU=6.28318530718;
vec3 rx(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(p.x,c*p.y-s*p.z,s*p.y+c*p.z);}
vec3 ry(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z);}
float easing(float t){t=clamp(t,0.,1.);return t*t*(3.-2.*t);}
// Rest coordinates match the original surface rings at the shoulder, hock and sole.
vec2 flexJoint(vec2 hip,vec2 hoof,float front,float upper,float lower){
 vec2 d=hoof-hip;
 float reach=clamp(length(d),.05,upper+lower-.001);
 vec2 axis=normalize(d);
 float axial=(upper*upper-lower*lower+reach*reach)/(2.*reach);
 float height=sqrt(max(0.,upper*upper-axial*axial));
 return hip+axis*axial+vec2(-axis.y,axis.x)*height*mix(1.,-1.,front);
}
vec2 turnSegment(vec2 p,vec2 base,vec2 end,vec2 posedBase,vec2 posedEnd){
 vec2 rest=end-base,axis=normalize(rest),moved=posedEnd-posedBase,aim=normalize(moved);
 vec2 v=p-base;
 return posedBase+moved*(dot(v,axis)/length(rest))+vec2(-aim.y,aim.x)*dot(v,vec2(-axis.y,axis.x));
}
void moveMount(inout vec3 p,inout vec3 n,float bone,float phase,float dash,float run,float lead,float walk){
 float cycle=fract(phase/6.2831853);
 float flight=smoothstep(.73,.86,cycle)*(1.-smoothstep(.86,1.,cycle));
 float rise=mix(.010+.067*flight+.013*sin(phase*2.),.006*sin(phase),walk);
 if(bone>.5 && bone<4.5){
   float front=1.-step(2.5,bone),side=mod(bone+1.,2.);
   float beat=mix(.025,.38,front)+abs(side-step(0.,lead))*mix(.105,.13,front);
   beat=mix(beat,mod((bone-1.)*.5+.25*(1.-front),1.),walk);
   float t=fract(cycle-beat),duty=mix(.23,.62,walk);
   float swing=clamp((t-duty)/(1.-duty),0.,1.);
   float arc=sin(3.141593*swing);
   float reach=mix(.48+.14*dash,.19,walk);
   float stride=reach*(t<duty?cos(3.14159265*t/duty):-cos(3.14159265*swing));
   float lift=arc*arc*mix(mix(.34,.43,front)+.08*dash,.095,walk);
   vec2 hip=vec2(1.30,mix(-.83,.38,front)),rest=vec2(.025,mix(-.92,.44,front));
   vec2 offset=vec2(lift-rise,stride);
   vec2 knee=vec2(.59,mix(-1.02,.414,front)),foot=rest+offset;
   vec2 bent=flexJoint(hip,foot,front,length(knee-hip),length(rest-knee));
   vec2 upper=turnSegment(p.yz,hip,knee,hip,bent);
   vec2 lower=turnSegment(p.yz,knee,rest,bent,foot);
   vec2 posed=mix(lower,upper,smoothstep(.51,.67,p.y));
   posed=mix(p.yz+offset,posed,smoothstep(.095,.23,p.y));
   float flankMask=smoothstep(.075,.185,abs(p.x))*(front>.5?smoothstep(.02,.27,p.z):1.-smoothstep(-.68,-.46,p.z));
   float root=(1.-smoothstep(1.10,1.49,p.y))*mix(1.,flankMask,smoothstep(.75,1.04,p.y));
   p.yz=mix(p.yz,posed,run*root);
   n=rx(n,.21*stride*root*run);
 }
 if(abs(bone-9.)<.4 || abs(bone-8.)<.4){
   vec3 chest=vec3(0.,1.57,.39);
   float nod=.056*sin(phase+.85)*smoothstep(.32,.95,p.z)*run;
   if(bone<8.5)nod*=smoothstep(.48,1.34,p.z);
   p=chest+rx(p-chest,nod);n=rx(n,nod);
 }
 if(abs(bone-10.)<.4){
   float tip=smoothstep(.04,.72,1.62-p.y);
   p.x+=tip*.089*sin(phase*.5-tip)*run;
   p.z-=tip*.043*(1.+sin(phase-.7))*run;
 }
 if(bone>10.5){
   vec3 hips=vec3(0.,1.86,-.23);
   float load=smoothstep(1.49,1.99,p.y);
   float pitch=(.047*sin(phase-.8)+.062*dash)*load*run;
   p=hips+rx(p-hips,pitch);n=rx(n,pitch);
   p.y-=load*.55*rise*run;
 }
 p.y+=rise*run;
}
void poseMount(inout vec3 p,inout vec3 n,float bone,float phase,float dash,float run,float lead,float walk){
 if(run<.0001)return;
 vec3 tangent=normalize(cross(n,abs(n.y)<.86?vec3(0.,1.,0.):vec3(1.,0.,0.)));
 vec3 bitangent=cross(n,tangent),a=p+.0015*tangent,b=p+.0015*bitangent;
 vec3 na=n,nb=n;
 moveMount(a,na,bone,phase,dash,run,lead,walk);
 moveMount(b,nb,bone,phase,dash,run,lead,walk);
 moveMount(p,n,bone,phase,dash,run,lead,walk);
 vec3 face=cross(a-p,b-p);
 if(dot(face,face)>1.e-16)n=normalize(face);
}

void main(){
 vec3 p=aP,n=aN;
 if(uHorse>.5){
   poseMount(p,n,aB,uT*14.8,uDash,uRun,uGaitStyle,0.);
   if(aB>10.5){
     float body=smoothstep(1.62,2.18,aP.y);
     p.x*=1.+body*(fract(uJockeySeed*.113)-.5)*.13;
     p.z+=body*(uJockeyLean-1.)*.06;
     if(aP.x>.10 && aP.y>1.96 && aP.y<2.19 && aP.z>.10){
       vec3 shoulder=vec3(.15,2.16,.14);
       float gesture=-1.64*uCelebrate*smoothstep(.10,.185,aP.x)*smoothstep(.10,.245,aP.z);
       p=shoulder+rx(p-shoulder,gesture);n=rx(n,gesture);
     }
   }
 }
 if(uHorse>.5)p+=n*uOutline*.032;

 // HORSEDAYS_FALL_AND_PACK_V13: rider meshes use skin channel aB 11..14.
 // The horse, saddlecloth and number share aB <= 10.5 and remain visible.
 if(uHorse>.5 && uFallMode>.5){
  bool riderPart=(aB>10.5);
  if((uFallMode<1.5 && riderPart) || (uFallMode>1.5 && !riderPart)){
    // Send hidden geometry outside the clip volume without making a new model buffer.
    p=vec3(0.,-100000.,0.);
  }else if(uFallMode>1.5 && riderPart){
    // In rider-only mode, fall away from the saddle, roll onto the turf and stop.
    // The rider's world anchor stays at the original fall site, not on the riderless horse.
    float t=easing(clamp(uFallAge/1.08,0.,1.));
    vec3 hip=vec3(0.,1.91,-.045);
    vec3 d=p-hip;
    float a=-1.47*t,ca=cos(a),sa=sin(a);
    p=hip+vec3(ca*d.x-sa*d.y,sa*d.x+ca*d.y,d.z);
    n=normalize(vec3(ca*n.x-sa*n.y,sa*n.x+ca*n.y,n.z));
    p+=vec3(.23*t+.88*t*t,-1.55*t,.14*t);
    // Low amplitude final settling; no repeated flipping.
    p.y+=.035*sin(min(1.,uFallAge/1.08)*3.14159)*(1.-t);
  }
 }
vec4 world=uRoot*vec4(p,1.);if(uShadow>.5&&uShadow<1.5){world.xz+=world.y*vec2(.47,-.41);world.y=.034;}vWorld=world.xyz;vec4 clip=uVP*world;gl_Position=clip;vec3 normal=normalize(mat3(uRoot)*n);float l=max(0.,dot(normal,normalize(vec3(-.4,.85,.35))));vNormal=normal;vLight=uHorse>.5?(.46+.44*l+.10*max(0.,dot(normal,normalize(vec3(.58,.42,-.68))))):(.70+.30*l);vFog=clamp((clip.w-900.)/1800.,0.,.75);vC=aC;vM=(uHorse<.5&&uHorse>-.5&&aM<.5&&aN.y>.95&&aP.y<.1)?-1.:aM;vUV=aUV;vLocal=aP;}`;
const fs=`precision highp float;uniform vec3 uEye;uniform vec3 uCoat,uMuzzle,uHair,uSilk,uAccent,uFrame;uniform sampler2D uDigits,uHorseTex,uJockeyTex;uniform float uNumber,uAlpha,uFace,uPattern,uHorse,uShadow,uJockeySeed;uniform mediump float uOutline;varying vec3 vC;varying float vM,vFog,vLight;varying vec2 vUV;varying vec3 vLocal,vWorld,vNormal;float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
vec3 cuteHorseEyes(vec3 p,vec3 c){vec2 q=vec2((p.z-.98)/.075,(p.y-1.96)/.052);float side=smoothstep(.055,.095,abs(p.x));float rim=(1.-smoothstep(.82,1.12,dot(q,q)))*side;c=mix(c,vec3(.065,.038,.025),rim);float eye=(1.-smoothstep(.60,.83,dot(q,q)))*side;c=mix(c,vec3(.025,.018,.012),eye);vec2 iris=vec2((p.z-.995)/.032,(p.y-1.955)/.034);c=mix(c,vec3(.18,.085,.032),(1.-smoothstep(.65,1.,dot(iris,iris)))*eye*.72);vec2 shine=vec2((p.z-1.006)/.014,(p.y-1.981)/.014);c=mix(c,vec3(1,.98,.91),(1.-smoothstep(.5,1.,dot(shine,shine)))*eye);return c;}
void main(){if(uShadow>.5){float feather=1.-smoothstep(.18,1.0,length(vLocal.xz));gl_FragColor=vec4(.065,.084,.055,clamp(uAlpha*1.35,0.,1.)*feather);return;}if(uHorse<-.5){vec3 d=normalize(vLocal);float up=max(0.,d.y);vec3 sky=mix(vec3(.77,.84,.87),vec3(.18,.43,.72),pow(up,.45));vec2 p=d.xz/max(.12,d.y+.2)*2.4;float cloud=noise(p)*.60+noise(p*2.1)*.28+noise(p*4.4)*.12;float alpha=smoothstep(.52,.72,cloud)*smoothstep(-.03,.13,d.y);gl_FragColor=vec4(mix(sky,mix(vec3(.72,.76,.79),vec3(.98,.97,.92),cloud),alpha*.86),1.);return;}if(uOutline>.5){if(vM>5.5)discard;gl_FragColor=vec4(.12,.10,.08,1.);return;}vec3 c=vC;
if(abs(vM-1.)<.4){
 vec3 pigment=texture2D(uHorseTex,vec2(vUV.x,1.-vUV.y)).rgb;
 float value=dot(pigment,vec3(.2126,.7152,.0722));
 float mids=clamp(.22+1.75*sqrt(max(.001,value)),.24,1.7);
 c=mix(uCoat*mids,pigment,.16);
 c=mix(c,pigment,smoothstep(.50,.80,value));
 c=mix(c,uMuzzle*.60,(1.-smoothstep(.05,.16,value))*.60);
 float mane=smoothstep(1.72,2.02,vLocal.y)*(1.-smoothstep(.09,.18,abs(vLocal.x)))*(1.-smoothstep(.95,1.35,vLocal.z));
 c=mix(c,uHair,mane*(1.-smoothstep(.08,.24,value))*.75);
 c=mix(c,uHair*(.87+.13*value),vC.r);
 float face=smoothstep(1.09,1.20,vLocal.z)*(1.-smoothstep(1.51,1.59,vLocal.z))*smoothstep(.38,.79,vNormal.y);
 float mark=(1.-smoothstep(.016,.035,abs(vLocal.x)))*face*step(.5,abs(uFace-1.));
 c=mix(c,vec3(.87,.83,.74),mark);
}else if(abs(vM-3.)<.4)c=uHair*(.91+.09*cos(vLocal.x*113.+vLocal.z*18.));
else if(abs(vM-4.)<.4){
 float stripe=uPattern<1.5?step(.5,fract(vLocal.y*13.)):uPattern<2.5?step(.5,fract(vLocal.x*12.)):uPattern<3.5?step(.5,fract((vLocal.y+vLocal.z)*7.)):abs(step(.5,fract(vLocal.x*12.))-step(.5,fract(vLocal.y*13.)));
 c=mix(uSilk,uAccent,stripe*step(.5,uPattern));
}else if(abs(vM-10.)<.4)c=uFrame;
else if(abs(vM-18.)<.4){
 float bands=smoothstep(-.15,.15,sin(vLocal.y*70.));
 float vertical=smoothstep(-.15,.15,sin(vLocal.x*78.));
 float diag=smoothstep(-.15,.15,sin((vLocal.z+vLocal.y)*51.));
 float stripe=uPattern<1.5?bands:uPattern<2.5?vertical:uPattern<3.5?diag:abs(vertical-bands);
 vec3 silk=mix(uSilk,uAccent,step(.5,uPattern)*stripe);
 vec3 skin=mix(vec3(.45,.285,.20),vec3(.87,.68,.51),fract(uJockeySeed*.0371));
 c=vC.r*silk+vC.g*skin+vC.b*vec3(.17,.14,.12)+max(0.,1.-vC.r-vC.g-vC.b)*vec3(.89,.88,.84);
}else if(abs(vM-11.)<.4)c=mix(vec3(.45,.285,.20),vec3(.87,.68,.51),fract(uJockeySeed*.0371));
else if(abs(vM-6.)<.4){vec4 ink=texture2D(uDigits,vec2((uNumber+vUV.x)*.0546875,1.-vUV.y));if(ink.a<.3)discard;c=ink.rgb;}
if(vM<-.5){vec2 p=vWorld.xz;float broad=noise(p*.36),grain=h2(floor(p*26.));float detail=clamp(1.-length(vWorld-uEye)/135.,0.,1.);float mowing=.5+.5*sin(p.x*.34+p.y*.01);c*=.93+(broad-.5)*.115+(mowing-.5)*.065+(grain-.5)*.15*detail;}
c*=vLight;if(uHorse>.5&&abs(vM-1.)<.4){
 vec3 normal=normalize(vNormal);
 vec3 eye=normalize(uEye-vWorld);
 vec3 sun=normalize(vec3(-.42,.85,.36));
 vec3 halfDir=normalize(sun+eye);
 float gloss=pow(max(0.,dot(normal,halfDir)),32.);
 float softGloss=pow(max(0.,dot(normal,halfDir)),9.);
 float rim=pow(1.-max(0.,dot(normal,eye)),3.);
 c+=vec3(.075,.069,.061)*gloss+vec3(.09,.075,.059)*softGloss+vec3(.024,.028,.032)*rim;
}c=mix(c,vec3(.72,.81,.84),vFog);gl_FragColor=vec4(c,uAlpha);}`;
function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
const program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vs));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fs));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);
const U={};for(const n of ['Eye','Shadow','VP','Root','T','Run','Dash','Horse','Outline','Coat','Muzzle','Hair','Silk','Accent','Number','Face','Pattern','Alpha','Digits','HorseTex','JockeyTex','Frame','GaitDetail','GaitStyle','Celebrate','FallMode','FallAge','JockeySeed','JockeyMotion','JockeyAttack','JockeyLean'])U[n]=gl.getUniformLocation(program,'u'+n);
const A=[];let offset=0;for(const [name,size] of [['aP',3],['aN',3],['aC',3],['aB',1],['aM',1],['aUV',2]]){A.push({loc:gl.getAttribLocation(program,name),size,offset:offset*4});offset+=size;}
function buffer(data){const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);return {b,count:data.length/13};}
function bind(obj){gl.bindBuffer(gl.ARRAY_BUFFER,obj.b);for(const a of A){gl.enableVertexAttribArray(a.loc);gl.vertexAttribPointer(a.loc,a.size,gl.FLOAT,false,52,a.offset);}}
function object(out,mesh,p,s,color,r=[0,0,0]){M.emit(mesh,M.matrix(p,r,s),M.tint(color),out);}
function quad(out,points,color){if(D.cross(D.sub(points[1],points[0]),D.sub(points[2],points[0]))[1]<0)points=[points[0],points[3],points[2],points[1]];M.emit([points[0],points[1],points[2],points[0],points[2],points[3]],D.I(),M.tint(color),out);}
// Build the scenery only after the live race has supplied its actual direction.
if(LIVE)await LIVE.ready;
const dirtRace=!!LIVE&&HorseDaysLiveData.isDirt(LIVE.feed.current);
// HORSEDAYS_COURSES_V8: real per-venue profile, not the old generic Tokyo fallback.
const hdFrame=LIVE?.feed.current||{venue:'東京',distance:2000,courseName:'東京・芝',dirt:false};
const hdProfile=HorseDaysCourseProfiles.resolve({...hdFrame,dirt:dirtRace});
const hdWidth=hdProfile.widthMeters;
const hdVenue=hdFrame.venue;
const hdTokyo=hdVenue==='東京';
const HD_VISUAL_SCALE=1; // A virtual metre is now one WebGL model unit, preserving horse/course proportions.
// v18's math module has fixed course dimensions. Keep its geometry and camera
// in sync; only newer math modules expose the optional dimension setter.
if(typeof D.setCourseDimensions==='function')D.setCourseDimensions({...hdProfile,scale:HD_VISUAL_SCALE});
const world=[],signs=[],nearRail=[],stands=[],trackEdge=hdWidth/(2*HD_VISUAL_SCALE),innerEdge=-trackEdge-24/HD_VISUAL_SCALE,innerRail=-trackEdge-6/HD_VISUAL_SCALE,railPosts=512;
object(world,M.cube,[0,-.06,0],[3600,.03,3600],'#577b39');
function band(a,b,c1,c2,steps=512){for(let i=0;i<steps;i++){const t=i*D.L/steps,u=(i+1)*D.L/steps,p=D.course(t,a),q=D.course(u,a),r=D.course(u,b),s=D.course(t,b);quad(world,[[p.x,.015,p.z],[q.x,.015,q.z],[r.x,.015,r.z],[s.x,.015,s.z]],i%12<6?c1:c2);}}
if(dirtRace)band(-trackEdge,trackEdge,'#b7a07b','#c4ad86');
else{
 band(-trackEdge,trackEdge,'#557d31','#608738');
 band(innerEdge,innerRail,'#b7a07b','#c4ad86');
}
function bar(p,q,y,color,width=.055,out=world){const dx=q.x-p.x,dz=q.z-p.z;object(out,M.cube,[(p.x+q.x)/2,y,(p.z+q.z)/2],[width,.045,Math.hypot(dx,dz)/2],color,[0,Math.atan2(dx,dz),0]);}
const railLanes=dirtRace?[-trackEdge,trackEdge]:[innerEdge,innerRail,-trackEdge,trackEdge];
for(const lane of railLanes)for(let i=0;i<railPosts;i++){const p=D.course(i*D.L/railPosts,lane),q=D.course((i+1)*D.L/railPosts,lane);const out=lane===trackEdge?nearRail:world;bar(p,q,1.05,'#fff9df',.055,out);bar(p,q,.58,'#f5f1dc',.038,out);object(out,M.cube,[p.x,.53,p.z],[.055,.55,.055],'#fff9df');}
// Fixed buildings, trees and distance posts occupy the same three-dimensional space.
for(const side of [-1]){const z=D.R-65;object(stands,M.cube,[0,8,z],[155,8,8],'#d1d6ca');for(let j=0;j<7;j++)object(stands,M.cube,[0,1.6+j*1.6,z-side*(15-j*.8)],[155,.45,3],'#e7ddbf');object(stands,M.cube,[0,17,z],[162,.7,22],'#344b55');for(let j=0;j<7;j++)object(stands,M.cube,[0,2+j*1.6,z-side*(18-j*.8)],[155,.24,.12],'#596f77');const data=[];object(data,M.cube,[180,10,z-side*6],[22,10,1.2],'#152b2e');object(data,M.cube,[180,.1,z-side*6],[.8,8,.8],'#58645b');signs.push({data,bounds:{min:[158,0,z-side*6-1.2],max:[202,20,z-side*6+1.2]}});}
for(let i=0;i<150;i++){const p=D.course(i*D.L/150,80+(i%4)*8),height=3+(i%5)*.4;object(world,M.cube,[p.x,height/2,p.z],[.24,height/2,.24],'#9c8657');object(world,M.small,[p.x,height+1.4,p.z],[1.8,2.5,1.7],i%3?'#4e9d43':'#3a8743');if(i%4===0)object(world,M.small,[p.x+1,height+1,p.z+1],[1.6,2,1.6],'#5caa4b');}
const marks=[];for(let rem=200;rem<2000;rem+=200){const p=D.course(D.S/2+(2000-rem)/2000*D.L,trackEdge+3);const data=[];object(data,M.cube,[p.x,2,p.z],[.1,2,.1],'#e6d071');object(data,M.cube,[p.x,4,p.z],[1.4,.6,.12],'#b5a551');const sign={data,bounds:{min:[p.x-1.4,0,p.z-.12],max:[p.x+1.4,5.5,p.z+.12]}};signs.push(sign);marks.push({...p,rem,sign});}
const f=D.course(D.S/2);quad(world,[[f.x-.24,.03,f.z+trackEdge],[f.x+.24,.03,f.z+trackEdge],[f.x+.24,.03,f.z-trackEdge],[f.x-.24,.03,f.z-trackEdge]],'#fffdef');
// The finish marker sits on the far rail for the low, fixed finish camera.
for(const side of [-1,1])object(world,M.cube,[f.x+side*1.1,4.2,f.z-trackEdge-3],[.18,4.2,.16],'#edf0dc');
object(world,M.cube,[f.x,8.2,f.z-trackEdge-3],[1.3,.22,.18],'#2d5449');object(world,M.small,[f.x,9.3,f.z-trackEdge-3],[1.5,1.4,.14],'#244b42');object(world,M.small,[f.x,9.3,f.z-trackEdge-2.82],[.8,.7,.08],'#d9e0c8');

async function readModel(name) {
 async function read(suffix, Type) {
   const response=await fetch('remount/'+name+'.'+suffix+'?v=smooth2');
   if(!response.ok)throw Error('Missing race model '+name+'.'+suffix);
   return new Type(await response.arrayBuffer());
 }
 const [vertices,indices]=await Promise.all([read('bin',Float32Array),read('idx',Uint32Array)]);
 return {vertices,indices};
}
const [mount,riderMesh]=await Promise.all([readModel('mount'),readModel('rider')]);
const complete=new Float32Array(mount.vertices.length+riderMesh.vertices.length);
complete.set(mount.vertices);complete.set(riderMesh.vertices,mount.vertices.length);
const combinedIndices=new Uint32Array(mount.indices.length+riderMesh.indices.length);
combinedIndices.set(mount.indices);
const riderBase=mount.vertices.length/13;
for(let i=0;i<riderMesh.indices.length;i++)combinedIndices[mount.indices.length+i]=riderMesh.indices[i]+riderBase;
const wideIndices=gl.getExtension('OES_element_index_uint');
function raceBuffer(vertices,indices){
 if(!wideIndices){
   const flat=new Float32Array(indices.length*13);
   for(let i=0;i<indices.length;i++)flat.set(vertices.subarray(indices[i]*13,(indices[i]+1)*13),i*13);
   return buffer(flat);
 }
 const result=buffer(vertices);
 result.indexBuffer=gl.createBuffer();result.count=indices.length;
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,result.indexBuffer);
 gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
 return result;
}
function drawMount(mesh){
 if(mesh.indexBuffer){gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,mesh.indexBuffer);gl.drawElements(gl.TRIANGLES,mesh.count,gl.UNSIGNED_INT,0);}
 else gl.drawArrays(gl.TRIANGLES,0,mesh.count);
}
const grain=new Image();grain.src='remount/coat.jpg?v=smooth2';await grain.decode();
gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,grain);gl.generateMipmap(gl.TEXTURE_2D);
gl.uniform1i(U.HorseTex,1);gl.activeTexture(gl.TEXTURE0);
const skyData=[];M.emit(M.round,M.matrix([0,0,0],[0,0,0],[900,900,900]),[1,1,1],skyData,0,9);const skyBuffer=buffer(new Float32Array(skyData));
const standBuffer=buffer(new Float32Array(stands));
const nearRailBuffer=buffer(new Float32Array(nearRail));
const worldBuffer=buffer(new Float32Array(world)),horseBuffer=raceBuffer(complete,combinedIndices),distantBuffer=horseBuffer,fallenRiderBuffer=raceBuffer(riderMesh.vertices,riderMesh.indices);
for(const sign of signs)sign.buffer=buffer(new Float32Array(sign.data));
const gateFrame=[],gateClosed=[];
for(let i=0;i<17;i++){const p=D.course(D.S/2,(i-8)*1.45),gateDirection=p.dx;
 for(const dz of [-.71,.71]){object(gateFrame,M.cube,[p.x-1.6*gateDirection,1.15,p.z+dz],[.07,1.15,.06],'#65716b');object(gateFrame,M.cube,[p.x+.9*gateDirection,1.15,p.z+dz],[.07,1.15,.06],'#65716b');object(gateFrame,M.cube,[p.x-.35*gateDirection,2.3,p.z+dz],[1.4,.08,.08],'#2a6e51');}
 object(gateFrame,M.cube,[p.x-.35*gateDirection,2.45,p.z],[1.5,.11,.72],'#366b49');
 for(let j=0;j<5;j++)object(gateClosed,M.cube,[p.x+1.35*gateDirection,.85,p.z-.56+j*.28],[.035,.85,.035],'#818b80');
}
const gateBuffer=buffer(new Float32Array(gateFrame)),closedBuffer=buffer(new Float32Array(gateClosed));

const shadow=[];for(let i=0;i<20;i++){const a=i*2*Math.PI/20,b=(i+1)*2*Math.PI/20;M.emit([[0,0,0],[Math.cos(a),0,Math.sin(a)],[Math.cos(b),0,Math.sin(b)]],D.I(),[.12,.30,.10],shadow);}
const shadowBuffer=buffer(new Float32Array(shadow));
const atlas=document.createElement('canvas');atlas.width=2048;atlas.height=128;const ac=atlas.getContext('2d');ac.font='bold 88px Arial';ac.textAlign='center';ac.lineWidth=7;for(let i=1;i<=18;i++){ac.strokeStyle='#171a16';ac.fillStyle='#fff6cf';ac.strokeText(String(i),(i-.5)*112,95,106);ac.fillText(String(i),(i-.5)*112,95,106);}
const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlas);for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);gl.uniform1i(U.Digits,0);
const dissolve=HorseDaysDissolve(gl);
function facePattern(seed){let v=(Math.imul(seed,747796405)+2891336453+277803737)>>>0;v=Math.imul((v>>>((v>>>28)+4))^v,277803737)>>>0;v=((v>>>22)^v)>>>0;return Math.min(5,Math.floor((v&65535)/65535*6));}
const frameColors=['#f7f4ee','#292e33','#e93c3f','#3a71d9','#f4d733','#2b9d51','#ef7b2d','#ee8fba'];
const coats=[['#825032','#b08760','#30251e'],['#32251f','#615040','#15151a'],['#ad6135','#c68a5b','#503427'],['#74452d','#a37555','#252b2a'],['#deded7','#bcb7ac','#7a817c'],['#766142','#a18565','#292a25'],['#93412c','#a37555','#252b2a'],['#292a2c','#62615d','#18191a']];
let cameraEye=null,cameraTarget=null,lastFrameTime=-1,lastHud=-100;const director=new HorseDaysBroadcast.Director(),announcer=new HorseDaysRaceCommentary.Commentator(Math.floor(Date.now()/1000));
const setText=(el,value)=>{if(el.textContent!==value)el.textContent=value;};
const talking=document.createElement('span');talking.id='commentary-horse';talking.className='commentary-horse';talking.hidden=true;stage.append(talking);$('horse-label').hidden=true;
const cueLine=document.createElement('span');cueLine.id='commentary-line';stage.append(cueLine);
const gallopMotion=new HorseDaysGallop.Motion();
const moments=new HorseDaysRaceMoments.Moments();
// Fall events are reconstructed from the Unity runner's fallen flag. The event is
// cached once so the rider can stay on the track even after the horse moves away.
const hdFallSites=new Map();const hdFallDuration=3.2;

const speech=window.HorseDaysRaceSpeech,voiceButton=$("voice-toggle");
const riderTagV16=document.createElement('div');riderTagV16.id='rider-tag-v16';
riderTagV16.setAttribute('aria-live','off');
riderTagV16.style.cssText='position:absolute;right:9px;bottom:11px;z-index:9;background:rgba(9,31,25,.76);border:1px solid #c8d7c660;border-radius:7px;padding:5px 9px;color:#fff8dc;font:600 11px/1.35 system-ui,sans-serif;pointer-events:none;max-width:64%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis';
stage.append(riderTagV16);
const hdTop3=document.createElement('ol');
hdTop3.id='horse-days-top-three';
hdTop3.setAttribute('aria-label','先頭3頭と先頭からの距離');
document.querySelector('.field-position').before(hdTop3);
const leaders=Array.from({length:3},(_,index)=>{
 const item=document.createElement('li');
 const rank=document.createElement('b'),name=document.createElement('span'),gap=document.createElement('small');
 rank.textContent=(index+1)+'位';
 item.append(rank,name,gap);
 item.hidden=true;
 hdTop3.append(item);
 return {item,name,gap};
});
const trackDescription=$('track-description');
if(trackDescription)setText(trackDescription,hdProfile.label+'／代表幅'+hdWidth+'m');
let hdLastTop3=-10000;

voiceButton.onclick=()=>{speech.activate();setText(voiceButton,speech.label());};
speech.setContext(true,false,false);
let elapsed=0,paused=false,rate=1,last=0,mode='auto',focus=0,oldLeader=0,lastCue=-10,cueNumber=0,finished=false,previousCueRows=null,cueCycle=0;
let finishSent=false;
const buttons=$('camera-buttons');for(const [id,label] of [['auto','中継カメラ'],['front','斜め前'],['high','前方上空'],['rear','後方上空'],['side','横'],['wide','全体']]){const b=document.createElement('button');b.textContent=label;b.dataset.mode=id;b.onclick=()=>{mode=id;for(const c of buttons.children)c.setAttribute('aria-pressed',c===b);};b.setAttribute('aria-pressed',id===mode);buttons.append(b);}
$('pause').onclick=()=>{if(LIVE){LIVE.command(1);return;}paused=!paused;$('pause').textContent=paused?'再生':'一時停止';};$('speed').onclick=()=>{if(LIVE){LIVE.command(2);return;}rate=rate===1?2:1;$('speed').textContent='速度 ×'+rate;};$('again').onclick=()=>{elapsed=0;paused=false;announcer.reset();lastCue=-10;oldLeader=0;finished=false;previousCueRows=null;cueCycle=0;$('pause').textContent='一時停止';};$('seek').oninput=()=>{elapsed=+$('seek').value;paused=true;announcer.reset();lastCue=-10;oldLeader=0;previousCueRows=null;cueCycle=Math.floor(elapsed/6);$('pause').textContent='再生';};
$('follow').onclick=()=>{focus=focus?0:(LIVE?(LIVE.feed.current?.runners[0]?.number||1):14);$('follow').textContent=focus?'馬群に戻る':'注目馬を追う';};
const runnerButtons=[];for(let i=0;i<(LIVE?0:17);i++){const b=document.createElement('button');b.textContent=(i+1)+' '+D.names[i];b.onclick=()=>{focus=i+1;$('follow').textContent='馬群に戻る';};$('field').append(b);runnerButtons.push(b);}
const coursePosition=new HorseDaysCoursePosition.Display(stage);
const elevation=new HorseDaysElevation.Display($('elevation-profile'));
const fieldPositions=new HorseDaysFieldPositions.Display($('map')),lc=$('course-labels').getContext('2d');
function uniformColor(name,c){gl.uniform3fv(U[name],M.tint(c));}
let firstFrameRendered=false, renderFailureReported=false;
function draw(now){
 requestAnimationFrame(draw);
 if(finishSent||document.hidden)return;
 try {drawFrame(now);}
 catch(e){
  if(!renderFailureReported){console.error('HorseDays race render failed:',e);renderFailureReported=true;}
  const error=$('error');
  if(error){error.hidden=false;error.textContent='観戦画面に問題が発生したため、Unity表示へ戻します。';}
  if(LIVE){
    finishSent=true;
    parent.postMessage({type:'horse-days-race-fallback'},location.origin);
  }
 }
}
function drawFrame(now){if(gl.isContextLost()){last=0;return;}const dt=last?Math.min(.06,(now-last)/1000):0;last=now;if(LIVE){const s=LIVE.feed.current;if(!s)return;elapsed=LIVE.feed.time(performance.now());paused=s.paused;rate=s.rate;setText($('pause'),paused?'再生':'一時停止');setText($('speed'),'速度 ×'+rate);}else if(!paused)elapsed=Math.min(130,elapsed+dt*rate);
speech.setContext(true,paused,!!(LIVE&&parent.HorseDaysRaceMuted));
setText(voiceButton,speech.label());
const rows=D.race(elapsed);if(!rows.length)return;
const shownV16=rows.find(r=>r.number===focus)||rows[0];
const riderTextV16=shownV16?.riderName||'';
riderTagV16.textContent=riderTextV16?'騎手：'+riderTextV16+'  ·  '+(JOCKEY_V17.styleLabel(shownV16.riderStyle)||'騎乗中')+'  /  '+shownV16.number+'番':'';
riderTagV16.hidden=!riderTextV16;
if(LIVE)moments.update(elapsed,rows,LIVE.feed.current);
if(LIVE){
 for(const r of rows){
  if(r.fallen && !hdFallSites.has(r.number)){
   hdFallSites.set(r.number,{number:r.number,x:r.x,z:r.z,yaw:Math.atan2(r.dx,r.dz),
     time:elapsed,silk:r.silk,accent:r.silkAccent,appearance:r.appearance,riderId:r.riderId,riderName:r.riderName,riderStyle:r.riderStyle});
  }
 }
}

if(now-hdLastTop3>350){
 leaders.forEach(({item,name,gap},index)=>{
  const runner=rows[index];
  item.hidden=!runner;
  if(!runner)return;
  const first=rows[0];
  const distance=Math.max(0,(first.actualRan??first.ran)-(runner.actualRan??runner.ran));
  setText(name,runner.number+'番 '+runner.name);
  setText(gap,index===0?'先頭':'+'+distance.toFixed(1)+'m');
 });

 hdLastTop3=now;
}
const gaits=gallopMotion.update(rows,elapsed);
if(LIVE&&runnerButtons.length!==rows.length){$('field').replaceChildren();runnerButtons.length=0;for(let i=0;i<rows.length;i++){const b=document.createElement('button');const number=i+1;b.onclick=()=>{focus=number;};$('field').append(b);runnerButtons.push(b);}}
// Follow the visible leader from the final turn to the line.
const crowd=LIVE&&parent.HorseDaysRaceCrowd;if(crowd){const {corner}=LIVE.feed.current,start=D.clamp(corner,0,.999),p=(rows[0].progress-start)/(1-start);crowd.setPresentation(p>=0&&!rows[0].finished,Math.max(0,Math.min(1,p)));}
const lead=rows[0],rect=canvas.getBoundingClientRect(),view=director.view(elapsed,rows,mode,focus,rect.width/rect.height,LIVE?LIVE.feed.current.goalCountdown??null:null,cueNumber,LIVE?.feed.current),dpr=Math.min(devicePixelRatio||1,2.5),w=Math.round(rect.width*dpr),h=Math.round(rect.height*dpr);if(!w||!h)return;if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
// Hold the shot through approach/pass; scan the field without cutting on each spoken name.
const dissolveCut=view.cut&&lastFrameTime>=0&&elapsed-lastFrameTime>=0&&elapsed-lastFrameTime<.5;
cameraEye=view.eye.slice();cameraTarget=view.target.slice();
if(mode==='side'){
 const drop=Math.min(1.35,Math.max(0,cameraEye[1]-cameraTarget[1])*.20);
 cameraEye[1]-=drop;
}lastFrameTime=elapsed;
const vp=D.mul(D.perspective(w/h,view.fov),D.look(cameraEye,cameraTarget));gl.viewport(0,0,w,h);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(program);gl.uniformMatrix4fv(U.VP,false,new Float32Array(vp));gl.uniform1f(U.Alpha,1);gl.uniform1f(U.Outline,0);gl.uniform3fv(U.Eye,cameraEye);gl.uniform1f(U.Shadow,0);gl.uniform1f(U.Horse,-1);gl.depthMask(false);gl.disable(gl.DEPTH_TEST);gl.uniformMatrix4fv(U.Root,false,new Float32Array(M.matrix(cameraEye)));bind(skyBuffer);gl.drawArrays(gl.TRIANGLES,0,skyBuffer.count);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.uniform1f(U.Horse,0);gl.uniformMatrix4fv(U.Root,false,new Float32Array(D.I()));bind(worldBuffer);gl.drawArrays(gl.TRIANGLES,0,worldBuffer.count);
{bind(standBuffer);gl.drawArrays(gl.TRIANGLES,0,standBuffer.count);bind(nearRailBuffer);gl.drawArrays(gl.TRIANGLES,0,nearRailBuffer.count);}
// Keep the broadcast path intact; only omit a sign when it masks a visible runner.
const visibleHorses=rows.filter(r=>D.project(vp,[r.x,1.4,r.z],rect.width,rect.height).visible);
for(const sign of signs){sign.hidden=HorseDaysSignVisibility.hidden(cameraEye,visibleHorses,sign.bounds);if(!sign.hidden){bind(sign.buffer);gl.drawArrays(gl.TRIANGLES,0,sign.buffer.count);}}
if(elapsed<5){bind(gateBuffer);gl.drawArrays(gl.TRIANGLES,0,gateBuffer.count);if(elapsed<1){bind(closedBuffer);gl.drawArrays(gl.TRIANGLES,0,closedBuffer.count);}}
bind(shadowBuffer);gl.uniform1f(U.Shadow,2);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);gl.depthMask(false);gl.uniform1f(U.Alpha,.23);for(const r of rows){gl.uniformMatrix4fv(U.Root,false,new Float32Array(M.matrix([r.x,.04,r.z],[0,Math.atan2(r.dx,r.dz),0],[.52,1,1.35])));gl.drawArrays(gl.TRIANGLES,0,shadowBuffer.count);}gl.depthMask(true);gl.disable(gl.BLEND);gl.uniform1f(U.Alpha,1);gl.uniform1f(U.Shadow,0);
bind(distantBuffer);gl.uniform1f(U.GaitDetail,0);gl.uniform1f(U.Run,Math.max(0,Math.min(1,(elapsed-1)*3.2)));gl.uniform1f(U.Horse,1);gl.uniform1f(U.Shadow,1);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);for(const r of rows){if(Math.abs(D.project(vp,[r.x,2.6,r.z],rect.width,rect.height).y-D.project(vp,[r.x,0,r.z],rect.width,rect.height).y)<45)continue;if(!D.project(vp,[r.x,1.2,r.z],rect.width,rect.height).visible)continue;gl.uniform1f(U.Dash,gaits.get(r.number).dash);gl.uniform1f(U.JockeySeed,JOCKEY_V16.seed(JOCKEY_V17.identity(r)));
 gl.uniform1f(U.JockeyMotion,JOCKEY_V16.motion(r.riderStyle,r.dashing));
 gl.uniform1f(U.JockeyAttack,JOCKEY_V17.attack(r.riderStyle,r.dashing,(LIVE?.feed.current?.distance||2000)*(1-r.progress)));
 gl.uniform1f(U.JockeyLean,JOCKEY_V17.lean(r));gl.uniform1f(U.GaitStyle,Math.sin(r.number*2.33));gl.uniform1f(U.Celebrate,moments.pose(r.number,elapsed)*JOCKEY_V16.victory(JOCKEY_V17.identity(r)));gl.uniform1f(U.FallMode,r.fallen?1:0);gl.uniform1f(U.T,elapsed<1?0:gaits.get(r.number).phase/14.8*1.16);gl.uniformMatrix4fv(U.Root,false,new Float32Array(M.matrix([r.x,0,r.z],[0,Math.atan2(r.dx,r.dz),0],[.88,.88,.88])));drawMount(distantBuffer);}gl.disable(gl.BLEND);gl.uniform1f(U.Shadow,0);
bind(horseBuffer);gl.uniform1f(U.Run,Math.max(0,Math.min(1,(elapsed-1)*3.2)));gl.uniform1f(U.Horse,1);for(const r of rows){const screen=D.project(vp,[r.x,1.2,r.z],rect.width,rect.height);if(!screen.visible)continue;const top=D.project(vp,[r.x,2.6,r.z],rect.width,rect.height),bottom=D.project(vp,[r.x,0,r.z],rect.width,rect.height),meshForHorse=Math.abs(top.y-bottom.y)>68?horseBuffer:distantBuffer;bind(meshForHorse);gl.uniform1f(U.GaitDetail,meshForHorse===horseBuffer?1:0);const c=coats[r.appearance];uniformColor('Coat',r.coatHex||c[0]);uniformColor('Muzzle',c[1]);uniformColor('Hair',c[2]);uniformColor('Silk',r.silk);uniformColor('Accent',r.silkAccent||(r.number%2?'#ffe3a1':'#fff4de'));uniformColor('Frame',frameColors[Math.max(0,Math.min(7,(D.frames[r.number-1]||1)-1))]);gl.uniform1f(U.Pattern,r.silkPattern||0);gl.uniform1f(U.Dash,gaits.get(r.number).dash);gl.uniform1f(U.JockeySeed,JOCKEY_V16.seed(JOCKEY_V17.identity(r)));
 gl.uniform1f(U.JockeyMotion,JOCKEY_V16.motion(r.riderStyle,r.dashing));
 gl.uniform1f(U.JockeyAttack,JOCKEY_V17.attack(r.riderStyle,r.dashing,(LIVE?.feed.current?.distance||2000)*(1-r.progress)));
 gl.uniform1f(U.JockeyLean,JOCKEY_V17.lean(r));gl.uniform1f(U.GaitStyle,Math.sin(r.number*2.33));gl.uniform1f(U.Celebrate,moments.pose(r.number,elapsed)*JOCKEY_V16.victory(JOCKEY_V17.identity(r)));gl.uniform1f(U.FallMode,r.fallen?1:0);gl.uniform1f(U.Face,facePattern(r.appearanceSeed??r.number));gl.uniform1f(U.Number,r.number-1);gl.uniform1f(U.T,elapsed<1?0:gaits.get(r.number).phase/14.8*1.16);gl.uniformMatrix4fv(U.Root,false,new Float32Array(M.matrix([r.x,0,r.z],[0,Math.atan2(r.dx,r.dz),0],[.88,.88,.88])));
gl.disable(gl.CULL_FACE);gl.uniform1f(U.Outline,0);drawMount(meshForHorse);}
gl.disable(gl.CULL_FACE);
// An independent rider-only mesh stays at the fall position while the horse continues.
if(LIVE && hdFallSites.size){
 gl.uniform1f(U.Celebrate,0);gl.uniform1f(U.Shadow,0);gl.uniform1f(U.Horse,1);
 gl.uniform1f(U.Run,0);gl.uniform1f(U.GaitDetail,0);gl.uniform1f(U.Outline,0);
 bind(fallenRiderBuffer);
 for(const site of hdFallSites.values()){
  const age=elapsed-site.time;
  if(age<0||age>hdFallDuration)continue;
  gl.uniform1f(U.FallMode,2);gl.uniform1f(U.FallAge,age);
  gl.uniform1f(U.JockeySeed,JOCKEY_V16.seed(JOCKEY_V17.identity(site)));
  gl.uniform1f(U.JockeyMotion,JOCKEY_V16.motion(site.riderStyle,false));
  gl.uniform1f(U.JockeyAttack,0);
  gl.uniform1f(U.JockeyLean,JOCKEY_V17.lean(site));
  uniformColor('Silk',site.silk||'#eeeeee');
  uniformColor('Accent',site.accent||'#f5e9da');
  gl.uniformMatrix4fv(U.Root,false,new Float32Array(M.matrix(
   [site.x,0,site.z],[0,site.yaw,0],[.88,.88,.88])));
  drawMount(fallenRiderBuffer);
 }
 gl.uniform1f(U.FallMode,0);gl.uniform1f(U.FallAge,0);
}
dissolve.draw(now,w,h,dissolveCut);
const overlay=$('course-labels');if(overlay.width!==w||overlay.height!==h){overlay.width=w;overlay.height=h;}lc.setTransform(dpr,0,0,dpr,0,0);lc.clearRect(0,0,rect.width,rect.height);for(const mark of marks){if(mark.sign.hidden)continue;const q=D.project(vp,[mark.x,4.8,mark.z],rect.width,rect.height);if(!q.visible||q.depth>150)continue;lc.font='bold '+D.clamp(300/q.depth,8,16)+'px system-ui';lc.textAlign='center';lc.strokeStyle='#70602a';lc.lineWidth=2;lc.fillStyle='#ffe16d';lc.strokeText(String(mark.rem),q.x,q.y);lc.fillText(String(mark.rem),q.x,q.y);}
if(LIVE)moments.drawOwner(lc,rows,vp,rect,D.project);
fieldPositions.draw(rows,D.frames,focus,cueNumber,elapsed);
if(now-lastHud>=100){lastHud=now;
$('time').textContent='時計 '+Math.floor(Math.max(0,elapsed-(LIVE?0:1))/60)+':'+(Math.max(0,elapsed-(LIVE?0:1))%60).toFixed(1).padStart(4,'0');$('remaining').textContent=lead.finished?(rows.every(r=>r.finished)?'全馬ゴール':rows.filter(r=>r.finished).length+'/'+rows.length+'頭ゴール'):'残り '+Math.max(0,Math.round(LIVE?LIVE.feed.current.distance-lead.actualRan:2000-lead.ran))+'m';$('progress').style.width=Math.min(100,lead.progress*100)+'%';$('shot').textContent=view.label;$('seek').value=elapsed;if(LIVE){const s=LIVE.feed.sample(performance.now());if(Array.isArray(s.elevation)&&s.elevation.length>1){elevation.profile={distance:s.distance,points:s.elevation.map(p=>[p.distance,p.height])};const r=rows.find(r=>r.number===focus)||lead;elevation.draw({...r,ran:r.actualRan},!!focus);}coursePosition.draw(s,focus);}else {elevation.draw(rows.find(r=>r.number===focus)||lead,!!focus);coursePosition.drawDemo(rows,D,focus);}
}
announcer.bodyLength=LIVE?(LIVE.feed.current.bodyLength||2.8/.15):2.4;announcer.distance=LIVE?LIVE.feed.current.distance:2000;announcer.straightStart=LIVE?LIVE.feed.current.straight*announcer.distance:1600;announcer.cornerStart=LIVE?LIVE.feed.current.corner*announcer.distance:1300;announcer.slope=HorseDaysElevation.state(elevation.profile,LIVE?lead.actualRan:lead.ran).slope;let cue=announcer.update(elapsed,LIVE?rows.map(r=>({...r,ran:r.actualRan})):rows);if(view.introNumber&&cue.type==='field'){const introduced=rows.find(r=>r.number===view.introNumber);if(introduced)cue=announcer.introduce(introduced,rows);}if(cue.key!==lastCue){speech.say(cue.text,cue.key,cue.number);lastCue=cue.key;}
const spoken=speech.enabled&&speech.current;cueNumber=spoken?(speech.currentNumber||cue.number):cue.number;setText($('commentary'),spoken?(speech.currentDisplayText||cue.text):cue.text);
// The callout always follows the horse named by commentary, independently of camera selection.
const named=rows.find(r=>r.number===cueNumber);talking.hidden=!named;cueLine.hidden=true;
if(named){const q=D.project(vp,[named.x,2.85,named.z],rect.width,rect.height),visible=q.depth>0&&q.x>=12&&q.x<=rect.width-12&&q.y>=32&&q.y<rect.height-12;
 talking.hidden=!visible;
 if(visible){
 const bw=Math.min(180,rect.width-20),x=D.clamp(q.x-bw/2,8,rect.width-bw-8),y=D.clamp(q.y-32,30,rect.height-42);
 setText(talking,named.number+' '+named.name+' · '+named.rank+'番手');
 talking.style.width=bw+'px';talking.style.transform='translate3d('+x+'px,'+y+'px,0)';const foot=D.project(vp,[named.x,1.3,named.z],rect.width,rect.height),dx=foot.x-(x+bw/2),dy=foot.y-(y+26);cueLine.hidden=false;cueLine.style.width=Math.hypot(dx,dy)+'px';cueLine.style.transform='translate3d('+(x+bw/2)+'px,'+(y+26)+'px,0) rotate('+Math.atan2(dy,dx)+'rad)';}
}
if(now-lastHud<dt*1000+1)for(const r of rows){const b=runnerButtons[r.number-1];setText(b,r.rank+'位  '+r.number+' '+r.name);const pressed=String(focus===r.number);if(b.getAttribute('aria-pressed')!==pressed)b.setAttribute('aria-pressed',pressed);}
if(LIVE&&!firstFrameRendered){
  firstFrameRendered=true;
  parent.postMessage({type:'horse-days-render-ready'},location.origin);
}
if(LIVE?.feed.current.endsBroadcast&&rows.every(r=>r.finished||r.fallen)){
 finishSent=true;
 speech.finish();
 requestAnimationFrame(()=>LIVE.command(4));
}

}
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();if(LIVE)LIVE.command(3);$('error').hidden=false;$('error').textContent='立体表示が停止しました。再読み込みしてください。';});document.addEventListener('visibilitychange',()=>last=0);
requestAnimationFrame(draw);
})().catch(e=>{document.getElementById('error').hidden=false;document.getElementById('error').textContent='表示を開けませんでした。再読み込みしてください。';if(window.HorseDaysLiveRace)parent.postMessage({type:'horse-days-race-fallback'},location.origin);console.error(e);});





