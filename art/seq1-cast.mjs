// From the repository root: node art/seq1-cast.mjs (Node and Python/Pillow).
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {execFile,execFileSync} from 'node:child_process';
import {promisify} from 'node:util';
import {Body, render, mix, mixv} from './sprites.mjs';
import {png} from './png.mjs';
import {BASE, buildHuman, cast, materials, woodSword} from './seq1-sculpts.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const yaw=.60, tau=2*Math.PI;
const rest={
 hero_unarmored:{tw:.08,hR:[6,-12,9]},
 kael_unarmored:{tw:.22,hL:[8,-7,-7]},
 kael_father:{hR:[6,-4,9],hL:[5,-7,-7],tw:.27},
 kael_mother:{hR:[8,-8,3],hL:[9,-7,-1],tw:.05},
 kael_grandpa:{fR:[3,0],fL:[-4,0]},
 kael_sibling_old_a:{hR:[4,-4,11],hL:[6,-12,-7],tw:.25},
 kael_sibling_old_b:{hR:[9,-5,4],hL:[5,-10,-6],hp:.12},
 kael_sibling_young_a:{hR:[7,3,7],fR:[4,0],lean:.14},
 kael_sibling_young_b:{hR:[8,-1,4],hL:[8,-2,-2],hp:-.08},
};
const kneel={hy:-10,kneel:1,hx:-1,lean:.19,curl:.05,hp:.03,
 fR:[14,0,2],fL:[-10,0],hR:[12,-10,8],hL:[9,-8,-4]};
const vow={...kneel,lean:-.13,curl:-.07,nk:-.13,hp:-.44,hR:[8,17,21],hL:[8,0,-3],shout:1};
const seated={hy:-17,hx:-3,lean:-.39,curl:.14,hp:.17,fR:[17,0,4],fL:[11,0,1],
 hR:[-8,-15,11],hL:[14,-6,-5]};
const flinch={lean:-.23,hy:-3,tw:-.24,hp:.12,hR:[13,1,11],hL:[10,5,-7],fL:[-5,0]};
const ready={lean:.11,tw:.29,fR:[-5,0],fL:[7,0],hR:[10,-4,9],hL:[7,-6,-7],w:[.69,.67,.15]};
const scenes={
 stagger:[.40,[[0,{}],[.32,flinch],[1,{...flinch,lean:-.10,hp:.26}]]],
 kneel:[.54,[[0,{}],[.42,{hy:-5,lean:.20,kneel:.25,fR:[10,0,2]}],[1,kneel]]],
 sky_vow:[.76,[[0,kneel],[.25,{...kneel,hp:.18,hy:-11}],[.78,vow],[1,{...vow,hp:-.40}]]],
 hand_on_shoulder:[.60,[[0,{}],[.43,{lean:.12,hR:[12,1,9]}],[1,{lean:.17,hp:.13,hR:[19,4,8],hL:[5,-12,-8]}]]],
 slump:[.58,[[0,{}],[.42,{hy:-7,lean:.18,fR:[9,0,2]}],[1,seated]]],
 shoved_down:[.52,[[0,{}],[.21,flinch],[.72,{...seated,hy:-18,lean:-.53}],[1,seated]]],
 wood_sword:[.70,[[0,ready],[.35,{...ready,tw:-.35,hR:[3,6,12],w:[-.21,.96,.16]}],
 [.59,{...ready,lean:.27,hR:[18,-3,9],w:[.94,-.24,.15]}],[1,ready]]],
};

function sampleScene(keys,u,base){
 const i=keys.findIndex(([t])=>t>=u);
 if(i<=0) return {...base,...keys[0][1]};
 const [t0,p0]=keys[i-1],[t1,p1]=keys[i];
 const a={...base,...p0}, b={...base,...p1};
 let t=(u-t0)/(t1-t0); t=t*t*(3-2*t);
 const pose={};
 for(const k of Object.keys({...a,...b})){
  const x=a[k]??0,y=b[k]??0;
  pose[k]=Array.isArray(x)?mixv(x,y,t):mix(x,y,t);
 }
 return pose;
}
function sculpt(actor,track,u){
 const phase=tau*u;
 if(actor.custom) return actor.custom(yaw,phase,track==='walk'?1:0);
 const base={...BASE,fR:[-1,0,0],fL:[2,0,0],...actor.pose,...rest[actor.id]};
 let pose={...base},spec=actor.spec;
 if(scenes[track]){
  pose=sampleScene(scenes[track][1],u,base);
  if(track==='wood_sword')spec={...spec,gear:(body,h,p,f,s)=>woodSword(body,h[0],p.w,s)};
 }else if(track==='idle'){
  pose.hy+=.48*Math.sin(phase);
  pose.hp+=.025*Math.cos(phase);
 }else{
  const running=track==='run', s=Math.sin(phase), stride=running?9:6;
  const foot=(side)=>[side*s*stride,Math.max(0,side*Math.cos(phase))*(running?6:3),0];
  pose.fR=foot(1);pose.fL=foot(-1);
  pose.lean+=running?.20:.06;pose.hy-=Math.abs(s)*(running?2:1);
  pose.tw+=s*.12;
  if(!actor.spec.gear){
   pose.hR=[6-s*stride,-9+Math.abs(s)*2,9];
   pose.hL=[6+s*stride,-9+Math.abs(s)*2,-9];
  }
 }
 return buildHuman(spec,pose,yaw);
}

// A distant, cloth-draped tableau. Feet of both trestles mark the ground plane.
function squareTableau(){
 const b=new Body(.08),F=[[1,0,0],[0,1,0],[0,0,1]];
 for(const x of [-80,80]){
  b.box('foot'+x,'bark',[x,2,0],[6,2,10],F,1);
  b.box('post'+x,'bark',[x,42,0],[3,41,3],F,.8);
  b.cone('brace'+x,'bark',[x,62,0],[x*.78,80,0],2.2);
 }
 b.box('beam','bark',[0,82,0],[88,3.2,3.5],F,1);
 for(const [i,height] of [37,45,49,39,43,33,31].entries()){
  const x=(i-3)*22, top=71-(i%3)*2, w=height*.145;
  b.cone('line'+i,'rag',[x,81,0],[x,top-1,0],.85);
  b.ell('hood'+i,'dark',[x,top-3,0],[w*.67,4.7,w*.66],F);
  b.cone('cloth'+i,'dark',[x,top-10,0],[x+(i%2?1:-1),top-height+6,0],w,w*.79);
  for(const z of [-1,1]) b.cone('hem'+i+z,'dark',[x+z*w*.4,top-15,2],[x+z*w*.76,top-height,2],w*.45,w*.22);
 }
 return b.p;
}
function bake(actor,k,i,t,d,mesh,frame){
 const [width,height,ox,oy]=frame;
 const {A,NM}=render(mesh,width,height,ox,oy,2.5,1,materials);
 let l=width,r=-1,top=height,b=-1;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(A[(y*width+x)*4+3]){
  l=Math.min(l,x);r=Math.max(r,x);top=Math.min(top,y);b=Math.max(b,y);
 }
 if(l<1||top<1||r>=width-1||b>=height-1||r<l)throw Error('CLIP or empty: '+[actor,k,i].join('/'));
 const w=r-l+1,h=b-top+1;
 function crop(data){
  const out=Buffer.alloc(w*h*4);
  for(let y=0;y<h;y++)out.set(data.subarray(((top+y)*width+l)*4,((top+y)*width+l+w)*4),y*w*4);
  return out.toString('base64');
 }
 return {n:actor,k:k+'0',i,t,d,w,h,ox:ox-l,oy:oy-top,A:crop(A),N:crop(NM)};
}
function bakeActor(actor,spr){
 const tracks=actor.id.endsWith('_unarmored')?['idle','walk','run',...Object.keys(scenes)]:['idle','walk'];
 for(const k of tracks){
  const loop=!scenes[k], count=loop?(k==='idle'?(actor.custom?1:4):8):8;
  const d=scenes[k]?.[0]??({idle:1.6,walk:.88,run:.60}[k]);
  const frames=Array.from({length:count},(_,i)=>{
   const u=i/(loop?count:count-1);
   return bake(actor.id,k,i,u*d,d,sculpt(actor,k,u),actor.frame||[150,138,70,117]);
  });
  fs.writeFileSync(path.join(spr,actor.id+'-'+k+'.json'),JSON.stringify(frames));
 }
}
// One process per actor, as many at once as there are cores.
async function bakeAll(spr){
 const queue=Object.keys(cast),run=promisify(execFile);
 await Promise.all(Array.from({length:os.availableParallelism()},async()=>{
  for(let id;(id=queue.shift());)await run(process.execPath,[fileURLToPath(import.meta.url),'--actor',id,spr]);
 }));
}
async function build(tmp){
 const spr=path.join(tmp,'frames');fs.mkdirSync(spr);
 await bakeAll(spr);
 const tableau=bake('kael_family_hanged_7','idle',0,0,1,squareTableau(),[202,106,100,92]);
 fs.writeFileSync(path.join(spr,'square.json'),JSON.stringify([tableau]));
 const portraits={
  hero:['hero_unarmored',{}],kael:['kael_unarmored',{}],captain:['army_captain',{}],
  father:['kael_father',{}],mother:['kael_mother',{}],grandpa:['kael_grandpa',{lean:.08,curl:.04,hp:-.16}],
  kael_grief:['kael_unarmored',{lean:.12,curl:.09,hp:.12}],
  kael_vow:['kael_unarmored',{lean:-.1,hp:-.40,shout:1}],
 };
 const flags=[];
 for(const [name,[id,pose]] of Object.entries(portraits)){
  const actor=cast[id], mesh=buildHuman(actor.spec,{...actor.pose,...pose,portrait:1},1.02);
  const head=mesh.find(p=>p.g==='fc'||p.g==='hlm'), zoom=id==='army_captain'?2.22:2.72;
  const [x,y,z]=head.a, oy=29+zoom*(y*Math.cos(.4)-z*Math.sin(.4));
  const shot=render(mesh,72,72,36-zoom*x,oy,2.5,zoom,materials);
  const file=path.join(tmp,'face_'+name+'.png');png(file,72,72,shot.A);
  flags.push('--portrait','face_'+name+'='+file);
 }
 const draft=path.join(tmp,'cast.json');fs.writeFileSync(draft,'{}');
 execFileSync('python3',[path.join(root,'art/finalize-atlas.py'),'--spr-dir',spr,'--out-dir',tmp,
  '--width','1024','--update-assets',draft,...flags],{stdio:'inherit'});
 const dest=path.join(root,'seq1');fs.mkdirSync(dest,{recursive:true});
 fs.copyFileSync(draft,path.join(dest,'seq1-cast.json'));
}
if(process.argv[2]==='--actor')bakeActor(Object.values(cast).find(a=>a.id===process.argv[3]),process.argv[4]);
else{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'varnholde-'));
 try{await build(tmp)}finally{fs.rmSync(tmp,{recursive:true,force:true})}
}
