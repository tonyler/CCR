// old assets.json + pidx.json -> new, lighter assets.json. Shapes are simplified by at most a hundredth or so of a metre, sorted and squeezed.
import fs from 'fs';import zlib from 'zlib';import {MeshoptSimplifier as M} from 'meshoptimizer';await M.ready;M.useExperimentalFeatures=true;
const[old,pidx,dir,out]=process.argv.slice(2);const a=JSON.parse(fs.readFileSync(old)),P=JSON.parse(fs.readFileSync(pidx));
const B=[0,1,2,3].map(i=>Buffer.from(a['p'+i],'base64'));
const S={idxA:[],idxB:[],px:[],py:[],pz:[],nu:[],nv:[],ao:[],id:[],tn:[]},H=[];let ta=0,tb=0,t0=0;
const zz=v=>v<0?-2*v-1:2*v,push16=(A,v)=>A.push(v);
const oct=n=>{const l=Math.abs(n[0])+Math.abs(n[1])+Math.abs(n[2])||1;let x=n[0]/l,y=n[1]/l;if(n[2]<0){const u=(1-Math.abs(y))*(x<0?-1:1),v=(1-Math.abs(x))*(y<0?-1:1);x=u;y=v}return[Math.round(x*127),Math.round(y*127)]};
for(const k in P){const[o,nv,fo,ni,bi]=P[k],b=B[bi];const p=new Float32Array(nv*3),at=new Float32Array(nv*6),ix=new Uint32Array(ni);
 for(let i=0;i<nv;i++)for(let c=0;c<3;c++){p[i*3+c]=b.readInt16LE(o+i*8+c*2)/2000;at[i*6+c]=b.readInt8(o+nv*8+i*4+c)/127;at[i*6+3+c]=b[o+nv*12+i*4+c]/255}
 for(let i=0;i<ni;i++)ix[i]=b.readUInt16LE(fo+i*2);
 const f=(src,e,w)=>M.simplifyWithAttributes(src,p,3,at,6,w,null,0,e,['ErrorAbsolute'])[0];
 const A=f(ix,.013,[.025,.025,.025,.03,1,1]),L=f(ix,.04,[0,0,0,0,.1,.1]);t0+=ni;ta+=A.length;tb+=L.length;
 const map=new Map(),ord=[],enc=(I,out)=>{for(const v of I){let n=map.get(v);if(n===undefined){n=map.size;map.set(v,n);ord.push(v)}out.push(n)}};
 const ia=[],ib=[];enc(A,ia);enc(L,ib);let hw=0;for(const[I,O]of[[ia,S.idxA],[ib,S.idxB]]){if(I===ib)hw=0;for(const n of I){O.push(Math.max(0,hw)+0-n+(n>hw?1e6:0));if(n>=hw)hw=n+1}}
 // the far list can jump ahead, so it is stored as steps instead
 S.idxB.length-=ib.length;let q=0;for(const n of ib){S.idxB.push(zz(n-q));q=n}
 const l=[0,0,0,0,0,0,0,0];for(const v of ord){const r=[b.readInt16LE(o+v*8),b.readInt16LE(o+v*8+2),b.readInt16LE(o+v*8+4),...oct([at[v*6],at[v*6+1],at[v*6+2]]),b[o+nv*12+v*4],b[o+nv*12+v*4+1],b[o+nv*12+v*4+2]];
  ['px','py','pz','nu','nv','ao','id','tn'].forEach((s,i)=>{S[s].push(zz(r[i]-l[i]<<16>>16));l[i]=r[i]})}
 H.push([k,ord.length,ia.length,ib.length])}
if(S.idxA.some(v=>v<0||v>65535))throw'idx';
const T=[];for(const s in S){const lo=Buffer.alloc(S[s].length),hi=Buffer.alloc(S[s].length);let big=0;S[s].forEach((v,i)=>{v&=65535;lo[i]=v&255;hi[i]=v>>8;big|=hi[i]});T.push(lo,hi)}
const raw=Buffer.concat(T),z=zlib.deflateRawSync(raw,{level:9});
console.log('triangles',t0/3,'->',ta/3,'far',tb/3,'bytes',raw.length,z.length);
const im=(f,t='webp')=>`data:image/${t};base64,`+fs.readFileSync(dir+f).toString('base64');
const n={atlas:a.atlas,pal:Buffer.from(JSON.parse(fs.readFileSync(dir+'pal.json')).flat()).toString('base64'),face_hero:a.face_hero,face_kael:a.face_kael,mat:a.mat,matn:im('matn2.webp'),spr:im('ix.webp'),sprn:im('h4.webp'),shapes:H,geo:z.toString('base64')};
const js=JSON.stringify(n);fs.writeFileSync(out,js);for(const k in n)console.log(k,JSON.stringify(n[k]).length);console.log('total',js.length,'over the wire',zlib.gzipSync(js,{level:9}).length);
