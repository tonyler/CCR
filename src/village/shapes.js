// The things Varnholde is built from, made once when the village loads: houses, stalls, walls, gates and what tells its story.
import*as THREE from'three';
import{vn}from'../land.js';
const STONE=0,PLASTER=1,WOOD=2,BARK=3,EARTH=14,MOSS=6,SLATE=7,IRON=8,LIT=10,CLOTH=11,BONE=12;
let seed=5;const rnd=()=>(seed=seed*16807%2147483647)/2147483647,j=(a=1)=>(rnd()-.5)*a;
class Shape{constructor(){this.P=[];this.N=[];this.M=[];this.I=[];this.top=0}
 // four corners, counter-clockwise from outside
 face(q,id,tint,ao){const[a,b,c]=q,u=b.map((v,i)=>v-a[i]),v=c.map((w,i)=>w-a[i]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n)||1,k=this.P.length/4;
  q.forEach((p,i)=>{this.P.push(...p.map(v=>Math.round(v*2000)),0);this.N.push(...n.map(v=>Math.round(v/l*127)),0);this.M.push(Math.round(255*(Array.isArray(ao)?ao[i]:ao)),id,Math.round(255*tint),0)});this.I.push(k,k+1,k+2);if(q.length>3)this.I.push(k,k+2,k+3)}
 // a box round (x,y,z), turned by rz then ry. y is its middle
 box(x,y,z,w,h,d,id,{t=.5+j(.3),ao=1,low=ao,rz=0,rx=0,ry=0}={}){const m=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx,ry,rz,'YXZ')),c=(a,b,e)=>{const p=new THREE.Vector3(a*w/2,b*h/2,e*d/2).applyMatrix4(m);return[p.x+x,p.y+y,p.z+z]};
  const F=[[[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]],[[1,-1,-1],[-1,-1,-1],[-1,1,-1],[1,1,-1]],[[1,-1,1],[1,-1,-1],[1,1,-1],[1,1,1]],[[-1,-1,-1],[-1,-1,1],[-1,1,1],[-1,1,-1]],[[-1,1,1],[1,1,1],[1,1,-1],[-1,1,-1]],[[-1,-1,-1],[1,-1,-1],[1,-1,1],[-1,-1,1]]];
  for(const f of F)this.face(f.map(p=>c(...p)),id,t,f.map(p=>p[1]<0?low:ao));return this}
 done(){const g=new THREE.BufferGeometry(),add=(n,A,T)=>g.setAttribute(n,new THREE.BufferAttribute(new T(A),4,true));add('position',this.P,Int16Array);add('aN',this.N,Int8Array);add('aM',this.M,Uint8Array);g.setIndex(this.I);
  const b=g.boundingBox=new THREE.Box3(),v=new THREE.Vector3();for(let i=0;i<this.P.length;i+=4)b.expandByPoint(v.set(this.P[i],this.P[i+1],this.P[i+2]).divideScalar(2000));g.boundingSphere=b.getBoundingSphere(new THREE.Sphere());g.near=g.far=g.rf=g;return g}}
// a house: floors [[width,depth,height]...], roof, windows. W are its windows, once lit and once shuttered
function house({floors,roof=SLATE,pitch=.95,door=0,chim=1,side=0,tint=.5}){const s=new Shape(),lit=new Shape(),shut=new Shape();let y=0,smoke;
 const f0=floors[0];s.box(0,-.05,0,f0[0]+.24,1.3,f0[1]+.24,STONE,{t:.35,low:.5});y=.6;
 floors.forEach(([w,d,h],n)=>{const jet=n?.12:0;s.box(0,y+h/2,0,w,h,d,PLASTER,{t:tint,ao:.62,low:n?1:.75});const z=d/2;
  for(const e of[-1,1]){for(const q of[-1,1])s.box(q*(w/2-.06),y+h/2,e*(z-.05),.24,h,.22,WOOD,{t:.25,ao:.9});s.box(0,y+h-.07,e*(z+.01),w+.1,.2,.16,WOOD,{t:.28});s.box(0,y+.08,e*(z+.01),w+.1,.2,.16,WOOD,{t:.22});s.box(e*(w/2+.01),y+h-.07,0,.14,.2,d,WOOD,{t:.25});s.box(e*(w/2+.01),y+h/2,0,.12,h,.2,WOOD,{t:.22})}
  if(n)for(let i=0;i<Math.round(w/.8);i++)s.box(-w/2+.3+i*(w-.6)/(Math.round(w/.8)-1),y-.08,z+.02,.13,.16,.3,WOOD,{t:.2,ao:.8});
  const nw=w>5.5?3:2;for(let i=0;i<nw;i++){const x=(i-(nw-1)/2)*(w/nw)*.98;if(!n&&Math.abs(x-door)<.95)continue;const ww=.74,wh=n?.95:1,wy=y+h*.53;
   for(const q of[-1,1])s.box(x+q*(ww/2+.06),wy,z+.05,.12,wh+.24,.16,WOOD,{t:.2});s.box(x,wy+wh/2+.07,z+.07,ww+.34,.13,.22,WOOD,{t:.32});s.box(x,wy-wh/2-.07,z+.09,ww+.34,.12,.28,WOOD,{t:.4});
   lit.box(x,wy,z+.012,ww,wh,.04,LIT);lit.box(x,wy,z+.05,.05,wh,.04,WOOD,{t:.1});lit.box(x,wy+.08,z+.05,ww,.05,.04,WOOD,{t:.1});for(const q of[-1,1]){lit.box(x+q*(ww/2+.3),wy,z+.09,.4,wh,.05,WOOD,{t:.75,ry:q*-.25});shut.box(x+q*ww/4,wy,z+.07,ww/2-.02,wh,.06,WOOD,{t:.55});shut.box(x+q*ww/4,wy+wh*.28,z+.11,ww/2-.04,.07,.04,IRON)}}
   // slanted beams between the windows
   if(n||w>5.5)for(const q of[-1,1])s.box(q*(w/2-.36),y+h*.5,z+.0,.14,h*.92,.1,WOOD,{t:.25,rz:q*.32})
  if(!n){s.box(door,y+.94,z+.01,1.12,2,.14,WOOD,{t:.12});s.box(door,y+.9,z+.06,.9,1.82,.1,WOOD,{t:.62});for(const q of[.45,1.35])s.box(door,y+q,z+.13,.8,.07,.03,IRON);s.box(door,-.02+.35,z+.45,1.5,.3,.7,STONE,{t:.6});s.box(door,.1,z+.85,1.8,.3,.6,STONE,{t:.5});s.box(door,y+2.12,z+.32,1.6,.1,.8,WOOD,{t:.35,rx:.35})}
  y+=h});
 // a ring of thorn over the door keeps things out. The soldiers tear it down, half of it stays on the nail
 const ring=(o,n)=>{const X=door+.86,Y=2.5,Z=f0[1]/2+.14;o.box(X,Y+.3,Z,.07,.07,.1,IRON);for(let i=0;i<n;i++){const a=1.57+i*Math.PI/5;o.box(X+Math.cos(a)*.2,Y+Math.sin(a)*.2,Z,.15,.055,.06,BARK,{t:.9,rz:a+1.57+j(.2)});o.box(X+Math.cos(a)*.28,Y+Math.sin(a)*.28,Z+.02,.1,.03,.03,BARK,{t:.6,rz:a+.5})}if(n>9){o.box(X-.05,Y-.34,Z+.02,.05,.32,.02,CLOTH);o.box(X+.06,Y-.3,Z+.02,.05,.24,.02,CLOTH)}};ring(lit,10);ring(shut,4);
 const[w,d]=floors.at(-1),W=w/2+.32,D=d/2+.42,R=D*pitch,n=6,a=Math.atan2(R,D),L=Math.hypot(R,D);
 // gable walls, then the roof in overlapping rows of loose pieces
 for(const e of[-1,1]){const p=[[e*(w/2-.02),y-.05,d/2],[e*(w/2-.02),y-.05,-d/2],[e*(w/2-.02),y+d/2*pitch,0]];s.face(e>0?p:[p[1],p[0],p[2]],PLASTER,tint,.7);for(const q of[-1,1])s.box(e*(W-.02),y-.42*pitch+R/2+.06,q*D/2,.14,.24,L+.1,WOOD,{t:.22,rx:q*a})}
 for(const q of[-1,1])for(let i=0;i<n;i++){const k=(i+.5)/n,straw=roof===BARK,m=straw?3:Math.round(w/.75),c=2*W/m;for(let u=0;u<m;u++)s.box(-W+(u+.5)*c,y-.42*pitch+R*k+.1+j(.035),q*D*(1-k),c-(straw?-.05:.03),straw?.24:.10,L/n*1.28,roof,{t:straw?.8+j(.3):.35+j(.5),rx:q*(a-.09)+j(.03),rz:j(.02),ao:1,low:.8})}
 s.box(0,y-.42*pitch+R+.14,0,2*W+.06,.2,.3,roof===SLATE?STONE:WOOD,{t:.4});
 if(chim){const cx=w*.27*chim,cy=y+R*.55;s.box(cx,cy,-d*.16,.75,R*1.25+.7,.7,STONE,{t:.45});s.box(cx,cy+R*.62+.38,-d*.16,.92,.16,.86,STONE,{t:.7});smoke=[cx,cy+R*.62+.6,-d*.16]}
 // scrap iron patched on where the slates are gone
 if(side){s.box(side*w*.22,y-.42*pitch+R*.42+.2,D*.58,1.15,.04,.9,IRON,{rx:a,rz:.06});s.box(side*(w/2+.4),1.1,-.3,.62,1,1.3,WOOD,{t:.4});s.box(side*(w/2+.35),.4,1,.7,.55,.6,WOOD,{t:.6,ry:.3})}
 return{s:s.done(),lit:lit.done(),shut:shut.done(),smoke}}
const wheel=(s,x,y,z,r)=>{for(let i=0;i<8;i++){const a=i*Math.PI/4;s.box(x+Math.cos(a)*r,y+Math.sin(a)*r,z,.13,r*.84,.1,WOOD,{rz:a,t:.3});if(i<4)s.box(x,y,z,.07,r*2,.05,WOOD,{rz:a,t:.45})}};
function stall(k){const s=new Shape();for(const x of[-1.15,1.15])for(const z of[-.45,.5])s.box(x,1.15,z,.1,2.4-z*.3,.1,WOOD,{t:.4,rz:j(.05)});s.box(0,.86,.1,2.5,.09,1.05,WOOD,{t:.7});s.box(0,.45,.55,2.3,.7,.06,WOOD,{t:.45,low:.5});
 for(let i=0;i<7;i++)s.box(-1.14+i*.38,2.28,.12,.37,.05,1.6,(i+k)%2?CLOTH:BONE,{rx:.24+j(.03)});for(let i=0;i<7;i++)s.box(-1.14+i*.38,2.0,.9,.36,.22+j(.08),.03,(i+k)%2?CLOTH:BONE);
 for(let i=0;i<5;i++){const x=-.95+i*.47;if(k)s.box(x,1.02,.2+j(.2),.34,.26,.4,WOOD,{t:.8,ry:j(.4)});else{s.box(x,1,.15,.4,.18,.5,WOOD,{t:.35});for(let q=0;q<5;q++)s.box(x+j(.26),1.12,.15+j(.3),.13,.13,.13,q%2?CLOTH:BONE,{ry:j(3),rx:j(1)})}}s.box(1.5,.35,.3,.6,.7,.6,WOOD,{t:.6,ry:.3,low:.5});return s.done()}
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
export function shapes(){const O={},put=(n,h)=>{if(h.s){O[n]=h.s;O[n+'_lit']=h.lit;O[n+'_shut']=h.shut;SMOKE[n]=h.smoke}else O[n]=h};
 put('v_house_a',house({floors:[[5.5,4.2,1.9],[5.9,4.6,1.7]],door:-1.3,chim:1,side:1,tint:.75}));
 put('v_house_b',house({floors:[[6.5,4.2,2.2]],roof:BARK,pitch:1.15,door:.2,chim:-1,tint:.55}));
 put('v_house_c',house({floors:[[4.3,4,2.1],[4.6,4.2,1.3]],door:.9,chim:-1,side:-1,tint:.35}));
 put('v_house_tall',house({floors:[[5.4,4.4,2.2],[5.7,4.6,1.9],[5.9,4.8,1.8]],door:1.2,chim:1,pitch:1.2,tint:.6}));
 put('v_kael_house',house({floors:[[6.6,4.3,2.3]],door:-.9,chim:1,pitch:1.05,side:1,tint:.25}));
 {const s=new Shape();for(let i=0;i<4;i++)for(let k=0;k<3;k++)s.box(-2.25+i*1.5,.35+k*.95,0,1.53,1,.95+j(.08),STONE,{t:.45+j(.4),low:k?1:.5});for(let i=0;i<4;i++)s.box(-2.2+i*1.5,3.15,.12,.75,.6,.7,STONE,{t:.4+j(.4)});O.v_wall=s.done()}
 {const s=new Shape();for(const q of[-1,1]){for(let k=0;k<5;k++)s.box(q*4.1,.4+k*1.05,0,2.5-k*.05+j(.06),1.1,2.1-k*.04,STONE,{t:.45+j(.3),low:k?1:.5});for(const e of[-.85,0,.85])s.box(q*4.1+e,5.75,.75,.55,.6,.5,STONE);s.box(q*2.95,2.1,.4,.18,3.9,1.5,WOOD,{t:.35,ry:q*.5});s.box(q*4.1,3,1.12,.8,1.7,.04,CLOTH)}for(let i=0;i<7;i++)s.box(-2.4+i*.8,4.55,0,.82,.75,1.6,STONE,{t:.45+j(.4)});s.box(0,4,0,6,.3,1.3,WOOD,{t:.3});O.v_gate=s.done()}
 O.v_stall_a=stall(0);O.v_stall_b=stall(1);
 {const s=new Shape();for(let i=0;i<12;i++)for(let k=0;k<2;k++){const a=(i+k*.5)*Math.PI/6;s.box(Math.cos(a)*.85,.22+k*.42,Math.sin(a)*.85,.32,.42,.44,STONE,{ry:-a,t:.5+j(.4),low:k?1:.5})}s.box(0,.45,0,1.4,.05,1.4,IRON);for(const q of[-1,1]){s.box(q*.95,1.4,0,.14,2.2,.14,WOOD,{t:.4});for(let i=0;i<4;i++)s.box(-1.05+i*.7,2.75,q*.4,.72,.07,1.0,WOOD,{t:.4+j(.3),rx:q*.7})}s.box(0,2.05,0,1.9,.12,.12,WOOD);s.box(.1,1.55,0,.03,.9,.03,BONE);s.box(.1,1.05,0,.3,.32,.3,WOOD,{t:.8});O.v_well=s.done()}
 {const s=new Shape();for(let i=0;i<3;i++)s.box(0,.12+i*.24,0,2.5-i*.5,.26,2.5-i*.5,STONE,{t:.4+j(.3),low:i?1:.6});for(let i=0;i<8;i++)for(let k=0;k<5-(i>3?1:0);k++){const a=i*Math.PI/4;s.box(Math.cos(a)*.34,1.05+k*.62,Math.sin(a)*.34,.3,.62,.3,STONE,{ry:-a,t:.75+j(.15)})}s.box(.35,3.5,.2,.7,.35,.8,STONE,{rz:.4,t:.8});for(let i=0;i<5;i++)s.box(-.5+i*.25,1.6,.72,.03,.5+j(.3),.03,CLOTH);O.v_landmark=s.done()}
 {const s=new Shape();s.box(0,.8,0,2,.1,1.05,WOOD,{t:.55});for(const q of[-1,1]){s.box(0,1.02,q*.52,2,.36,.06,WOOD,{t:.45});wheel(s,.1,.5,q*.62,.5);s.box(1.5,.72,q*.4,1.3,.08,.08,WOOD,{rz:-.12})}for(let i=0;i<7;i++)s.box(-.75+i*.25,1.05+j(.15),j(.4),.45,.35,.5,i%3?BARK:BONE,{t:.7,ry:j(2),rz:j(.5)});O.v_cart=s.done()}
 {const s=new Shape();for(let i=0;i<6;i++)s.box(-.84+i*.335,.5+j(.1),j(.03),.2,1.1,.06,WOOD,{t:.5+j(.5),rz:j(.09),low:.5});for(const y of[.35,.75])s.box(0,y,-.05,2.05,.09,.06,WOOD,{t:.35,rz:j(.03)});O.v_fence=s.done()}
 {const s=new Shape();s.box(0,.15,0,4.2,.9,2.4,WOOD,{t:.4,low:.5});for(let i=0;i<9;i++)s.box(-1.9+i*.475,.65,0,.45,.1,2.5,WOOD,{t:.5+j(.4)});for(const q of[-1,1]){s.box(q*1.5,2.2,0,.2,3.2,.2,WOOD,{t:.3});s.box(q*1.15,3.35,0,.14,1.1,.14,WOOD,{rz:q*.8,t:.3})}s.box(0,3.8,0,3.6,.2,.2,WOOD,{t:.35});for(const x of[-.7,.7])s.box(x,3.3,0,.04,1,.04,BONE);O.v_gallows=s.done()}
 // washing on a line between two posts
 {const s=new Shape();for(const q of[-1,1])s.box(q*1.8,1.1,0,.1,2.3,.1,WOOD,{t:.4});s.box(0,2.1,0,3.6,.02,.02,BONE);[[-1.2,.7,BONE],[-.4,.55,CLOTH],[.35,.8,BONE],[1.15,.6,BONE]].forEach(([x,h,m])=>s.box(x,2.1-h/2,0,.62,h,.03,m,{rx:j(.2)}));O.v_line=s.done()}
 // the root cellar by Kael's house: a bolt on the outside, and old planks that have put out leaves
 {const s=new Shape();for(const q of[-1,1])s.box(q*.95,.3,0,.3,.9,1.8,STONE,{t:.4+j(.2),low:.5});s.box(0,.62,-.85,2.1,.75,.35,STONE,{t:.5});for(let i=0;i<6;i++)s.box(-.7+i*.28,.58,.02,.26,.08,1.75,WOOD,{t:.4+j(.5),rx:.3});for(const z of[-.4,.45])s.box(0,.64-z*.3,z,1.65,.06,.12,IRON,{rx:.3});s.box(0,.72,.1,.9,.09,.11,IRON,{rx:.3});s.box(.3,.6,.32,.2,.22,.08,IRON,{rx:.3});for(let i=0;i<15;i++){const x=-.75+rnd()*1.5,z=-.75+rnd()*1.5;s.box(x,.70-z*.3,z,.17,.04,.11,MOSS,{t:1,ry:rnd()*6,rx:.3+j(.8),rz:j(.8)})}O.v_cellar=s.done()}
 // the notice board: the order, and papers nobody took down
 {const s=new Shape();for(const q of[-1,1])s.box(q*.7,1,0,.13,2.1,.13,WOOD,{t:.35,low:.5});for(let i=0;i<4;i++)s.box(0,.95+i*.27,.04,1.5,.25,.06,WOOD,{t:.4+j(.4)});for(const q of[-1,1])s.box(0,2.12,q*.17,1.8,.07,.42,WOOD,{t:.3,rx:q*.5});s.box(-.22,1.42,.09,.5,.68,.02,BONE,{rz:.03});s.box(-.22,1.24,.11,.13,.13,.02,CLOTH);s.box(.4,1.55,.09,.3,.36,.02,BONE,{rz:-.1});s.box(.36,1.12,.09,.34,.26,.02,BONE,{rz:.08});for(let i=0;i<5;i++)s.box(-.22,1.66-i*.07,.105,.36-(i%2)*.09,.022,.01,IRON);O.v_board=s.done()}
 // grandfather's crow
 {const s=new Shape();s.box(0,.15,0,.17,.16,.3,IRON,{rx:-.3});s.box(0,.26,.14,.13,.13,.14,IRON);s.box(0,.25,.25,.04,.04,.1,BARK);s.box(0,.12,-.22,.12,.04,.22,IRON,{rx:-.2});for(const q of[-1,1]){s.box(q*.1,.16,-.05,.04,.13,.3,IRON,{rx:-.3});s.box(q*.04,.03,0,.02,.1,.02,BARK)}O.v_crow=s.done()}
 yard(O);
 return O}
export const SMOKE={};
