// SDF character sculptor -> pixel-art sprite sheets (albedo + normal), "Dead Cells" style pipeline
import {png,upscale} from './png.mjs';import fs from 'fs';
import {sparClips,sparViews} from './sparring.mjs';
const V=(x,y,z)=>[x,y,z],add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],len=a=>Math.hypot(...a),nrm=a=>{const l=len(a)||1;return mul(a,1/l)},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],mix=(a,b,t)=>a+(b-a)*t,mixv=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
const hash=(a,b=0,c=0)=>{const s=Math.sin(a*127.1+b*311.7+c*74.7)*43758.5453;return s-Math.floor(s)};
const hex=h=>[h>>16,h>>8&255,h&255];
const R=(...c)=>c.map(hex);
// 7-tone hue shifted ramps, dark->light
const MAT={
 ashwood:{r:R(0x352029,0x563332,0x805038,0xa76d42,0xca9158,0xe4b775,0xf4d59a)},
 steel:{r:R(0x1b2036,0x2f3853,0x4a5670,0x6d7b90,0x98a6b2,0xc9d2d0,0xfbf8e6),m:1},
 dsteel:{r:R(0x12131f,0x1f2233,0x323748,0x4b5160,0x6c727b,0x99a098,0xd3d3ba),m:1},
 gold:{r:R(0x3a1c1c,0x64321f,0x935424,0xc17d2c,0xe3aa3f,0xf8d86f,0xfff6c4),m:1},
 red:{r:R(0x2b0d25,0x4d1230,0x7a1a35,0xa82a36,0xd1453a,0xec6f4a,0xf9a06b)},
 blue:{r:R(0x11143a,0x1b2558,0x263d7c,0x33609f,0x4689bb,0x6fb5cf,0xaadfdf)},
 cloth:{r:R(0x1e1a2c,0x352c3d,0x51434d,0x73605e,0x988274,0xbda68c,0xddccaa)},
 leather:{r:R(0x20131f,0x3a2028,0x5a3330,0x7e4c3a,0xa36c49,0xc69260,0xe3bb84)},
 mail:{r:R(0x171a2b,0x272d42,0x3c465c,0x566277,0x768392,0x9ca8ac,0xc8cfc6),p:'mail',m:1},
 skin:{r:R(0x4a2030,0x7a3b3c,0xae6350,0xd78f6c,0xf0b58a,0xfbd4a8,0xfff0cf)},
 hair:{r:R(0x3b2440,0x65405a,0x9a7078,0xc6a59a,0xe3cdb8,0xf5e8d4,0xffffff)},
 blade:{r:R(0x26304f,0x44557a,0x7187a2,0xa3b8c6,0xcfdfe0,0xf1f7ee,0xffffff),m:1},
 dark:{r:R(0x07060e,0x0b0a15,0x11101d,0x181626,0x201d30,0x2a263b,0x383349)},
 moss:{r:R(0x141c1f,0x213125,0x334b2a,0x4c6a30,0x6f8c3a,0x9bb04c,0xcbd06c)},
 iron:{r:R(0x120f1a,0x201b29,0x352c39,0x51444a,0x75635d,0xa18b74,0xd6bf95),m:1,p:'worn'},
 bone:{r:R(0x2e2233,0x51404a,0x7c6660,0xa58f7b,0xc9b697,0xe5d8b6,0xfbf5da)},
 rot:{r:R(0x1a1a26,0x2b2f36,0x434a48,0x626b5c,0x858b72,0xaba98a,0xd1c9a6)},
 rust:{r:R(0x1f1320,0x3a2027,0x5e352e,0x84523a,0xa8764f,0xc9a077,0xe6cda6),p:'worn',m:1},
 rag:{r:R(0x1c1524,0x30222f,0x4a333a,0x684a45,0x876552,0xa48566,0xc3a880)},
 eye:{r:R(0xffb03a,0xffb03a,0xffb03a,0xffc85a,0xffe08a,0xfff0b0,0xffffff),e:1},
 eyeb:{r:R(0x2a3a66,0x2a3a66,0x2a3a66,0x2a3a66,0x2a3a66,0x2a3a66,0x2a3a66)},
 fur:{r:R(0x171826,0x272a3c,0x3e4356,0x5c6375,0x808893,0xaab0b1,0xdcdccf)},
 furd:{r:R(0x10101a,0x191a29,0x272a3a,0x3a3e4f,0x54596a,0x727885,0x989da2)},
 frost:{r:R(0x161a35,0x25305a,0x3a4e7e,0x5a78a4,0x86a6c3,0xb7cfda,0xe9f3f0)},
 olive:{r:R(0x17181d,0x28292a,0x3f3e33,0x5c573f,0x7e744f,0xa49767,0xccbf8d)},
 eyer:{r:R(0xff4a2a,0xff4a2a,0xff5a2a,0xff7a3a,0xffa05a,0xffd08a,0xffffff),e:1}};
class Body{constructor(yaw){this.p=[];this.c=Math.cos(yaw);this.s=Math.sin(yaw);this.xf=[V(1,0,0),V(0,1,0),V(0,0,1),V(0,0,0)]}
 R(v){const x=this.xf;const u=[x[0][0]*v[0]+x[1][0]*v[1]+x[2][0]*v[2],x[0][1]*v[0]+x[1][1]*v[1]+x[2][1]*v[2],x[0][2]*v[0]+x[1][2]*v[1]+x[2][2]*v[2]];return[u[0]*this.c-u[2]*this.s,u[1],u[0]*this.s+u[2]*this.c]}
 P(v){const o=this.xf[3];const u=this.R(v);return[u[0]+o[0]*this.c,u[1]+o[1],u[2]+o[0]*this.s]}
 cone(g,m,a,b,r1,r2=r1,o={}){this.p.push({t:0,g,m,a:this.P(a),b:this.P(b),r1,r2,...o})}
 ell(g,m,c,r,F,o={}){this.p.push({t:1,g,m,a:this.P(c),B:F.map(v=>this.R(v)),r,...o})}
 box(g,m,c,r,F,rd=.6,o={}){this.p.push({t:2,g,m,a:this.P(c),B:F.map(v=>this.R(v)),r,rd,...o})}}
function evalD(P,x,y,z,K,out){let gB=1e9,best=1e9,bm=null,cur=null,cd=1e9,cb=1e9,cp=null;
 for(let i=0;i<P.length;i++){const p=P[i];let d;let X=x-p.a[0],Y=y-p.a[1],Z=z-p.a[2];
  if(p.t===0){const bx=p.bx,by=p.by,bz=p.bz;let t=(X*bx+Y*by+Z*bz)*p.il;t=t<0?0:t>1?1:t;X-=bx*t;Y-=by*t;Z-=bz*t;d=Math.sqrt(X*X+Y*Y+Z*Z)-(p.r1+(p.r2-p.r1)*t)}
  else{const B=p.B,r=p.r;const u=X*B[0][0]+Y*B[0][1]+Z*B[0][2],v=X*B[1][0]+Y*B[1][1]+Z*B[1][2],w=X*B[2][0]+Y*B[2][1]+Z*B[2][2];
   if(p.t===1){const a=u/r[0],b=v/r[1],c=w/r[2],k0=Math.sqrt(a*a+b*b+c*c),k1=Math.sqrt((a/r[0])**2+(b/r[1])**2+(c/r[2])**2);d=k1>1e-6?k0*(k0-1)/k1:-Math.min(...r)}
   else{let tap=p.taper?1-p.taper*Math.max(0,Math.min(1,(u/r[0]+1)/2)):1;const a=Math.abs(u)-r[0]+p.rd,b=Math.abs(v)-r[1]*tap+p.rd,c=Math.abs(w)-r[2]*tap+p.rd;const A=a>0?a:0,Bb=b>0?b:0,C=c>0?c:0;d=Math.sqrt(A*A+Bb*Bb+C*C)+Math.min(Math.max(a,b,c),0)-p.rd}}
  if(p.g!==cur){if(cd<best){best=cd;bm=cp}cur=p.g;cd=d;cb=d;cp=p}
  else{const k=p.k;const h=Math.max(k-Math.abs(cd-d),0)/k;cd=Math.min(cd,d)-h*h*k*.25;if(d<cb){cb=d;cp=p}}}
 if(cd<best){best=cd;bm=cp}out.p=bm;return best}
const PIT=.40,cp=Math.cos(PIT),sp=Math.sin(PIT);const L=nrm([-.28,.8,.55]);
export function render(P0,W,H,ox,oy,K=2.5,Zm=1,materials=MAT){
 const Z3=[0,0,0],P=P0.map(p=>({t:p.t,g:p.g,m:p.m,a:p.a,b:p.b||Z3,r1:p.r1||0,r2:p.r2||0,B:p.B||null,r:p.r||Z3,rd:p.rd||0,taper:p.taper||0,tx:p.tx||null,k:p.k||K,bx:0,by:0,bz:0,il:0,cx:0,cy:0,cr:0}));
 for(const p of P){const c=p.t===0?mul(add(p.a,p.b),.5):p.a;p.cx=c[0];p.cy=c[1]*cp-c[2]*sp;p.cr=(p.t===0?len(sub(p.a,p.b))/2+Math.max(p.r1,p.r2):p.t===1?Math.max(...p.r):len(p.r))}
 for(const p of P)if(p.t===0){p.bx=p.b[0]-p.a[0];p.by=p.b[1]-p.a[1];p.bz=p.b[2]-p.a[2];p.il=1/(p.bx**2+p.by**2+p.bz**2+1e-9)}
 const S=2,w=W*S,h=H*S,dep=new Float32Array(w*h).fill(1e9),N=new Float32Array(w*h*3),tone=new Float32Array(w*h),mt=new Array(w*h),pcx=new Int16Array(w*h),pcy=new Int16Array(w*h);const o={};
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){const sx=((i+.5)/S-ox)/Zm,sy=(oy-(j+.5)/S)/Zm;
  const Q=[];let any=0;for(let c=0;c<P.length;c++){const p=P[c],dx=sx-p.cx,dy=sy-p.cy,d2=dx*dx+dy*dy;if(d2<(p.cr+6)**2){Q.push(p);if(d2<(p.cr+1.2)**2)any=1}}if(!any)continue;
  const bx=sx,by=sy*cp+120*sp,bz=-sy*sp+120*cp;let t=0,hit=0;
  for(let n=0;n<48;n++){const d=evalD(Q,bx,by-sp*t,bz-cp*t,K,o);if(d<.04){hit=1;break}t+=d*.92;if(t>260)break}
  if(!hit)continue;const q=j*w+i,x=bx,y=by-sp*t,z=bz-cp*t;evalD(Q,x,y,z,K,o);const pr=o.p;const e=.25,oo={};
  let n=nrm([evalD(Q,x+e,y,z,K,oo)-evalD(Q,x-e,y,z,K,oo),evalD(Q,x,y+e,z,K,oo)-evalD(Q,x,y-e,z,K,oo),evalD(Q,x,y,z+e,K,oo)-evalD(Q,x,y,z-e,K,oo)]);
  let ao=0;for(const s of[1.5,3.5,7])ao+=Math.max(0,s-evalD(Q,x+n[0]*s,y+n[1]*s,z+n[2]*s,K,oo))/s;ao=1-Math.min(1,ao*.36);
  let sh=1;for(let s=2,k=0;k<6;k++){const d=evalD(P,x+L[0]*s,y+L[1]*s,z+L[2]*s,K,oo);sh=Math.min(sh,Math.max(0,.35+d/s*3.5));s+=Math.max(3,d);if(s>34)break}
  let m=materials[pr.m],mn=pr.m;const df=Math.max(0,dot(n,L));let v=.13+.62*df*(.45+.55*sh)+.2*(n[1]*.5+.5);v*=.42+.58*ao;
  // local texture hook
  if(pr.tx){const X=[x-pr.a[0],y-pr.a[1],z-pr.a[2]];const lc=pr.t?[dot(X,pr.B[0]),dot(X,pr.B[1]),dot(X,pr.B[2])]:[(X[0]*pr.bx+X[1]*pr.by+X[2]*pr.bz)*pr.il,0,0];const r=pr.tx(lc);if(r){if(r.m){mn=r.m;m=materials[mn]}v+=r.v||0;if(r.kill)continue}}
  if(m.m){const hv=nrm(add(L,[0,sp,cp]));v=v*.92+Math.pow(Math.max(0,dot(n,hv)),22)*.55-(1-df)*.05}
  tone[q]=v;mt[q]=mn;pcx[q]=Math.round(ox+pr.cx*Zm);pcy[q]=Math.round(oy-pr.cy*Zm);dep[q]=t;N[q*3]=n[0];N[q*3+1]=n[1]*cp-n[2]*sp;N[q*3+2]=n[1]*sp+n[2]*cp}
 const A=new Uint8ClampedArray(W*H*4),NM=new Uint8ClampedArray(W*H*4),D=new Float32Array(W*H).fill(1e9),TI=new Int8Array(W*H).fill(-1),MM=new Array(W*H);const nn=new Float32Array(W*H*3);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const c={};let k=0;for(let a=0;a<4;a++){const q=(y*S+(a>>1))*w+x*S+(a&1);if(mt[q]){k++;c[mt[q]]=(c[mt[q]]||0)+1+(materials[mt[q]].e?1.5:0)}}
  if(k<2)continue;const m=Object.entries(c).sort((a,b)=>b[1]-a[1])[0][0];let v=0,kk=0,ax=0,ay=0,dd=1e9,n=[0,0,0];for(let a=0;a<4;a++){const q=(y*S+(a>>1))*w+x*S+(a&1);if(mt[q]===m){v+=tone[q];ax=x-pcx[q]+400;ay=y-pcy[q]+400;kk++;dd=Math.min(dd,dep[q]);n[0]+=N[q*3];n[1]+=N[q*3+1];n[2]+=N[q*3+2]}}
  v/=kk;const mm=materials[m];if(mm.p==='mail')v+=((ax+(ay>>1))&1)?.07:-.07;if(mm.p==='worn')v+=(hash(ax>>1,ay>>1)-.5)*.13;
  const i=y*W+x;TI[i]=Math.max(0,Math.min(6,Math.floor(v*7.4)));MM[i]=m;D[i]=dd;nn.set(nrm(n),i*3)}
 // interior contour + rim
 const T2=TI.slice();for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){const i=y*W+x;if(TI[i]<0)continue;let md=0;for(const j of[i-1,i+1,i-W,i+W])if(TI[j]>=0)md=Math.max(md,D[i]-D[j]);if(md>4.5)T2[i]=Math.max(0,TI[i]-2);else if(md>2.2)T2[i]=Math.max(0,TI[i]-1);else if(TI[i-W]<0&&TI[i]<6&&TI[i]>1)T2[i]=TI[i]+1}
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x;let c,al=255,n,e=0;if(TI[i]>=0){const m=materials[MM[i]];c=m.r[T2[i]];n=[nn[i*3],nn[i*3+1],nn[i*3+2]];e=m.e?255:0}
  else{let s=null;for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]]){const X=x+a,Y=y+b;if(X<0||Y<0||X>=W||Y>=H)continue;const j=Y*W+X;if(TI[j]>=0&&!materials[MM[j]].e){s=j;break}}if(s===null)continue;c=materials[MM[s]].r[0].map(v=>v*.55);n=[nn[s*3],nn[s*3+1],nn[s*3+2]]}
  A.set([...c,al],i*4);NM.set([n[0]*127+128,n[1]*127+128,e,255],i*4)}
 return{A,NM,W,H}}
// ---------- rig
function ik(a,b,l1,l2,hint){const d=sub(b,a);let D=len(d);const mx=l1+l2-.05;if(D>mx){b=add(a,mul(d,mx/D));D=mx}const u=nrm(d);const x=(l1*l1-l2*l2+D*D)/(2*D),h=Math.sqrt(Math.max(0,l1*l1-x*x));const p=nrm(sub(hint,mul(u,dot(hint,u))));return[add(add(a,mul(u,x)),mul(p,h)),b]}
const rotZ=(v,a)=>[v[0]*Math.cos(a)-v[1]*Math.sin(a),v[0]*Math.sin(a)+v[1]*Math.cos(a),v[2]],rotY=(v,a)=>[v[0]*Math.cos(a)-v[2]*Math.sin(a),v[1],v[0]*Math.sin(a)+v[2]*Math.cos(a)];
const BASE={hx:0,hy:0,lean:.06,tw:.15,hp:0,fL:[6,0],fR:[-6,0],hR:[9,-9,10],hL:[8,-6,-8],w:[.85,-.42,.3],cs:0,cl:0,rot:0,ry:0,curl:0,nk:0,wrap:0,gnd:0,up:0};
export function build(C,ps,yaw){const p={...BASE,...ps},b=new Body(yaw),s=C.s||1,q=C.bulk||1;
 if(p.rot){const c=[p.hx,30*s];const co=Math.cos(p.rot),si=Math.sin(p.rot);b.xf=[V(co,si,0),V(-si,co,0),V(0,0,1),V(c[0]-co*c[0]+si*c[1],c[1]-si*c[0]-co*c[1]+p.ry,0)]}
 const hip=V(p.hx,(23+p.hy)*s,0);const X=rotY(rotZ([1,0,0],-p.lean),p.tw),Y=rotZ([0,1,0],-p.lean),Z=rotY([0,0,1],p.tw);const F=[X,Y,Z];
 const at=(o,x,y,z)=>add(o,add(add(mul(X,x*s),mul(Y,y*s)),mul(Z,z*s)));
 // the back bends: the chest and the neck have their own angle on top of the hips
 const ca=p.lean+p.curl,X2=rotY(rotZ([1,0,0],-ca),p.tw),Y2=rotZ([0,1,0],-ca),F2=[X2,Y2,Z];const atc=(o,x,y,z)=>add(o,add(add(mul(X2,x*s),mul(Y2,y*s)),mul(Z,z*s)));
 const ch=atc(at(hip,0,7,0),0,7,0),nY=rotZ(Y2,-p.nk),nX=rotZ(X2,-p.nk),NL=C.neck||16.6,hd=add(atc(ch,0,8,0),add(mul(nX,1.2*s),mul(nY,(NL-8)*s)));
 const ball=mul(add(add(hip,ch),hd),1/3);if(p.gnd>0||p.wrap>0){const co=Math.cos(p.rot),si=Math.sin(p.rot),c=[ball[0],ball[1]],w=[mix(c[0],5*s,p.gnd),c[1]];b.xf=[V(co,si,0),V(-si,co,0),V(0,0,1),V(w[0]-co*c[0]+si*c[1],w[1]-si*c[0]-co*c[1],0)]}
 const M=C.m;const sw=C.shW||9;const TH=[];
 // legs
 for(const[sd,f]of[[1,p.fR],[-1,p.fL]]){const h=add(hip,V(0,0,sd*4.4*s*q)),ft=V(p.hx*.4+f[0]*s,(4+f[1])*s,sd*(5+(f[2]||0))*s*q);
  const kh=(sd>0?p.kR:p.kL)||[1,0,.12*sd];let[kn,an]=ik(h,ft,11.5*s,11*s,kh);
  const knw=sd>0?(p.knR||0):(p.knL||0);
  if(knw>0){const dy=Math.max(0,h[1]-3.5*s),dx=Math.sqrt(Math.max(1,(11.2*s)**2-dy*dy));const knG=V(h[0]+dx*.75,3.5*s,sd*5.0*s*q),anG=V(knG[0]-10.5*s,3.0*s,sd*5.2*s*q);kn=mixv(kn,knG,knw);an=mixv(an,anG,knw)}
  const g='leg'+sd;TH.push(nrm(sub(kn,h)));
  b.cone(g,M.leg,h,kn,4.6*s*q,3.4*s*q);b.cone(g,M.boot,kn,an,3.5*s*q,2.7*s*q);
  const bA=mixv(add(an,V(-.8*s,-1.6*s,0)),add(an,V(.8*s,-1.2*s,0)),knw),bB=mixv(add(an,V(4.4*s,-2.2*s,sd*.8*s)),add(an,V(-2.8*s,-2.2*s,sd*.4*s)),knw);
  b.cone(g+'f',M.boot,bA,bB,2.7*s*q,2.2*s*q);
  if(M.knee)b.ell(g+'k',M.knee,add(kn,V(1.2*s,0,0)),[2.8*s*q,3.4*s*q,3.1*s*q],[[1,0,0],[0,1,0],[0,0,1]]);
  b.cone(g+'c',M.trim,mixv(kn,an,.28),mixv(kn,an,.36),3.9*s*q,3.8*s*q)}
 // torso
 b.ell('tor',M.chest,atc(ch,.4,-.5,0),[7*s*q,8.6*s,8.2*s*q],F2,{tx:C.chestTx&&(l=>C.chestTx(l.map(v=>v/s)))});b.ell('tor',M.waist||M.chest,at(hip,0,4.5,0),[5.6*s*q,6*s,6.2*s*q],F);
 b.ell('belt',M.belt,at(hip,0,2.6,0),[6.6*s*q,1.7*s,7.2*s*q],F,{tx:l=>Math.abs(l[2])<1.7*s&&l[0]>0?{m:M.trim,v:.12}:null});
 // skirt / tabard: fan of cones -> cloth folds
 const sk=C.skirt||11,lowPose=Math.max(p.knR||0,p.knL||0,p.slump||0);for(let i=0;i<9;i++){const a=(i/9)*Math.PI*2+.2,cx=Math.cos(a),cz=Math.sin(a);const l=sk*(.86+.28*hash(i,3));const drag=p.cs*.35*(1-cx*.3);const skA=at(hip,cx*4.6*q,2,cz*5.4*q);let skB=add(at(hip,cx*7.4*q-drag,0,cz*7.6*q),add(mul(V(0,1,0),(-l*s+Math.abs(p.cs)*.05)*(1-p.wrap)),mul(nrm(add(mul(add(TH[0],TH[1]),.5),V(0,-.35,0))),l*s*.9*p.wrap)));if(lowPose>0){skB=[skB[0]-lowPose*(p.slump?4.2:2.4)*s*(cx<0?1.2:.3),Math.max(skB[1],(2.2+Math.max(0,cx)*2.5*lowPose)*s),skB[2]*(1+.18*lowPose)]}b.cone('sk',M.skirt,skA,skB,2.5*s,1.5*s,{k:1.6*s,tx:l=>l[0]>.86&&M.skT?{m:M.skT}:null})}
 if(C.pouch){b.box('po','leather',at(hip,1,.4,8.4*q),[2.2*s,2.4*s,1.6*s],F,1*s);b.box('po2','gold',at(hip,1,1,9.9*q),[.7*s,.7*s,.5*s],F,.3*s)}
 // shoulders+arms
 const hands=[];for(const[sd,ho]of[[1,p.hR],[-1,p.hL]]){const sh=atc(ch,0,4.2,sd*sw*q);const eh=(sd>0?p.eR:p.eL)||[-.55,-.7,.55*sd];const[el,ha]=ik(sh,atc(ch,...ho),9.2*s,9*s,eh);const g='arm'+sd;hands.push(ha);
  b.cone(g,M.arm,sh,el,3.1*s*q,2.7*s*q);b.cone(g+'v',M.glove,mixv(el,ha,.15),mixv(el,ha,.86),3.2*s*q,2.5*s*q);b.cone(g+'q',M.trim,mixv(el,ha,.14),mixv(el,ha,.22),3.6*s*q,3.6*s*q);b.ell(g+'h',M.glove,ha,[2.7*s*q,2.7*s*q,2.7*s*q],F2);
  if(M.pad){b.ell('pad'+sd,M.pad,atc(sh,0,1.4,sd*.8),[4.8*s*q,3.9*s*q,4.6*s*q],F2,{tx:l=>l[1]<-.6*s&&l[1]>-2*s?{m:M.trim}:null});b.ell('pad2'+sd,M.pad,atc(sh,0,-1.8,sd*1.9),[4.1*s*q,3*s*q,3.7*s*q],F2)}}
 // cape
 if(M.cape){const n=9,l0=C.capeL||31;for(let i=0;i<n;i++){const u=i/(n-1)*2-1;const l=l0*(.84+.3*hash(i,7,C.seed||1));const wv=Math.sin(i*2.1+(p.cph||0))*1.6*(1+Math.abs(p.cs)*.08);const A=atc(ch,-5.2-1.2*(1-u*u),4.6,u*7.6*q),k=p.cs/12;const mid=add(atc(ch,-7.6-2*(1-u*u)-p.cs*.35+wv*.4,0,u*9.4*q),V(0,-l*.42*s+p.cl*.25*s,0)),end=add(atc(ch,-8.6-1.5*(1-u*u)-p.cs+wv,0,u*(11.5+Math.abs(p.cs)*.1)*q),V(0,(-l*.95+p.cl)*s,0));end[1]=Math.max(end[1],2.2*s);
   if(p.wrap>0){// in a roll the cape stays wound around the back and trails the turn
    const o=[ball[0],ball[1]],an=Math.atan2(A[1]-o[1],A[0]-o[0]),r0=Math.hypot(A[0]-o[0],A[1]-o[1]),L=[A];for(let j=1;j<6;j++){const v=j/5,st=v<.5?mixv(A,mid,v*2):mixv(mid,end,v*2-1),th=an+v*(1.75+.12*wv),r=mix(r0,15.5*s,Math.min(1,v*2))+(v*v*(2.2+wv*.7)+p.cl*.25*v)*s;L.push(mixv(st,[o[0]+Math.cos(th)*r,o[1]+Math.sin(th)*r,u*(8.6-1.2*v*v)*q*s],p.wrap))}
    for(let j=0;j<5;j++)b.cone('cp',M.cape,L[j],L[j+1],(2.3-j*.2)*s,(2.1-j*.2)*s,{k:1.7*s,tx:j===4&&M.capeT?l=>l[0]>.35&&l[0]<.75?{m:M.capeT}:null:null});continue}
   b.cone('cp',M.cape,A,mid,2.2*s,1.9*s,{k:1.7*s});b.cone('cp',M.cape,mid,end,1.9*s,1.2*s,{k:1.5*s,tx:l=>l[0]>.8&&l[0]<.9&&M.capeT?{m:M.capeT}:null})}}
 if(M.mantle){for(let i=0;i<12;i++){const a=i/12*Math.PI*2,cx=Math.cos(a),cz=Math.sin(a);b.cone('mt',M.mantle,atc(ch,cx*3.4,8,cz*4),atc(ch,cx*6.8*q,3.8-(1.5*hash(i,9)),cz*9.6*q),2.6*s,1.7*s,{k:2*s})}b.ell('brooch','gold',atc(ch,7.4*q,4.2,0),[1.2*s,1.9*s,1.9*s],F2)}
 // head
 const HX=rotZ(nX,-p.hp),HY=rotZ(nY,-p.hp),H=[HX,HY,Z];const hat=(x,y,z)=>add(hd,add(add(mul(HX,x*s),mul(HY,y*s)),mul(Z,z*s)));b.cone('nk',p.curl>.3?'mail':M.arm,ch,hd,3.4*s,3.2*s);C.head(b,hat,H,s,p);
 C.gear&&C.gear(b,hands,p,F2,s,atc,ch,hip,Z);
 if(p.gnd>0){let lo=1e9;for(const k of b.p){if(/^(cp|sk|hl|bl|gd|pm|pl|sd)/.test(k.g))continue;const e=k.t===0?Math.min(k.a[1]-k.r1,k.b[1]-k.r2):k.a[1]-Math.hypot(k.r[0]*k.B[0][1],k.r[1]*k.B[1][1],k.r[2]*k.B[2][1]);lo=Math.min(lo,e)}const dy=(-.7-lo)*p.gnd+p.up;for(const k of b.p){k.a[1]+=dy;if(k.b)k.b[1]+=dy;if(/^(cp|sk)/.test(k.g)){k.a[1]=Math.max(k.a[1],1.6);if(k.b)k.b[1]=Math.max(k.b[1],1.4)}}}
 return b.p}
const sword=(b,h,w,s,o)=>{w=nrm(w);const f=nrm(cross(w,Math.abs(w[2])>.8?[0,1,0]:[0,0,1]));const n=cross(w,f);const B=[w,f,n];const L=o.l;b.cone('hl','leather',add(h,mul(w,-4.5*s)),add(h,mul(w,2.6*s)),1.05*s);b.ell('pm',o.g,add(h,mul(w,-5.6*s)),[1.7*s,1.7*s,1.7*s],B);b.box('gd',o.g,add(h,mul(w,3.4*s)),[1.1*s,o.gw*s,1.2*s],B,.6*s);b.box('bl',o.m,add(h,mul(w,(4+L/2)*s)),[L/2*s,o.bw*s,1*s],B,.5*s,{taper:.5,tx:l=>Math.abs(l[1])<.55*s&&l[0]<L*.2*s?{v:-.28}:null})};
// A rounded ash trainer, with a planed ridge and leather-bound grip.
function practiceSword(b, hand, direction, scale, length) {
 const axis=nrm(direction), edge=nrm(cross(axis,Math.abs(axis[2])>.8?[0,1,0]:[0,0,1]));
 const basis=[axis,edge,cross(axis,edge)], at=d=>add(hand,mul(axis,d*scale));
 b.cone('hl','leather',at(-5),at(3),1.25*scale,1.3*scale);
 b.ell('pm','ashwood',at(-5.3),[1.7*scale,2*scale,1.7*scale],basis);
 b.box('gd','ashwood',at(3),[1.35*scale,4.7*scale,1.45*scale],basis,.85*scale);
 b.box('bl','ashwood',at(4+length/2),[length/2*scale,2.1*scale,1.35*scale],basis,.85*scale,{
  taper:.18,tx:([x,y])=>({v:y/scale>.5+.23*Math.sin(x/scale*.24)?-.13:.035})});
 b.cone('gdwrap','leather',at(4.4),at(5.8),1.95*scale);
}
export const CH={
hero:{seed:2,m:{leg:'mail',boot:'steel',knee:'steel',trim:'gold',chest:'steel',waist:'mail',belt:'leather',skirt:'red',skT:'gold',arm:'mail',glove:'steel',pad:'steel',cape:'red',capeT:'gold',mantle:'red'},pouch:1,skirt:11,
 head(b,h,H,s,p){b.ell('hd','steel',h(0,.6,0),[8.4,9.2,7.7],H,{tx:l=>{const[x,y,z]=l;if(x>2.5&&y<1.9&&y>-.7&&Math.abs(z)<6)return{m:'dark'};if(x>2&&Math.abs(z)<1.15&&y<=-.7&&y>-7)return{m:'dark'};if(x>1&&y<3.1&&y>1.7)return{m:'gold'};if(Math.abs(z)<1&&y>2)return{m:'gold',v:.05};return null}});b.cone('hd2','steel',h(0,-6.5,0),h(0,-8,0),6.4,7);
  b.ell('ey1','eye',h(6.9,.7,2.6),[1.2,.85,1.1],H);b.ell('ey2','eye',h(6.9,.7,-2.6),[1.2,.85,1.1],H);
  const c=p.cs;for(let i=0;i<4;i++)b.cone('pl','red',h(-1-i*1.8,8.8-i*.4,0),h(-7-i*2.6-c*.5,13-i*4.2+Math.min(3,c*.16),Math.sin(i+(p.cph||0))*1.2),2.5-i*.2,1.1,{k:1.8})},
 gear(b,hn,p,F,s,at,ch,hip,Z){const grip=p.grip||'1h';
  if(p.flask){const h=hn[0];b.ell('fl','eye',add(h,[1,2.5,0]),[2.6,3.2,2.6],F);b.cone('fl2','gold',add(h,[1,5,0]),add(h,[1,7.4,0]),1.2)}
  else if(p.practice)practiceSword(b,hn[0],p.w,s,31);
  else if(p.weapon!==0&&grip!=='2h_shield'){const swOpt=grip==='2h_weapon'?{l:37,g:'gold',gw:6.2,bw:2.2,m:'blade'}:{l:33,g:'gold',gw:5.6,bw:2,m:'blade'};sword(b,hn[0],p.w,s,swOpt)}
  const shMode=p.shield!==undefined?p.shield:(grip==='2h_weapon'?'back':1);
  if(shMode){let o,a,u=[0,1,0];
   if(shMode==='back'){o=at(ch,-7.2,.5,0);a=nrm(mul(F[0],-1))}
   else if(p.sd){a=nrm(p.sd);if(Math.abs(a[1])>.95)u=[0,0,1];const v0=nrm(cross(u,a)),U0=cross(a,v0),so=p.sdOff||[2.2,0,0];const anchor=grip==='2h_shield'?mixv(hn[0],hn[1],.5):hn[1];o=add(anchor,add(add(mul(a,so[0]*s),mul(U0,so[1]*s)),mul(v0,so[2]*s)))}
   else{o=add(hn[1],mul(Z,-3));a=nrm(add(mul(Z,-.8),[.55,.1,0]))}
   const v=nrm(cross(u,a)),U=cross(a,v);b.ell('sd','blue',o,[1.8,10.5,7.6],[a,U,v],{tx:l=>{const e=(l[1]/10.5)**2+(l[2]/7.6)**2;if(e>.66)return{m:'gold'};if(Math.abs(l[2])<.9||Math.abs(l[1]-2)<.9)return{m:'gold'};return null}})}}},
kael:{seed:5,shW:7.6,bulk:.9,m:{leg:'cloth',boot:'leather',trim:'leather',chest:'leather',waist:'cloth',belt:'dsteel',skirt:'blue',arm:'cloth',glove:'leather',cape:'blue',capeT:'steel',mantle:'blue'},pouch:1,skirt:9,capeL:33,
 head(b,h,H,s,p){b.ell('fc','skin',h(1.6,-.6,0),[6.5,7.3,6.1],H,{tx:l=>{const[x,y,z]=l;if(x>2){for(const e of[2.5,-2.5]){if(Math.abs(z-e)<1&&y<.9&&y>-1.7)return{m:'eyeb'};if(Math.abs(z-e)<1.7&&y>=1.5&&y<2.5)return{m:'hair',v:-.4}}if(Math.abs(z)<1.2&&y<-3.6&&y>-4.5)return{v:-.3}}return null}});
  for(let i=0;i<6;i++){const z=-5+i*2;b.cone('hr','hair',h(3.6,7,z*.7),h(7-Math.abs(z)*.35,2.4+hash(i,4)*2.2,z*1.05),2.1,.9,{k:1.1})}
  for(let i=0;i<9;i++){const a=-1.95+i*.4875;b.cone('hd','blue',h(-3+0*a,8,Math.sin(a)*1.5),h(1.2,2+Math.cos(a)*7.2,Math.sin(a)*7.8),2.6,1.9,{k:3})}b.ell('hd','blue',h(-3.2,1.2,0),[6.4,9.2,8.2],H,{k:3});b.cone('hd','blue',h(-5,5,0),h(-13-p.cs*.3,3,Math.sin(p.cph||0)),4,1.2,{k:3});for(const z of[6.8,-6.8])b.cone('hd','blue',h(1,3,z),h(.4,-7,z*.8),2,2.2,{k:3})},
 gear(b,hn,p,F,s){if(p.practice){practiceSword(b,hn[0],p.w,s,26);return} sword(b,hn[0],p.w,s,{l:24,g:'dsteel',gw:3.6,bw:1.6,m:'blade'});const w=p.w;sword(b,hn[1],[w[0]*.8+.2,w[1]*.7-.2,-.3],s,{l:17,g:'dsteel',gw:3,bw:1.4,m:'blade'})}},
hollow:{seed:9,shW:7,bulk:.82,neck:16,m:{leg:'rag',boot:'rot',trim:'rag',chest:'rust',waist:'rag',belt:'leather',skirt:'rag',arm:'rot',glove:'rot',cape:'rag',mantle:'rag'},skirt:12,capeL:21,
 chestTx:l=>Math.abs(l[2])<.6?{v:-.2}:null,
 head(b,h,H,s,p){const em=p&&p.eyeMat||'eyer';b.ell('fc','rot',h(1.6,-.6,0),[6.2,7.2,5.7],H,{tx:l=>{const[x,y,z]=l;if(x>1.5){for(const e of[2.4,-2.4]){const d=Math.hypot(z-e,y-.2);if(d<1)return{m:em};if(d<2.1)return{m:'dark'}}if(Math.abs(z)<2.6&&y<-3&&y>-5.4)return{m:(Math.round(z*1.4)&1)?'bone':'dark'}}return null}});
  b.ell('cap','rust',h(-.4,3.2,0),[7.6,6,7],H,{tx:l=>l[1]<-1.2?{m:l[1]<-3?undefined:'dsteel',kill:l[1]<-3&&l[0]>1}:null});b.box('cap2','rust',h(6.8,1.6,0),[.8,3.4,.8],H,.4);b.cone('cap3','rust',h(0,8.5,0),h(-.4,11.5,0),1.6,.4)},
 gear(b,hn,p,F,s){sword(b,hn[0],p.w,s,{l:25,g:'rust',gw:4.2,bw:2.1,m:'rust'})}},
warden:{seed:13,s:1.72,bulk:1.25,shW:9.4,neck:15.4,m:{leg:'iron',boot:'iron',knee:'iron',trim:'gold',chest:'iron',waist:'mail',belt:'gold',skirt:'moss',skT:'gold',arm:'mail',glove:'iron',pad:'iron',cape:'moss',mantle:'moss'},skirt:14,capeL:32,
 chestTx:l=>{const d=Math.hypot(l[1]-1,l[2]);if(d<1.6)return{m:'eye'};if(d<2.9)return{m:'gold'};return Math.abs(l[2])<.5?{v:-.18}:null},
 head(b,h,H,s,p){b.ell('hd','iron',h(0,0,0),[7*s,8*s,6.4*s],H,{tx:l=>{const x=l[0]/s,y=l[1]/s,z=l[2]/s;if(x>2){if(y<1.4&&y>-.5&&Math.abs(z)<5)return Math.abs(Math.abs(z)-2.4)<1.2?{m:'eye'}:{m:'dark'};if(y<-1.6&&y>-6&&Math.abs(((z+20)%1.8)-.9)<.35)return{m:'dark'}}if(y>1.4&&y<2.7)return{m:'gold'};return null}});
  for(const z of[1,-1]){const q=[[0,5,4*z],[-1,10,8*z],[1,15,11*z],[4,20,11.5*z]];for(let i=0;i<3;i++)b.cone('an'+z,'bone',h(...q[i]),h(...q[i+1]),(2.1-i*.45)*s,(1.7-i*.5)*s,{k:2,tx:l=>((l[0]*5|0)&1)?{v:-.12}:null});b.cone('an'+z,'bone',h(...q[1]),h(5,12,13*z),1.3*s,.4*s);b.cone('an'+z,'bone',h(...q[2]),h(-4,20,14*z),1.1*s,.4*s);b.cone('an'+z,'bone',h(...q[1]),h(-5,11,12*z),1.1*s,.4*s);b.cone('vn'+z,'moss',h(...q[1]),h(-2,4,10*z),.9*s,.5*s)}},
 gear(b,hn,p,F,s,at,ch){for(const z of[1,-1])for(let i=0;i<3;i++)b.cone('sp'+z,'iron',at(ch,-2+i*2.4,7,z*12.4),at(ch,-3+i*3,12-i,z*15.5),1.3*s,.3*s);
  const w=nrm(p.w),h=hn[0];const f=nrm(cross(w,Math.abs(w[2])>.8?[0,1,0]:[0,0,1])),n=cross(w,f),B=[w,f,n];const e=add(h,mul(w,31*s));b.cone('hf','leather',add(h,mul(w,-14*s)),e,1.35*s,1.35*s,{tx:l=>((l[0]*14|0)&1)?{v:-.12}:null});b.ell('hp','gold',add(h,mul(w,-14*s)),[2.2*s,2.2*s,2.2*s],B);
  b.box('hm','iron',e,[5.4*s,10*s,5*s],B,1.4*s,{tx:l=>{const y=Math.abs(l[1]/s);if(y>7.4&&y<8.8)return{m:'gold'};if(Math.hypot(l[0],l[1])<2.6*s)return{m:'eye'};return null}});for(const y of[1,-1])b.ell('hq'+y,'iron',add(e,mul(f,y*10.5*s)),[4.4*s,2.6*s,4.2*s],B);b.cone('hs','iron',e,add(e,mul(w,9.5*s)),2.4*s,.4*s)}},
archer:{seed:11,shW:7,bulk:.8,neck:16.2,m:{leg:'olive',boot:'leather',trim:'rag',chest:'leather',waist:'olive',belt:'leather',skirt:'olive',arm:'rot',glove:'leather',cape:'olive',mantle:'olive'},skirt:10,capeL:24,
 head(b,h,H,s,p){b.ell('fc','rot',h(1.6,-.8,0),[5.9,6.8,5.5],H,{tx:l=>{const[x,y,z]=l;if(x>1.5){for(const e of[2.3,-2.3]){const d=Math.hypot(z-e,y-.4);if(d<1)return{m:'eyer'}}return y>-3?{m:'dark'}:{v:-.12}}return null}});
  for(let i=0;i<9;i++){const a=-1.95+i*.4875;b.cone('hd','olive',h(-3,8,Math.sin(a)*1.5),h(2.6,1.6+Math.cos(a)*7,Math.sin(a)*7.6),2.5,1.8,{k:3})}b.ell('hd','olive',h(-3,1,0),[6.2,8.8,8],H,{k:3});b.cone('hd','olive',h(-4,6,0),h(-12-p.cs*.3,5,Math.sin(p.cph||0)),3.8,1,{k:3});b.cone('hd','olive',h(2,8,0),h(6,6.6,0),1.8,1,{k:2});for(const z of[6.6,-6.6])b.cone('hd','olive',h(1,3,z),h(.4,-7,z*.8),2,2.2,{k:3})},
 gear(b,hn,p,F,s,at,ch){const H=hn[1],R1=hn[0],U=nrm(p.bw||[-.1,1,.12]),f=nrm(sub([1,0,0],mul(U,U[0]))),dr=p.draw||0,t=j=>add(H,add(mul(U,j*(17-dr*1.6)),mul(f,-5.5-dr*3.4))),m=j=>add(H,add(mul(U,j*9),mul(f,.6-dr*.6)));for(const j of[1,-1]){b.cone('bw','leather',H,m(j),1.5,1.35,{k:1});b.cone('bw','leather',m(j),t(j),1.35,.75,{k:1});b.ell('bt'+j,'bone',t(j),[1.1,1.1,1.1],F);b.cone('st'+j,'bone',t(j),dr>.02?mixv(mixv(t(1),t(-1),.5),R1,Math.min(1,dr*1.4)):mixv(t(1),t(-1),.5),.42)}b.ell('bg','red',H,[1.8,1.8,1.8],F);
  if((p.ar||0)>.5){const d=nrm(sub(H,R1));b.cone('aw','leather',R1,add(R1,mul(d,25)),.55);b.cone('ah','blade',add(R1,mul(d,25)),add(R1,mul(d,29)),1.3,.2);b.cone('af','red',add(R1,mul(d,-.5)),add(R1,mul(d,3.5)),1.3,.7)}
  b.cone('qv','leather',at(ch,-7.5,-6,-3),at(ch,-9,9,4.5),2.7,3.1);for(let i=0;i<4;i++)b.cone('qa'+i,i%2?'bone':'red',at(ch,-9.4+i*.9,10,3.6+i*.9),at(ch,-9.8+i*1.1,13.5,4+i*1.1),.8,1)}},
sentinel:{seed:17,s:1.1,shW:9,bulk:1.08,neck:15.8,m:{leg:'mail',boot:'dsteel',knee:'dsteel',trim:'iron',chest:'dsteel',waist:'mail',belt:'leather',skirt:'frost',skT:'bone',arm:'mail',glove:'dsteel',pad:'dsteel',cape:'frost',capeT:'bone',mantle:'fur'},skirt:13,capeL:29,
 head(b,h,H,s,p){b.ell('hd','dsteel',h(0,.4,0),[8.2*s,8.6*s,7.6*s],H,{tx:l=>{const x=l[0]/s,y=l[1]/s,z=l[2]/s;if(x>2){if(y<1.2&&y>-.5&&Math.abs(z)<5.4)return Math.abs(Math.abs(z)-2.6)<1.1?{m:'eyer'}:{m:'dark'};if(y<-1.6&&y>-6&&Math.abs(((z+20)%1.9)-.95)<.4)return{m:'dark'}}if(Math.abs(z)<.8&&(y>1.8||y<-.8))return{m:'iron',v:.1};if(y>1.6&&y<2.7)return{m:'iron',v:.12};return null}});b.cone('hd2','dsteel',h(0,-6.2,0),h(0,-7.8,0),6.2*s,6.8*s);
  for(const z of[1,-1]){b.cone('hn'+z,'bone',h(-.5,5,6.4*z),h(-2,9,10.5*z),2*s,1.5*s,{k:2});b.cone('hn'+z,'bone',h(-2,9,10.5*z),h(1.5,14,11*z),1.5*s,.4*s,{k:2})}},
 gear(b,hn,p,F,s,at,ch,hip,Z){const w=nrm(p.w),h=hn[0],e=add(h,mul(w,30*s));b.cone('hf','leather',add(h,mul(w,-20*s)),e,1.15*s,1.15*s);const f=nrm(cross(w,Math.abs(w[2])>.8?[0,1,0]:[0,0,1])),B=[w,f,cross(w,f)];b.ell('hr','iron',e,[2.4*s,2*s,2*s],B);b.box('sp','blade',add(e,mul(w,6.5*s)),[6*s,3*s,1*s],B,.5*s,{taper:.92});
  const g=p.sd||[1,0,.05],a=nrm(g),u0=[0,1,0],v=nrm(cross(u0,a)),U=cross(a,v),o=add(hn[1],mul(a,2.2*s));b.box('sd','frost',add(o,mul(U,-1.5*s)),[1.7*s,15.5*s,9.4*s],[a,U,v],1.6*s,{tx:l=>{const y=l[1]/s,z=l[2]/s;if(Math.abs(z)>7.9||Math.abs(y)>13.8)return{m:'dsteel',v:.14};const q=Math.abs(y-2)+Math.abs(z)*1.5;if(q<3.2)return{m:'bone'};if(Math.abs(q-7)<.9)return{m:'bone',v:-.06};if(Math.abs(z)<.6)return{v:-.2};return null}});b.ell('sb','dsteel',add(add(o,mul(a,1.6*s)),mul(U,.5*s)),[1.8*s,2.6*s,2.6*s],[a,U,v])}},
wolf:{wolf:1},arrow:{arrow:1}};
// four legs: its own small rig
const WB={bx:0,by:0,pit:0,nk:0,hd:0,jaw:0,tl:0,tw:0,FR:[3,0],FL:[-1,0],BR:[-2,0],BL:[3,0],side:0,sy:0,cph:0};
function buildWolf(ps,yaw){const p={...WB,...ps},b=new Body(yaw),s=1.12;if(p.side){const c=Math.cos(p.side),n=Math.sin(p.side);b.xf=[V(1,0,0),V(0,c,n),V(0,-n,c),V(0,p.sy,0)]}
 const cp1=Math.cos(p.pit),sp1=Math.sin(p.pit),at=(x,y,z=0)=>[(p.bx+x*cp1-y*sp1)*s,(27+p.by+x*sp1+y*cp1)*s,(z+p.tw*x*.18)*s],I=[[cp1,sp1,0],[-sp1,cp1,0],[0,0,1]];
 for(const[k,x,z,hk]of[['FR',11,4.6,-1],['FL',11,-4.6,-1],['BR',-14,4.4,1],['BL',-14,-4.4,1]]){const f=p[k],h=at(x,-3,z),ft=[(p.bx*.25+x+f[0])*s,(3+f[1])*s,z*1.05*s],bk=hk>0;const[kn,an]=ik(h,ft,(bk?12.5:11.5)*s,(bk?13.5:11.5)*s,[bk?-1:-.7,0,0]);b.cone('l'+k,'fur',h,kn,(bk?5.4:4.2)*s,2.5*s);b.cone('l'+k,'furd',kn,an,2.5*s,1.8*s,{k:2});b.cone('p'+k,'furd',an,add(an,[3.4*s,-1*s,0]),2.2*s,1.8*s)}
 b.ell('bd','fur',at(8,1),[10*s,9.4*s,7.6*s],I,{k:4});b.ell('bd','fur',at(-3,.6),[11*s,7*s,6.2*s],I,{k:4});b.ell('bd','fur',at(-13,1),[7.6*s,7.6*s,6.6*s],I,{k:4});
 const fx=(ty,lo)=>l=>{const x=l[0]/s,y=l[1]/s,z=l[2]/s,q=hash(Math.floor(x*.62+y*.55+40),Math.floor(z*.5+y*.3+20)),w=hash(Math.floor(x*.4+y*.25+9),Math.floor(z*.7+31));if(y>ty+(q-.5)*4)return{m:'furd',v:(w-.5)*.2};return{v:(q-.5)*.24+(y<lo?.10:-.05)}};
 for(const q of b.p)if(q.g==='bd'&&q.t===1)q.tx=fx(2.6,-3.4);
 const na=.62+p.nk+p.pit,nd=[Math.cos(na),Math.sin(na),0],n0=at(13,3),hc=add(n0,mul(nd,14*s));b.cone('bd','fur',n0,hc,7.2*s,5.2*s,{k:4});b.cone('ch','fur',at(15,-3),add(n0,mul(nd,7*s)),4.8*s,4*s,{k:3});for(let i=0;i<7;i++){const u=i/6,o=add(mixv(at(12,-4),add(n0,mul(nd,9*s)),u),[1.5*s,-3.2*s*(1-u*.4),((i%3)-1)*3*s]);b.cone('ch',i&1?'bone':'fur',o,add(o,[-1.6*s,-(4.6-u*1.6)*s,0]),2.2*s,.5*s,{k:1.2})}for(let i=0;i<8;i++){const o=at(-19+i*4.2,-3.6+(i<3?1.2:0),4.4);b.cone('bl',i&1?'furd':'fur',o,add(o,[-2.4*s,-3.6*s,.4*s]),1.9*s,.4*s,{k:1.2})}
 // shaggy mane and back
 for(let i=0;i<24;i++){const u=i/23,z=((i%3)-1)*3.6,o=u<.45?add(mixv(hc,n0,u/.45),[-3.4*s,4*s,z*s]):at(mix(11,-15,(u-.45)/.55),7.4-u*1.4,z),l=(u<.5?7:4.6)*(.8+.4*hash(i,5));b.cone('mn','furd',o,add(o,[-l*s,(l*.52-p.tl*.8+Math.sin(p.cph+i)*.5)*s,z*.35*s]),2.7*s,.7*s,{k:1.4})}
 const ha=-.28+p.hd+p.pit,hx=[Math.cos(ha),Math.sin(ha),0],hy=[-hx[1],hx[0],0],H=[hx,hy,[0,0,1]],ht=(x,y,z=0)=>add(hc,[(hx[0]*x+hy[0]*y)*s,(hx[1]*x+hy[1]*y)*s,z*s]);
 b.ell('hd','fur',ht(1,.6),[7*s,6*s,6*s],H,{k:2.4,tx:l=>l[1]>2.6*s||l[0]<-2*s&&l[1]>0?{m:'furd'}:null});b.cone('hd','fur',ht(4,-.2),ht(11.5,-1),3.4*s,2.2*s,{k:2.4});b.ell('no','dark',ht(13.4,-.2),[1.3*s,1.2*s,1.4*s],H);
 const ja=-.1-p.jaw,jd=(q,z)=>ht(3.4+Math.cos(ja)*q,-3+Math.sin(ja)*q,z);b.cone('jw','furd',jd(0,0),jd(7.6,0),2.1*s,1.4*s);if(p.jaw>.2){b.cone('mo','red',jd(1.4,0),jd(6,0),1.7*s,1*s);for(const z of[1.5,-1.5]){b.cone('t'+z,'bone',ht(10.4,-2,z),ht(10.8,-4.6,z),.8*s,.3*s);b.cone('u'+z,'bone',jd(6.8,z*.8),add(jd(6.8,z*.8),[0,2.6*s,0]),.7*s,.3*s)}}
 for(const z of[3.1,-3.1]){b.cone('er'+z,'furd',ht(-1.6,4,z),ht(-3.6-p.nk*1.5,9.6,z*1.4),2.1*s,.5*s);b.ell('ey'+z,'eyer',ht(5.6,2.1,z*1.32),[1.5*s,1.15*s,1.2*s],H)}
 let q=at(-19,3),a=Math.PI-1.1+p.tl*.26;for(let i=0;i<4;i++){a+=.16-p.tl*.05+Math.sin(p.cph-i*.9)*.12;const e=add(q,[Math.cos(a)*5.2*s,-Math.sin(a)*5.2*s*(p.tl>2?-.2:1),Math.sin(p.cph-i)*.8*s]);b.cone('tl','fur',q,e,(2.8+[0,.7,.7,0][i])*s,(3+[.5,.6,-.2,-1.9][i])*s,{k:2});q=e}
 return b.p}
function buildArrow(){const b=new Body(.12);b.cone('a','leather',[-13,0,0],[11,0,0],.75);b.cone('h','blade',[11,0,0],[16,0,0],1.9,.3);for(const v of[1,-1])b.cone('f'+v,'red',[-14,v*1.5,0],[-9,v*.4,0],.9,.7);return b.p}
const MK=(n,ps,yaw)=>n==='wolf'?buildWolf(ps,yaw):n==='arrow'?buildArrow():build(CH[n],ps,yaw);

// ---------- animation: poses on a timeline in seconds, smooth in-betweens, baked at 24-60 pictures a second
const ks=(a,b,x)=>{x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x)},TAU=Math.PI*2;
const lerpP=(a,b,t)=>{const o={};for(const k in{...a,...b}){const A=a[k]??BASE[k],B=b[k]??BASE[k];if(typeof A==='string'||typeof B==='string')o[k]=t<.5?(A??B):(B??A);else if(Array.isArray(A)||Array.isArray(B)){const aa=Array.isArray(A)?A:[0,0,0],bb=Array.isArray(B)?B:[0,0,0];o[k]=aa.map((v,i)=>mix(v,bb[i]??0,t))}else o[k]=mix(A??0,B??0,t)}return o};
// smooth curve through the key poses that never overshoots a key
function pchip(T,Y,t){const n=T.length;if(t<=T[0])return Y[0];if(t>=T[n-1])return Y[n-1];let i=0;while(t>T[i+1])i++;const s=j=>(Y[j+1]-Y[j])/(T[j+1]-T[j]),m=j=>{if(j===0||j===n-1)return 0;const a=s(j-1),b=s(j);if(a*b<=0)return 0;const h0=T[j]-T[j-1],h1=T[j+1]-T[j],w1=2*h1+h0,w2=h1+2*h0;return(w1+w2)/(w1/a+w2/b)};const h=T[i+1]-T[i],u=(t-T[i])/h,u2=u*u,u3=u2*u;return Y[i]*(2*u3-3*u2+1)+h*m(i)*(u3-2*u2+u)+Y[i+1]*(3*u2-2*u3)+h*m(i+1)*(u3-u2)}
const pchipV=K=>t=>K[0][1].map((_,i)=>pchip(K.map(k=>k[0]),K.map(k=>k[1][i]),t));
const track=K=>{const T=K.map(k=>k[0]),P=K.map(k=>{const p={...BASE,flask:0,yaw:0,...k[1]};p.w=nrm(p.w);for(const f of['fL','fR'])p[f]=[p[f][0],p[f][1],p[f][2]||0];return p});return t=>{const o={};for(const k in P[0])o[k]=typeof P[0][k]==='string'?P[0][k]:Array.isArray(P[0][k])?P[0][k].map((_,i)=>pchip(T,P.map(p=>p[k][i]),t)):pchip(T,P.map(p=>p[k]??0),t);return o}};
// [duration, pose(t), [[until, pictures per second],...], loop]
const times=(d,hz,loop)=>{const o=[];let t=0;for(const[e,f]of hz)while(t<e-1e-4&&t<d-(loop?1e-4:0)){o.push(+t.toFixed(4));t+=1/f}return o};
function anims(n,vt){const zo=n==='hollow',kn=n==='kael';const g=zo?{hR:[8,-10,9],hL:[9,-7,-6],w:[.7,-.6,.3],lean:.28,hp:.15}:kn?{hR:[9,-7,9],hL:[9,-5,-7],w:[.8,.35,.35],lean:.12}:{hR:[9,-9,10],hL:[8,-6,-8],w:[.85,-.42,.3],lean:.06};
 const idle=t=>{const a=t*TAU,s=Math.sin(a);return{...g,hy:-.7+s*.7,cs:1.4+Math.sin(a-1)*1.7,cph:a,hR:[g.hR[0],g.hR[1]+Math.sin(a-.5)*.7,g.hR[2]],hL:[g.hL[0],g.hL[1]+Math.sin(a-.7)*.6,g.hL[2]],hp:(g.hp||0)+Math.sin(a-.6)*.035,lean:g.lean+(zo?Math.sin(a)*.03:0)}};
 // run: each foot stays planted for part of the cycle and travels exactly as far as the ground moves
 const st=zo?9:14,sf=zo?.45:.30;const foot=u=>{u=((u%1)+1)%1;if(u<sf)return[mix(st,-st,u/sf),0,0];const v=(u-sf)/(1-sf),e=.5-.5*Math.cos(Math.PI*v);return[mix(-st,st,e),(zo?4:10)*Math.pow(Math.sin(Math.PI*Math.pow(v,.85)),1.15),0]};
 const run=f=>{const a=f*TAU,sw=Math.cos(a-.25),bob=-Math.cos(2*TAU*(f-sf/2)),cph=a*2;return zo?{...g,hy:-1.6+bob*.9,lean:.5+Math.sin(a)*.07,tw:.15+sw*.2,fL:foot(f),fR:foot(f+.5),hR:[7+sw*2.5,-9+Math.sin(a)*.8,9],hL:[9-sw*2,-6,-7],hp:.1+Math.sin(a+1)*.08,cs:4+Math.sin(a*2)*1.6,cl:2+Math.sin(a*2+1),cph}
  :{...g,hy:-.2+bob*1.5,lean:.30+bob*.03,tw:.15+sw*.26,fL:foot(f),fR:foot(f+.5),hR:[-2+sw*7,-9+Math.abs(sw)*1.5,11],hL:[4-sw*7.5,-6+Math.max(0,-sw)*1.5,-8],w:[-.62,-.38,.45],hp:-.1,cs:10+Math.sin(a*2-.6)*2,cl:5.5+Math.sin(a*2+.6)*1.8,cph}};
 const A={};const D=(k,d,p,hz=[[9,30]],loop)=>{A[k]={d,p,T:times(d,hz,loop)}};
 D('idle',1,idle,[[9,16]],1);D('run',1,run,[[9,16]],1);
 const PH=.04;D('go',.066,t=>lerpP(idle(0),run(PH+t*1.0),.45+t*7),[[9,60]]);
 const br=zo?{...g,lean:.2,hy:-2.5,fL:[9,0],fR:[-5,0]}:{...g,lean:-.13,hy:-4.2,tw:.35,fL:[13,0],fR:[-6,0],hR:[5,-8,12],hL:[10,-4,-8],w:kn?[.4,.1,.6]:[.45,-.5,.6],cs:1,cl:6,hp:.12};
 D('stop',.2,track([[0,lerpP(run(.9),br,.6)],[.05,br],[.09,{...br,cs:-3.5,cl:2,lean:-.10}],[.2,idle(0)]]));
 const tr={...g,lean:.2,hy:-3.4,fL:[8,0],fR:[-8,1],hR:[4,-9,11],w:zo?g.w:[-.2,-.7,.6],cs:5,cl:4};D('turn',.1,track([[0,{...tr,yaw:.82}],[.05,{...tr,yaw:.42}],[.1,{...tr,yaw:.12}]]),[[9,30]]);A.turn.T=[0,.0333,.0667];
 // strikes
 const w1={...g,tw:.8,lean:-.08,hR:[-7,7,9],hL:[9,-3,-6],w:[-.72,.66,.2],hy:-1.5,fR:[-8,0],cs:-1},m={...g,tw:-.1,lean:.3,hR:[12,3,6],hL:[2,-7,-8],w:[.86,.45,.25],hy:-3,fL:[12,0],fR:[-9,0],cs:10,cl:7},e={...g,tw:-.55,lean:.38,hR:[9,-11,-1],hL:[-3,-7,-9],w:[.5,-.78,-.35],hy:-4,fL:[13,0],fR:[-10,0],cs:7,cl:4};
 const w2={...w1,tw:1.0,lean:-.16,hR:[-9,8,8],w:[-.86,.42,.2],hy:-2.2},e2={...e,tw:-.62,lean:.43,hR:[9,-12,0],w:[.42,-.88,-.2],hy:-5,cs:10,cl:7},e3={...e,lean:.36,cs:-2,cl:1,hy:-3.8};
 const u0={...e,tw:-.66,lean:.26,hR:[5,-11,-2],w:[.0,-.85,-.5]},u1={...e,tw:-.85,lean:.2,hR:[2,-10,-3],w:[-.55,-.6,-.55],cs:1,cl:1},u2={...g,tw:.1,lean:.2,hR:[13,-3,7],hL:[0,-7,-9],w:[.93,.02,.36],hy:-3,fL:[5,0],fR:[8,0],cs:-4,cl:6},u3={...g,tw:.7,lean:-.05,hR:[3,8,11],hL:[4,-7,-8],w:[-.35,.9,.25],hy:-1,fL:[-6,0],fR:[10,0],cs:5,cl:6},u4={...u3,tw:.95,lean:-.13,hR:[-3,9,11],w:[-.78,.6,.2],hy:-.4,cs:8,cl:4},u5={...u3,tw:.6,hR:[4,5,11],w:[-.25,.85,.4],cs:0,cl:1};
 // seen from the front or from behind, a blow must travel across the body, or the body hides the blade
 if(vt){const S1=(o,hR,w)=>{o.hR=hR;o.w=nrm(w)};S1(w1,[-3,6,12],[-.55,.55,.85]);S1(w2,[-5,7,12],[-.75,.35,.8]);S1(m,[12,1,7],[.85,.0,.62]);S1(e,[9,-5,-6],[.45,-.30,-.9]);S1(e2,[6,-7,-8],[.1,-.38,-.95]);S1(e3,[6,-8,-7],[.1,-.5,-.9]);S1(u0,[5,-7,-7],[.1,-.45,-.9]);S1(u1,[2,-6,-8],[-.35,-.25,-.95]);S1(u2,[13,-2,4],[.9,.1,-.25]);S1(u3,[8,5,12],[.45,.45,.85]);S1(u4,[2,7,13],[-.1,.6,.85]);S1(u5,[4,3,12],[.0,.45,.85]);m.tw=.1;e.tw=-.35;e2.tw=-.45;e3.tw=-.35;u0.tw=-.4;u1.tw=-.55;u4.tw=.6;u3.tw=.5}
 if(zo){const w0={...w1,lean:.02,hy:-3},hz=[[.35,20],[.56,60],[9,18]];D('atk1',1,track([[0,lerpP(g,w0,.12)],[.26,w0],[.37,{...w2,lean:-.12,hy:-1}],[.395,w2],[.42,m],[.455,e],[.51,e2],[.68,e2],[1,g]]),hz);D('atk2',1,track([[0,lerpP(g,u1,.12)],[.26,u1],[.37,{...u1,tw:-1.05,hy:-5}],[.395,u1],[.42,u2],[.455,u3],[.51,u4],[.66,u4],[1,g]]),hz)}
 else{const hz=[[.16,60],[9,30]];D('atk1',.42,track([[0,lerpP(g,w1,.65)],[.028,w1],[.05,w2],[.075,m],[.105,e],[.15,e2],[.21,e2],[.29,e3],[.42,g]]),hz);D('atk2',.42,track([[0,u0],[.028,u1],[.05,{...u1,tw:-1}],[.075,u2],[.105,u3],[.15,u4],[.21,u4],[.29,u5],[.42,g]]),hz)}
 if(n==='hero'){const x1={...g,tw:.55,lean:-.22,hp:-.12,hR:[-5,12,6],hL:[10,-1,-7],w:[-.8,.6,.12],hy:3.5,fL:[7,7],fR:[-7,5],cs:3,cl:-1},x2={...x1,lean:-.3,tw:.75,hR:[-7,13,6],w:[-.92,.35,.12],hy:4.5,fL:[9,8],fR:[-8,7],cs:2},x3={...g,tw:-.15,lean:.46,hR:[14,2,4],hL:[0,-6,-10],w:[.94,.12,.12],hy:-4,fL:[14,0],fR:[-10,0],cs:12,cl:14},x4={...x3,tw:-.4,lean:.66,hp:.1,hR:[12,-9,1],hL:[-4,-5,-10],w:[.78,-.62,-.05],hy:-8,cs:14,cl:11},x5={...x4,lean:.6,hy:-7,cs:0,cl:1,w:[.74,-.66,0]};if(vt){x1.hR=[-3,13,9];x1.w=nrm([-.6,.75,.35]);x2.hR=[-5,14,9];x2.w=nrm([-.8,.55,.35]);x3.hR=[14,1,8];x3.w=nrm([.8,.15,.5]);x4.hR=[11,-7,8];x4.w=nrm([.45,-.62,.62]);x5.hR=[11,-7,8];x5.w=nrm([.42,-.66,.6]);x4.lean=.5;x5.lean=.46}
  D('atk3',.6,track([[0,lerpP(g,x1,.45)],[.06,x1],[.11,x2],[.125,x2],[.15,x3],[.185,x4],[.24,{...x4,hy:-8.6}],[.4,x5],[.6,g]]),[[.05,40],[.21,60],[9,30]])}
 const hu={...g,lean:-.34,tw:-.25,hp:-.3,hR:[1,-3,13],hL:[3,-2,-12],w:[.3,.8,.5],fL:[8,1],fR:[-7,0],hy:-1.8,cs:-5},hv={...g,lean:-.12,tw:.75,hp:.25,hR:[-3,-8,12],hL:[11,1,-6],w:[-.3,-.85,.4],fL:[5,0],fR:[-10,0],hy:-4.5,cs:7,cl:3};const hz2=[[.05,60],[9,30]];
 D('hurt',.3,track([[0,lerpP(g,hu,.75)],[.03,{...hu,lean:-.42,hp:-.4}],[.1,hu],[.3,g]]),hz2);if(zo)D('hurtb',.3,track([[0,lerpP(g,hv,.75)],[.03,{...hv,tw:.95,hy:-5.4}],[.1,hv],[.3,g]]),hz2);
 const N0=[1,-6,-14,-21],kq={...g,hy:-11,lean:.5,hp:.5,fL:[7,0],fR:[-12,0],hR:[8,-14,9],w:[.8,-.45,.4],cs:2},d1={...kq,rot:-.5,ry:N0[1],hy:-12,hx:2,w:[.75,.62,.2]},d2={...kq,rot:-1.05,ry:N0[2],hy:-12,hx:4,hR:[12,-2,10],hL:[10,2,-9],w:[.25,.95,.2]},d3={...kq,rot:-1.4,ry:N0[3],hy:-12,hx:6,lean:.2,hp:.1,hR:[12,2,10],hL:[10,4,-9],w:[-.1,.97,.25],fL:[-1,1],fR:[-13,2]};
 D('die',.96,track([[0,{...hu,lean:-.42}],[.1,hu],[.27,kq],[.40,{...kq,hy:-11.6,hp:.62}],[.56,d1],[.66,d2],[.74,d3],[.80,{...d3,ry:N0[3]+1.6,rot:-1.36}],[.88,d3],[.96,d3]]),[[9,25]]);
 if(!zo){const en={...g,lean:.7,hy:-8,fL:[8,0],fR:[-9,0],hR:[12,-8,6],hL:[12,-8,-6],w:[-.6,.5,.3],cs:9,cl:9},ex={...g,lean:.42,hy:-7,fL:[9,0],fR:[-8,0],hR:[3,-9,11],w:[-.5,-.3,.5],cs:7,cl:6},tk={...g,lean:.95,hp:.7,hy:-3,fL:[8,13],fR:[3,12],hR:[13,-9,6],hL:[12,-9,-6],w:[-.7,.55,.3],cs:3,cl:3};
  const ho={hR:[9,-7,8],hL:[9,-6,-8]},R0={...en,lean:.62,curl:.12,hy:-7,hp:.1,fL:[9,0],fR:[-11,1],hR:[12,-7,8],hL:[13,-7,-7],cs:9,cl:7},R1={...en,lean:.86,curl:.42,nk:.35,hy:-10,hp:.25,fL:[4,1],fR:[-13,5],hR:[13,-4,8],hL:[14,-4,-7],cs:6,cl:7,wrap:.35},R2={...g,...ho,lean:.62,curl:1.12,nk:.95,hp:.45,hy:-5,fL:[6,11],fR:[-2,12],cs:3,cl:3,wrap:.9},R3={...g,...ho,lean:.45,curl:1.16,nk:.95,hp:.45,hy:-4,fL:[8,12],fR:[5,11],cs:2,cl:0,wrap:1},R4={...R3,curl:.95,nk:.62,fL:[9,10],fR:[4,10]},R5={...g,lean:.62,curl:.55,nk:.2,hp:.1,hy:-10,fL:[8,1],fR:[-3,2],hR:[6,-9,9],hL:[10,-7,-8],cs:5,cl:5,wrap:.35},R6={...ex,lean:.55,curl:.2,hy:-9,fL:[9,0],fR:[-7,0],cs:7,cl:6};
  const tr0=track([[0,{...R0,gnd:0,rot:0}],[.05,{...R1,gnd:.55,rot:-.42,up:1.5}],[.10,{...R2,gnd:1,rot:-1.35,up:1}],[.16,{...R3,gnd:1,rot:-2.8}],[.24,{...R3,gnd:1,rot:-4.3}],[.305,{...R4,gnd:1,rot:-5.3}],[.37,{...R5,gnd:.9,rot:-6.05}],[.42,{...R6,gnd:.4,rot:-TAU}],[.46,{...R6,gnd:0,rot:-TAU,hy:-8,lean:.5,curl:.12}]]);
  const SW=pchipV([[0,[-.72,.45,.4]],[.08,[-.9,.3,.42]],[.2,[-.93,.1,.5]],[.34,[-.92,.05,.45]],[.46,[-.62,-.3,.5]]]);
  const rl=t=>{const p=tr0(t);p.w=nrm(rotZ(SW(t),-p.rot));return p};D('roll',.46,rl,[[9,60]]);
  const re=rl(.46);re.rot=0;re.gnd=0;re.wrap=0;D('rgo',.1,t=>lerpP(re,run(.106-(.1-t)*2.2),ks(0,.1,t)),[[9,60]]);D('rst',.26,track([[0,re],[.07,{...br,cs:2,cl:5,hy:-5.5}],[.12,{...br,cs:-2.5,cl:2,hy:-3,lean:-.03}],[.26,idle(0)]]),[[9,30]])}
 if(n==='hero'){const f1={...g,flask:1,hR:[9,1,7]};D('drink',.72,track([[0,{...f1,hR:[9,-3,8]}],[.14,{...f1,hR:[10,9,3],hp:-.15}],[.24,{...f1,hR:[9,11,2],hp:-.42,lean:-.12}],[.36,{...f1,hR:[9,11.6,2],hp:-.48,lean:-.16}],[.5,{...f1,hR:[9,11,2],hp:-.42,lean:-.12}],[.72,f1]]),[[9,22]]);
  // Sprint 1: 1H sword+shield block, block_hit, parry, open (modular p.sd / grip hooks ready for 2H stances)
  const hEx={sd:[.64,.10,-.76],sdOff:[2.2,0,0],eR:[-.55,-.7,.55],eL:[-.55,-.7,-.55]};
  const gH={...g,...hEx};
  const gb={...gH,hy:-4.2,lean:.14,tw:.36,hp:.04,fL:[10,0,-1],fR:[-9,0,1],hL:[13.5,-1.5,-1.5],sd:[.96,.08,.18],sdOff:[2.5,.5,0],eL:[-.35,-.5,-.8],hR:[-1,-8,11],w:[.55,-.35,.72],eR:[-.75,-.5,.65],cs:3,cl:2};
  D('block',.22,track2([[0,{...lerpP(gH,gb,.35),sd:[.80,.10,-.52]}],[.09,{...gb,hy:-4.8,hL:[14,-1,-1.5]}],[.22,gb]],hEx),[[9,24]]);
  const bh={...gb,hx:-4.2,hy:-7.2,lean:-.20,tw:.50,hp:-.18,fL:[12,0,-1],fR:[-10,0,1],hL:[9.0,-.5,-2.5],sd:[.88,.32,.14],sdOff:[2.2,.5,0],hR:[-4.5,-9,12],w:[.32,-.58,.75],cs:-8,cl:6};
  D('block_hit',.26,track2([[0,{...lerpP(gb,bh,.65),sd:[.92,.20,.15]}],[.05,bh],[.12,{...bh,hx:-1.8,hy:-5.8,lean:-.06,cs:-3,cl:3}],[.26,gb]],hEx),[[.08,40],[9,22]]);
  const p0={...gb,tw:.54,lean:.20,hy:-4.8,hL:[11,-3,2.5],sd:[.75,-.10,.65],sdOff:[2.4,0,0],hR:[0,-7,11],w:[.45,-.30,.84],cs:2};
  const p1={...gH,tw:-.28,lean:.22,hy:-2.8,hp:-.04,fL:[13,0,-1],fR:[-10,0,1],hL:[14.5,5.5,-9.5],sd:[.52,.35,-.78],sdOff:[2.6,.5,0],eL:[.2,-.3,-.9],hR:[-4,1,12],w:[-.28,.80,.52],eR:[-.7,-.3,.75],cs:10,cl:7};
  const p2={...p1,tw:-.36,lean:.18,hy:-3.2,hL:[13.5,6.2,-10.5],sd:[.42,.42,-.80],hR:[-5,2.5,12],w:[-.38,.78,.48],cs:8,cl:5};
  D('parry',.42,track2([[0,{...lerpP(gH,p0,.55),sd:[.78,0,.45]}],[.045,p0],[.11,p1],[.17,p2],[.25,{...p2,cs:2,cl:2}],[.42,gH]],hEx),[[.05,30],[.20,40],[9,22]]);
  const o1={...gH,lean:-.32,tw:-.34,hp:-.28,hy:-3.2,fL:[9,1,-1],fR:[-8,0,1],hL:[3,9,-13],sd:[.35,.55,-.75],sdOff:[2.4,0,0],eL:[-.3,.3,-.9],hR:[-3,-8,14],w:[.15,-.75,.64],eR:[-.7,-.4,.7],cs:-8,cl:4};
  const o2={...gH,lean:.42,curl:.28,tw:.08,hp:.34,hy:-7.6,fL:[8,0,-1],fR:[-9,0,1],hL:[9,-11,-9.5],sd:[.68,-.28,-.68],sdOff:[2.0,0,0],eL:[-.5,-.6,-.65],hR:[8,-11,9],w:[.42,-.86,.28],cs:2,cl:1};
  D('open',.85,track2([[0,{...o1,lean:-.16,hy:-2.2}],[.07,o1],[.18,{...o1,lean:-.24,hy:-4}],[.34,o2],[.58,{...o2,hy:-8.2,hp:.38}],[.70,o2],[.85,gH]],hEx),[[.12,30],[9,14]]);
  // Cutscene P0: armored Hero sky_vow
  const sv0={...gH,hy:-4.8,lean:.20,curl:.12,hp:.12,fL:[9,0,-1],fR:[-8,0,1],hR:[7,-9,9],hL:[8,-6,-7],w:[.75,-.55,.35],sd:[.72,.08,-.68],cs:2};
  const sv1={...gH,hy:1.2,lean:-.18,curl:-.12,nk:-.16,hp:-.34,tw:.08,fL:[11,0,-1],fR:[-10,0,1],hR:[7,16,6.5],w:[.22,.96,.12],eR:[.35,-.1,.85],hL:[10,12.5,-6.5],sd:[.55,.68,-.48],sdOff:[2.2,.5,0],eL:[.35,-.1,-.85],cs:11,cl:8};
  const sv2={...sv1,hy:.5,cs:8.5,cl:6};
  D('sky_vow',.65,track2([[0,gH],[.14,sv0],[.36,sv1],[.50,{...sv1,hy:.9,cs:10,cl:7}],[.65,sv2]],hEx),[[9,20]])}
 // Cutscenes P0: one-knee kneel (hero, kael) and grounded slump (hero, kael, hollow)
 const cEx={knR:0,knL:0,slump:0,kR:[1,0,.12],kL:[1,0,-.12],eR:[-.55,-.7,.55],eL:[-.55,-.7,-.55],...(n==='hero'?{sd:[.64,.10,-.76],sdOff:[2.2,0,0]}:{})};
 if(n==='hero'||n==='kael'){
  const km={...g,hy:-5.8,lean:.14,curl:.08,hp:.10,knR:.55,fL:[9,0,-1],fR:[-4,0,1],kL:[1,.25,-.15],hR:n==='hero'?[11,-7,7]:[10,-8,7],hL:n==='hero'?[8.5,-7,-7.5]:[7,-9,-7],w:n==='hero'?[.34,-.92,.18]:[.55,-.78,.22],...(n==='hero'?{sd:[.74,.10,-.66]}:{}),cs:2};
  const knP={...g,hy:n==='hero'?-10.8:-9.5,lean:.16,curl:.10,nk:.04,hp:.14,tw:.10,knR:1,fL:[11.5,0,-1],fR:[-8,0,1],kL:[1,.35,-.15],hR:n==='hero'?[12.5,-5,6]:[11,-9,5],eR:[-.4,.2,.85],hL:n==='hero'?[9,-9,-7.5]:[5,-11,-7],eL:[-.45,-.3,-.75],w:n==='hero'?[.12,-.98,.10]:[.42,-.88,.15],...(n==='hero'?{sd:[.78,.12,-.62],sdOff:[2.0,0,0]}:{}),cs:1.5,cl:1};
  D('kneel',.45,track2([[0,g],[.20,km],[.36,{...knP,hy:(knP.hy)-.6,hp:.16}],[.45,knP]],cEx),[[9,20]])}
 {const sm={...g,hy:-8.5,lean:.14,curl:.20,nk:.10,hp:.14,slump:.45,fL:[12,0,-1],fR:[4,0,2],kR:[.5,.7,.3],kL:[.5,.6,-.25],hL:[5,-11,-8.5],eL:[-.55,0,-.7],hR:[10,-10,8],w:[.86,-.42,.25],...(n==='hero'?{sd:[.68,.18,-.70]}:{}),cs:2};
  const sl={...g,hy:-17.2,lean:.10,curl:.34,nk:.20,hp:.20,tw:.12,slump:1,fR:[14.5,-1,3.5],kR:[.25,.92,.4],fL:[18.5,-1.5,-2.5],kL:[.2,.85,-.35],hL:[2,-16,-9.5],eL:[-.65,.25,-.7],hR:[11,-11,7.5],eR:[-.35,.25,.75],w:[.94,-.26,.22],...(n==='hero'?{sd:[.70,.25,-.66],sdOff:[2.0,0,0]}:{}),cs:1,cl:0};
  D('slump',.55,track2([[0,g],[.22,sm],[.44,{...sl,hy:-17.8,hp:.23}],[.55,sl]],cEx),[[9,18]])}
 return A}
// ---------- the other opponents
const wtrack=K=>{const T=K.map(k=>k[0]),P=K.map(k=>({...WB,yaw:0,...k[1]}));return t=>{const o={};for(const k in P[0])o[k]=Array.isArray(P[0][k])?P[0][k].map((_,i)=>pchip(T,P.map(p=>p[k][i]),t)):pchip(T,P.map(p=>p[k]),t);return o}};
const track2=(K,ex)=>{const T=K.map(k=>k[0]),P=K.map(k=>({...ex,...k[1]})),t0=track(K.map((k,i)=>[k[0],P[i]]));return t=>{const o=t0(t);for(const k of Object.keys(ex))if(Array.isArray(ex[k]))o[k]=ex[k].map((_,i)=>pchip(T,P.map(p=>p[k][i]),t));return o}};
function mob(n){const A={},D=(k,d,p,hz=[[9,30]],loop)=>{A[k]={d,p,T:times(d,hz,loop)}};
 if(n==='arrow'){D('idle',1,t=>({}),[[9,1]],1);return A}
 if(n==='wolf'){const g={by:-.6,nk:-.2,hd:-.02,FR:[2,0],FL:[-2,0],BR:[-1,0],BL:[3,0]};const idle=t=>{const a=t*TAU,s=Math.sin(a);return{...g,by:-.6+s*.5,nk:-.2+Math.sin(a-.6)*.05,hd:-.02+Math.sin(a-.9)*.05,cph:a,tl:.4}};
  const st=12,sf=.30,ft=u=>{u=((u%1)+1)%1;if(u<sf)return[mix(st,-st,u/sf),0];const v=(u-sf)/(1-sf),e=.5-.5*Math.cos(Math.PI*v);return[mix(-st,st,e),9*Math.pow(Math.sin(Math.PI*v),1.1)]};
  const run=f=>{const a=f*TAU;return{by:-1.5+Math.sin(a+.6)*2.6,pit:Math.sin(a-.7)*.13,nk:-.34-Math.sin(a-.7)*.12,hd:.12,FR:ft(f),FL:ft(f-.12),BR:ft(f-.5),BL:ft(f-.62),tl:3.4+Math.sin(a)*.6,cph:a}};
  D('idle',1,idle,[[9,14]],1);D('run',1,run,[[9,18]],1);D('go',.08,t=>lerpP({...WB,...idle(0)},{...WB,...run(t)},.4+t*7),[[9,40]]);D('stop',.2,wtrack([[0,{...run(.95)}],[.07,{...g,pit:-.10,by:-5,FR:[7,0],FL:[4,0],BR:[4,0],BL:[8,0],tl:1.5}],[.2,idle(0)]]));D('turn',.1,wtrack([[0,{...g,yaw:.8,by:-5}],[.05,{...g,yaw:.42,by:-5}],[.1,{...g,yaw:.1}]]));A.turn.T=[0,.0333,.0667];
  const c={bx:-7,by:-10,pit:.06,nk:-.72,hd:.42,FR:[8,0],FL:[5,0],BR:[-1,0],BL:[4,0],jaw:.35,tl:1},l1={bx:7,by:2,pit:.34,nk:-.36,hd:-.1,jaw:.95,FR:[13,17],FL:[10,14],BR:[-9,1],BL:[-6,2],tl:2.6},l2={bx:9,by:3,pit:.05,nk:-.5,hd:-.05,jaw:.75,FR:[15,10],FL:[12,8],BR:[-11,9],BL:[-9,8],tl:3},l3={bx:4,by:-7,pit:-.16,nk:-.3,hd:.2,jaw:.05,FR:[8,0],FL:[4,0],BR:[2,3],BL:[5,1],tl:2};
  D('atk1',.95,wtrack([[0,{...g}],[.2,c],[.36,{...c,bx:-9,by:-11.5,jaw:.55}],[.42,l1],[.48,l2],[.53,{...l2,jaw:.02,pit:-.06}],[.62,l3],[.72,l3],[.95,{...g}]]),[[.36,20],[.62,60],[9,18]]);
  const hu={bx:-6,by:-4,pit:.16,nk:.25,hd:.5,jaw:.7,FR:[9,3],FL:[6,1],BR:[1,0],BL:[5,0],tl:.2};D('hurt',.32,wtrack([[0,{...hu,bx:-3}],[.04,{...hu,nk:.36}],[.12,hu],[.32,{...g}]]),[[.05,60],[9,28]]);
  D('die',.8,wtrack([[0,hu],[.12,{...hu,by:-6}],[.3,{...hu,by:-7,side:.5,sy:1.5,nk:.1}],[.46,{...hu,by:-7,side:1.15,sy:4.5,nk:-.2,hd:.1,tl:.5}],[.55,{...hu,by:-7,side:1.42,sy:6,nk:-.42,hd:-.05,jaw:.4}],[.63,{...hu,by:-7,side:1.36,sy:7.4,nk:-.4,hd:0,jaw:.35}],[.8,{...hu,by:-7,side:1.42,sy:6,nk:-.44,hd:-.02,jaw:.3}]]),[[9,25]]);return A}
 const arch=n==='archer',sen=n==='sentinel';const ex=arch?{bw:[-.15,1,.15],draw:0,ar:0}:sen?{sd:[1,0,.1]}:{};
 const g=arch?{hR:[7,-9,8],hL:[9,-7,-7],w:[1,0,0],lean:.16,hp:.05,...ex}:sen?{hR:[4,-5,12],hL:[13,-6,-3],w:[.55,.82,.12],lean:.1,hy:-1.5,fL:[8,0],fR:[-7,0],...ex}:{hR:[8,-6,10],hL:[9,-13,1],w:[-.42,.88,.22],lean:.2,hp:.1,hy:-1.5,fL:[8,0],fR:[-7,0]};
 const idle=t=>{const a=t*TAU,s=Math.sin(a);return{...g,hy:(g.hy||0)-.7+s*(n==='warden'?.9:.7),cs:1.4+Math.sin(a-1)*1.5,cph:a,hR:[g.hR[0],g.hR[1]+Math.sin(a-.5)*.7,g.hR[2]],hL:[g.hL[0],g.hL[1]+Math.sin(a-.7)*.6,g.hL[2]],hp:(g.hp||0)+Math.sin(a-.6)*.035,lean:g.lean+s*.02}};
 const st=arch?11:sen?9:10,sf=arch?.42:.55,lf=arch?6:sen?4:5.5,foot=u=>{u=((u%1)+1)%1;if(u<sf)return[mix(st,-st,u/sf),0,0];const v=(u-sf)/(1-sf),e=.5-.5*Math.cos(Math.PI*v);return[mix(-st,st,e),lf*Math.pow(Math.sin(Math.PI*v),1.1),0]};
 const run=f=>{const a=f*TAU,sw=Math.cos(a-.25),bob=-Math.cos(2*TAU*(f-sf/2));return{...g,hy:(g.hy||0)-.8+bob*1.1,lean:g.lean+(arch?.16:.08)+bob*.02,tw:.15+sw*(sen?.07:.17),fL:foot(f),fR:foot(f+.5),hR:[g.hR[0]+sw*(arch?3:1.2),g.hR[1]+Math.sin(a)*.6,g.hR[2]],hL:[g.hL[0]-sw*(arch?2:.8),g.hL[1],g.hL[2]],cs:(arch?6:4)+Math.sin(a*2)*1.4,cl:2+Math.sin(a*2+1),cph:a*2}};
 D('idle',1,idle,[[9,14]],1);D('run',1,run,[[9,16]],1);D('go',.1,t=>lerpP(idle(0),run(.02+t),.4+t*6),[[9,30]]);D('stop',.2,t=>lerpP(run(.95),idle(0),ks(0,.2,t)),[[9,25]]);D('turn',.1,track2([[0,{...g,yaw:.82,hy:-3}],[.05,{...g,yaw:.42,hy:-3}],[.1,{...g,yaw:.12}]],ex));A.turn.T=[0,.0333,.0667];
 const hu={...g,lean:-.32,tw:-.25,hp:-.3,hR:[1,-3,13],hL:[5,-4,-12],w:n==='warden'?[-.7,.6,.4]:[.3,.8,.5],fL:[8,1],fR:[-7,0],hy:-2,cs:-5};if(arch)hu.w=[1,0,0];if(sen)hu.sd=[.75,.35,-.5];
 const kq={...g,hy:-11,lean:.5,hp:.5,fL:[7,0],fR:[-12,0],hR:[8,-12,9],hL:[8,-12,-7],w:n==='warden'?[.3,.95,.1]:[.8,.2,.55],cs:2};
 if(arch){const d0={...g,tw:.12,lean:.02,hy:-2,fL:[9,0],fR:[-8,0],hL:[17,3,-4],hR:[12,2,-1],ar:1,draw:.05,bw:[-.05,1,.06]},d1={...d0,tw:.22,lean:-.04,hR:[-1,3.8,2.5],hL:[18.5,3.4,-5],draw:.95,hp:.02},d2={...d1,hR:[-6,4.4,6],draw:0,ar:0,tw:.32,cs:-2,bw:[.22,1,.05]};
  D('atk1',1.15,track2([[0,g],[.16,{...g,hR:[-3,9,6],hL:[13,-3,-6],ar:0}],[.28,d0],[.52,d1],[.655,{...d1,hR:[-1.8,3.8,2.6],draw:1}],[.668,d2],[.74,d2],[.86,{...d2,hR:[4,-4,9],bw:[.05,1,.1]}],[1.15,g]],ex),[[.64,20],[.76,40],[9,16]])}
 if(sen){const w1={...g,tw:.65,lean:-.08,hy:-3.5,hR:[-6,1,12],hL:[11,-5,-3],w:[.98,.06,.12],fL:[7,0],fR:[-9,0]},t1={...g,tw:-.45,lean:.42,hy:-5.5,hR:[15,0,4],hL:[5,-6,-8],w:[.99,-.08,-.02],fL:[15,0],fR:[-11,0],sd:[.8,0,-.55],cs:9,cl:6};
  D('atk1',1.25,track2([[0,g],[.26,w1],[.46,{...w1,hR:[-8,1.4,12],tw:.78,lean:-.12}],[.505,t1],[.56,{...t1,hR:[15.5,-.4,3.6],lean:.46}],[.78,{...t1,lean:.42}],[1.25,g]],ex),[[.44,20],[.6,60],[9,16]]);
  const b0={...g,lean:-.02,tw:-.4,hy:-5,hL:[8,-6,-2],hR:[2,-7,12],fL:[4,0],fR:[-9,0]},b1={...g,tw:.6,lean:.4,hy:-4,hL:[17,-3,0],hR:[-1,-6,13],fL:[14,0],fR:[-9,0],cs:9,cl:6};
  D('atk2',.95,track2([[0,g],[.22,b0],[.33,{...b0,lean:-.08}],[.38,b1],[.44,{...b1,lean:.46}],[.6,b1],[.95,g]],ex),[[.33,20],[.48,60],[9,16]]);
  // guard thrown open: the moment to strike
  const br={...hu,lean:-.24,hL:[-3,2,-14],sd:[.2,.5,-.85],hR:[2,-9,13],hy:-4,w:[.6,.75,.3]},b2={...g,lean:.46,hp:.35,hy:-7,hL:[6,-11,-9],sd:[.7,-.15,-.6],hR:[9,-10,9],w:[.35,.9,.15]};D('open',1.5,track2([[0,{...br,lean:-.1}],[.06,br],[.24,{...br,lean:-.16}],[.45,b2],[.8,{...b2,hy:-8,hp:.42}],[1.1,b2],[1.5,g]],ex),[[.08,50],[9,16]]);
  const bl={...g,lean:-.04,hL:[8.5,-4,-2],hy:-3.4,cs:4};D('block',.24,track2([[0,{...bl,hL:[7.5,-4,-2]}],[.05,bl],[.24,g]],ex),[[9,30]])}
 if(n==='warden'){const w0={...g,lean:-.2,tw:.35,hy:0,hR:[-2,13,7],hL:[1,12,2],w:[-.55,.82,.1],hp:-.05},w1={...w0,lean:-.32,hy:2.4,hR:[-5,14,6],hL:[-2,14,1],w:[-.88,.46,.08],hp:-.12},s1={...g,lean:.55,tw:-.1,hy:-6,hR:[13,-2,4],hL:[12,-4,0],w:[.95,.25,.04],fL:[13,0],fR:[-11,0],cs:12,cl:12},s2={...s1,lean:.78,hy:-9,hR:[13,-10,3],hL:[11,-11,-1],w:[.93,-.36,.02],hp:.15,cs:14,cl:10};
  D('atk1',2,track([[0,g],[.4,w0],[.62,{...w1,lean:-.27}],[.79,w1],[.825,s1],[.86,s2],[.93,{...s2,hy:-9.8}],[1.35,{...s2,cs:1,cl:1}],[2,g]]),[[.78,14],[.94,60],[9,12]]);
  const v0={...g,lean:.1,tw:1.05,hy:-4,hR:[-7,-1,12],hL:[4,-3,8],w:[-.75,.05,.65],fL:[7,0],fR:[-10,0]},v1={...v0,tw:1.25,lean:.04},v2={...g,lean:.3,tw:.1,hy:-5,hR:[14,-4,8],hL:[11,-6,2],w:[.8,-.08,.6],fL:[12,0],fR:[-10,0],cs:10,cl:9},v3={...v2,tw:-.75,lean:.32,hR:[9,-5,-3],hL:[4,-7,-8],w:[.35,-.05,-.93],cs:12,cl:8};
  D('atk2',1.65,track([[0,g],[.34,v0],[.66,v1],[.72,v2],[.78,v3],[.86,{...v3,tw:-.9}],[1.1,{...v3,tw:-.86,cs:2}],[1.65,g]]),[[.66,14],[.86,60],[9,12]]);D('hurt',.7,track([[0,lerpP(g,hu,.7)],[.05,hu],[.2,{...kq,hy:-8,w:[-.1,.98,.1]}],[.45,{...kq,hy:-8,w:[-.1,.98,.1]}],[.7,g]]),[[.05,40],[9,18]])}
 else{D('hurt',.3,track2([[0,lerpP(g,hu,.75)],[.03,{...hu,lean:-.4,hp:-.4}],[.1,hu],[.3,g]],ex),[[.05,60],[9,30]])}
 const N0=[1,-6,-14,-21].map(v=>v*(n==='warden'?1.72:n==='sentinel'?1.1:1)),W=n==='warden',d1={...kq,rot:-.5,ry:N0[1],hy:-12,hx:2},d2={...kq,rot:-1.05,ry:N0[2],hy:-12,hx:4,hR:[12,-2,10],hL:[10,2,-9],w:[1,.1,.2]},d3={...kq,rot:-1.4,ry:N0[3],hy:-12,hx:6,lean:.2,hp:.1,hR:[12,2,10],hL:[10,4,-9],w:[.95,.25,.2],fL:[-1,1],fR:[-13,2]},q=W?1.9:1;
 D('die',.96*q,track2([[0,{...hu,lean:-.42}],[.1*q,hu],[.27*q,kq],[.40*q,{...kq,hy:-11.6,hp:.62}],[.56*q,d1],[.66*q,d2],[.74*q,d3],[.80*q,{...d3,ry:N0[3]+1.6,rot:-1.36}],[.88*q,d3],[.96*q,d3]],ex),[[9,W?14:22]]);return A}
const allA=(n,v)=>{
 const A=['hero','kael','hollow'].includes(n)?anims(n,v>1):mob(n);
 if(n==='hero'||n==='kael')Object.assign(A,sparClips(n,A,track));
 return A;
};
const FR0=[250,176,118,114],FRW=[430,330,205,215],FRn=n=>n==='warden'?FRW:FR0;const[mode,arg]=process.argv.slice(2);
// four ways to look: 0 three-quarter front, 1 three-quarter back, 2 straight towards us, 3 straight away
const YW=[.6,-.75,1.36,-1.40],YS=[1,-1,-1,1];const shotP=(n,A,k,i,yi)=>{const a=A[k],ps=a.p(a.T[i]);return render(MK(n,ps,YW[yi]+YS[yi]*(ps.yaw||0)),...FRn(n))};
if(mode==='strip'){// a look at the in-betweens: strip hero:run,atk1
 const[n,l]=arg.split(':'),A=allA(n,process.argv[4]),big=n==='warden',cw=big?330:150,chh=big?270:124,per=big?6:8,fw=FRn(n)[0],x0=big?50:43,y0=big?0:14,fr=[];for(const k of l.split(','))A[k].T.forEach((t,i)=>fr.push([k,i]));const rows=Math.ceil(fr.length/per),O=new Uint8ClampedArray(cw*per*chh*rows*4);fr.forEach(([k,i],j)=>{const r=shotP(n,A,k,i,+process.argv[4]||0),X=(j%per)*cw,Y=(j/per|0)*chh;for(let y=0;y<chh;y++)for(let x=0;x<cw;x++){const s=((y+y0)*fw+x+x0)*4,d=((Y+y)*cw*per+X+x)*4;if(r.A[s+3])O.set(r.A.subarray(s,s+4),d)}});{const z=big?1:2;png(`/tmp/st_${n}_${l.replace(/,/g,'_')}${process.argv[4]||''}.png`,cw*per*z,chh*rows*z,upscale(cw*per,chh*rows,O,z,[88,112,84]))}}
else if(mode==='list-spar'){
 for(const n of ['hero','kael'])for(const k of Object.keys(allA(n)).filter(k=>k.startsWith('wood_')))
  for(const view of sparViews(k.slice(5)))console.log(n+':'+k+':'+view);
}
else if(mode==='list')console.log((arg?arg.split(','):['hero','kael','hollow','archer','sentinel','wolf','warden','arrow']).flatMap(n=>{const A=allA(n),old=['hero','kael','hollow'].includes(n);return Object.keys(A).filter(k=>!k.startsWith('wood_')).flatMap(k=>[0,1,2,3].filter(y=>!y||n!=='arrow'&&(k==='run'||k==='idle'||old&&/^(go|stop|turn)$/.test(k)||n!=='hollow'&&/^(rgo|rst)$/.test(k)||n==='hero'&&(k==='roll'||y===1&&/^(block|block_hit|parry|open)$/.test(k)||y>1&&/^atk/.test(k)))).map(y=>[A[k].T.length,`${n}:${k}:${y}`]))}).sort((a,b)=>b[0]-a[0]).map(v=>v[1]).join('\n'));
else if(mode==='portrait'){const outDir=arg||'../out';fs.mkdirSync(outDir,{recursive:true});
 const specs={
  face_osk:{n:'hollow',ps:{lean:.12,tw:.14,hp:.04,eyeMat:'eye',hR:[7,-12,9],hL:[8,-9,-6],w:[.7,-.6,.3],cs:1},yaw:.56,W:72,H:72,ox:29,oy:151,K:2.5,Zm:2.38},
  face_warden:{n:'warden',ps:{lean:.08,tw:.14,hp:.04,hR:[10,-14,10],hL:[9,-13,1],w:[.85,-.5,.2],cs:1},yaw:.50,W:72,H:72,ox:34,oy:119,K:2.5,Zm:.96},
  face_hero:{n:'hero',ps:{lean:.06,tw:.15,hp:0,hR:[9,-9,10],hL:[8,-6,-8],w:[.85,-.42,.3],cs:1},yaw:.60,W:72,H:72,ox:34,oy:132,K:2.5,Zm:2.0},
  face_kael:{n:'kael',ps:{lean:.12,tw:.15,hp:0,hR:[9,-7,9],hL:[9,-5,-7],w:[.8,.35,.35],cs:1},yaw:.60,W:72,H:72,ox:34,oy:130,K:2.5,Zm:2.0}};
 const keys=(process.argv[4]?process.argv[4].split(','):['face_osk','face_warden']);
 for(const k of keys){const s=specs[k];if(!s)continue;const r=render(MK(s.n,s.ps,s.yaw),s.W,s.H,s.ox,s.oy,s.K,s.Zm);png(`${outDir}/${k}.png`,s.W,s.H,r.A);console.log('portrait',k,`${outDir}/${k}.png`)}}
else if(mode==='bake'){for(const job of process.argv.slice(3)){const[n,k,y]=job.split(':'),A=allA(n,y),[w,h,ox,oy]=FRn(n),fr=[];A[k].T.forEach((t,i)=>{const r=shotP(n,A,k,i,+y);let x0=w,y0=h,x1=0,y1=0;for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(r.A[(y*w+x)*4+3]){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}const W=x1-x0+1,H=y1-y0+1;const cut=B=>{const o=new Uint8ClampedArray(W*H*4);for(let y=0;y<H;y++)o.set(B.subarray(((y+y0)*w+x0)*4,((y+y0)*w+x0+W)*4),y*W*4);return o};if(!x0||!y0||x1===w-1||y1===h-1)console.log('CLIP',job,i);fr.push({n,k:k+y,i,t,d:A[k].d,w:W,h:H,ox:ox-x0,oy:oy-y0,A:Buffer.from(cut(r.A)).toString('base64'),N:Buffer.from(cut(r.NM)).toString('base64')})});fs.mkdirSync('../out/spr',{recursive:true});fs.writeFileSync(`../out/spr/${n}_${k}_${y}.json`,JSON.stringify(fr))}}

export { Body, MAT, R, V, add, sub, mul, nrm, cross, mix, mixv, ik, hash, rotY, rotZ };

// the chapter pack (chapter1.mjs) reuses the timelines
export { anims, mob, track, lerpP, png, buildWolf };
