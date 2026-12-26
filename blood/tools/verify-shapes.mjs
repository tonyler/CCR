// unpacks the real shapes with Blood (wasm) and with the game's own JS, then compares every byte
import fs from 'node:fs';import zlib from 'node:zlib';
const root=process.argv[2],A=JSON.parse(fs.readFileSync(root+'/assets/assets.json'));
const {instance}=await WebAssembly.instantiate(fs.readFileSync(root+'/blood/web/ashen.wasm'),{}),B=instance.exports;B.__wasm_call_ctors();
const alloc=n=>B.blood_alloc(n,16)>>>0,view=(T,p,n)=>new T(B.memory.buffer,p,n);
const packed=Buffer.from(A.geo,'base64'),sizes=A.shapes.flatMap(s=>s.slice(1));
const tot=[0,1,2].map(i=>A.shapes.reduce((t,s)=>t+s[i+1],0)),[nv,na,nb]=tot;
const p=alloc(packed.length),s=alloc(sizes.length*4),P=alloc(nv*8),N=alloc(nv*4),M=alloc(nv*4),I=alloc(na*2),F=alloc(nb*2);
view(Uint8Array,p,packed.length).set(packed);view(Uint32Array,s,sizes.length).set(sizes);
let t=performance.now();const got=B.a_unpack(p,packed.length,s,sizes.length,P,nv*4,N,nv*4,M,nv*4,I,na,F,nb);const wasmMs=performance.now()-t;
// reference: the same steps as mkProps in src/game.js
t=performance.now();const u=zlib.inflateRawSync(packed);let q=0;const take=n=>{const a=new Uint16Array(n);for(let i=0;i<n;i++)a[i]=u[q+i]|u[q+n+i]<<8;q+=2*n;return a};
const [ia,ib]=[take(na),take(nb)],V=[...Array(8)].map(()=>take(nv)),zz=v=>v&1?-(v+1>>1):v>>1;
const rP=new Int16Array(nv*4),rN=new Int8Array(nv*4),rM=new Uint8Array(nv*4),rI=new Uint16Array(na),rF=new Uint16Array(nb);let v0=0,a0=0,b0=0;
for(const[,n,a,b]of A.shapes){const l=[0,0,0,0,0,0,0,0];for(let i=0;i<n;i++){for(let c=0;c<8;c++)l[c]=(l[c]+zz(V[c][v0+i]))<<16>>16;const k=(v0+i)*4;rP.set(l.slice(0,3),k);let x=l[3]/127,y=l[4]/127;const z=1-Math.abs(x)-Math.abs(y);if(z<0){const X=(1-Math.abs(y))*(x<0?-1:1);y=(1-Math.abs(x))*(y<0?-1:1);x=X}const d=127/(Math.hypot(x,y,z)||1);rN.set([Math.round(x*d),Math.round(y*d),Math.round(z*d)],k);rM.set(l.slice(5),k)}
 let h=0,pr=0;for(let i=0;i<a;i++){const m=rI[a0+i]=h-ia[a0+i];if(m>=h)h=m+1}for(let i=0;i<b;i++)rF[b0+i]=pr+=zz(ib[b0+i]);v0+=n;a0+=a;b0+=b}
const jsMs=performance.now()-t,diff=(x,y)=>{let d=0;for(let i=0;i<y.length;i++)d+=x[i]!==y[i];return d};
console.log({shapes:A.shapes.length,vertices:got,indices:na+nb,differences:{pos:diff(view(Int16Array,P,nv*4),rP),nrm:diff(view(Int8Array,N,nv*4),rN),mat:diff(view(Uint8Array,M,nv*4),rM),near:diff(view(Uint16Array,I,na),rI),far:diff(view(Uint16Array,F,nb),rF)},wasmMs:+wasmMs.toFixed(1),jsMs:+jsMs.toFixed(1),imports:WebAssembly.Module.imports(new WebAssembly.Module(fs.readFileSync(root+'/blood/web/ashen.wasm'))).length});
