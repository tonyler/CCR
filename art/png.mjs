import zlib from 'zlib';import fs from 'fs';
const T=new Uint32Array(256).map((_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0});
const crc=b=>{let c=~0;for(const x of b)c=T[(c^x)&255]^(c>>>8);return(~c)>>>0};
const chunk=(t,d)=>{const l=Buffer.alloc(4);l.writeUInt32BE(d.length);const b=Buffer.concat([Buffer.from(t),d]);const c=Buffer.alloc(4);c.writeUInt32BE(crc(b));return Buffer.concat([l,b,c])};
export function png(f,w,h,px){ // rgba
 const h0=Buffer.alloc(13);h0.writeUInt32BE(w,0);h0.writeUInt32BE(h,4);h0[8]=8;h0[9]=6;
 const best=[0,2].map(ft=>{const raw=Buffer.alloc((w*4+1)*h);for(let y=0;y<h;y++){const o=y*(w*4+1);raw[o]=ft;for(let x=0;x<w*4;x++){const v=px[y*w*4+x];raw[o+1+x]=ft&&y?(v-px[(y-1)*w*4+x])&255:v}}return zlib.deflateSync(raw,{level:9})}).sort((a,b)=>a.length-b.length)[0];
 fs.writeFileSync(f,Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',h0),chunk('IDAT',best),chunk('IEND',Buffer.alloc(0))]))}
export function upscale(w,h,px,k,bg){const o=new Uint8ClampedArray(w*h*k*k*4);for(let y=0;y<h*k;y++)for(let x=0;x<w*k;x++){const i=((y/k|0)*w+(x/k|0))*4,j=(y*w*k+x)*4,a=px[i+3]/255;for(let c=0;c<3;c++)o[j+c]=px[i+c]*a+bg[c]*(1-a);o[j+3]=255}return o}
