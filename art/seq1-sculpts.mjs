// Sculpt definitions adapted from the Varnholde cast workbench.
import { Body, MAT, R, V, add, sub, mul, nrm, cross, mix, mixv, ik, hash, rotY, rotZ } from './sprites.mjs';

export const materials = {
 ...MAT,
 crimson:{r:R(0x24091b,0x420e24,0x6b1528,0x96202c,0xb83232,0xd95642,0xf28760)},
 teal:{r:R(0x10202b,0x1a3640,0x275258,0x3a7371,0x58978b,0x82baa2,0xb8dcc0)},
 linen:{r:R(0x2d2433,0x4d404d,0x736368,0x9b8a84,0xc2b2a0,0xe0d4bc,0xf7f0dc)},
 ochre:{r:R(0x2b191d,0x4c2d23,0x73492a,0x9c6c34,0xc29345,0xe0ba65,0xf5df96)},
 plum:{r:R(0x211128,0x3a1d42,0x592e5e,0x7b4578,0xa06493,0xc48bb0,0xe4b9cf)},
 slate:{r:R(0x181b28,0x282f42,0x3d485e,0x58667d,0x78889c,0x9eaeba,0xcad5dc)},
 skin_tan:{r:R(0x3a1924,0x612d2f,0x8e4b3c,0xb87052,0xd8966e,0xedb990,0xfadac0)},
 hair_dark:{r:R(0x0d0b16,0x191626,0x292438,0x3d364d,0x574f66,0x787085,0xa09aa8)},
 hair_brown:{r:R(0x20111b,0x3a1f24,0x59322c,0x7a4a37,0x9c6848,0xbd8c64,0xdcb58a)},
 hair_grey:{r:R(0x252736,0x404456,0x61677a,0x868d9e,0xadb4c0,0xd2d7de,0xf2f4f5)},
 bark:{r:R(0x1a1219,0x2d2023,0x44322d,0x5e493b,0x7c644e,0x9c8468,0xbda788),p:'worn'},
 basalt:{r:R(0x12131c,0x1f212d,0x313442,0x484c5c,0x656a7a,0x888d9c,0xb2b6c2),p:'worn'},
 eyeb:{r:R(0x192338,0x26344a,0x33465a,0x405a6b,0x506878,0x657d8a,0x83979c)},
};
export const BASE={hx:0,hy:0,lean:.06,tw:.14,hp:0,fL:[5,0],fR:[-5,0],hR:[8,-10,9],hL:[7,-10,-9],w:[.85,-.35,.3],cs:0,cl:0,curl:0,nk:0,kneel:0};

// Enhanced articulated humanoid builder supporting civilian unarmored & cutscene poses (kneel / sky_vow)
export function buildHuman(C,ps,yaw){
 const p={...BASE,...ps},b=new Body(yaw),s=C.s||1,q=C.bulk||1,M=C.m,sw=C.shW||8.2;
 const hipY=(23+p.hy)*s;
 const hip=V(p.hx,hipY,0);
 const X=rotY(rotZ([1,0,0],-p.lean),p.tw),Y=rotZ([0,1,0],-p.lean),Z=rotY([0,0,1],p.tw),F=[X,Y,Z];
 const at=(o,x,y,z)=>add(o,add(add(mul(X,x*s),mul(Y,y*s)),mul(Z,z*s)));
 const ca=p.lean+p.curl,X2=rotY(rotZ([1,0,0],-ca),p.tw),Y2=rotZ([0,1,0],-ca),F2=[X2,Y2,Z];
 const atc=(o,x,y,z)=>add(o,add(add(mul(X2,x*s),mul(Y2,y*s)),mul(Z,z*s)));
 const ch=atc(at(hip,0,7,0),0,7,0),nY=rotZ(Y2,-p.nk),nX=rotZ(X2,-p.nk),NL=C.neck||16.4;
 const hd=add(atc(ch,0,8,0),add(mul(nX,1.1*s),mul(nY,(NL-8)*s)));

 // Legs (supports standing AND kneeling cutscene pose!)
 for(const[sd,f]of[[1,p.fR],[-1,p.fL]]){
  const h=add(hip,V(0,0,sd*4.2*s*q));
  const ft=V(p.hx*.4+f[0]*s,(4+f[1])*s,sd*(4.8+(f[2]||0))*s*q);
  let [kn,an]=ik(h,ft,10*s,9.8*s,[1,0,.12*sd]); // short enough to stand upright
  const fold=sd===-1?p.kneel:0;
  if(fold){
   kn=mixv(kn,[h[0]-3*s,3*s,h[2]],fold);
   an=mixv(an,[h[0]-14*s,3.8*s,h[2]],fold);
  }
  const g='leg'+sd;
  b.cone(g,M.leg,h,kn,4.3*s*q,3.2*s*q);
  b.cone(g,M.boot,kn,an,3.3*s*q,2.5*s*q);
  b.cone(g+'f',M.boot,add(an,V(-.6*s,-1.5*s,0)),add(an,V((4.2-7*fold)*s,-2.0*s,sd*.6*s)),2.5*s*q,2.0*s*q);
  if(M.knee)b.ell(g+'k',M.knee,add(kn,V(1.1*s,0,0)),[2.7*s*q,3.2*s*q,3*s*q],[[1,0,0],[0,1,0],[0,0,1]]);
  if(M.trim&&!C.civil)b.cone(g+'c',M.trim,mixv(kn,an,.28),mixv(kn,an,.36),3.7*s*q,3.6*s*q);
 }

 // Torso
 b.ell('tor',M.chest,atc(ch,.4,-.5,0),[6.6*s*q,8.4*s,7.8*s*q],F2,{tx:C.chestTx&&(l=>C.chestTx(l.map(v=>v/s)))});
 b.ell('tor',M.waist||M.chest,at(hip,0,4.5,0),[5.4*s*q,6*s,6*s*q],F);
 if(M.belt)b.ell('belt',M.belt,at(hip,0,2.6,0),[6.3*s*q,1.6*s,6.9*s*q],F,{tx:l=>Math.abs(l[2])<1.5*s&&l[0]>0&&M.buckle?{m:M.buckle,v:.12}:null});

 // Skirt / Tunic hem / Dress
 if(C.skirt){
  const sk=C.skirt;
  for(let i=0;i<10;i++){
   const a=(i/10)*Math.PI*2+.15,cx=Math.cos(a),cz=Math.sin(a);
   const l=sk*(.9+.2*hash(i,3));
   const top=at(hip,cx*4.5*q,2,cz*5.2*q);
   const bot=p.kneel>.5
    ? add(at(hip,cx*6.8*q,-2,cz*7.0*q),V(cx*2*s,-Math.min(l,10.5)*s,0))
    : add(at(hip,cx*(C.dress?8.5:6.8)*q,0,cz*(C.dress?8.8:7.2)*q),V(0,-l*s,0));
   bot[1]=Math.max(bot[1],(2+Math.max(0,cx)*2)*s);
   b.cone('sk',M.skirt,top,bot,2.5*s,C.dress?2.1*s:1.5*s,{k:1.6*s,tx:l0=>l0[0]>.86&&M.skT?{m:M.skT}:null});
  }
 }
 if(C.apron){
  b.box('ap',M.apron,at(hip,7.8*q,-2.5,0),[1.0*s,9.5*s,5.4*s*q],F,.6*s);
 }
 if(C.scarf){
  b.ell('scf',M.scarf,atc(ch,0,7.2,0),[5.2*s*q,2.3*s,5.8*s*q],F2,{k:1.8*s});
  b.cone('scf2',M.scarf,atc(ch,-3.5,6.4,2.8*q),atc(ch,-6.5-p.cs*.4,-4,4.2*q),1.9*s,1.1*s,{k:1.4*s});
 }

 // Arms
 const hands=[];
 for(const[sd,ho]of[[1,p.hR],[-1,p.hL]]){
  const sh=atc(ch,0,4.2,sd*sw*q);
  const[el,ha]=ik(sh,atc(ch,...ho),9.0*s,8.8*s,sd===1?(p.eR||[-.55,-.7,.55]):(p.eL||[-.55,-.7,-.55]));
  hands.push(ha);
  const g='arm'+sd;
  b.cone(g,M.arm,sh,el,2.9*s*q,2.5*s*q);
  b.cone(g+'v',M.forearm||M.glove,mixv(el,ha,.08),mixv(el,ha,.85),2.7*s*q,2.2*s*q);
  if(M.trim&&!C.civil)b.cone(g+'q',M.trim,mixv(el,ha,.14),mixv(el,ha,.22),3.3*s*q,3.3*s*q);
  b.ell(g+'h',M.hand||M.glove,ha,[2.4*s*q,2.4*s*q,2.4*s*q],F2);
  if(M.pad){
   b.ell('pad'+sd,M.pad,atc(sh,0,1.4,sd*.8),[4.6*s*q,3.7*s*q,4.4*s*q],F2,{tx:l=>l[1]<-.6*s&&l[1]>-2*s&&M.trim?{m:M.trim}:null});
   if(!C.lightPad)b.ell('pad2'+sd,M.pad,atc(sh,0,-1.7,sd*1.8),[3.8*s*q,2.8*s*q,3.5*s*q],F2);
  }
 }

 // Cape / Shawl
 if(M.cape){
  const n=9,l0=C.capeL||28;
  for(let i=0;i<n;i++){
   const u=i/(n-1)*2-1,l=l0*(.86+.26*hash(i,7,C.seed||1));
   const A=atc(ch,-5-1*(1-u*u),4.6,u*7.4*q);
   const mid=add(atc(ch,-7.4-1.6*(1-u*u),0,u*9.2*q),V(0,-l*.45*s,0));
   const end=add(atc(ch,-8.4-1.2*(1-u*u),0,u*11.0*q),V(0,-l*.95*s,0));
   end[1]=Math.max(end[1],2.2*s);
   b.cone('cp',M.cape,A,mid,2.1*s,1.8*s,{k:1.7*s});
   b.cone('cp',M.cape,mid,end,1.8*s,1.2*s,{k:1.5*s,tx:l1=>l1[0]>.8&&l1[0]<.9&&M.capeT?{m:M.capeT}:null});
  }
 }
 if(M.mantle){
  for(let i=0;i<11;i++){const a=i/11*Math.PI*2,cx=Math.cos(a),cz=Math.sin(a);b.cone('mt',M.mantle,atc(ch,cx*3.2,7.8,cz*3.8),atc(ch,cx*6.6*q,3.6-(1.4*hash(i,9)),cz*9.2*q),2.5*s,1.6*s,{k:2*s})}
 }

 // Head
 const HX=rotZ(nX,-p.hp),HY=rotZ(nY,-p.hp),H=[HX,HY,Z];
 const hat=(x,y,z)=>add(hd,add(add(mul(HX,x*s),mul(HY,y*s)),mul(Z,z*s)));
 b.cone('nk',M.neck||M.skin||M.arm,ch,hd,3.1*s,2.9*s);
 const hs=C.headScale||1;
 C.head(b,(x,y,z)=>hat(x*hs,y*hs,z*hs),H,s*hs,p);
 C.gear&&C.gear(b,hands,p,F2,s,atc,ch,hip,Z);
 return b.p;
}

// Reusable human head sculptor (supports character creator hair styles, beards, age, expressions!)
function humanHead(opts={}){
 const sk=opts.skin||'skin',hr=opts.hair||'hair_brown',eyeC=opts.eye||'eyeb',style=opts.style||'short';
 return (b,h,H,s,p)=>{
  // Face with expressive eyes, brows, mouth (supports rage shout!)
  b.ell('fc',sk,h(1.2,-.5,0),[6.3*s,7.1*s,5.9*s],H,{tx:l=>{
   const x=l[0]/s,y=l[1]/s,z=l[2]/s;
   if(x>2.2){
    for(const e of[2.3,-2.3]){
     const d=Math.abs(z-e);
     if(p.portrait){ // white, pupil, lid line and a thin brow
      if(y>-1.0&&y<.5&&d<1.3)return d<.55?{m:'dark'}:{m:'linen',v:.12};
      if(y>=.5&&y<1.0&&d<1.35)return{m:'dark'};
      if(y>=1.9&&y<2.6&&d<1.5)return{m:hr,v:-.3};
     }else if(d<.75&&y<.7&&y>-1.2)return{m:'dark'};
     else if(d<1.4&&y>=1.4&&y<2.3)return{m:hr,v:-.3};
    }
    if(p.portrait&&Math.abs(z)<.5&&y<-1.2&&y>-2.4)return{v:-.16};
    if(p.shout&&Math.abs(z)<1.9&&y<-2.4&&y>-5.0)return{m:'dark'};
    if(!p.shout&&Math.abs(z)<1.2&&y<-3.4&&y>-4.3)return{v:-.32};
   }
   return null;
  }});
  // Hair styles
  if(style==='short'){
   b.ell('hr',hr,h(-.9,2.8,0),[6.9*s,5.8*s,6.4*s],H,{k:2*s});
   for(let i=0;i<5;i++){const z=-4+i*2;b.cone('hr',hr,h(2.8,6.5,z*.7),h(6.0,3.2+hash(i,4)*1.6,z*.95),1.9*s,.8*s,{k:1.2*s})}
  } else if(style==='kael'){
   b.ell('hr',hr,h(-1.2,2.6,0),[7.0*s,6.0*s,6.5*s],H,{k:2*s});
   for(let i=0;i<6;i++){const z=-5+i*2;b.cone('hr',hr,h(3.2,6.8,z*.7),h(6.7-Math.abs(z)*.3,2.2+hash(i,4)*2.0,z*1.0),2.0*s,.85*s,{k:1.1*s})}
   b.cone('hr',hr,h(-5.2,2.5,0),h(-8.5,-3.2,0),3.2*s,1.5*s,{k:2*s});
  } else if(style==='long'){
   b.ell('hr',hr,h(-1.1,2.6,0),[7.1*s,6.1*s,6.6*s],H,{k:2*s});
   for(let i=0;i<7;i++){const a=-1.4+i*.46;b.cone('hr',hr,h(-2,5.5,Math.sin(a)*5.2),h(-4.8,-9.5-hash(i,2)*2,Math.sin(a)*6.8),2.2*s,1.1*s,{k:1.8*s})}
   for(let i=0;i<4;i++){const z=-3.6+i*2.4;b.cone('hr',hr,h(2.5,6.6,z*.6),h(5.6,3.4,z*.95),1.7*s,.8*s,{k:1.2*s})}
  } else if(style==='ponytail'){
   b.ell('hr',hr,h(-.9,2.8,0),[6.9*s,5.8*s,6.4*s],H,{k:2*s});
   b.cone('hr',hr,h(-6.2,3.4,0),h(-12.5,-4.5,0),2.5*s,1.1*s,{k:1.6*s});
   b.ell('hrb',opts.band||'red',h(-6.4,3.4,0),[1.4*s,2.1*s,2.1*s],H);
  } else if(style==='bun'){
   b.ell('hr',hr,h(-.9,2.8,0),[6.9*s,5.8*s,6.4*s],H,{k:2*s});
   b.ell('hr',hr,h(-6.8,2.2,0),[3.5*s,3.5*s,3.5*s],H,{k:1.5*s});
  } else if(style==='twintails'){
   b.ell('hr',hr,h(-.9,2.8,0),[6.9*s,5.7*s,6.4*s],H,{k:2*s});
   for(const z of[1,-1])b.cone('hr',hr,h(-2.2,4.2,z*5.8),h(-4.2,-4.5,z*7.5),2.2*s,1.0*s,{k:1.4*s});
  } else if(style==='shaved'){
   b.ell('hr',hr,h(-.8,3.6,0),[6.3*s,4.4*s,5.9*s],H,{k:1.8*s});
  } else if(style==='kerchief'){
   const kc=opts.kerchief||'linen';
   b.ell('kc',kc,h(-1.0,2.4,0),[7.3*s,6.6*s,6.9*s],H,{k:2*s});
   b.cone('kc',kc,h(-5.8,0,0),h(-8.5,-6.5,0),3.4*s,1.4*s,{k:2*s});
  } else if(style==='hood'){
   const hc=opts.hood||'cloth';
   b.ell('hd',hc,h(-2.6,1.5,0),[6.8*s,8.8*s,8.0*s],H,{k:2.6*s});
   b.cone('hd',hc,h(-4.8,5,0),h(-12.2,2.5,0),3.8*s,1.2*s,{k:2.6*s});
  }
  if(opts.beard){
   b.ell('bd',hr,h(3.8,-4.5,0),[4.4*s,opts.beard==='long'?5.6*s:3.6*s,4.8*s],H,{k:1.8*s});
   if(opts.beard==='long')b.cone('bd',hr,h(4.6,-5.5,0),h(5.2,-12.5,0),3.6*s,1.4*s,{k:1.8*s});
  }
 };
}

// Weapons / Props helpers
const sword=(b,h,w,s,o)=>{w=nrm(w);const f=nrm(cross(w,Math.abs(w[2])>.8?[0,1,0]:[0,0,1]));const B=[w,f,cross(w,f)];const L=o.l;b.cone('hl','leather',add(h,mul(w,-4.2*s)),add(h,mul(w,2.4*s)),1.0*s);b.ell('pm',o.g,add(h,mul(w,-5.2*s)),[1.6*s,1.6*s,1.6*s],B);b.box('gd',o.g,add(h,mul(w,3.2*s)),[1.0*s,o.gw*s,1.2*s],B,.5*s);b.box('bl',o.m,add(h,mul(w,(3.8+L/2)*s)),[L/2*s,o.bw*s,.9*s],B,.45*s,{taper:.5})};
export const woodSword=(b,h,w,s)=>sword(b,h,w,s,{l:26,g:'bark',gw:4.6,bw:1.8,m:'ochre'});
const spear=(b,h,w,s,len0=38,pennant=0)=>{w=nrm(w);const f=nrm(cross(w,Math.abs(w[2])>.8?[0,1,0]:[0,0,1]));const B=[w,f,cross(w,f)];const e=add(h,mul(w,len0*s));b.cone('sp','leather',add(h,mul(w,-22*s)),e,1.05*s,1.05*s);b.box('sph','blade',add(e,mul(w,6*s)),[6.2*s,2.3*s,.8*s],B,.4*s,{taper:.9});if(pennant)b.box('pen','crimson',add(add(e,mul(w,-4.5*s)),mul(f,-3.6*s)),[4.2*s,3.2*s,.4*s],B,.2*s)};

// Mounted Dictator Cavalry (warhorse with crimson/iron barding + armored rider)
function buildCavalry(yaw,phase=0,stride=0){
 const b=new Body(yaw),s=1.02,I=[[1,0,0],[0,1,0],[0,0,1]];
 const at=(x,y,z=0)=>[x*s,(34+y)*s,z*s];
 // Horse legs (proud trot stance)
 for(const[x,z,fx,fy,bk]of[[14,5.2,6,5,0],[14,-5.2,-2,0,0],[-15,5.0,-4,0,1],[-15,-5.0,4,3,1]]){
  const swing=Math.sin(phase+(bk===Number(z>0)?0:Math.PI));
  const h=at(x,-5,z),ft=[(x+fx*.45+9*swing*stride)*s,(3+fy*.2+5*Math.max(0,swing)*stride)*s,z*1.05*s];
  const[kn,an]=ik(h,ft,15*s,15*s,[bk?-1:.6,0,0]);
  b.cone('hl'+x+z,'hair_brown',h,kn,(bk?5.2:4.2)*s,2.5*s);
  b.cone('hl'+x+z,'hair_dark',kn,an,2.5*s,1.9*s,{k:2});
  b.ell('hf'+x+z,'dark',add(an,[1.2*s,-1.2*s,0]),[2.5*s,2.0*s,2.2*s],I);
 }
 // Horse body + crimson & steel barding
 b.ell('hb','hair_brown',at(9,2),[12*s,10*s,8.2*s],I,{k:4});
 b.ell('hb','hair_brown',at(-3,1),[13*s,9.2*s,7.6*s],I,{k:4});
 b.ell('hb','hair_brown',at(-14,2),[10*s,9.5*s,8.0*s],I,{k:4});
 // Crimson war-caparison drape
 b.box('cap','crimson',at(-1,-1,0),[21*s,7.5*s,8.8*s],I,2.2*s,{tx:l=>l[1]<-5.5*s?{m:'gold'}:null});
 // Horse neck, armored chamfron head, mane, tail
 const hc=at(23,19);
 b.cone('hn','hair_brown',at(14,5),hc,7.4*s,4.8*s,{k:3.5});
 for(let i=0;i<5;i++)b.cone('mn'+i,'hair_dark',at(12+i*2.2,11+i*2.2),at(8+i*2.2,13+i*2.2),2.4*s,.8*s);
 b.ell('hh','dsteel',add(hc,[4*s,-1*s,0]),[7.5*s,4.6*s,4.5*s],I,{k:2,tx:l=>l[1]>2.2*s?{m:'gold'}:null});
 b.cone('hsn','hair_brown',add(hc,[6*s,-2*s,0]),add(hc,[14*s,-7*s,0]),3.4*s,2.0*s,{k:2});
 b.ell('noseband','leather',add(hc,[8*s,-3*s,0]),[2.1*s,3.2*s,3.3*s],I);
 for(const z of[2.8,-2.8])b.cone('her'+z,'hair_brown',add(hc,[-1*s,4*s,z*s]),add(hc,[0,9.5*s,z*1.1*s]),1.5*s,.4*s);
 b.cone('htl','hair_dark',at(-23,4),at(-31,-14),2.8*s,1.2*s);
 // Rider seated in saddle (dictator officer with lance + crimson cloak)
 const rh=at(-2,15),rc=at(-1,29),rhd=at(0,43);
 b.ell('rsad','leather',at(-2,12),[6.5*s,3.2*s,6.2*s],I);
 b.ell('rtor','dsteel',rc,[6.8*s,8.2*s,7.6*s],I);
 b.ell('rpad1','dsteel',add(rc,[0,4*s,8.5*s]),[4.5*s,3.8*s,4.4*s],I);
 b.ell('rpad2','dsteel',add(rc,[0,4*s,-8.5*s]),[4.5*s,3.8*s,4.4*s],I);
 for(const sd of[1,-1]){
  const l1=add(rh,[3*s,-6*s,sd*7.5*s]),l2=add(l1,[-2*s,-11*s,sd*1*s]);
  b.cone('rl'+sd,'mail',add(rh,[0,0,sd*5*s]),l1,3.5*s,2.8*s);
  b.cone('rl'+sd,'dsteel',l1,l2,2.8*s,2.2*s);
 }
 // Rider arms: left on reins, right holding regime lance
 const rsh=add(rc,[0,4*s,8.5*s]),rha=add(rc,[11*s,-2*s,10*s]);
 b.cone('ra1','mail',rsh,rha,2.8*s,2.3*s);b.ell('rh1','dsteel',rha,[2.4*s,2.4*s,2.4*s],I);
 const lsh=add(rc,[0,4*s,-8.5*s]),lha=add(rc,[12*s,-4*s,-5*s]);
 b.cone('ra2','mail',lsh,lha,2.8*s,2.3*s);
 spear(b,rha,[.38,.92,.06],s,40,1);
 // Rider helmet with crimson plume + flowing cloak
 b.ell('rhd','dsteel',rhd,[7.6*s,8.2*s,7.0*s],I,{tx:l=>l[0]>2*s&&Math.abs(l[1])<1.4*s?{m:'dark'}:l[1]>1.8*s&&l[1]<2.8*s?{m:'gold'}:null});
 for(let i=0;i<4;i++)b.cone('rpl','crimson',add(rhd,[(-1-i*2)*s,(8-i*.3)*s,0]),add(rhd,[(-7-i*3)*s,(11-i*2.5)*s,0]),2.4*s,.9*s,{k:1.6*s});
 for(let i=0;i<5;i++){const u=(i/4)*2-1;b.cone('rcp','crimson',add(rc,[-5*s,4*s,u*6*s]),add(rc,[-18*s,-14*s,u*8*s]),2.2*s,1.3*s,{k:1.8*s})}
 return b.p;
}

// ==================== CAST DEFINITIONS ====================
const makeHero=(o)=>({
 seed:o.seed,civil:1,s:o.s||1.0,bulk:o.bulk||.96,shW:o.shW||8.2,skirt:o.skirt||9,
 m:{leg:o.pants||'cloth',boot:'leather',chest:o.tunic||'linen',waist:o.tunic||'linen',belt:'leather',buckle:'gold',skirt:o.tunic||'linen',arm:o.tunic||'linen',forearm:o.sleeves||o.skin||'skin',hand:o.skin||'skin',skin:o.skin||'skin',neck:o.skin||'skin',cape:o.cape||null,scarf:o.scarf||null},
 scarf:!!o.scarf,
 head:humanHead({skin:o.skin||'skin',hair:o.hair||'hair_brown',style:o.style||'short',beard:o.beard}),
});

const CAST_PROLOGUE = [
 { id:'hero_unarmored', spec: makeHero({seed:1,skin:'skin',hair:'hair_brown',style:'short',tunic:'linen',pants:'cloth',sleeves:'linen'}) },
 { id:'kael_unarmored', spec:{
   seed:5,civil:1,s:.98,bulk:.90,shW:7.7,skirt:8,scarf:1,
   m:{leg:'cloth',boot:'leather',chest:'linen',waist:'cloth',belt:'leather',buckle:'steel',skirt:'linen',arm:'linen',forearm:'linen',hand:'skin',skin:'skin',neck:'skin',scarf:'blue'},
   chestTx:l=>Math.abs(l[2])<2.5?{m:'blue',v:-.08}:null,
   head:humanHead({skin:'skin',hair:'hair',style:'kael',eye:'eyeb'})
 }},
 { id:'kael_father', spec:{
   seed:10,civil:1,s:1.05,bulk:1.08,shW:8.8,skirt:10,
   m:{leg:'cloth',boot:'leather',chest:'leather',waist:'cloth',belt:'leather',buckle:'iron',skirt:'slate',arm:'cloth',forearm:'cloth',hand:'skin',skin:'skin',neck:'skin',mantle:'slate'},
   head:humanHead({skin:'skin',hair:'hair_brown',style:'short',beard:'short'})
 }},

 // Row 3: Kael's Family (Mother, Grandpa, 4 Siblings — 7 total with Father!)
 { id:'kael_mother', spec:{
   seed:11,civil:1,s:.96,bulk:.88,shW:7.3,skirt:17,dress:1,apron:1,
   m:{leg:'cloth',boot:'leather',chest:'plum',waist:'plum',belt:'linen',skirt:'plum',skT:'linen',apron:'linen',arm:'plum',forearm:'linen',hand:'skin',skin:'skin',neck:'skin',mantle:'blue'},
   head:humanHead({skin:'skin',hair:'hair_brown',style:'bun'})
 }},
 { id:'kael_grandpa', pose:{lean:.24,curl:.16,hp:.14,hR:[11,-6,8],hL:[5,-11,-8]}, spec:{
   seed:12,civil:1,s:.96,bulk:.86,shW:7.6,skirt:16,
   m:{leg:'cloth',boot:'leather',chest:'slate',waist:'slate',belt:'leather',skirt:'slate',arm:'slate',forearm:'slate',hand:'skin',skin:'skin',neck:'skin',scarf:'cloth'},
   scarf:1,
   head:humanHead({skin:'skin',hair:'hair_grey',style:'short',beard:'long'}),
   gear(b,hn,p,F,s){b.cone('cane','bark',add(hn[0],[0,3*s,0]),[hn[0][0]+2*s,1,hn[0][2]],1.1*s,.8*s)}
 }},
 { id:'kael_sibling_old_a', spec:{
   seed:13,civil:1,s:.98,bulk:.90,shW:7.8,skirt:9,scarf:1,
   m:{leg:'cloth',boot:'leather',chest:'olive',waist:'olive',belt:'leather',skirt:'olive',arm:'linen',forearm:'skin',hand:'skin',skin:'skin',neck:'skin',scarf:'teal'},
   head:humanHead({skin:'skin',hair:'hair_brown',style:'short'})
 }},
 { id:'kael_sibling_old_b', spec:{
   seed:14,civil:1,s:.93,bulk:.84,shW:7.0,skirt:16,dress:1,
   m:{leg:'cloth',boot:'leather',chest:'teal',waist:'teal',belt:'leather',skirt:'teal',skT:'linen',arm:'linen',forearm:'linen',hand:'skin',skin:'skin',neck:'skin'},
   head:humanHead({skin:'skin',hair:'hair',style:'long'})
 }},

 // Row 4: Younger siblings + Villagers
 { id:'kael_sibling_young_a', spec:{
   seed:15,civil:1,s:.79,headScale:1.13,bulk:.84,shW:7.2,skirt:7,
   m:{leg:'cloth',boot:'leather',chest:'ochre',waist:'ochre',belt:'leather',skirt:'ochre',arm:'linen',forearm:'skin',hand:'skin',skin:'skin',neck:'skin'},
   head:humanHead({skin:'skin',hair:'hair',style:'short'})
 }},
 { id:'kael_sibling_young_b', spec:{
   seed:16,civil:1,s:.74,headScale:1.16,bulk:.80,shW:6.8,skirt:13,dress:1,apron:1,
   m:{leg:'cloth',boot:'leather',chest:'blue',waist:'blue',belt:'linen',skirt:'blue',apron:'linen',arm:'linen',forearm:'skin',hand:'skin',skin:'skin',neck:'skin'},
   head:humanHead({skin:'skin',hair:'hair_brown',style:'twintails'})
 }},
 { id:'villager_merchant', pose:{lean:.14,hR:[10,-8,9],hL:[7,-10,-9]}, spec:{
   seed:20,civil:1,s:1.0,bulk:1.04,shW:8.2,skirt:13,
   m:{leg:'cloth',boot:'leather',chest:'ochre',waist:'ochre',belt:'leather',buckle:'gold',skirt:'rag',arm:'ochre',forearm:'leather',hand:'skin_tan',skin:'skin_tan',neck:'skin_tan',cape:'rag',mantle:'fur'},
   head:humanHead({skin:'skin_tan',hair:'hair_dark',style:'hood',hood:'rag',beard:'short'}),
   gear(b,hn,p,F,s,at,ch){b.box('pk','leather',at(ch,-9,1,0),[5.2*s,8.5*s,7.0*s],F,1.5*s);b.ell('lt','eye',add(hn[0],[1,-3.5,0]),[2.1*s,2.6*s,2.1*s],F);b.cone('lt2','iron',hn[0],add(hn[0],[2,-3,0]),.9*s);b.ell('cap','iron',add(hn[0],[1,-5.7,0]),[2.3*s,.9*s,2.3*s],F)}
 }},
];
function soldierHead(kind){
 return (b,h,H,s)=>{
  if(kind==='kettle'){
   b.ell('fc','skin',h(1.2,-1.0,0),[6.0*s,6.6*s,5.6*s],H,{tx:l=>{const x=l[0]/s,y=l[1]/s,z=l[2]/s;if(x>2.2){for(const e of[2.2,-2.2])if(Math.abs(z-e)<.9&&y<.5&&y>-1.2)return{m:'eyeb'}}return null}});
   b.ell('hlm','dsteel',h(-.3,3.2,0),[7.4*s,5.6*s,7.0*s],H);
   b.ell('brim','dsteel',h(.2,1.6,0),[9.8*s,1.5*s,9.4*s],H);
  } else if(kind==='sallet'){
   b.ell('hlm','steel',h(-.4,1.2,0),[7.8*s,7.8*s,7.0*s],H,{tx:l=>{const x=l[0]/s,y=l[1]/s,z=l[2]/s;if(x>2.5&&y<.6&&y>-1.3&&Math.abs(z)<5.2)return{m:'dark'};if(y>1.2&&y<2.1&&x>1)return{m:'crimson'};return null}});
   b.cone('tl','steel',h(-4.5,0,0),h(-10.5,-3.2,0),4.2*s,1.6*s,{k:1.8*s});
  } else if(kind==='hoodcap'){
   b.ell('fc','skin_tan',h(1.2,-.8,0),[6.0*s,6.7*s,5.6*s],H,{tx:l=>{const x=l[0]/s,y=l[1]/s,z=l[2]/s;if(x>2&&y<-1.5)return{m:'crimson'};if(x>2.2){for(const e of[2.2,-2.2])if(Math.abs(z-e)<.9&&y<.7&&y>-1.1)return{m:'eyeb'}}return null}});
   b.ell('hlm','dsteel',h(-.6,2.8,0),[7.5*s,6.2*s,6.9*s],H);
   b.cone('hd','crimson',h(-4,5,0),h(-11,2,0),3.8*s,1.4*s,{k:2*s});
  } else if(kind==='visor'){
   b.ell('hlm','dsteel',h(0,.4,0),[8.3*s,8.8*s,7.6*s],H,{tx:l=>{const x=l[0]/s,y=l[1]/s,z=l[2]/s;if(x>2&&y<1.4&&y>-.6&&Math.abs(z)<5.4)return Math.abs(Math.abs(z)-2.5)<1.0?{m:'eyer'}:{m:'dark'};if(x>2&&y<-1.6&&y>-5.6&&Math.abs(((z+20)%1.9)-.95)<.38)return{m:'dark'};if(Math.abs(z)<.9&&y>1.8)return{m:'gold'};return null}});
   b.cone('col','dsteel',h(0,-6.4,0),h(0,-8,0),6.4*s,7.0*s);
  } else if(kind==='handler'){
   b.ell('fc','skin',h(1.2,-.6,0),[6.1*s,6.8*s,5.7*s],H,{tx:l=>{const x=l[0]/s,y=l[1]/s,z=l[2]/s;if(x>2&&y<-1.2)return{m:'leather'};if(x>2.2){for(const e of[2.2,-2.2])if(Math.abs(z-e)<.95&&y<.8&&y>-1.0)return{m:'eyer'}}return null}});
   b.ell('hlm','iron',h(-.5,3.2,0),[7.5*s,5.6*s,7.1*s],H);
   for(const z of[1,-1])b.cone('hn'+z,'bone',h(1,5,z*4.8),h(4,10,z*7.8),1.6*s,.4*s);
  } else if(kind==='captain'){
   b.ell('hlm','dsteel',h(0,.6,0),[8.4*s,9.0*s,7.7*s],H,{tx:l=>{const x=l[0]/s,y=l[1]/s,z=l[2]/s;if(x>2.4&&y<1.4&&y>-.8&&Math.abs(z)<5.5)return Math.abs(Math.abs(z)-2.5)<1.0?{m:'eye'}:{m:'dark'};if(y>1.6&&y<2.8&&x>1)return{m:'gold'};if(Math.abs(z)<.9&&y>2)return{m:'gold'};return null}});
   for(let i=0;i<5;i++)b.cone('pl','crimson',h(1-i*2.2,9.2-i*.3,0),h(-5-i*3.0,14.5-i*3.4,0),2.6*s-i*.2*s,1.1*s,{k:1.8*s});
  }
 };
}

// Magical Creature Builders
function buildCinderHound(yaw,phase=0,stride=0){
 const b=new Body(yaw),s=1.08;
 const at=(x,y,z=0)=>[x*s,(26+y)*s,z*s],I=[[1,0,0],[0,1,0],[0,0,1]];
 for(const[x,z,bk]of[[11,4.6,0],[11,-4.6,0],[-14,4.4,1],[-14,-4.4,1]]){
  const swing=Math.sin(phase+(bk===Number(z>0)?0:Math.PI));
  const h=at(x,-3,z),ft=[(x+(bk?-2:3)+7*swing*stride)*s,(3+4*Math.max(0,swing)*stride)*s,z*1.05*s];
  const[kn,an]=ik(h,ft,(bk?12.5:11.5)*s,(bk?13.5:11.5)*s,[bk?-1:-.7,0,0]);
  b.cone('l'+x+z,'basalt',h,kn,(bk?5:4)*s,2.3*s);b.cone('l'+x+z,'dark',kn,an,2.3*s,1.7*s,{k:2});
  b.cone('p'+x+z,'bone',an,add(an,[3.8*s,-1*s,0]),2.1*s,1.4*s);
 }
 // Ember-veined torso + glowing cinder mane
 const vein=l=>{const v=Math.sin(l[0]*.42+l[1]*.38)+Math.cos(l[2]*.48-l[0]*.22);return v>1.53?{m:'eyer'}:null};
 b.ell('bd','basalt',at(8,1),[10.5*s,9.2*s,7.4*s],I,{k:4,tx:vein});
 b.ell('bd','basalt',at(-3,.5),[11*s,6.6*s,5.8*s],I,{k:4,tx:vein});
 b.ell('bd','basalt',at(-13,1),[7.6*s,7.2*s,6.2*s],I,{k:4,tx:vein});
 // Bone dorsal spikes + ember tufts
 for(let i=0;i<6;i++){const x=10-i*4.6;b.cone('sp'+i,i%2?'eyer':'bone',at(x,7.5,0),at(x-4.2,14.5-i*.5,0),2.2*s,.45*s)}
 // Skull head with glowing ember eyes
 const hc=at(21,11);
 b.cone('bd','basalt',at(13,3),hc,6.8*s,4.6*s,{k:3.5});
 b.ell('hd','bone',add(hc,[2*s,1*s,0]),[7.5*s,5.6*s,5.6*s],I,{k:2});
 b.cone('hd','bone',add(hc,[6*s,0,0]),add(hc,[14*s,-1.8*s,0]),3.4*s,1.8*s,{k:2});
 for(const z of[3.2,-3.2]){b.cone('hrn'+z,'bone',add(hc,[-1*s,4.5*s,z*s]),add(hc,[-8*s,11*s,z*1.7*s]),1.8*s,.4*s);b.ell('ey'+z,'eyer',add(hc,[5.8*s,1.8*s,z*1.1*s]),[1.6*s,1.1*s,1.2*s],I)}
 // Jagged ember tail
 b.cone('tl','basalt',at(-19,3),at(-29,8),2.6*s,1.4*s);b.cone('tl','eyer',at(-29,8),at(-35,13),1.4*s,.4*s);
 return b.p;
}

const CAST_FORCES = [
 // Row 1: Dictator's Army (4 soldiers)
 { id:'army_levy', pose:{hR:[10,-7,9],hL:[10,-6,-6],w:[.75,.55,.2]}, spec:{
   seed:30,s:1.0,bulk:.98,shW:8.2,skirt:10,lightPad:1,
   m:{leg:'cloth',boot:'leather',trim:'iron',chest:'mail',waist:'cloth',belt:'leather',buckle:'iron',skirt:'crimson',arm:'cloth',glove:'leather',pad:'dsteel'},
   head:soldierHead('kettle'),
   gear(b,hn,p,F,s,at,ch,hip,Z){sword(b,hn[0],p.w,s,{l:24,g:'iron',gw:4.2,bw:1.8,m:'blade'});b.ell('bk','dsteel',add(hn[1],[5*s,0,0]),[6*s,6.5*s,2.4*s],F,{tx:l=>Math.hypot(l[0],l[1])<2.4*s?{m:'gold'}:null})}
 }},
 { id:'army_pikeman', pose:{hR:[16,-5,7],hL:[10,-6,-4],w:[.40,.91,-.06]}, spec:{
   seed:31,s:1.03,bulk:1.0,shW:8.4,skirt:11,
   m:{leg:'mail',boot:'dsteel',knee:'steel',trim:'crimson',chest:'steel',waist:'mail',belt:'leather',buckle:'gold',skirt:'crimson',skT:'gold',arm:'mail',glove:'dsteel',pad:'steel'},
   head:soldierHead('sallet'),
   gear(b,hn,p,F,s){spear(b,hn[0],p.w,s,36,1)}
 }},
 { id:'army_crossbow', pose:{hR:[9,-4,8],hL:[15,-3,-3]}, spec:{
   seed:32,s:.98,bulk:.92,shW:7.8,skirt:10,
   m:{leg:'slate',boot:'leather',trim:'dsteel',chest:'leather',waist:'slate',belt:'leather',buckle:'iron',skirt:'crimson',arm:'slate',glove:'leather',cape:'crimson'},
   capeL:22,
   head:soldierHead('hoodcap'),
   gear(b,hn,p,F,s,at,ch){
    const h=hn[0], axis=nrm([.96,.21,-.18]), wing=nrm(cross(axis,[0,1,0]));
    const point=(d,z=0)=>add(h,add(mul(axis,d*s),mul(wing,z*s)));
    b.box('stock','bark',point(6),[12*s,1.7*s,1.6*s],[axis,cross(wing,axis),wing],.5*s);
    for(const side of [-1,1]){
     b.cone('limb'+side,'steel',point(14),point(10,side*12),1.6*s,.8*s);
     b.cone('cord'+side,'linen',point(10,side*12),point(1),.55*s);
    }
    b.cone('bolt','blade',add(point(3),[0,2*s,0]),add(point(21),[0,2*s,0]),.8*s,.35*s);
    b.cone('qv','leather',at(ch,-7,-4,-3),at(ch,-8.5,8,4),2.4*s,2.8*s);
   }
 }},
 { id:'army_bulwark', pose:{hR:[-2,-5,13],hL:[16,-4,-1],w:[-.54,.81,.19]}, spec:{
   seed:33,s:1.10,bulk:1.14,shW:9.2,skirt:13,
   m:{leg:'mail',boot:'dsteel',knee:'dsteel',trim:'gold',chest:'dsteel',waist:'mail',belt:'leather',buckle:'gold',skirt:'crimson',skT:'gold',arm:'mail',glove:'dsteel',pad:'dsteel',cape:'crimson'},
   capeL:26,
   head:soldierHead('visor'),
   gear(b,hn,p,F,s,at,ch,hip,Z){
    // Heavy mace + tower shield with crimson & gold regime emblem
    const w=nrm(p.w),f=nrm(cross(w,[0,0,1])),B=[w,f,cross(w,f)],e=add(hn[0],mul(w,22*s));
    b.cone('mc','iron',add(hn[0],mul(w,-5*s)),e,1.1*s);b.ell('mch','dsteel',e,[3.6*s,3.6*s,3.6*s],B);
    const a=nrm([.68,0,.74]),u0=[0,1,0],v=nrm(cross(u0,a)),U=cross(a,v),o=add(hn[1],mul(a,2.2*s));
    b.ell('rim','gold',o,[2.0*s,9.5*s,8.6*s],[a,U,v]);
    b.ell('plate','dsteel',add(o,mul(a,1.2*s)),[2.3*s,8.4*s,7.5*s],[a,U,v],{tx:l=>Math.abs(l[2])<1.6*s?{m:'crimson'}:null});
    b.ell('boss','gold',add(o,mul(a,3*s)),[2*s,3.2*s,3.2*s],[a,U,v]);

   }
 }},

 // Row 2: 2 Elite Soldiers + Mounted Cavalry + Shoved Cutscene Pose
 { id:'army_handler', pose:{hR:[10,-6,10],hL:[9,-8,-8],w:[.88,.27,.12]}, spec:{
   seed:34,s:1.05,bulk:1.06,shW:8.8,skirt:12,
   m:{leg:'leather',boot:'iron',knee:'iron',trim:'crimson',chest:'iron',waist:'leather',belt:'iron',buckle:'gold',skirt:'leather',arm:'leather',glove:'iron',pad:'iron',mantle:'furd',cape:'furd'},
   capeL:24,
   head:soldierHead('handler'),
   gear(b,hn,p,F,s){spear(b,hn[0],p.w,s,26,0);for(let i=0;i<7;i++){const u=i/6;b.ell('link'+i,i%2?'iron':'steel',add(hn[1],[(4+u*7)*s,-Math.sin(u*2.3)*9*s,-1*s]),[1.2*s,1.4*s,.8*s],F)};b.cone('lead','leather',hn[1],add(hn[1],[4*s,0,-s]),.8*s)}
 }},
 { id:'army_captain', pose:{hR:[9,-7,10],hL:[8,-8,-9],w:[.72,.66,.18]}, spec:{
   seed:35,s:1.15,bulk:1.12,shW:9.4,skirt:13,
   m:{leg:'dsteel',boot:'dsteel',knee:'gold',trim:'gold',chest:'dsteel',waist:'mail',belt:'gold',buckle:'gold',skirt:'crimson',skT:'gold',arm:'dsteel',glove:'dsteel',pad:'dsteel',cape:'crimson',capeT:'gold',mantle:'crimson'},
   capeL:32,
   head:soldierHead('captain'),
   gear(b,hn,p,F,s){sword(b,hn[0],p.w,s,{l:38,g:'gold',gw:6.5,bw:2.5,m:'blade'})}
 }},
 { id:'army_cavalry', custom: buildCavalry, frame:[185,175,92,154] },
 { id:'villager_elder', pose:{lean:.22,curl:.14,hp:.12,hR:[11,-5,8],hL:[6,-10,-8]}, spec:{
   seed:23,civil:1,s:.96,bulk:.88,shW:7.6,skirt:17,
   m:{leg:'cloth',boot:'leather',chest:'cloth',waist:'cloth',belt:'rag',skirt:'cloth',arm:'cloth',forearm:'cloth',hand:'skin',skin:'skin',neck:'skin',cape:'rag',mantle:'rag'},
   capeL:28,
   head:humanHead({skin:'skin',hair:'hair_grey',style:'hood',hood:'rag',beard:'long'}),
   gear(b,hn,p,F,s){b.cone('stf','bark',add(hn[0],[1*s,16*s,0]),[hn[0][0]+2*s,1,hn[0][2]],1.1*s,.9*s)}
 }},
 { id:'cinder_hound', custom: buildCinderHound, frame:[170,130,85,108] },
];

export const cast=Object.fromEntries([...CAST_PROLOGUE,...CAST_FORCES].map(actor=>[actor.id,actor]));
