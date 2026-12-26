import fs from 'node:fs';
import { performance } from 'node:perf_hooks';

const root = new URL('../../', import.meta.url);
const layout = JSON.parse(fs.readFileSync(new URL('src/village/varnholde.json', root)));
const ids = ['v_house_a','v_house_b','v_house_c','v_house_tall','v_kael_house','v_wall','v_gate','v_stall_a','v_stall_b','v_well','v_landmark','v_cart','v_rack','v_pell','v_woodpile','v_barrels','v_bench','v_hay','v_fence','v_lamp','v_gallows','v_relic_column','v_cellar','v_board','v_line','v_crow','v_yard_ground'];
const values = [layout.streets.length];
for (const s of layout.streets) values.push(...s.from,...s.to,s.width);
const things = [...layout.buildings,...layout.props];
values.push(things.length);
for (const t of things) values.push(ids.indexOf(t.asset),...t.at,t.rot||0,t.n||1);
values.push(0);
const wasm = fs.readFileSync(new URL('../web/ashen.wasm', import.meta.url));
const {instance} = await WebAssembly.instantiate(wasm);
const B=instance.exports; B.__wasm_call_ctors();
const sizes=[['f64',values.length],['u32',30000],['f32',10000000],['u8',5000000],['i16',1500000],['i8',1500000],['u32',2500000]];
const bytes={f64:8,u32:4,f32:4,u8:1,i16:2,i8:1};
const ptr=sizes.map(([t,n])=>B.blood_alloc(n*bytes[t],16)>>>0);
new Float64Array(B.memory.buffer,ptr[0],values.length).set(values);
const t=performance.now();
B.a_build(ptr[0],values.length,Number(process.argv[2]??1),...sizes.slice(1).flatMap(([,n],i)=>[ptr[i+1],n]));
const d=new Uint32Array(B.memory.buffer,ptr[1],20000);
console.log('build_ms',Math.round(performance.now()-t),'wasm_bytes',wasm.length);
const grass=new Float32Array(B.memory.buffer,ptr[2]+d[24]*4,d[25]);
let near=0,nearSize=0,nearMin=Infinity,nearMax=0,nearY=0,yMin=Infinity,yMax=-Infinity;const sample=[];for(let i=0;i<grass.length;i+=8){if(grass[i]>22&&grass[i]<36&&grass[i+2]>-5&&grass[i+2]<7){near++;nearSize+=grass[i+4];nearMin=Math.min(nearMin,grass[i+4]);nearMax=Math.max(nearMax,grass[i+4]);nearY+=grass[i+1];yMin=Math.min(yMin,grass[i+1]);yMax=Math.max(yMax,grass[i+1]);if(sample.length<8)sample.push([...grass.subarray(i,i+5)]);}}
console.log('grass_total',grass.length/8,'grass_near',near,'near_size',{average:nearSize/near,min:nearMin,max:nearMax},'near_y',{average:nearY/near,min:yMin,max:yMax},'sample',sample);
const groups=new Uint32Array(B.memory.buffer,ptr[1]+d[26]*4,d[27]);
const boxes=new Float32Array(B.memory.buffer,ptr[2]+d[28]*4,d[29]);
let misses=0,inGroups=0;
for(let g=0;g<groups.length/2;g++){
  const first=groups[g*2],count=groups[g*2+1],bb=boxes.subarray(g*6,g*6+6);
  for(let i=first;i<first+count;i++){
    inGroups++;
    if(grass[i*8]<bb[0]||grass[i*8]>bb[3]||grass[i*8+1]<bb[1]||grass[i*8+1]>bb[4]||grass[i*8+2]<bb[2]||grass[i*8+2]>bb[5])misses++;
  }
}
console.log('grass_groups',groups.length/2,'grass_grouped',inGroups,'outside_own_bounds',misses);
const mask=new Uint8Array(B.memory.buffer,ptr[3]+d[52],d[53]);
const maskAt=(x,z)=>{const k=(Math.floor((z+74)*8)*1120+Math.floor((x+70)*8))*4;return [...mask.slice(k,k+4)]};
console.log('mask_samples',{road:maskAt(29,1.15),north:maskAt(29,-2),south:maskAt(29,4),west:maskAt(20,1),grass:maskAt(29,6)});
for(let i=0;i<33;i++) console.log(i,d[i*2],d[i*2+1]);
