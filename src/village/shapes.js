// The things Varnholde is built from, made once when the village loads: houses, stalls, walls, gates and what tells its story.
import*as THREE from'three';
const STONE=0,PLASTER=1,WOOD=2,BARK=3,MOSS=6,SLATE=7,IRON=8,LIT=10,CLOTH=11,BONE=12;
let seed=5;const rnd=()=>(seed=seed*16807%2147483647)/2147483647,j=(a=1)=>(rnd()-.5)*a;
export class Shape{constructor(){this.P=[];this.N=[];this.M=[];this.I=[];this.top=0}
 // four corners, counter-clockwise from outside
 face(q,id,tint,ao){const[a,b,c]=q,u=b.map((v,i)=>v-a[i]),v=c.map((w,i)=>w-a[i]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n)||1,k=this.P.length/4;
  q.forEach((p,i)=>{this.P.push(...p.map(v=>Math.round(v*2000)),0);this.N.push(...n.map(v=>Math.round(v/l*127)),0);this.M.push(Math.round(255*(Array.isArray(ao)?ao[i]:ao)),id,Math.round(255*tint),0)});this.I.push(k,k+1,k+2);if(q.length>3)this.I.push(k,k+2,k+3)}
 // a box round (x,y,z), turned by rz then ry. y is its middle
 box(x,y,z,w,h,d,id,{t=.5+j(.3),ao=1,low=ao,rz=0,rx=0,ry=0}={}){const m=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx,ry,rz,'YXZ')),c=(a,b,e)=>{const p=new THREE.Vector3(a*w/2,b*h/2,e*d/2).applyMatrix4(m);return[p.x+x,p.y+y,p.z+z]};
  const F=[[[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]],[[1,-1,-1],[-1,-1,-1],[-1,1,-1],[1,1,-1]],[[1,-1,1],[1,-1,-1],[1,1,-1],[1,1,1]],[[-1,-1,-1],[-1,-1,1],[-1,1,1],[-1,1,-1]],[[-1,1,1],[1,1,1],[1,1,-1],[-1,1,-1]],[[-1,-1,-1],[1,-1,-1],[1,-1,1],[-1,-1,1]]];
  for(const f of F)this.face(f.map(p=>c(...p)),id,t,f.map(p=>p[1]<0?low:ao));return this}
 done(){return geo(this.P,this.N,this.M,this.I)}}
function geo(P,N,M,I){const g=new THREE.BufferGeometry(),add=(n,A,T)=>g.setAttribute(n,new THREE.BufferAttribute(new T(A),4,true));add('position',P,Int16Array);add('aN',N,Int8Array);add('aM',M,Uint8Array);g.setIndex(I);
 const b=g.boundingBox=new THREE.Box3(),v=new THREE.Vector3();for(let i=0;i<P.length;i+=4)b.expandByPoint(v.set(P[i],P[i+1],P[i+2]).divideScalar(2000));g.boundingSphere=b.getBoundingSphere(new THREE.Sphere());g.near=g.far=g.rf=g;return g}
// shapes made ahead of time by art/yard.mjs, so only ?seq1 downloads them
export const unpack=J=>Object.fromEntries(Object.entries(J).map(([n,q])=>{const[p,a,m,i]=q.map(t=>Uint8Array.from(atob(t),c=>c.charCodeAt(0)).buffer);return[n,geo(new Int16Array(p),new Int8Array(a),new Uint8Array(m),[...new Uint16Array(i)])]}))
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
 {const s=new Shape(),Y=x=>2.25+x*x*.04;for(const q of[-1,1])s.box(q*1.8,1.2,0,.1,2.5,.1,WOOD,{t:.4});for(let x=-1.8;x<1.7;x+=.6)s.box(x+.3,(Y(x)+Y(x+.6))/2,0,.62,.05,.05,BONE,{rz:(Y(x+.6)-Y(x))/.6});
 for(const[c,w,h,m]of[[-1.15,.7,.65,BONE],[-.36,.45,.5,CLOTH],[.4,.75,.8,BONE],[1.23,.5,.5,BONE]])for(let i=0;i<6;i++){const P=(k,b)=>{const x=c+w*(k/6-.5)*(b?1.1:1);return[x,Y(x)-(b?h*(1+.2*Math.sin(k*2+c*5)):.05*Math.sin(k*Math.PI/6)),w*(k/6-.5)*.3+Math.sin(k*2.3+c*7)*(b?.012:0)+b*.2]},q=[P(i,1),P(i+1,1),P(i+1,0),P(i,0)],[u,v]=[i,i+1].map(k=>.8+.2*Math.cos(k*2.3+c*7)),a=[u*.65,v*.65,v,u];s.face(q,m,.5,a);s.face([1,0,3,2].map(k=>[q[k][0],q[k][1],q[k][2]-.05]),m,.5,a)}O.v_line=s.done()}
 // a broken column of the old world: kings with no faces under a crown of leaves
 {const s=new Shape();s.box(0,.12,0,1.1,.5,1.1,STONE,{t:.35,low:.5});s.box(0,.45,0,.9,.2,.9,STONE,{t:.6});for(let i=0;i<8;i++)for(let k=0;k<4-(i>5?1:0);k++){const a=i*Math.PI/4;s.box(Math.cos(a)*.24,.8+k*.52,Math.sin(a)*.24,.25,.52,.25,STONE,{ry:-a,t:.6+j(.2)})}for(let i=0;i<4;i++){const a=i*Math.PI/2+.4,c=Math.cos(a),n=Math.sin(a);s.box(c*.4,1.42,n*.4,.12,.36,.26,STONE,{ry:-a,t:.9});for(const q of[-.1,0,.1])s.box(c*.44-n*q,1.66+(q?0:.05),n*.44+c*q,.05,.17,.08,MOSS,{ry:-a,t:.8})}s.box(.62,.2,.42,.42,.36,.4,STONE,{rz:.5,ry:.6,t:.6});O.v_relic_column=s.done()}
 // the root cellar by Kael's house: a bolt on the outside, and old planks that have put out leaves
 {const s=new Shape();for(const q of[-1,1])s.box(q*.95,.3,0,.3,.9,1.8,STONE,{t:.4+j(.2),low:.5});s.box(0,.62,-.85,2.1,.75,.35,STONE,{t:.5});for(let i=0;i<6;i++)s.box(-.7+i*.28,.58,.02,.26,.08,1.75,WOOD,{t:.4+j(.5),rx:.3});for(const z of[-.4,.45])s.box(0,.64-z*.3,z,1.65,.06,.12,IRON,{rx:.3});s.box(0,.72,.1,.9,.09,.11,IRON,{rx:.3});s.box(.3,.6,.32,.2,.22,.08,IRON,{rx:.3});for(let i=0;i<15;i++){const x=-.75+rnd()*1.5,z=-.75+rnd()*1.5;s.box(x,.70-z*.3,z,.17,.04,.11,MOSS,{t:1,ry:rnd()*6,rx:.3+j(.8),rz:j(.8)})}O.v_cellar=s.done()}
 // the notice board: the order, and papers nobody took down
 {const s=new Shape();for(const q of[-1,1])s.box(q*.7,1,0,.13,2.1,.13,WOOD,{t:.35,low:.5});for(let i=0;i<4;i++)s.box(0,.95+i*.27,.04,1.5,.25,.06,WOOD,{t:.4+j(.4)});for(const q of[-1,1])s.box(0,2.12,q*.17,1.8,.07,.42,WOOD,{t:.3,rx:q*.5});s.box(-.22,1.42,.09,.5,.68,.02,BONE,{rz:.03});s.box(-.22,1.24,.11,.13,.13,.02,CLOTH);s.box(.4,1.55,.09,.3,.36,.02,BONE,{rz:-.1});s.box(.36,1.12,.09,.34,.26,.02,BONE,{rz:.08});for(let i=0;i<5;i++)s.box(-.22,1.66-i*.07,.105,.36-(i%2)*.09,.022,.01,IRON);O.v_board=s.done()}
 // grandfather's crow
 {const s=new Shape();s.box(0,.15,0,.17,.16,.3,IRON,{rx:-.3});s.box(0,.26,.14,.13,.13,.14,IRON);s.box(0,.25,.25,.04,.04,.1,BARK);s.box(0,.12,-.22,.12,.04,.22,IRON,{rx:-.2});for(const q of[-1,1]){s.box(q*.1,.16,-.05,.04,.13,.3,IRON,{rx:-.3});s.box(q*.04,.03,0,.02,.1,.02,BARK)}O.v_crow=s.done()}
 return O}
export const SMOKE={};
