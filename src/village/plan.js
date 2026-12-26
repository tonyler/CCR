// The village as numbers, from its layout file: where the ground is street, where walls stand, how high the land lies. No graphics in here.
import{cl,mix,ss}from'../rules/ground.ts';import{vn}from'../land.js';
// how much ground a thing takes: width, depth, and the width of the way through if there is one
export const SIZE={v_house_a:[6,4.8],v_house_b:[7,4.6],v_house_c:[4.8,4.6],v_house_tall:[6,5],v_kael_house:[7,4.8],v_gate:[11,2,5.6],v_stall_a:[2.6,1.1],v_stall_b:[2.6,1.1],v_well:[1.9,1.9],v_landmark:[2.2,2.2],v_cart:[2.6,1.2],v_rack:[2.1,.6],v_pell:[.8,.8],v_woodpile:[3,.8],v_barrels:[1.6,.9],v_bench:[1.8,.5],v_hay:[1.9,.7],v_fence:[2,.3],v_lamp:[.3,.3],v_gallows:[4,1.6],v_relic_column:[1.1,1.1],v_cellar:[1.9,1.6],v_board:[1.6,.3],v_shed:[2.9,2.1],v_barn:[7.4,5],v_mill:[4.2,4.2],v_trough:[1.7,.7],v_sacks:[1.5,.9],v_torch:[.4,.4],v_fire:[1.2,1.2]};
export const TOWN=[-43,-33,32.6,20.5]; // the town wall
const EDGE=.9; // how far past the paving a body can still step
const line=(x,z,[a,b],[c,d])=>{const u=c-a,v=d-b,t=cl(((x-a)*u+(z-b)*v)/(u*u+v*v||1));return Math.hypot(x-a-u*t,z-b-v*t)};
// how high hill streets lie. Every street says its height at both ends, and the land between them follows the nearest ones
const climb=J=>(x,z)=>{let a=0,w=0;for(const s of J.streets){const[p,q]=[s.from,s.to],u=q[0]-p[0],v=q[1]-p[1],t=cl(((x-p[0])*u+(z-p[1])*v)/(u*u+v*v||1)),d=Math.max(0,Math.hypot(x-p[0]-u*t,z-p[1]-v*t)-s.width/2),k=1/(d*d*d+.03);a+=k*mix(s.y[0],s.y[1],t);w+=k}return a/w};
export function plan(J,size=SIZE){const T=J.bounds||TOWN,hill=J.streets[0].y&&climb(J);
 const things=[...J.buildings,...J.props],feet=things.filter(o=>size[o.asset]).map(o=>{const[w,d,way=0]=size[o.asset],n=o.n||1;return{x:o.at[0],z:o.at[1],c:Math.cos(o.rot||0),s:Math.sin(o.rot||0),w:w*n/2,d:d/2,way:way/2}});
 // metres past the edge of the paving, negative on it
 const street=(x,z)=>{let d=99;for(const s of J.streets)d=Math.min(d,line(x,z,s.from,s.to)-s.width/2);return d};
 // metres from the nearest wall of a thing, negative inside it
 const wall=(x,z)=>{let m=99;for(const f of feet){const u=x-f.x,v=z-f.z;if(Math.abs(u)>f.w+f.d+2||Math.abs(v)>f.w+f.d+2)continue;const a=Math.abs(f.c*u-f.s*v),b=Math.abs(f.s*u+f.c*v),p=f.way?Math.max(a-f.w,f.way-a):a-f.w,q=b-f.d;m=Math.min(m,Math.max(p,q)<0?Math.max(p,q):Math.hypot(Math.max(p,0),Math.max(q,0)))}return m};
 const out=(x,z)=>Math.max(T[0]-x,x-T[2],T[1]-z,z-T[3]);
 return{street,wall,
  // the square lies a little above the market, and the land climbs outside the wall
  height:(x,z)=>{const s=ss(0,2.5,street(x,z)),o=out(x,z);if(hill)return .3+hill(x,z)+(vn(x*.35+2,z*.35)-.5)*.10+(vn(x*.9,z*.9)-.5)*.3*s+ss(2,9,street(x,z))*(vn(x*.13+9,z*.13)-.4)*1.3;return .36+.7*ss(-3.5,-13,z)+.35*ss(-14,-32,x)+(vn(x*.35+2,z*.35)-.5)*.10+(vn(x*.9,z*.9)-.5)*.22*s+(o>1.5?ss(1.5,12,o)*(1+vn(x*.14,z*.14)*3.4)*(z>18?.25:1):0)},
  path:(x,z)=>cl(street(x,z)+1.05,0,9),
  blocked:(x,z)=>street(x,z)>EDGE||wall(x,z)<0||x>T[2]-.6||x<T[0]+.8||z<T[1]+.8,
  // the street a place is on
  at:(x,z)=>{let b=null,bd=1e9;for(const s of J.streets){const d=line(x,z,s.from,s.to)-s.width/2;if(d<bd-.01){bd=d;b=s}}return b}}}
