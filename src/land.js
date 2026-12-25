// One continuous world: heights, caves, stairs, paths, regions. No graphics in here, so it can be tested on its own.
const cl=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t,ss=(a,b,x)=>{x=cl((x-a)/(b-a));return x*x*(3-2*x)};
const hh=(x,y)=>{let n=(x*374761393+y*668265263)|0;n=Math.imul(n^(n>>>13),1274126177);return((n^(n>>>16))>>>0)/4294967296};
export const vn=(x,y)=>{const X=Math.floor(x),Y=Math.floor(y);let f=x-X,g=y-Y;f=f*f*(3-2*f);g=g*g*(3-2*g);return mix(mix(hh(X,Y),hh(X+1,Y),f),mix(hh(X,Y+1),hh(X+1,Y+1),f),g)};
export const WX=[-70,-74,140,110],GO=[-38,3],CO=[39,3],FO=[4,-42],ICE=6;
const G=5,NX=WX[2]*G+1,NZ=WX[3]*G+1;
export const BZ=-1.2,LX=7.4,LZ=-3.45;
export const rc=z=>(z-BZ)*-.16+Math.sin((z-BZ)*.35)*.7;
export const rw=z=>2.55-.55*ss(-8,-12,z)+ss(-1.2,4.5,z)*2.9*(1-.42*Math.exp(-((z-16)**2)/9))+Math.sin(z*1.7)*.15+ss(20,26,z)*6;
const pA=x=>-1.1+.55*Math.sin(x*.28+1),pF=x=>-.6+.6*Math.sin(x*.24+.5),pR=x=>BZ+(x<-5?.9*Math.sin((x+5)*.35):x>5?.8*Math.sin((x-5)*.30):0);
export const pathZ=x=>mix(mix(pA(x+38)+3,pR(x),ss(-27,-15,x)),2.1,ss(17,29,x));
export const lzW=x=>8.05+.5*Math.sin((x-39)*.32);
const n2=(x,z)=>vn(x*1.1+3,z*1.1)-.5;
export const eA=(x,z)=>(Math.hypot((x+36.6)/6.4,(z-7.1)/2.25)-1)*2.2+n2(x,z)*.7;             // graveyard pool
export const eF=(x,z)=>(Math.hypot((x-5.2)/7.4,(z+40.1)/3.5)-1)*3+n2(x,z)*.9;                 // frozen lake
export const eR=(x,z)=>Math.abs(x-rc(z))-rw(z)+n2(x,z)*.35;                                   // river, stream
export const eC=(x,z)=>Math.max(Math.abs(z-lzW(x))-1.25-.2*Math.sin((x-39)*1.1),(28.2-x)*.8,(x-56.5)*.8)+n2(x*1.27,z*1.27)*.55; // lava
export const zS=x=>25.6+1.5*Math.sin(x*.13+1)+.6*Math.sin(x*.41);
export const eL=(x,z)=>Math.min(zS(x)-z,9)+n2(x,z)*.8;                                        // the Stillmere
export const eIs=(x,z)=>Math.hypot((x-17)/2.4,(z-29.6)/1.3)-1;
export const zB=x=>-7.15-2.15*ss(-18.6,-20.4,x)-2.1*ss(21.4,22.2,x)*(1-ss(25.5,27.5,x))-.45*ss(25.5,27.5,x);
export const zC=x=>-27+1.5*Math.sin(x*.11)+.5*Math.sin(x*.37)-3*ss(-44,-56,x);
const wob=(x,z)=>(vn(x*.8+11,z*.8+5)-.5)*.9+(vn(x*2.1,z*2.1+7)-.5)*.35;
// capsules: [x0,z0,x1,z1,halfwidth]
const seg=(x,z,a,b,c,d)=>{const u=c-a,v=d-b,t=cl(((x-a)*u+(z-b)*v)/(u*u+v*v));return[Math.hypot(x-a-u*t,z-b-v*t),t]};
export const RAMPS=[[-50.5,1.2,-50.5,-15,1.9],[54.6,-.5,54.6,-13.5,1.7],[18.6,-5.3,18.6,-7.6,1.35,'s'],[9.4,-21.8,9.4,-28.4,1.8,'s'],[-21,-39.6,-21,-44.9,1.7,'s']];
export const CAVES=[
 {n:'THE UNDER-ROAD',p:[[-24.5,-8.7,.32,1.45],[-24.5,-13,.2,1.6],[-20,-16.6,-.1,3.6],[-10,-15.2,-.2,1.7],[0,-13.6,-.35,3.9],[10,-15.4,-.2,1.7],[17.5,-16.6,0,3.5],[23,-13.4,.2,1.7],[23.4,-8.6,.32,1.45]]},
 {n:'WOLFSROOT HOLLOW',p:[[-12,-26.2,2.55,1.45],[-12,-32.5,2.7,1.7],[-19,-36.8,3.7,3.6],[-26,-45.5,5.2,1.8],[-32,-49,6,3.2],[-32,-43,6.35,1.45]]}];
export const MOUTHS=[[-24.5,-9.3],[23.4,-9.25],[-12,zC(-12)],[-32,-44.4]];
const CS=CAVES.flatMap((c,i)=>c.p.slice(1).map((b,k)=>{const a=c.p[k],u=b[0]-a[0],v=b[1]-a[1];return[a[0],a[1],u,v,u*u+v*v,a[2],b[2],a[3],b[3],i]}));
function cave(x,z){let bd=9,by=0,bi=-1;for(const s of CS){const p=x-s[0],q=z-s[1],t=cl((p*s[2]+q*s[3])/s[4]),a=p-s[2]*t,b=q-s[3]*t,e=Math.sqrt(a*a+b*b)-mix(s[7],s[8],t*t*(3-2*t));if(e<bd){bd=e;by=mix(s[5],s[6],t);bi=s[9]}}
 if(bd>2)return[bd,by,bi];let m=99;for(const q of MOUTHS)m=Math.min(m,Math.hypot(x-q[0],z-q[1]));return[bd+(vn(x*1.3+40,z*1.3)-.5)*.9*ss(1.6,3.2,m),by+(vn(x*.9,z*.9)-.5)*.12*ss(1,3,m),bi]}
const terB=(x,z)=>mix(2.5,3.4,ss(15,24,Math.abs(x)))+(vn(x*.4,z*.4)-.5)*.34;
const terC=(x,z)=>{const a=x-4,b=z+42;let h=6.2+(vn(a*.4+3,b*.4+8)-.35)*.42+(vn(a*1.3,b*1.3)-.5)*.10+ss(-4.4,-7.2,b)*1.0+ss(-7.6,-10,b)*1.5+ss(6.2,8.5,b)*.3;return h};
function base(x,z){ // land without caves, cliffs softened over ~.35
 const w=wob(x,z)*ss(5.5,7,Math.abs(z+7.15)+Math.max(0,Math.abs(x)-18)*3);
 const pd=ss(1,2.8,Math.abs(z-pathZ(x)));
 let h=.30+(vn(x*.35+2,z*.35)-.42)*.5*pd+ss(12,20,z)*.12;
 if(x>LX-1&&x<22&&z<-2){const led=ss(LX-.15,LX+.15,x)*ss(21.15,20.85,x)*ss(LZ+.12,LZ-.12,z);h=mix(h,1.42,led);if(x>9&&x<12.4)h=Math.max(h,mix(.3,1.42,ss(LZ+1.25,LZ-.2,z)))}
 h=mix(h,.26+(vn(x*.8,z*.8)-.5)*.1+.42*ss(-3.1,-3.5,z),ss(26,29,x));
 const mz=Math.abs(x+24.5)<2||Math.abs(x-23.4)<2?0:w*.55;
 const up=ss(.16,-.2,z-zB(x)+(Math.abs(x)<18?0:mz));h=mix(h,terB(x,z),up);
 const mc=Math.abs(x+12)<2.2?0:w,uc=ss(.2,-.25,z-zC(x)+mc);h=mix(h,terC(x,z),uc);
 // knoll, and the ridge that hides the garden
 const kn=z>-22||x<-39||x>-17||z<-60?0:Math.max(ss(.25,-.25,z+44.5+(Math.abs(x+32)<2.2?0:w*.6))*ss(-37.4,-36.8,x+w)*ss(-18.4,-19,x+w),ss(.25,-.25,seg(x,z,-24.6,-45,-25.6,-24,)[0]-1.7+w*.7)*uc);
 h=mix(h,Math.max(h,9.3+(vn(x*.4,z*.4)-.5)*.3),kn);
 const mt=Math.max(ss(-54.5,-57,z+w*1.6),ss(57.2,58.6,Math.abs(x)+w*.8));if(mt>0)h+=mt*(3.4+vn(x*.3,z*.3)*2.4+4*ss(1.5,8,Math.max(-54.5-z,Math.abs(x)-57.2)));
 return h}
export const wl=(x,z)=>z>zB(x)?0:z>zC(x)?2.22:5.9;
let wet=0,we=9;const near=e=>{if(e<we)we=e;return e};function carve(x,z,h){wet=0;we=9; // water and lava beds
 const lv=wl(x,z),bed=(e,a,b,c)=>mix(a,b,ss(-.3,-c,e));
 if(Math.abs(x)<22){const e=near(eR(x,z)+(z<-36.5?9:0)+(z>24?9:0));if(e<.45)wet=1,h=mix(lv+(lv?-.62:bed(e,-.30,-.68,2.4)),h,ss(-.35,.42,e))}
 if(z>0&&z<14&&x<-26){const e=near(eA(x,z));if(e<.55)wet=1,h=mix(bed(e,-.26,-.55,1.6),h,ss(-.35,.5,e))}
 if(z<-30&&z>-48&&x>-8&&x<18){const e=near(eF(x,z));if(e<.8)wet=2,h=mix(5.58,h,ss(-.55,.75,e))}
 if(z>4&&z<13&&x>26){const e=eC(x,z);if(e<.3)h=mix(-.6,h,ss(-.3,.25,e))}
 if(z>19){const e=near(Math.max(eL(x,z),-eIs(x,z)*1.6));if(e<1.2)wet=1,h=mix(mix(-.30,bed(e,-.3,-.75,2.5),z>29.5?1:ss(.7,1.7,Math.abs(x-16.6-.5*Math.sin(z*.9)))),mix(h,.12,ss(1.2,.3,e)*.6),ss(-.45,.8,e))}
 return h}
const TG=new Float32Array(NX*NZ),HG=new Float32Array(NX*NZ),CD=new Float32Array(NX*NZ).fill(9),CF=new Float32Array(NX*NZ),BT=new Uint8Array(NX*NZ),WT=new Uint8Array(NX*NZ),EG=new Float32Array(NX*NZ),RD=new Float32Array(NX*NZ).fill(9);
const PX=WX[2]*2+1,PZ=WX[3]*2+1,PD=new Float32Array(PX*PZ);
const wx=i=>WX[0]+i/G,wz=j=>WX[1]+j/G;
const bil=(A,x,z)=>{const u=cl((x-WX[0])*G,0,NX-1.001),v=cl((z-WX[1])*G,0,NZ-1.001),i=u|0,j=v|0,f=u-i,g=v-j,k=j*NX+i;return(A[k]*(1-f)+A[k+1]*f)*(1-g)+(A[k+NX]*(1-f)+A[k+NX+1]*f)*g};
export const PATHS=[[[-50.5,2.6],[-50.5,-14],[-45,-17.4],[-31,-16.4],[-14,-18.2],[2.9,-19],[9.4,-19.5],[20,-17],[42,-15.4],[54.6,-14.4],[54.6,.6],[50,2.1]],[[9.4,-19.5],[9.4,-29],[12,-34],[14.5,-39.5]],[[-12,-18],[-12,-26]],[[18.6,-4.6],[18.6,-11],[20,-17]],[[10.7,-1],[10.7,-5],[18.6,-5]],[[-13,-42.6],[-21,-38.4],[-21,-45.6],[-26,-50]],[[-45,2.4],[-47,12],[-40,18.6],[-24,20],[-11,16.6],[-2.9,16],[6,16.4],[16,20.5],[25,17.5],[25,7],[22.6,1]],[[-32,-43.4],[-34,-37.5]],[[-24.5,-8.6],[-24.5,1.6]],[[23.4,-8.6],[23.4,.8]],[[16,20.5],[17,24.6]],[[36,-15.6],[37,-22.5]]];
const PB=PATHS.map(p=>p.slice(1).map((b,i)=>[...p[i],...b]).flat(1)).map(f=>{const o=[];for(let i=0;i<f.length;i+=4)o.push(f.slice(i,i+4));return o}).flat();
export function build(){
 const rp=RAMPS.map(r=>[...r.slice(0,5),base(r[0],r[1]),base(r[2],r[3]),r[5]]);RAMPS.forEach((r,i)=>{r.y0=rp[i][5];r.y1=rp[i][6]});
 for(let j=0;j<NZ;j++)for(let i=0;i<NX;i++){const x=wx(i),z=wz(j),k=j*NX+i;let h=base(x,z);
  for(const r of rp){if(Math.abs(x-r[0])>4||z>r[1]+1||z<r[3]-1)continue;const[d]=seg(x,z,r[0],r[1],r[2],r[3]);if(d>r[4]+1)continue;const t=cl((z-r[1])/(r[3]-r[1])),q=ss(r[4]+.3,r[4],d);if(Math.abs(z-(r[1]+r[3])/2)>Math.abs(r[3]-r[1])/2+.1)continue;h=mix(h,mix(r[5],r[6],t),q);RD[k]=Math.min(RD[k],d-r[4])}
  h=carve(x,z,h);WT[k]=wet;EG[k]=we;TG[k]=HG[k]=h;
  if(z<-7&&x<30&&x>-42){const[d,y,c]=cave(x,z);CD[k]=d;CF[k]=y;if(d<.4)HG[k]=mix(y,h,ss(-.05,.4,d))}
  }
 for(let j=0;j<PZ;j++)for(let i=0;i<PX;i++){const x=WX[0]+i/2,z=WX[1]+j/2;let pd=9;const w=(vn(x*.45,z*.45)-.5)*1.5;if(x>-52&&x<52)pd=Math.abs(z-pathZ(x));if(z<-34&&x>-15&&x<19)pd=Math.min(pd,Math.abs(z+42-pF(x-4)));for(const s of PB){if(x<Math.min(s[0],s[2])-5||x>Math.max(s[0],s[2])+5||z<Math.min(s[1],s[3])-5||z>Math.max(s[1],s[3])+5)continue;pd=Math.min(pd,Math.abs(seg(x+w,z+w*.7,...s)[0]))}PD[j*PX+i]=pd}
 for(let j=1;j<NZ-1;j++)for(let i=1;i<NX-1;i++){const k=j*NX+i,a=(TG[k+1]-TG[k-1])*G/2,b=(TG[k+NX]-TG[k-NX])*G/2;if(Math.hypot(a,b)>1.75&&(WT[k]!==1||TG[k]>wl(wx(i),wz(j))+.02))BT[k]=1}
 walls();return{TG,HG,CD,CF,PD,BT,WD,NX,NZ,G}}
export const top=(x,z)=>bil(TG,x,z),ground=(x,z)=>bil(HG,x,z),cdist=(x,z)=>bil(CD,x,z),cfloor=(x,z)=>bil(CF,x,z),pdist=(x,z)=>{const u=cl((x-WX[0])*2,0,PX-1.01),v=cl((z-WX[1])*2,0,PZ-1.01),i=u|0,j=v|0,f=u-i,g=v-j,k=j*PX+i;return(PD[k]*(1-f)+PD[k+1]*f)*(1-g)+(PD[k+PX]*(1-f)+PD[k+PX+1]*f)*g},rdist=(x,z)=>bil(RD,x,z);
export const edist=(x,z)=>bil(EG,x,z);
export const isWet=(x,z)=>WT[Math.round((z-WX[1])*G)*NX+Math.round((x-WX[0])*G)]||0;
// depth of water under a point, 0 on dry land
export const depth=(x,z)=>isWet(x,z)===1?Math.max(0,wl(x,z)-top(x,z)):0;
export const steep=(x,z)=>BT[Math.round((z-WX[1])*G)*NX+Math.round((x-WX[0])*G)]||0;
// the layer an actor at height ly is on: 1 = inside a cave
export const inCave=(x,z,ly)=>{if(z>-7.6||x>30)return 0;const d=cdist(x,z);if(d>.25)return 0;const f=cfloor(x,z);return ly<f+1.5&&top(x,z)>f+.7?1:0};
export const inIce=(x,z)=>!flat&&z<-34&&z>-46&&x>-5&&x<15&&eF(x,z)<.6;
export const surf=(x,z,ly)=>{if(inCave(x,z,ly))return cfloor(x,z);const t=top(x,z);return inIce(x,z)?Math.max(ICE,t):t};
let flat=0;export const bio=(x,z)=>{if(flat)return[0,0,0];const w=(vn(x*.22+5,z*.22)-.5)*5+(vn(x*.9,z*.9)-.5)*1.4;const s=ss(-23.5,-28.2,z+w*.55),g=(1-ss(-21.5,-16.5,x+w*.7))*(1-ss(-13,-22,z+w)),c=ss(25,29.2,x+w*.6)*(1-ss(-9,-14,z+w*.6))*(1-ss(13,18,z+w*.6));return[g*(1-s),s,c*(1-s)*(1-g)]};
export const pathMask=(x,z)=>1-ss(.75,1.75,pdist(x,z)+(vn(x*1.6,z*1.6)-.5)*.5);

// ---- walking. WD: distance to the nearest place a body cannot stand (negative inside it), so walls are smooth to slide along
export const EDGE=[-57,-51.6,57,31.5];const WD=new Float32Array(NX*NZ);
function walls(){const B=new Uint8Array(NX*NZ);for(let j=0;j<NZ;j++)for(let i=0;i<NX;i++){const x=wx(i),z=wz(j),k=j*NX+i;B[k]=x<EDGE[0]||x>EDGE[2]||z<EDGE[1]||z>EDGE[3]||BT[k]||WT[k]===1&&wl(x,z)-TG[k]>(z>19?.40:.74)||x>27&&z>3&&z<14&&eC(x,z)<.1?1:0}
 field(B)}
function field(B){const N=7;WD.fill(N/G);for(let j=1;j<NZ-1;j++)for(let i=1;i<NX-1;i++){const k=j*NX+i,b=B[k];if(B[k-1]===b&&B[k+1]===b&&B[k-NX]===b&&B[k+NX]===b)continue;for(let q=-N;q<=N;q++)for(let p=-N;p<=N;p++){const u=i+p,v=j+q;if(u<0||v<0||u>=NX||v>=NZ)continue;const m=v*NX+u;if(B[m]===b)continue;const d=Math.hypot(p,q)/G;if(d<Math.abs(WD[m]))WD[m]=d}}
 for(let k=0;k<NX*NZ;k++)if(B[k])WD[k]*=-1}
// another place on the same grid, instead of build(): height(x,z), path(x,z) metres from the middle of a path, blocked(x,z)
export function lay(o){flat=1;EG.fill(9);const B=new Uint8Array(NX*NZ);for(let j=0;j<NZ;j++)for(let i=0;i<NX;i++){const x=wx(i),z=wz(j),k=j*NX+i;TG[k]=HG[k]=o.height(x,z);B[k]=o.blocked(x,z)?1:0}
 for(let j=0;j<PZ;j++)for(let i=0;i<PX;i++)PD[j*PX+i]=o.path(WX[0]+i/2,WX[1]+j/2);field(B)}
export const wdist=(x,z)=>bil(WD,x,z),MFL=[.32,.32,2.55,6.35],OUT=[0,0];
export const mouth=(x,z,y)=>{for(let i=0;i<4;i++){const m=MOUTHS[i];if(Math.abs(x-m[0])<2.2&&z>m[1]-1.7&&z<m[1]+.7&&Math.abs(y-MFL[i])<1.3)return m}return null};
// nearest place to (x,z) where someone at height y can stand; false if there is none close by
export function fix(x,z,y){const m=mouth(x,z,y);if(m){OUT[0]=z<m[1]-.8&&cdist(x,z)<-.4?x:cl(x,m[0]-.9,m[0]+.9);OUT[1]=z;return true}
 const c=inCave(x,z,y),f=c?(a,b)=>-.35-cdist(a,b):(a,b)=>wdist(a,b)-.3;let d=0;for(let i=0;i<5;i++){d=f(x,z);if(d>=0)break;const e=.14,a=(f(x+e,z)-f(x-e,z))/.28,b=(f(x,z+e)-f(x,z-e))/.28,l=Math.hypot(a,b);if(l<.08)break;const s=Math.min(.3,(.004-d)/Math.max(l,.5));x+=a/l*s;z+=b/l*s;d=f(x,z)}
 OUT[0]=x;OUT[1]=z;return d>-.05}
