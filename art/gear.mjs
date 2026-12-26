// The three items of the Sequence 1 gear lesson (ids from content/chapters/sequence-1.json):
// their bag icons, and a preview of the two friends wearing them.
// Run from the repository root: node art/gear.mjs   (Node, and Python 3 with Pillow)
import fs from'node:fs';import os from'node:os';import path from'node:path';import{execFileSync}from'node:child_process';
import{render,Body,add,mul,nrm,cross,png}from'./sprites.mjs';
import{BASE,buildHuman,cast,materials}from'./seq1-sculpts.mjs';

// ---- the items, in the hand or on their own
const basis=(w,up=[0,0,1])=>{const f=nrm(cross(w,Math.abs(w[2])>.8?[0,1,0]:up));return[w,f,cross(w,f)]};
export function roadSword(b,h,w,s){w=nrm(w);const B=basis(w),[,f]=B,at=(a,c=0)=>add(h,add(mul(w,a*s),mul(f,c*s)));
 b.cone('hl','leather',at(-4.5),at(2.6),1.15*s,1.15*s,{tx:l=>((l[0]*7|0)&1)?{v:-.14}:null});
 b.ell('pm','iron',at(-5.8),[1.9*s,1.9*s,1.6*s],B);
 b.box('gd','iron',at(3.4),[1*s,5.4*s,1.3*s],B,.5*s);
 b.box('bl','blade',at(18),[14*s,2.1*s,.75*s],B,.35*s,{tx:l=>Math.abs(l[1])<.55*s&&l[0]<6*s?{v:-.22}:null});
 b.cone('bl','blade',at(31),at(36),1.6*s,.25*s,{k:1.2*s})}
export function ironRimShield(b,o,a,s){a=nrm(a);const v=nrm(cross([0,1,0],a)),U=cross(a,v);
 b.ell('sd','bark',o,[1.7*s,9.4*s,9.4*s],[a,U,v],{tx:l=>{const y=l[1]/s,z=l[2]/s,d=Math.hypot(y,z);
  if(d>7.5)return{m:'iron',v:Math.abs(Math.sin(Math.atan2(y,z)*6))<.22?.2:0};
  return Math.abs(((z+20)%3.6)-1.8)<.38?{v:-.2}:null}});
 b.ell('sb','iron',add(o,mul(a,1.7*s)),[1.8*s,2.7*s,2.7*s],[a,U,v])}
// the coat is Kael's father's: quilted, buckled, a bit big
const quilt=l=>{const d=Math.abs((((l[1]+l[2])%3.4)+3.4)%3.4-1.7),e=Math.abs((((l[1]-l[2])%3.4)+3.4)%3.4-1.7);return d<.3||e<.3?{v:-.17}:null};
const worn=spec=>({...spec,civil:false,bulk:(spec.bulk||1)*1.06,skirt:12,chestTx:quilt,m:{...spec.m,chest:'teal',waist:'teal',skirt:'teal',arm:'teal',forearm:'leather',trim:'leather',belt:'leather',buckle:'gold'},
 gear(b,h,p,F,s){roadSword(b,h[0],p.w,s);ironRimShield(b,add(h[1],[0,0,-2.6*s]),[.6,.05,-.8],s)}});

// ---- render
const py=(code,...a)=>execFileSync('python3',['-I','-c',code,...a],{stdio:'inherit'});
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'gear-'));
const F=[[1,0,0],[0,1,0],[0,0,1]];
const coat=b=>{const Q=(x,y,z=0)=>[x,y,z];
 b.ell('tor','teal',Q(0,4),[7.6,10,6],F,{tx:l=>l[2]>0&&Math.abs(l[0])<.55?{m:'dark'}:quilt([0,l[1],l[0]])});
 b.ell('tor','teal',Q(0,-3),[7,6,5.4],F,{tx:l=>quilt([0,l[1],l[0]])});
 for(const d of[1,-1]){b.cone('arm'+d,'teal',Q(d*6.5,9),Q(d*13,-6),3.6,2.6);b.cone('cf'+d,'leather',Q(d*12.3,-4.4),Q(d*13.2,-6.6),2.9,2.9);
  b.cone('col'+d,'linen',Q(d*1,13.5,3),Q(d*4.5,11,4),1.7,1.2);b.cone('sk','teal',Q(d*3,-6),Q(d*4.6,-14),4.4,3.8,{k:2})}
 b.box('belt','leather',Q(0,-6,.6),[7.6,1.3,6],F,.6);b.box('bk','gold',Q(0,-6,6.8),[1.7,1.7,.7],F,.3);
 for(const y of[9,4,-1])b.ell('bt'+y,'gold',Q(2,y,6),[.8,.8,.8],F)};
const ICONS={road_sword:b=>roadSword(b,[-9.5,-9.5,0],[.707,.707,0],.98),
 iron_rim_shield:b=>ironRimShield(b,[0,0,0],[.25,.12,.96],1.7),padded_coat:coat};
const S=48;
for(const[id,draw]of Object.entries(ICONS)){const b=new Body(0);draw(b);
 const{A}=render(b.p,S,S,S/2,S/2,2.5,1,materials);
 let edge=0;for(let i=0;i<S;i++)edge+=A[i*4+3]+A[((S-1)*S+i)*4+3]+A[i*S*4+3]+A[(i*S+S-1)*4+3];if(edge)console.warn('touches the edge:',id);
 png(path.join(tmp,id+'.png'),S,S,A)}
py("import sys\nfrom PIL import Image\nfor i in sys.argv[3:]: Image.open(f'{sys.argv[1]}/{i}.png').save(f'{sys.argv[2]}/{i}.webp',lossless=True,method=6)",tmp,'assets/chapter1/items',...Object.keys(ICONS));

// preview: before and after for both friends, two facings, then the three icons
const W=120,H=110,YAW=[.6,2.55];let n=0;
for(const id of['hero_unarmored','kael_unarmored'])for(const spec of[cast[id].spec,worn(cast[id].spec)])for(const y of YAW){
 const{A}=render(buildHuman(spec,{...BASE,...cast[id].pose,hR:[9,-9,10],hL:[8,-7,-8],w:[.85,-.42,.3]},y),W,H,60,100,2.5,1,materials);png(path.join(tmp,`p${n++}.png`),W,H,A)}
py(`
import sys
from PIL import Image,ImageDraw
t,out=sys.argv[1:]
W,H,K=120,110,4
im=Image.new('RGBA',(W*4*K,(H*2+70)*K),(46,40,58,255));d=ImageDraw.Draw(im)
for n in range(8):
    p=Image.open(f'{t}/p{n}.png').resize((W*K,H*K),Image.NEAREST);im.alpha_composite(p,((n%4)*W*K,(n//4)*H*K))
for c,s in ((0,'now'),(2,'with the gear')):
    d.text((c*W*K+12,10),s,fill=(235,225,200,255),font_size=28)
for i,n in enumerate(('road_sword','iron_rim_shield','padded_coat')):
    x=40+i*W*K;y=H*2*K+10
    d.rectangle((x,y,x+48*5+8,y+48*5+8),fill=(28,24,38,255),outline=(150,120,80,255),width=3)
    im.alpha_composite(Image.open(f'{t}/{n}.png').resize((240,240),Image.NEAREST),(x+4,y+4))
    d.text((x,y+254),n,fill=(235,225,200,255),font_size=22)
im.save(out)
`,tmp,'media/models/seq1-gear/gear-preview.png');
