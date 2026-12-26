// Kael's yard props. node art/yard.mjs writes assets/chapter1/yard.json, which only ?seq1 loads.
import fs from'node:fs';import{Shape}from'../src/village/shapes.js';import{vn}from'../src/land.js';
const STONE=0,WOOD=2,BARK=3,IRON=8,CLOTH=11,BONE=12,EARTH=14; // material ids of the prop shader
let seed=5;const rnd=()=>(seed=seed*16807%2147483647)/2147483647,j=(a=1)=>(rnd()-.5)*a;
// ---- Kael's yard: the worn earth the two of them spar on, and what a family leaves lying about
// the middle of the earth patch; its entry in the layout file must say the same place
const YARD=[-33,4.4];
function yard(O){const at=(x,z)=>(vn(x*.35+2,z*.35)-.5)*.10+(vn(x*.9,z*.9)-.5)*.02,mid=at(...YARD);
 // trodden earth, cell by cell so it lies on the uneven paving, with a ragged rim
 {const s=new Shape(),n=.36,edge=(x,z)=>Math.hypot(x/3.5,z/2.7)+(vn(x*1.3+9,z*1.3)-.5)*.42+(vn(x*3.1,z*3.1+4)-.5)*.2,Y=(x,z)=>at(YARD[0]+x,YARD[1]+z)-mid+.035;
  for(let x=-4.3;x<4.3;x+=n)for(let z=-3.4;z<3.4;z+=n){const e=edge(x+n/2,z+n/2);if(e>1)continue;const q=[[x,z+n],[x+n,z+n],[x+n,z],[x,z]],worn=Math.hypot((x+.2)/2,z/1.4)<1?.16:0;
   s.face(q.map(([a,b])=>[a,Y(a,b),b]),EARTH,.66+worn+(vn(x*.8,z*.8)-.5)*.3,q.map(([a,b])=>edge(a,b)>.86?.72:.95))}
  // stones kicked to the rim, and straw that blew off the bales
  for(let i=0;i<46;i++){const a=i*2.4,k=.96+j(.18),x=Math.cos(a)*3.5*k,z=Math.sin(a)*2.7*k,w=.09+rnd()*.14;s.box(x,Y(x,z)+w*.2,z,w,w*.55,w*(1+j(.5)),STONE,{t:.45+j(.5),ry:j(3),low:.55})}
  for(let i=0;i<28;i++){const x=1.4+j(3.8)+j(1.2),z=j(4.4);if(edge(x,z)<1.05)s.box(x,Y(x,z)+.012,z,.2+j(.1),.012,.022,BARK,{ry:j(3.1),t:1.4})}
  O.v_yard_ground=s.done()}
 // a wooden practice sword, hilt up
 const sword=(s,x,y,z,rz)=>{const u=Math.sin(-rz),v=Math.cos(rz),p=(d,w,h,dp,id,t)=>s.box(x+u*d,y+v*d,z,w,h,dp,id,{t,rz});p(0,.085,.86,.045,WOOD,.95);p(.47,.34,.07,.08,WOOD,.6);p(.64,.07,.28,.07,BARK,.75);p(.82,.11,.1,.09,WOOD,.5)};
 // rack: two posts and two rails, three swords, a padded coat over one end
 {const s=new Shape();for(const q of[-1,1]){s.box(q*.95,.72,0,.14,1.5,.14,WOOD,{t:.3,low:.5});s.box(q*.95,.08,0,.2,.16,.7,WOOD,{t:.2});s.box(q*.95,1.5,0,.19,.08,.19,WOOD,{t:.6})}
  for(const y of[.42,1.12])s.box(0,y,0,2.05,.1,.1,WOOD,{t:.4});[[-.5,.1],[-.12,-.06],[.27,.13]].forEach(([x,r])=>sword(s,x,.6,.11,r));
  s.box(.72,1.0,.09,.46,.5,.07,CLOTH,{t:.4,rz:.04});s.box(.72,1.19,.02,.48,.12,.24,CLOTH,{t:.55});for(let i=0;i<3;i++)s.box(.6+i*.12,.98,.135,.025,.44,.015,BARK,{t:.8});O.v_rack=s.done()}
 // the post they have both been hitting since they could lift a stick
 {const s=new Shape();for(let i=0;i<7;i++){const a=i*.9;s.box(Math.cos(a)*.34,.08,Math.sin(a)*.34,.26,.2,.22,STONE,{ry:-a,t:.5+j(.4),low:.55})}
  for(const r of[0,.785])s.box(0,.82,0,.27,1.66,.27,BARK,{t:.65,ry:r,low:.55});s.box(0,1.67,0,.3,.06,.3,WOOD,{t:.75,ry:.4});
  for(const[y,n]of[[1.28,4],[.72,3]])for(let i=0;i<n;i++)s.box(0,y+i*.07,0,.37+j(.02),.05,.37+j(.02),BONE,{ry:.4+j(.2),t:.3});
  s.box(0,1.05,.02,.92,.1,.1,WOOD,{t:.45,rz:-.06});for(const[y,r]of[[1.48,.5],[1.0,-.4],[.56,.3]])s.box(.02,y,.19,.22,.03,.02,WOOD,{t:.95,rz:r});O.v_pell=s.done()}
 // split logs stacked for winter, and the block with the hatchet left in it
 {const s=new Shape(),log=(x,y)=>{const d=.25+j(.05);for(const r of[0,.785])s.box(x,y,j(.05),d,d,.72,BARK,{t:.55+j(.4),rz:r,low:.7});s.box(x,y,.365+j(.03),d*.72,d*.72,.02,WOOD,{t:.85+j(.2),rz:j(1.5)})};
  [7,6,5,3].forEach((n,k)=>{for(let i=0;i<n;i++)log(-1.15+(i+(7-n)/2)*.29+j(.04),.15+k*.25)});for(const q of[-1,1])s.box(q*1.12-.28,.5,0,.1,1.05,.1,WOOD,{t:.25,rz:q*-.04});
  for(const r of[0,.785])s.box(1.3,.24,.15,.5,.5,.5,BARK,{t:.4,ry:r,low:.5});s.box(1.3,.5,.15,.46,.03,.46,WOOD,{t:.8,ry:.4});s.box(1.42,.72,.15,.07,.56,.07,WOOD,{t:.55,rz:-.55});s.box(1.28,.56,.15,.2,.2,.05,IRON,{rz:-.55});
  for(let i=0;i<5;i++)s.box(1.05+j(.9),.06,.6+j(.3),.34,.09,.11,WOOD,{t:.7+j(.4),ry:j(2)});O.v_woodpile=s.done()}
 // two rain barrels and a bucket
 {const s=new Shape(),barrel=(x,z,r,h,t)=>{for(let i=0;i<10;i++){const a=i*Math.PI/5;for(const[y,k,q]of[[.17,.9,1],[.5,1,0],[.83,.9,-1]])s.box(x+Math.cos(a)*r*k,y*h,z+Math.sin(a)*r*k,.07,h*.35,r*.66*k,WOOD,{t:t+j(.3),ry:-a,low:q>0?.55:.9})}
   for(const[y,k]of[[.12,.93],[.34,1.02],[.66,1.02],[.9,.93]])for(let i=0;i<10;i++){const a=i*Math.PI/5;s.box(x+Math.cos(a)*(r*k+.035),y*h,z+Math.sin(a)*(r*k+.035),.02,.05,r*.68*k,IRON,{ry:-a})}
   for(const a of[0,.785])s.box(x,h*.93,z,r*1.35,.04,r*1.35,IRON,{ry:a})};
  barrel(-.42,0,.36,1,.4);barrel(.36,-.08,.31,.86,.55);s.box(.42,.14,.46,.3,.28,.3,WOOD,{t:.65,ry:.4,low:.6});s.box(.42,.26,.46,.33,.035,.33,IRON,{ry:.4});s.box(.42,.38,.46,.34,.02,.02,IRON,{ry:.4});O.v_barrels=s.done()}
 // the bench by the door, with supper half carried out
 {const s=new Shape();s.box(0,.46,0,1.8,.09,.48,WOOD,{t:.65});for(const q of[-1,1]){s.box(q*.72,.22,0,.13,.44,.42,WOOD,{t:.3,low:.5})}s.box(0,.2,0,1.44,.07,.07,WOOD,{t:.3});
  s.box(.42,.515,0,.62,.015,.5,BONE,{t:.6});s.box(.42,.45,.25,.62,.14,.012,BONE,{t:.45});for(const[x,y,w,h]of[[.26,.6,.2,.16],[.26,.72,.11,.08],[.26,.78,.14,.04]])s.box(x,y,-.04,w,h,w,BARK,{t:.95,ry:.5});
  for(const x of[.52,.67])s.box(x,.55,.08,.12,.06,.12,WOOD,{t:.95,ry:x*3});s.box(-.34,.57,0,.38,.13,.2,WOOD,{t:1,ry:-.3});s.box(-.34,.64,0,.3,.05,.14,WOOD,{t:.85,ry:-.3});s.box(-.68,.53,.03,.34,.05,.36,CLOTH,{t:.5,ry:.2});O.v_bench=s.done()}
 // straw bales
 {const s=new Shape(),bale=(x,y,z,ry)=>{s.box(x,y,z,.92,.46,.56,BARK,{t:1.3,ry,low:.6});for(const q of[-.24,.24])s.box(x+Math.cos(ry)*q,y,z-Math.sin(ry)*q,.04,.48,.58,WOOD,{t:.25,ry});
    for(let i=0;i<22;i++){const u=j(.9),w=j(.52);s.box(x+Math.cos(ry)*u+Math.sin(ry)*w,y+.235+j(.03),z-Math.sin(ry)*u+Math.cos(ry)*w,.18+j(.08),.012,.02,BONE,{ry:ry+j(1.2),t:.6})}};
  bale(-.45,.23,0,.12);bale(.5,.23,.06,-.2);bale(.02,.68,0,.04);O.v_hay=s.done()}}
const O={};yard(O);
const b64=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength).toString('base64');
fs.writeFileSync('assets/chapter1/yard.json',JSON.stringify(Object.fromEntries(Object.entries(O).map(([n,g])=>[n,[g.attributes.position,g.attributes.aN,g.attributes.aM,{array:new Uint16Array(g.index.array)}].map(x=>b64(x.array))]))));
for(const[n,g]of Object.entries(O))console.log(n,g.index.count/3,'triangles');
