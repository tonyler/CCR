export const LV=`
float hh1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh1(i),hh1(i+vec2(1,0)),f.x),mix(hh1(i+vec2(0,1)),hh1(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return vn(p)*.52+vn(p*2.1+7.)*.27+vn(p*4.3+3.)*.14+vn(p*8.7+1.)*.07;}`;
// the same noise, read from a picture baked once at the start (see bakeF); vnx is the exact one, for fine ripples
const LT=`uniform sampler2D tNo;
float hh1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vnx(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh1(i),hh1(i+vec2(1,0)),f.x),mix(hh1(i+vec2(0,1)),hh1(i+vec2(1,1)),f.x),f.y);}
float vn(vec2 p){vec2 i=floor(p),f=p-i;return textureLod(tNo,(i+f*f*(3.-2.*f)+.5)/512.,0.).r;}
float fbm(vec2 p){return vn(p)*.52+vn(p*2.1+7.)*.27+vn(p*4.3+3.)*.14+vn(p*8.7+1.)*.07;}`;
export const bakeF=`${LV}void main(){vec2 c=floor(gl_FragCoord.xy);gl_FragColor=vec4(hh1(c-step(256.,c)*512.));}`;
// OUT: nobody is underground, so nothing has to be cut away. REFL: the simpler picture that water mirrors
export const COMMON=`
uniform float uT,uRef,uMy,uIn,uInY,uCut;uniform vec4 uKael;uniform vec3 uSkT,uFc,uHero;uniform sampler2D tBio,tCv;uniform vec4 uMR;float uBio=0.,und=0.,pla=0.;uniform vec3 uSunDir,uSunCol,uSky,uGnd,uFog,uCam;uniform mat4 uSM,uDM;uniform sampler2DShadow tSM,tDM;uniform vec4 uLP[8];uniform vec3 uLC[8];uniform vec4 uAct[6];
#ifdef OUT
#define uIn 0.
#endif
${LT}
// which region a point belongs to, with a ragged edge, how much path light it gets, and whether it is underground
void BIO(vec3 w){vec2 k=vec2(vn(w.xz*.9),vn(w.zx*.9+5.))*1.5+vec2(vn(w.xz*3.7),vn(w.zx*3.7+5.))*.8-1.15;vec4 b=texture2D(tBio,(w.xz+k-uMR.xy)/uMR.zw);uBio=b.b>.5?3.:b.g>.5?2.:b.r>.5?1.:0.;pla=b.a;vec4 q=texture2D(tCv,(w.xz-uMR.xy)/uMR.zw);float fl=q.g*12.-1.;float ro=q.b*12.-1.;und=q.r*(1.-smoothstep(min(fl+1.9,ro-.30),min(fl+2.7,ro+.02),w.y));if(und>.35)uBio=0.;}
// what stands between the lens and the hero opens up: rock over a cave, and leaves or walls in front
#ifndef attribute
bool occ(vec3 w){
#ifdef OUT
return false;
#else
if(uIn<.02||w.y<uInY+.35)return false;vec4 a=texture2D(tCv,(w.xz-uMR.xy)/uMR.zw);if(a.r>.25&&w.y<a.b*12.-1.)return false;vec3 d=normalize(w-uCam);d/=max(-d.y,.05);bool hit=false;for(int i=0;i<4;i++){float h=uInY+.1+float(i)*.75;if(w.y<h+.2)break;vec2 q=texture2D(tCv,(w.xz+d.xz*(w.y-h)-uMR.xy)/uMR.zw).rg;if(q.r>.55&&abs(q.g*12.-1.-uInY)<2.4){hit=true;break;}}return hit&&length(w.xz-uHero.xz)<uIn*30.;
#endif
}
#endif
vec3 lin(vec3 c){return c*c*(c*.305+.682)+c*.0125;}
float sst(vec3 w,float r){vec3 a=(uSM*vec4(w,1.)).xyz*.5+.5;if(a.x<0.||a.x>1.||a.y<0.||a.y>1.)return 1.;a.z-=.0010;
#ifdef REFL
return texture(tSM,a);
#endif
vec2 e=vec2(r/4096.,r/2048.);float s=texture(tSM,a)*2.;s+=texture(tSM,a+vec3(e.x,e.y*.4,0));s+=texture(tSM,a+vec3(-e.x*.4,e.y,0));s+=texture(tSM,a+vec3(-e.x,-e.y*.4,0));s+=texture(tSM,a+vec3(e.x*.4,-e.y,0));return s/6.;}
float ss2(vec3 w,float r){vec3 a=(uSM*vec4(w,1.)).xyz*.5+.5;if(a.x<0.||a.x>1.||a.y<0.||a.y>1.)return 1.;a.z-=.0010;vec3 e=vec3(r*.7/4096.,r*.7/2048.,0.);return(texture(tSM,a+e)+texture(tSM,a-e))*.5;}
float sdy(vec3 w){
#ifdef REFL
return 1.;
#endif
vec3 b=(uDM*vec4(w,1.)).xyz*.5+.5;if(b.x<0.||b.x>1.||b.y<0.||b.y>1.)return 1.;b.z-=.003;vec2 e=vec2(1.1/1024.,1.1/512.);return(texture(tDM,b+vec3(e.x,e.y,0))+texture(tDM,b+vec3(-e.x,e.y,0))+texture(tDM,b+vec3(e.x,-e.y,0))+texture(tDM,b-vec3(e.x,e.y,0)))*.25;}
// designed pools of light: the path and the middle of the river are lit, the edges fall away
float pool(vec3 w){float n=vn(w.xz*.33+vec2(uT*.025,3.))*.65+vn(w.xz*.9+vec2(uT*.03,9.))*.35;bool sn=uBio>1.5&&uBio<2.5;return(clamp(pla*1.02+.13,0.,1.)*mix(sn?.48:.32,1.,smoothstep(.30,.56,n))+(1.-pla)*.20*smoothstep(.45,.62,n))*(1.-und);}
float sunv(vec3 w){return und>.95?0.:sst(w,1.8)*sdy(w)*pool(w);}
float lzc(float x){return 8.05+.5*sin((x-39.)*.32);}
vec3 pts(vec3 w,vec3 n,float wr){vec3 c=vec3(0);if(uBio>2.5){float d=lzc(w.x)-w.z,en=smoothstep(26.,29.5,w.x)*(1.-smoothstep(55.5,58.,w.x));vec3 l=normalize(vec3(.12*sin(w.x*1.7),.35-w.y*.35,d+.02));c+=en*vec3(1.55,.40,.07)*exp(-max(abs(d)-1.2,0.)*.62)*exp(-max(w.y,0.)*.35)*clamp((dot(n,l)+wr+.15)/(1.15+wr),0.,1.)*(.86+.14*sin(uT*1.7+w.x*.8)*sin(uT*1.1+w.x*.3));}for(int i=0;i<8;i++){vec3 d=uLP[i].xyz-w;float r=uLP[i].w;if(r<=0.)continue;float l=length(d);float a=clamp(1.-l/r,0.,1.);a*=a;c+=uLC[i]*a*clamp((dot(n,d/max(l,.01))+wr)/(1.+wr),0.,1.);}return c;}
vec3 amb(vec3 n){return mix(uGnd,uSky,n.y*.5+.5)*mix(1.,.46,und);}
float foot(vec3 w){float a=1.;for(int i=0;i<6;i++){vec2 d=(w.xz-uAct[i].xy)*vec2(1.,1.5);a*=1.-.62*uAct[i].w*(1.-smoothstep(.05,uAct[i].z*.62,length(d)));}return a;}
float sunL=0.;vec3 light(vec3 w,vec3 n,float ao,float wr){float nl=clamp((dot(n,uSunDir)+wr)/(1.+wr),0.,1.),po=pool(w);vec3 ws=w+n*.06;float s=nl>0.&&po>0.&&und<=.95?sst(ws,1.8)*sdy(ws)*po:0.;sunL=s;return uSunCol*nl*s*mix(1.,ao,.35)+amb(n)*ao*(.55+.45*po)+pts(w,n,.3)*(.4+.6*ao);}
vec3 fog(vec3 c,vec3 w){float z=w.z-uFc.z;float d=smoothstep(-15.,-34.,z)+smoothstep(-9.,-16.,z)*.08;float m=d>0.?fbm(w.xz*.25+vec2(uT*.03,0)):0.;vec3 f=uFog*(1.+(uBio>2.5?.3:.9)*smoothstep(5.,-11.,w.x-uFc.x));c=mix(c,f,clamp(d*(.62+m*.4),0.,.86)*(1.-und));return c*mix(1.,max(und,.16*exp(-.02*dot(w.xz-uHero.xz,w.xz-uHero.xz))),uIn);}
vec4 wl(sampler2DArray t,float i,vec3 w,vec3 n,float s){vec2 k=pow(abs(n.xz)+.001,vec2(4.));k/=k.x+k.y;return texture(t,vec3(vec2(w.z,-w.y)/s+.37,i))*k.x+texture(t,vec3(vec2(w.x,-w.y)/s,i))*k.y;}
bool lf(vec2 p,float s,float den,out vec3 col,out vec2 b){vec2 q=p*s,c=floor(q),f=fract(q)-.5;float h=hh1(c+3.),k=hh1(c+11.7),an=h*6.283;f-=(vec2(hh1(c+5.),hh1(c+8.))-.5)*.5;f=vec2(f.x*cos(an)-f.y*sin(an),f.x*sin(an)+f.y*cos(an));col=(h<.3?vec3(.30,.055,.015):h<.65?vec3(.42,.16,.025):vec3(.46,.29,.05))*(.72+1.4*abs(f.y));b=f;return k<den&&length(f*vec2(1.,2.1))<.30;}
vec3 snw(vec3 w){return vec3(.335,.395,.490)*(.80+.30*fbm(w.xz*.9+w.y*.7)+.10*vn(w.xz*9.));}
#ifndef OUT
#define CLIP if(uRef>.5&&vW.y<uMy-.01)discard;if(occ(vW))discard;BIO(vW);
#elif defined(REFL)
#define CLIP if(vW.y<uMy-.01)discard;BIO(vW);
#else
#define CLIP BIO(vW);
#endif
`;
const MAT=`uniform highp sampler2DArray tMat,tMatN;vec4 M(float i,vec2 u){return texture(tMat,vec3(u,i));}
#ifdef REFL
vec4 MN(float i,vec2 u){return vec4(.5,.5,.85,1.);}
#else
vec4 MN(float i,vec2 u){return texture(tMatN,vec3(u,i));}
#endif
`;
export const groundV=`varying vec3 vW,vN;void main(){vW=position;vN=normal;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`;
export const groundF=COMMON+MAT+`varying vec3 vW,vN;uniform sampler2D tMask,tCut;
void main(){CLIP if(uIn>.5){vec4 q=texture2D(tCv,(vW.xz-uMR.xy)/uMR.zw);if(vW.y>q.g*12.-1.+.32&&q.r>.02&&texture2D(tCv,(vW.xz+vec2(0.,.85)-uMR.xy)/uMR.zw).r<.4)discard;}vec4 m=texture2D(tMask,(vW.xz-uMR.xy)/uMR.zw);vec2 u=vW.xz/4.8;float n=fbm(vW.xz*1.9),n2=vn(vW.xz*7.);
 vec3 tc=MN(0.,u*1.15).rgb,tp=MN(5.,u*1.2).rgb,te=MN(4.,u).rgb,tm=MN(6.,u*1.4).rgb;
 vec3 a=lin(M(6.,u*1.4).rgb)*mix(vec3(.42,.55,.50),vec3(.95,.85,.42),smoothstep(.3,.7,fbm(vW.xz*.45)))*.62;vec3 t=tm;float k;
 k=smoothstep(.26,.44,m.r+(n-.5)*.6+(n2-.5)*.25);a=mix(a,lin(M(4.,u).rgb)*.8,k);t=mix(t,te,k);
 k=smoothstep(.44,.56,m.r+(n-.5)*.55+(tc.b-.7)*.7);a=mix(a,lin(M(0.,u*1.15).rgb)*.92,k);t=mix(t,tc,k);
 k=smoothstep(.36,.55,m.g+(n-.5)*.4+(tp.b-.7)*.6);a=mix(a,lin(M(5.,u*1.2).rgb)*.78,k);t=mix(t,tp,k);
 vec3 nn=normalize(vN);vec3 N=normalize(nn+vec3(t.x-.5,0.,t.y-.5)*1.5);vec3 gn=normalize(cross(dFdx(vW),dFdy(vW)));float sy=min(nn.y,abs(gn.y)+.04);if(sy<.78){float q=smoothstep(.78,.55,sy);a=mix(a,lin(wl(tMat,1.,vW,nn,4.8).rgb)*.5,q);}
 vec3 em=vec3(0.);
 if(uBio>.5&&uBio<1.5){float den=smoothstep(.36,.62,fbm(vW.xz*.55+3.))*.8+.16;for(int i=0;i<3;i++){vec2 q=vW.xz*(5.2+float(i)*.9)+float(i)*17.3,c=floor(q),f=fract(q)-.5;float h=hh1(c+3.),k=hh1(c+11.7),an=h*6.283;f-=(vec2(hh1(c+5.),hh1(c+8.))-.5)*.5;f=vec2(f.x*cos(an)-f.y*sin(an),f.x*sin(an)+f.y*cos(an));float r=length(f*vec2(1.,2.1));if(k<den*(1.-m.g*.6)&&r<.30){vec3 lc=h<.3?vec3(.30,.055,.015):h<.65?vec3(.42,.16,.025):vec3(.46,.29,.05);a=lc*(.55+.55*k/den)*(.72+1.4*abs(f.y));N=normalize(nn+vec3(f.x,0.,f.y)*1.2);t.z=max(t.z,.8);}}}
 if(uBio>1.5&&uBio<2.5){float cv=1.-smoothstep(.50,.80,m.r+(n-.5)*1.1+(n2-.5)*.25),tr=1.-texture2D(tCut,(vW.xz-uMR.xy)/uMR.zw).r;vec2 e=vec2(.10/uMR.z,0.);float gx=texture2D(tCut,(vW.xz-uMR.xy)/uMR.zw+e).r-texture2D(tCut,(vW.xz-uMR.xy)/uMR.zw-e).r,gz=texture2D(tCut,(vW.xz-uMR.xy)/uMR.zw+vec2(0.,.10/uMR.w)).r-texture2D(tCut,(vW.xz-uMR.xy)/uMR.zw-vec2(0.,.10/uMR.w)).r;vec3 s=snw(vW);vec2 b=vec2(vn(vW.xz*2.4+.3)-vn(vW.xz*2.4),vn(vW.xz*vec2(2.4,3.8)+vec2(4.,.3))-vn(vW.xz*vec2(2.4,3.8)+vec2(4.,0.)));vec3 sn=normalize(nn+vec3(-b.x*.7-gx*.9,0.,-b.y*.9-gz*.9));cv*=smoothstep(.35,.6,nn.y);s*=1.-.36*tr;a=mix(a*vec3(.80,.86,1.),s,cv);N=normalize(mix(N,sn,cv));t.z=mix(t.z,1.-.25*tr,cv);float gli=step(.992,hh1(floor(vW.xz*34.)))*cv;if(gli>0.)em+=gli*sunv(vW)*uSunCol*.16*pow(vn(vW.xz*5.+uCam.xz*2.2),3.);}
 if(uBio>2.5){a.g=min(a.g,a.r*.80);a*=mix(vec3(.40,.36,.37),vec3(.66,.58,.56),n);float d=max(abs(vW.z-lzc(vW.x))-1.35,28.5-vW.x);a*=mix(.30,1.,smoothstep(-.1,1.3,d));float jo=smoothstep(.62,.30,tc.b)*smoothstep(.45,.7,fbm(vW.xz*.8+2.));em+=mix(vec3(1.2,.20,.02),vec3(2.6,.95,.18),jo)*jo*(exp(-max(d,0.)*1.5)*1.3+smoothstep(.60,.78,vn(vW.xz*.45+6.))*.22)*(.7+.3*sin(uT*1.4+vW.x+vW.z*2.));em+=vec3(2.2,.5,.06)*smoothstep(.06,-.08,vW.y)*step(5.,vW.z);em*=smoothstep(26.,30.,vW.x)*(1.-und);}
 if(und>.01){vec3 g=lin(M(5.,u*1.2).rgb)*.62*(.6+.7*n);float ck=smoothstep(.40,.62,fbm(vW.xz*.8+3.));g=mix(g,lin(M(1.,u*1.3).rgb)*.55,ck);vec3 bn=nn+vec3(tp.x-.5,0.,tp.y-.5)*1.5;float cw=smoothstep(.80,.60,sy);if(cw>0.){float fy=vW.y-(texture2D(tCv,(vW.xz-uMR.xy)/uMR.zw).g*12.-1.);g=mix(g,lin(wl(tMat,1.,vW,nn,3.6).rgb)*mix(.70,.20,smoothstep(.7,2.4,fy+(n-.5)*.8)),cw);vec3 wn=wl(tMatN,1.,vW,nn,3.6).rgb;bn=mix(bn,nn+vec3(wn.x-.5,.5-wn.y,0.)*1.6,cw);t.z=mix(t.z,wn.b,cw);}a=mix(a,g,und);N=normalize(mix(N,bn,und));}
 float ry=m.a*1.5-1.,wet=smoothstep(.10,-.03,ry)*step(uBio,1.5)*(1.-und);a*=mix(1.,.42,wet);a*=.78+.4*vn(vW.xz*.6+9.);
 float ao=t.z*m.b*foot(vW);vec3 c=a*light(vW,N,ao,.0)*(.4+.6*m.b)+em;
 if(wet>0.){vec3 v=normalize(uCam-vW),h=normalize(v+uSunDir);c+=uSunCol*pow(max(dot(N,h),0.),40.)*.20*wet*sunL;
  if(ry<0.){vec2 q=vW.xz*2.2;float ca=abs(vn(q+uT*.16)-vn(q*1.3+5.-uT*.13));c*=1.+1.5*smoothstep(.10,.0,ca)*pool(vW);}}
 vec3 o=fog(c,vW);if(uIn>.01&&und<1.){vec3 rk=lin(mix(M(1.,u*1.1).rgb,wl(tMat,1.,vW,nn,4.4).rgb,smoothstep(.80,.60,sy)));o+=rk*vec3(.115,.115,.150)*(.35+.65*n)*(.45+.75*clamp(dot(nn,vec3(-.35,.55,.75)),0.,1.))*uIn*(1.-und)*exp(-.0075*dot(vW.xz-uHero.xz,vW.xz-uHero.xz));}
 gl_FragColor=vec4(o,1.);}`;
export const propV=`attribute vec4 aM;attribute vec3 aN;varying vec3 vW,vN,vL;varying vec2 vA;flat varying vec2 vI;
#ifdef USE_INSTANCING
#define MM modelMatrix*instanceMatrix
#else
#define MM modelMatrix
#endif
void main(){mat4 mm=MM;vec3 ps=position*16.3835;vec4 w=mm*vec4(ps,1.);vW=w.xyz;vL=ps;vN=normalize(mat3(mm)*aN);vA=vec2(aM.x,0.);vI=vec2(floor(aM.y*255.+.5),aM.z);gl_Position=projectionMatrix*viewMatrix*w;}`;
export const propF=COMMON+MAT+`varying vec3 vW,vN,vL;varying vec2 vA;flat varying vec2 vI;
void main(){CLIP float id=vI.x,tn=vI.y;bool bare=id==14.;if(bare)id=4.;vec3 n=normalize(vN),N=n,a;vec3 an=pow(abs(n),vec3(5.));an/=an.x+an.y+an.z;float ao=vA.x,em=0.;
 if(id<8.){vec2 o=floor(tn*37.)*vec2(.37,.61);float S=4.8;vec2 ux=vec2(vW.z,-vW.y),uy=vW.xz,uz=vec2(vW.x,-vW.y);
  if(id==3.){ux.y*=.55;uz.y*=.55;ux*=1.6;uz*=1.6;}if(id==2.)uy=uy.yx;if(id==1.){ux*=1.35;uy*=1.35;uz*=1.35;}ux=ux/S+o;uy=uy/S+o;uz=uz/S+o;
  a=lin(M(id,ux).rgb)*an.x+lin(M(id,uy).rgb)*an.y+lin(M(id,uz).rgb)*an.z;vec3 tx=MN(id,ux).rgb,ty=MN(id,uy).rgb,tz=MN(id,uz).rgb;
  N=normalize(n+(vec3(0.,-(tx.y-.5),tx.x-.5)*an.x+vec3(ty.x-.5,0.,ty.y-.5)*an.y+vec3(tz.x-.5,-(tz.y-.5),0.)*an.z)*1.7);ao*=tx.z*an.x+ty.z*an.y+tz.z*an.z;
  if(id==3.)a=mix(vec3(dot(a,vec3(.35,.5,.15))),a,.42)*vec3(.98,.92,.84);if(id==1.)a*=mix(vec3(.70,.74,.86),vec3(1.15,1.02,.86),tn);else a*=.7+.5*tn;
  float g=fbm(vW.xz*1.9+vW.y*1.3),g2=fbm(vec2(vW.x+vW.z,vW.y)*3.1);float mk=n.y*.62+(g-.5)*1.5+(g2-.5)*.5+(1.-ao)*.30;if(uBio>1.5){if(uBio<2.5){float q=smoothstep(.34,.52,n.y*.80+(g-.5)*.9+(g2-.5)*.25);a=mix(a*vec3(.80,.88,1.05),snw(vW),q);N=normalize(mix(N,n+vec3(0.,.25,0.),q));ao=mix(ao,max(ao,.75),q);}else a*=mix(vec3(.46,.42,.43),vec3(.80,.68,.64),g);}else if(id!=2.&&!bare){float q=smoothstep(.62,.80,mk);vec3 mo=lin(M(6.,uy*1.5).rgb)*mix(vec3(.40,.55,.45),vec3(.95,.85,.40),g)*.75;a=mix(a,mo,q);N=normalize(mix(N,n+vec3(ty.x-.5,0,ty.y-.5)*.5,q));if(uBio>.5){vec3 lc;vec2 lb;for(int i=0;i<2;i++)if(lf(vW.xz+float(i)*3.7,5.4+float(i),.34*smoothstep(.5,.85,n.y),lc,lb))a=lc;}}
  a*=1.-.45*smoothstep(.5,.75,fbm(vec2((vW.x+vW.z)*2.6,vW.y*.5)))*(1.-abs(n.y));a*=mix(.45,1.,smoothstep(-.02,.22,vW.y+(g2-.5)*.1));
 }else{float g=vn(vL.xy*30.+vL.z*17.);if(id==8.)a=mix(vec3(.020,.020,.028),vec3(.10,.085,.08),g*g);else if(id==9.)a=mix(vec3(.28,.12,.03),vec3(.9,.55,.14),g);else if(id==10.){float f=.6+.4*vn(vW.xz*7.+uT*1.4);a=mix(vec3(1.8,.5,.08),vec3(3.6,1.7,.5),f);em=1.;}else if(id==13.){float f=pow(1.-abs(dot(n,normalize(uCam-vW))),2.),k=vn(vL.xz*6.+vL.y*3.)*.5+vn(vL.xy*17.)*.3;a=mix(vec3(.055,.17,.25),vec3(.38,.60,.72),clamp(f*.8+k*.45+smoothstep(.4,2.2,vL.y)*.25,0.,1.));a=mix(a,vec3(.46,.53,.62),smoothstep(.35,.75,n.y+(k-.4)*.6)*.8);}else if(id==12.)a=vec3(.42,.38,.30);else{float k=vn(vL.xy*26.)*.4+.6,h=smoothstep(.10,.0,abs(fract(vL.y*1.15+.12)-.5)-.06);a=mix(vec3(.24,.028,.032),vec3(.42,.24,.07),h*.75)*k;if(uBio>1.5&&uBio<2.5)a=mix(vec3(.055,.09,.20),vec3(.40,.38,.32),h*.75)*k;}}
 vec3 v=normalize(uCam-vW),h=normalize(v+uSunDir);vec3 L=light(vW,N,ao*ao*.8+ao*.2,.03);float ds=min(1.,foot(vW)+.25);
 vec3 c=em>.5?a:a*L*(.45+.55*ao)*ds;if(id==13.)c+=amb(vec3(0,1,0))*a*.55+vec3(.02,.07,.10);if(em<.5){float fr=pow(1.-max(dot(N,v),0.),4.);c+=amb(N)*fr*.10*ao+uSunCol*pow(max(dot(N,h),0.),22.)*(id==13.?1.4:id==11.||id==12.?.02:id>=8.?.5:.035)*sunL;}gl_FragColor=vec4(fog(c,vW),1.);
#ifdef CUT
if(uCut>.01&&uRef<.5){vec3 v=normalize(vW-uCam),h=uHero-uCam;float d=dot(h,v);if(length(vW-uCam)<d-.5)gl_FragColor.a*=1.-uCut*(1.-smoothstep(1.7,2.9,length((h-v*d)*vec3(1.,.85,1.))));if(gl_FragColor.a<.05)discard;}
if(uKael.w>.01&&uRef<.5){vec3 v=normalize(vW-uCam),h=uKael.xyz-uCam;float d=dot(h,v);if(length(vW-uCam)<d-.5&&uKael.w*.65*(1.-smoothstep(.5,1.45,length((h-v*d)*vec3(1.,.85,1.))))>fract(53.*fract(dot(gl_FragCoord.xy,vec2(.067,.006)))))discard;}
#endif
}`;
export const plainSV=`
#ifdef USE_INSTANCING
#define MM modelMatrix*instanceMatrix
#else
#define MM modelMatrix
#endif
void main(){
#ifdef PACK
vec3 ps=position*16.3835;
#else
#define ps position
#endif
gl_Position=projectionMatrix*viewMatrix*MM*vec4(ps,1.);}`;
export const plainSF=`void main(){gl_FragColor=vec4(1.);}`;
// ---- real blades: position=(side,t,lean) aB=(ox,oz,angle,len)
export const grassV=COMMON+`attribute vec4 aB;attribute vec4 iP;attribute vec4 iR;uniform vec4 uGu[4];uniform sampler2D tCut;varying vec3 vC,vD,vW;varying vec2 vS;
void main(){float ca=cos(iP.w),sa=sin(iP.w);vec2 o=vec2(aB.x*ca-aB.y*sa,aB.x*sa+aB.y*ca)*(iR.z>1.5?.7:1.);BIO(vec3(iP.x,iP.y+3.,iP.z));und=0.;vec3 r=vec3(iP.x+o.x,iP.y,iP.z+o.y);float t=position.y,an=aB.z+iP.w;vec2 dir=vec2(cos(an),sin(an));
 float cut=textureLod(tCut,(r.xz-uMR.xy)/uMR.zw,0.).r;float s=iR.x*aB.w,h=s*mix(.24,1.,cut);bool reed=iR.z>1.5;
 float g1=vn(r.xz*.32-vec2(uT*.55,uT*.12)),g2=sin(uT*2.1+r.x*2.3+r.z*1.7+aB.z*3.);vec2 bend=dir*position.z*(reed?.35:.85)*mix(.3,1.,cut)+vec2(.55,.12)*(smoothstep(.25,.9,g1)*.75+g2*.07+.03)*mix(.2,1.,cut)*(reed?.45:1.);float press=0.;
 for(int i=0;i<6;i++){vec2 d=r.xz-uAct[i].xy;d.y*=1.25;float l=length(d),f=smoothstep(uAct[i].z,.12,l)*uAct[i].w;bend+=d/max(l,.05)*f*1.5;press=max(press,f);}
 for(int i=0;i<4;i++){vec2 d=r.xz-uGu[i].xy;float l=length(d),w=l-uGu[i].z*7.;bend+=d/max(l,.05)*uGu[i].w*exp(-w*w*1.6)*exp(-uGu[i].z*2.6);}
 float bl=length(bend);bend*=min(1.,1.5/max(bl,.001));bl=min(bl,1.5);float c=t*t;vec3 p=r+vec3(bend.x*c*h*.8,t*h*(1.-uIn)*(1.-.28*bl*bl*t*.5)*(1.-press*.45),bend.y*c*h*.8);
 vec2 pe=normalize(mix(vec2(-dir.y,dir.x)*sign(-dir.y+.0001),vec2(1.,0.),.55));float wd=(reed?.030:.026)*(.75+.5*fract(aB.z*3.7))*(1.-pow(t,2.2)*(cut<.6?.45:1.));p.xz+=pe*position.x*wd;
 vec3 n=normalize(vec3(-bend.x*.55+pe.x*position.x*.55,1.,-bend.y*.55+pe.y*position.x*.55+.35));
 float v=fract(aB.z*5.3+iR.y*7.),pa=fbm(r.xz*.42);float dry=smoothstep(.56,.74,pa+(v-.5)*.38);
 vec3 lo=vec3(.006,.020,.016),mi=mix(vec3(.022,.092,.026),vec3(.085,.115,.018),dry),hi=mix(vec3(.095,.205,.050),vec3(.40,.34,.075),dry);if(reed){mi=vec3(.06,.10,.035);hi=mix(vec3(.15,.22,.07),vec3(.29,.24,.10),v);}
 if(uBio>.5){if(uBio<1.5){lo=vec3(.028,.020,.008);mi=mix(vec3(.10,.085,.018),vec3(.19,.095,.018),dry);hi=mix(vec3(.30,.24,.055),vec3(.50,.27,.055),dry);}else{lo=vec3(.10,.11,.13);mi=vec3(.19,.17,.14);hi=mix(vec3(.36,.33,.27),vec3(.44,.50,.58),v);}}
 vec3 a=mix(lo,mi,smoothstep(.0,.55,t));a=mix(a,hi,smoothstep(.40,1.,t)*(.55+.45*v));a*=.72+.5*v;
 vec3 q=vec3(r.x,r.y+.18,r.z);float po=pool(q),sv=po*sdy(q);
#ifdef LO
sv*=ss2(q,2.2);
#else
sv*=sst(q,2.2);
#endif
vec3 V=normalize(uCam-p);float ao=mix(.16,1.,smoothstep(0.,.75,t))*iR.w*mix(1.,.62,press);
 float nl=clamp(dot(n,uSunDir)*.8+.2,0.,1.);vec3 L=uSunCol*sv*nl*mix(.35,1.,t)+amb(n)*ao*(.55+.45*po)+pts(p,n,.5)*mix(.3,1.,t);
 vC=a*L*(.35+.65*ao);float tr=pow(max(dot(-V,normalize(uSunDir*vec3(1.,.4,-1.6))),0.),2.);vC+=a*uSunCol*sv*t*t*(.35+.5*tr);vec3 H=normalize(V+uSunDir);vC+=uSunCol*sv*pow(max(dot(n,H),0.),18.)*.05*t;vC+=uSky*pow(1.-max(dot(n,V),0.),3.)*.025*t*ao;
 vD=vec3(position.x,t,v);vW=p;vS=vec2(cut,0.);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
export const grassF=`varying vec3 vC,vD,vW;varying vec2 vS;uniform float uRef,uMy,uIn;void main(){
#ifndef OUT
if(uIn>.6||uRef>.5&&vW.y<uMy-.01)discard;
#elif defined(REFL)
if(vW.y<uMy-.01)discard;
#endif
float m=1.-.34*smoothstep(.45,0.,abs(vD.x))*step(.1,vD.y);m*=1.+.22*vD.x;gl_FragColor=vec4(vC*m,1.);}`;
export const flowV=COMMON+`attribute vec4 iP;attribute vec4 iR;varying vec3 vC,vW;void main(){BIO(vec3(iP.x,iP.y+3.,iP.z));und=0.;float w=vn(iP.xz*.32-vec2(uT*.55,uT*.12));vec3 r=iP.xyz;vec3 b=r+vec3(.12*smoothstep(.25,.9,w)+.02*sin(uT*2.+r.x*3.),iR.x,0.);for(int i=0;i<6;i++){vec2 d=r.xz-uAct[i].xy;float l=length(d),f=smoothstep(uAct[i].z,.1,l)*uAct[i].w;b.xz+=d/max(l,.05)*f*.25;b.y-=f*iR.x*.4;}
 bool cat=iR.y>2.5;vec3 s=cat?vec3(.035,.15,.035):vec3(.042,.024,.042)*(.8+.5*iR.z);vec3 p=b+position*s;vec3 n=normalize(position+vec3(0,.4,0));vec3 a=iR.y<.5?vec3(.62,.60,.66):iR.y<1.5?vec3(.34,.24,.62):iR.y<2.5?vec3(.70,.42,.10):vec3(.13,.055,.025);if(!cat&&position.y>.75)a=vec3(.75,.48,.08);vC=a*(uSunCol*sunv(b+vec3(0,.1,0))*clamp(dot(n,uSunDir)*.6+.4,0.,1.)+amb(n)*(.55+.45*pool(b))+pts(p,n,.5));vW=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
export const flowF=`varying vec3 vC,vW;uniform float uRef,uMy,uIn;void main(){
#ifndef OUT
if(uIn>.6||uRef>.5&&vW.y<uMy-.01)discard;
#elif defined(REFL)
if(vW.y<uMy-.01)discard;
#endif
gl_FragColor=vec4(vC,1.);}`;
export const leafV=`attribute vec4 iP;attribute vec4 iR;attribute vec4 iN;uniform float uT,uShadow;uniform vec3 uR,uU;varying vec2 vU;varying vec3 vW,vN,vC;varying vec3 vV;
void main(){vec2 c=position.xy-vec2(0.,.5);float s=iP.w;float w=sin(uT*.9+iP.x*.8+iP.z)*.045+sin(uT*2.1+iP.x*2.+iP.y)*.018;float ca=cos(iR.z*6.283+w*1.2),sa=sin(iR.z*6.283+w*1.2);vec2 d=vec2(c.x*ca-c.y*sa,c.x*sa+c.y*ca);vec3 q=iP.xyz+(uR*d.x+uU*d.y)*s;q.x+=w*(1.-uShadow);vU=vec2((iR.x+c.x+.5)/4.,c.y+.5);vW=q;vC=iP.xyz;vN=normalize(iN.xyz+(uU*d.y+uR*d.x)*.55);vV=vec3(iR.y,iN.w,iR.w);gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}`;
export const leafF=COMMON+`uniform sampler2D tLeaf;varying vec2 vU;varying vec3 vV;varying vec3 vW,vN,vC;
void main(){CLIP if(vV.z>.5)uBio=floor(vV.z-.5); if(uIn>.6)discard;und=0.;vec4 t=texture2D(tLeaf,vU);float al=clamp((t.a-.42)/max(fwidth(t.a),.02)+.5,0.,1.);if(uCut>.01&&uRef<.5){vec3 v=normalize(vW-uCam),h=uHero-uCam;float d=dot(h,v);if(length(vW-uCam)<d-.5){vec3 v2=normalize(vC-uCam);float lr=fract(vV.x*57.)*1.5,q=smoothstep(2.3+lr,3.1+lr,length((h-v2*dot(h,v2))*vec3(1.,.85,1.)));al*=1.-uCut*(1.-q*smoothstep(1.,1.7,length((h-v*d)*vec3(1.,.85,1.))));}}if(al<.08)discard;vec3 n=normalize(vN+vec3(t.g-.5,.0,t.b-.5)*1.3);float k=t.r,au=step(.8,vV.x);
 vec3 a=mix(mix(vec3(.010,.038,.026),vec3(.05,.025,.014),au),mix(vec3(.075,.175,.042),vec3(.40,.16,.035),au),k)*(.7+.6*fract(vV.x*9.));a=mix(a,a*vec3(1.5,1.25,.6),fract(vV.x*23.)*.5);
 if(uBio>.5&&uBio<1.5){float f=floor(vV.x/.29),e=fract(vV.x*31.);vec3 h1=f<.5?vec3(.62,.33,.045):f<1.5?vec3(.60,.175,.030):vec3(.44,.060,.022);a=mix(h1*vec3(.16,.12,.14),mix(h1,h1*vec3(1.,1.4,1.3),e*.5),k)*(.72+.5*e);}
 if(uBio>1.5){a=mix(vec3(.007,.022,.026),vec3(.040,.095,.080),k)*(.75+.6*fract(vV.x*31.));float q=smoothstep(.38,.72,k+(n.y-.45)*.75+(vn(vW.xz*3.+vW.y*2.)-.5)*.5);a=mix(a,vec3(.40,.47,.57)*(.7+.3*k),q);}
 float ao=vV.y*(.45+.55*k);float s=sst(vW+uSunDir*.35,3.)*pool(vec3(vW.x,0.,vW.z))+smoothstep(2.,5.,vW.y)*.18;float nl=clamp(dot(n,uSunDir)*.7+.3,0.,1.);
 vec3 c=a*(uSunCol*nl*nl*s*1.15+amb(n)*ao+pts(vW,n,.4))+a*uSunCol*s*.16;gl_FragColor=vec4(fog(c,vW),al);}`;
export const alphaSF=`uniform sampler2D tLeaf;varying vec2 vU;void main(){if(texture2D(tLeaf,vU).a<.45)discard;gl_FragColor=vec4(1.);}`;
// ---- water
export const simF=`precision highp float;uniform sampler2D t,tMask;uniform vec4 uMR,uWR;uniform vec2 px,uOf;uniform vec4 dr[8];uniform float uT;varying vec2 vUv;
bool land(vec2 u){return texture2D(tMask,(uWR.xy+u*uWR.zw-uMR.xy)/uMR.zw).a>.655||u.x<0.||u.x>1.||u.y<0.;}
void main(){if(land(vUv)){gl_FragColor=vec4(0.);return;}vec2 c=texture2D(t,vUv+uOf).rg;float s=0.;vec2 o;o=vUv+vec2(px.x,0);s+=land(o)?c.x:texture2D(t,o+uOf).r;o=vUv-vec2(px.x,0);s+=land(o)?c.x:texture2D(t,o+uOf).r;o=vUv+vec2(0,px.y);s+=land(o)?c.x:texture2D(t,o+uOf).r;o=vUv-vec2(0,px.y);s+=land(o)?c.x:texture2D(t,o+uOf).r;
 float h=2.*c.x-c.y+.30*(s-4.*c.x);h=mix(h,s*.25,.012)*.9925;h*=1.-.14*max(smoothstep(.44,.5,abs(vUv.y-.5)),smoothstep(.44,.5,abs(vUv.x-.5)));vec2 w=uWR.xy+vUv*uWR.zw;for(int i=0;i<8;i++){vec2 d=w-dr[i].xy;h+=dr[i].w*exp(-dot(d,d)/(dr[i].z*dr[i].z));}gl_FragColor=vec4(clamp(h,-.2,.2),c.x,0.,1.);}`;
export const waterF=COMMON+`varying vec3 vW,vN;uniform sampler2D tRef,tRip,tMask;uniform vec4 uWR;uniform vec2 uRes,uRpx;uniform float uUp,uBz;
vec3 sky(vec3 d){float y=clamp(d.y*1.5,0.,1.);vec3 c=mix(vec3(.46,.40,.31),vec3(.085,.15,.22),smoothstep(.15,.95,y+d.x*.5));vec2 q=d.xz/max(d.y,.15);float n=fbm(q*1.1+vec2(uT*.012,0.));c=mix(c,vec3(.62,.50,.36),smoothstep(.46,.74,n)*.55);return c*uSkT;}
void main(){if(uIn>.95)discard;BIO(vW);und=0.;vec4 m=texture2D(tMask,(vW.xz-uMR.xy)/uMR.zw);float dp=mix((.6667-m.a)*1.5,1.,smoothstep(33.5,35.,vW.z));if(dp<=0.)discard;vec2 g=vec2(0.);float hr=0.;
 if(uUp<.5){vec2 u=(vW.xz-uWR.xy)/uWR.zw;hr=texture2D(tRip,u).r;g=vec2(texture2D(tRip,u+vec2(uRpx.x,0)).r-texture2D(tRip,u-vec2(uRpx.x,0)).r,texture2D(tRip,u+vec2(0,uRpx.y)).r-texture2D(tRip,u-vec2(0,uRpx.y)).r)/(uWR.z*uRpx.x*2.);}
 float fall=uUp>.5?(vW.y>4.?smoothstep(-28.6,-25.2,vW.z)*.8:smoothstep(-23.6,-26.4,vW.z)):smoothstep(-3.8,-6.6,vW.z);vec2 q=vW.xz*vec2(1.1,2.4);vec2 mi=vec2(vnx(q+vec2(0.,-uT*.22))-vnx(q+vec2(.35,-uT*.22)),vnx(q*1.2+vec2(9.,-uT*.2))-vnx(q*1.2+vec2(9.,.35-uT*.2)));
 vec2 nx=-g+mi*(.018+.10*fall+(uUp>.5?.05:0.));vec3 n=normalize(vec3(nx.x,1.,nx.y)),v=normalize(uCam-vW);
 vec2 s=gl_FragCoord.xy/uRes;s.x=1.-s.x;vec2 of=vec2(-nx.x*.10,nx.y*.24);vec2 ps=clamp(s+of,.002,.998);vec4 r=texture2D(tRef,ps)*.5+texture2D(tRef,ps+vec2(0.,.0022))*.25+texture2D(tRef,ps-vec2(0.,.0022))*.25;
 vec3 rd=reflect(-v,n);vec3 rf=r.rgb+(1.-min(r.a,1.))*sky(rd);if(uUp>.5)rf=sky(rd)*mix(vec3(.16,.22,.25),vec3(.42,.52,.58),step(4.,vW.y));
 float fr=pow(1.-max(dot(n,v),0.),3.);float F=clamp(.52+1.1*fr,0.,.94)*smoothstep(0.,.16,dp);
 vec3 L=light(vW+vec3(0,.03,0),vec3(0,1,0),1.,0.);vec3 T=exp(-dp*vec3(4.6,2.5,2.3));vec3 sc=vec3(.012,.052,.056)*(L+.12)*(1.-T);
 float cr=dot(nx,normalize(-uSunDir.xz));vec3 c=rf*F*vec3(.90,.97,1.)+sc*(1.-F);c+=(uSky*.5+uSunCol*.10*pool(vW))*clamp(cr,0.,.5)*1.3;c*=1.-clamp(-cr,0.,.4)*.55;
 vec3 H=normalize(v+normalize(uSunDir+vec3(0.,0.,-1.1)));float gl=pow(max(dot(normalize(vec3(nx.x*2.2,1.,nx.y*2.2)),H),0.),420.);c+=uSunCol*gl*.5*pool(vW);
 float e=smoothstep(.055,.0,dp)*(.5+.5*vn(vW.xz*6.+uT*.3));float fo=fall*fall*smoothstep(.45,.75,vn(vec2(vW.x*3.,vW.z*4.-uT*1.6))*.6+vn(vec2(vW.x*8.,vW.z*9.-uT*3.))*.4+fall*.18);
 fo+=smoothstep(.07,.14,abs(hr))*.25;for(int i=0;i<6;i++){vec2 k=(vW.xz-uAct[i].xy)*vec2(1.,1.7);float l=length(k);fo+=uAct[i].w*smoothstep(.10,.0,abs(l-.30-.03*sin(uT*3.+atan(k.y,k.x)*5.)))*.34;}
 fo=clamp(fo+e*.16,0.,1.);float A=1.-(1.-F)*dot(T,vec3(.3333));c=mix(c,vec3(.62,.74,.74)*(L*.75+.06),fo*.8);A=mix(A,1.,fo*.8);
 c=max(c,vec3(0.));gl_FragColor=vec4(uUp>.5?fog(c,vW):c*(1.-uIn),A)*(1.-uIn);}`;
export const fallF=COMMON+`uniform vec2 uFy;varying vec3 vW,vN;void main(){CLIP if(uIn>.6)discard;und=0.;float y=vW.y-uFy.x,tp=uFy.y;float x=vW.x;float a=vn(vec2(x*5.,y*.7+uT*2.6)),b=vn(vec2(x*13.,y*1.2+uT*3.6)),d=vn(vec2(x*31.,y*1.6+uT*4.4));float t=a*.42+b*.36+d*.22;float st=smoothstep(.34,.74,t+smoothstep(.7,-.05,y)*.28+smoothstep(tp-.2,tp,y)*.15);vec3 c=mix(vec3(.030,.085,.105),vec3(.50,.64,.66),st);vec3 L=light(vW,normalize(vec3(-.3,.5,1.)),1.,.4);c*=L*.8+.07;gl_FragColor=vec4(fog(c,vW),1.);}`;
export const padV=COMMON+`attribute vec4 iP;uniform sampler2D tRip;uniform vec4 uWR;varying vec3 vW,vP;void main(){float h=texture2D(tRip,(iP.xz-uWR.xy)/uWR.zw).r;float ca=cos(iP.w*6.28),sa=sin(iP.w*6.28);vec3 p=position*(.16+.15*fract(iP.w*7.));p=vec3(p.x*ca-p.z*sa,p.y,p.x*sa+p.z*ca);vP=position;vW=vec3(iP.x,.018+h*.7,iP.z)+p;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`;
export const padF=COMMON+`varying vec3 vW,vP;void main(){if(uIn>.6)discard;BIO(vW);und=0.;float r=length(vP.xz),a=atan(vP.z,vP.x);float ve=smoothstep(.06,.0,abs(fract(a*1.6)-.5)*r);vec3 c=mix(vec3(.030,.085,.030),vec3(.075,.150,.040),r)*(1.+ve*.5)*(1.-.35*smoothstep(.86,1.,r));vec3 v=normalize(uCam-vW);c=c*light(vW,vec3(0,1,0),1.,0.)+uSky*.05;gl_FragColor=vec4(c,1.);}`;
// ---- crisp pixel characters
export const sprV=`uniform vec4 uFr,uAn;uniform vec2 uRes;uniform vec3 uPos;uniform float uFlip,uShadow,uPx,uRef,uGh;uniform vec3 uR;varying vec2 vU;varying float vY;
void main(){vec2 c=position.xy+vec2(.5,0.);float px=c.x*uFr.z-uAn.x,py=uAn.y-(1.-c.y)*uFr.w;vU=vec2(uFr.x+c.x*uFr.z,uFr.y+(1.-c.y)*uFr.w);if(uFlip>.5)px=-px;vY=py/40.;
 if(uShadow>.5){gl_Position=projectionMatrix*viewMatrix*vec4(uPos+uR*px/40.+vec3(0,max(py,0.)/36.,0),1.);return;}
 vec4 a=projectionMatrix*viewMatrix*vec4(uPos,1.),u=projectionMatrix*viewMatrix*vec4(uPos+vec3(0,py/36.,uRef>.5?0.:max(0.,-py)/20.+.12)+(uGh>.5?normalize(cameraPosition-uPos)*1.5:vec3(0.)),1.);vec2 k=uRef>.5?-vec2(px,py):vec2(px,py);vec2 b=a.xy/a.w*uRes*.5;if(uRef<.5)b=floor(b+.5);vec2 s=b+k*uPx;gl_Position=vec4(s/(uRes*.5),u.z/u.w,1.);}`;
export const sprF=COMMON+`uniform sampler2D tSp,tSpN,tPal;uniform vec2 uAtl;uniform vec3 uPos,uTint;uniform float uFlip,uHit,uPh,uAlpha,uGh;uniform vec3 uGc;varying vec2 vU;varying float vY;
void main(){BIO(uPos+vec3(0.,.4,0.));if(uRef>.5&&(uPos.y+vY*1.1<uMy||(vY<.3&&uPos.y>.28&&abs(uPos.x)<5.&&abs(uPos.z+1.2)<1.2)))discard;vec2 uv=(floor(vU)+.5)/uAtl;float ix=texture2D(tSp,uv).r;if(ix<.002)discard;vec4 t=texelFetch(tPal,ivec2(int(ix*255.+.5),0),0),m=texture2D(tSpN,uv);if(uAlpha<1.&&hh1(floor(vU))>uAlpha)discard;vec3 n=vec3((m.xy-.5)*2.,0.);n.z=sqrt(max(0.,1.-dot(n.xy,n.xy)));if(uFlip>.5)n.x=-n.x;
 vec3 a=lin(t.rgb);vec3 w=uPos+vec3(0,max(vY,.1),.1);vec3 sp=uPos+vec3(0.,1.,.3);float s=(sst(sp,3.)*.5+.5*sst(sp+vec3(0,.6,0),3.))*mix(.35,1.,pool(uPos))*(1.-und);
 vec3 nn=normalize(n+vec3(0,.30,.2));vec3 L=uSunCol*(.22+.80*smoothstep(-.1,.85,dot(nn,uSunDir)))*mix(.16,1.,s)*.86+amb(n)*1.25+vec3(.03);
 L=min(L+pts(w,n,.3),vec3(2.6));float ft=mix(.72,1.,smoothstep(0.,.7,vY));vec3 c=a*L*ft*.84;float rim=smoothstep(.62,.95,dot(n,normalize(vec3(-.8,.62,-.1))));c+=uSunCol*rim*s*(a*.6+.03);
 if(t.a>.5)c=a*2.4;c=mix(c,vec3(1.25,.05,.05)*(.06+dot(c,vec3(.3,.45,.25))*1.15),uPh*.86);c+=uTint;c=c*(1.+uHit*vec3(.75,.5,.3))+vec3(.012,.002,0.)*uHit;if(uPos.y+vY*1.1<.10&&uPos.y<-.02&&und<.3)c*=.6;c*=mix(1.,smoothstep(.0,.25,und),uIn);if(uGh>.5){vec2 e=vec2(1.)/uAtl;float ed=min(min(texture2D(tSp,uv+vec2(e.x,0.)).r,texture2D(tSp,uv-vec2(e.x,0.)).r),min(texture2D(tSp,uv+vec2(0.,e.y)).r,texture2D(tSp,uv-vec2(0.,e.y)).r));c=mix(a*.55+uGc*.05,uGc*.20,step(ed,.002));gl_FragColor=vec4(c,.74);return;}gl_FragColor=vec4(c,1.);}`;
export const sprSF=`uniform sampler2D tSp;uniform vec2 uAtl;varying vec2 vU;void main(){if(texture2D(tSp,(floor(vU)+.5)/uAtl).r<.002)discard;gl_FragColor=vec4(1.);}`;
export const fireF=`uniform float uT,uSeed;varying vec2 vUv;${LV}
void main(){vec2 p=vUv;float x=(p.x-.5)*2.;float t=uT+uSeed;x+=(vn(vec2(p.y*3.-t*2.2,uSeed))-.5)*.9*p.y;float n=vn(vec2(x*2.6+uSeed,p.y*3.4-t*3.2))*.65+vn(vec2(x*6.,p.y*7.-t*5.))*.35;float f=(1.-abs(x)*1.35)*(1.-p.y*.95)*smoothstep(0.,.10,p.y+.05)+(n-.5)*.75-p.y*.18;float a=smoothstep(.12,.30,f);vec3 c=mix(vec3(1.0,.12,.02),vec3(2.4,.62,.06),smoothstep(.16,.36,f));c=mix(c,vec3(3.6,2.1,.75),smoothstep(.36,.66,f));gl_FragColor=vec4(c*a,a);}`;
export const arcF=`uniform float uK;uniform vec3 uC;varying vec2 vUv;void main(){vec2 p=vUv*2.-1.;float r=length(p),a=atan(p.y,p.x)/3.14159;float h=mix(.75,-.42,smoothstep(0.,.42,uK)),t=h+mix(.15,1.25,smoothstep(0.,.35,uK))*(1.-smoothstep(.35,1.,uK));float u=(a-h)/(max(t-h,.001));if(u<0.||u>1.)discard;float w=.34*(1.-u)*(1.-uK*.6);float k=smoothstep(.96-w,.94,r)*smoothstep(.97,.945,r)*(1.-u);gl_FragColor=vec4(uC*k*k*1.7,0.);}`;
export const fsV=`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const LD=`uniform float uNear,uFar,uFz;uniform vec3 uCP;uniform vec2 uCosSin;float ld(float z){z=z*2.-1.;return 2.*uNear*uFar/(uFar+uNear-z*(uFar-uNear));}`;
export const downF=`uniform sampler2D tC,tD;varying vec2 vUv;uniform vec2 px;${LD}
void main(){vec4 s=vec4(0.);for(int i=0;i<4;i++){vec2 o=vec2(float(i&1)*2.-1.,float(i>>1)*2.-1.)*px*.5;s.rgb+=min(texture2D(tC,vUv+o).rgb,vec3(5.));s.a+=smoothstep(uFz-15.5,uFz-27.,ld(texture2D(tD,vUv+o).r));}s*=.25;gl_FragColor=s;}`;
export const blurF=`uniform sampler2D t;uniform vec2 d;uniform float th;varying vec2 vUv;vec4 g(vec2 o){vec4 c=min(texture2D(t,vUv+o),vec4(6.));if(th>0.){float l=max(c.r,max(c.g,c.b));c.rgb*=smoothstep(th,th+.8,l);}return c;}void main(){vec4 c=g(vec2(0))*.20;
#ifndef TH
c+=(g(d*1.4068)+g(-d*1.4068))*.295+(g(d*3.3333)+g(-d*3.3333))*.105;gl_FragColor=c;return;
#endif
c+=(g(d)+g(-d))*.175;c+=(g(d*2.)+g(-d*2.))*.12;c+=(g(d*3.)+g(-d*3.))*.07;c+=(g(d*4.)+g(-d*4.))*.035;gl_FragColor=c;}`;
export const compF=`uniform sampler2D tC,tB,tB2,tG1,tG2,tD;uniform vec2 uOut;uniform float uT,uCamX,uHurt,uFlash,uExp,uIn;uniform vec3 uRay,uGr;uniform vec2 uHv;uniform float uCut;varying vec2 vUv;${LD}${LV}
float v1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(hh1(vec2(i,1.7)),hh1(vec2(i+1.,1.7)),f);}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 uv=vUv;float d=ld(texture2D(tD,uv).r);vec4 b=texture2D(tB,uv),b2=texture2D(tB2,uv);float fc=smoothstep(uFz+15.,uFz+38.,d);float nc=clamp(max(b.a,b2.a)*1.9,0.,1.);nc*=(1.-.8*uCut)*smoothstep(.10,.30,length((uv-uHv)*vec2(uOut.x/uOut.y,1.))*max(1.,uOut.y/uOut.x*.62));
 vec3 c=texture2D(tC,uv).rgb;c=mix(c,b.rgb,clamp(fc*2.2,0.,1.));c=mix(c,b2.rgb,smoothstep(.45,1.,fc)*.8);c=mix(c,mix(b.rgb,b2.rgb,.75),nc);c+=texture2D(tG1,uv).rgb*.20+texture2D(tG2,uv).rgb*.24;
 vec2 p=(uv-.5)*vec2(uOut.x/uOut.y,1.);float s=dot(p,vec2(.80,.60))+uCamX*.045;float al=dot(p,vec2(.6,-.8));float r=v1(s*4.+uT*.03)*v1(s*11.-uT*.05+4.)*1.5+v1(s*27.+uT*.04)*.2;r=smoothstep(.30,1.,r)*smoothstep(.50,-.55,al)*smoothstep(uFz-9.,uFz+8.,d);c+=uRay*r*.045*(1.-uIn);c*=uGr;
 c=aces(c*uExp);c=pow(c,vec3(1./2.2));float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.04);c=mix(c,c*c*(3.-2.*c),.16);c+=vec3(-.010,.002,.022)*(1.-l)*(1.-l);c*=mix(vec3(1.),vec3(1.03,1.,.95),l);
 float vg=length((uv-vec2(.5,.52))*vec2(1.02,1.10));c*=1.-smoothstep(.46,1.0,vg)*.36;c=mix(c,vec3(.42,.02,.02),uHurt*smoothstep(.25,.75,vg));c+=uFlash;c+=(hh1(gl_FragCoord.xy+fract(uT)*61.)-.5)*.010;gl_FragColor=vec4(c,1.);}`;

export const sparkF=`uniform float uK;uniform vec3 uC;varying vec2 vUv;void main(){vec2 p=vUv*2.-1.;float k=1.-uK,g=mix(.55,1.,smoothstep(0.,.3,uK)),a=abs(p.x)/g,b=abs(p.y)/g;float l=(1.-smoothstep(0.,max(.13*k*(1.-a),.002),b))*step(a,1.);float m=(1.-smoothstep(0.,max(.09*k*(1.-b*1.9),.002),a))*step(b,.52);float c=1.-smoothstep(.0,.05+.24*k,length(p));float o=l+m*.8+c*c*1.3;if(o<.02)discard;gl_FragColor=vec4(uC*o*k,0.);}`;

// ---- frozen lake: a still mirror with cracks and drifted snow
export const iceF=COMMON+`varying vec3 vW,vN;uniform sampler2D tRef,tMask;uniform vec2 uRes;
vec3 sky(vec3 d){float y=clamp(d.y*1.5,0.,1.);vec3 c=mix(vec3(.46,.40,.31),vec3(.085,.15,.22),smoothstep(.15,.95,y+d.x*.5));vec2 q=d.xz/max(d.y,.15);float n=fbm(q*1.1+vec2(uT*.012,0.));c=mix(c,vec3(.62,.50,.36),smoothstep(.46,.74,n)*.55);return c*uSkT;}
float rdg(vec2 p){return abs(vn(p)-.5)*2.;}
void main(){if(uIn>.95)discard;BIO(vW);und=0.;uBio=2.;vec4 m=texture2D(tMask,(vW.xz-uMR.xy)/uMR.zw);float dp=(.6667-m.a)*1.5;float sh=-34.7+(vn(vW.xx*1.3+4.)-.5)*1.5+(vn(vW.xz*5.)-.5)*.35-vW.z;if(dp<=0.||sh<0.)discard;vec3 v=normalize(uCam-vW);vec2 p=vW.xz;
 vec2 mi=vec2(vnx(p*1.7+.3)-vnx(p*1.7),vnx(p*1.7+vec2(5.,.3))-vnx(p*1.7+vec2(5.,0.)))*.05;vec2 s=gl_FragCoord.xy/uRes;s.x=1.-s.x;s=clamp(s+vec2(-mi.x*.10,mi.y*.22),.002,.998);
 vec4 r=texture2D(tRef,s)*.4+texture2D(tRef,s+vec2(.0012,.0025))*.2+texture2D(tRef,s-vec2(.0012,.0025))*.2+texture2D(tRef,s+vec2(0.,.005))*.1+texture2D(tRef,s-vec2(0.,.005))*.1;
 vec3 n=normalize(vec3(mi.x,1.,mi.y));vec3 rf=r.rgb+(1.-min(r.a,1.))*sky(reflect(-v,n));vec2 w=p+vec2(vn(p*1.1),vn(p*1.1+7.))*.9;
 float c1=smoothstep(.030,.004,rdg(w*.62+3.))*smoothstep(.35,.6,vn(p*.5+2.)),c2=smoothstep(.040,.006,rdg(w*1.7+9.))*smoothstep(.45,.65,vn(p*.7+11.)),ck=max(c1,c2*.6);
 float deep=fbm(p*.8+4.);vec3 L=light(vW+vec3(0,.03,0),vec3(0,1,0),1.,0.)*foot(vW);vec3 base=mix(vec3(.018,.060,.085),vec3(.060,.155,.190),deep)*(L*.75+.10);float bub=smoothstep(.80,.92,vn(p*9.))*smoothstep(.5,.7,vn(p*1.1+20.));base+=vec3(.10,.15,.17)*bub*L*.35;
 float F=clamp(.46+1.1*pow(1.-max(dot(n,v),0.),3.),0.,.92);vec3 c=base*(1.-F*.6)+rf*F*vec3(.86,.95,1.05);c+=vec3(.30,.40,.46)*ck*(L*.45+.05);c-=c*.25*smoothstep(.10,.02,rdg(w*.62+3.03))*(1.-ck);
 float sw=fbm(p*vec2(.55,1.0)+vec2(8.,2.))+smoothstep(.22,.02,dp)*.42;sw=smoothstep(.60,.70,sw+(vn(p*6.)-.5)*.10);vec3 sc=snw(vW)*L;c=mix(c,sc,sw*.94);c=mix(c,vec3(.62,.74,.80)*L,smoothstep(.16,.03,sh)*.8);
 vec3 H=normalize(v+normalize(uSunDir+vec3(0.,0.,-1.1)));c+=uSunCol*pow(max(dot(n,H),0.),260.)*.35*pool(vW)*(1.-sw);gl_FragColor=vec4(fog(c,vW),1.);}`;
// ---- lava: dark plates drifting on fire
export const lavaF=COMMON+`varying vec3 vW,vN;void main(){CLIP vec2 p=vW.xz;float e=abs(p.y-lzc(p.x));vec2 q=vec2(p.x*.9-uT*.10*(1.-e*.45),p.y*1.7);vec2 wq=q+vec2(vn(q*.8+uT*.05),vn(q*.8+9.-uT*.04))*1.1;float a=abs(vn(wq*1.05)-.5)*2.,b=abs(vn(wq*2.6+4.)-.5)*2.,g=fbm(q*2.4);
 float hot=max(smoothstep(.34,.02,a),smoothstep(.22,.0,b)*.55);hot=max(hot,smoothstep(1.05,1.5,e)*.55*(.5+g));hot*=.82+.18*sin(uT*1.3+p.x*.9);vec3 cr=mix(vec3(.040,.018,.016),vec3(.10,.050,.042),g)*(.6+light(vW,normalize(vec3(b-.5,1.,a-.5)),1.,.2)*.5);
 vec3 fi=mix(vec3(.85,.07,.008),vec3(2.7,.72,.09),smoothstep(.15,.7,hot));fi=mix(fi,vec3(3.4,1.9,.60),smoothstep(.72,1.,hot));vec3 c=mix(cr+vec3(.30,.030,.004)*(1.-g),fi,smoothstep(.06,.42,hot));gl_FragColor=vec4(c*(1.-uIn),1.);}`;

