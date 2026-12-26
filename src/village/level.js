// Sequence 1, the living village: ?seq1 in the address. Everything about Varnholde that the page sees is in here; game.js only asks.
// Two places, one page load each: the town, then the farm hill above it. ?seq1 goes on from the last checkpoint, ?seq1=new begins again.
// To look at one part on its own, without touching the saved way: ?seq1=dusk, home, city or hills, the last two also with &at=2.
import*as L from'../land.js';import{DECKS,cl,mix,ss}from'../rules/ground.ts';import{plan}from'./plan.js';import{Folk}from'./folk.js';import{SMOKE,shapes,unpack}from'./shapes.js';import{legs}from'./fights.js';import{bagScreen}from'./bag.js';import{Bag}from'../rules/bag.ts';import{talk}from'../cutscenes/runner.js';import{open as openScene}from'../cutscenes/bridge.js';
const DAY={dead:'',skt:[1.10,.98,.84],ray:[1,.72,.40],grade:[1.02,1,.96],sun:[3.6,2.5,1.42],sky:[.235,.300,.385],gnd:[.115,.095,.085],fog:[.150,.120,.100]},
DUSK={dead:'',skt:[.70,.84,1.18],ray:[.62,.62,.95],grade:[1.04,1.05,1.14],sun:[1.25,1.30,1.90],sky:[.300,.370,.600],gnd:[.150,.140,.190],fog:[.090,.110,.190]},
// the hill: the last light at the bottom, full night at the mill
EVE={skt:[.78,.80,1.10],ray:[.80,.60,.74],grade:[1.05,1.02,1.10],sun:[1.62,1.22,1.46],sky:[.300,.325,.520],gnd:[.150,.130,.170],fog:[.120,.105,.170]},
NIGHT={skt:[.48,.64,1.10],ray:[.38,.48,.95],grade:[1.02,1.05,1.20],sun:[.66,.86,1.56],sky:[.185,.250,.470],gnd:[.090,.095,.160],fog:[.040,.058,.125]};
// what stands in the town only for the way home: the shed with the old chest
const SHED={asset:'v_shed',at:[-27.9,-2.75]},CHEST=[-27.9,-2.15],LINE=[[-1.5,-6.6],[0,-6.9],[1.5,-6.6]];
// the way so far, kept in this browser: {v, map, step, at, bag}
const KEY='ashen.seq1',saved=()=>{try{const d=JSON.parse(localStorage.getItem(KEY));return d&&d.v===1&&['town','hills'].includes(d.map)&&['home','go'].includes(d.step)&&Number.isInteger(d.at)&&d.at>=0?d:null}catch(_){return null}},keep=d=>{try{d?localStorage.setItem(KEY,JSON.stringify({v:1,...d})):localStorage.removeItem(KEY)}catch(_){}};
// every thing found gets a number of its own, for good
const uid=()=>[...crypto.getRandomValues(new Uint32Array(3))].map(n=>n.toString(36)).join('');
// which pictures an actor of a scene file wears
const WEAR=a=>({kael_family_hanged_7:'hanged',cinder_hound:'hound'}[a]||a.replace(/^kael_sibling_/,'sib_').replace(/^(kael|army|villager)_/,''));
const FACES='assets/chapter1/portraits/',face=p=>FACES+p.toLowerCase().replaceAll(' ','_')+'.webp',$=q=>document.querySelector(q);
export async function open({img}){
 const get=async u=>{const r=await fetch(u);if(!r.ok)throw Error(u+' '+r.status);return r.json()};
 const Q=new URLSearchParams(location.search),part=Q.get('seq1'),test=['dusk','home','city','hills'].includes(part);if(part==='new'){keep(null);history.replaceState(null,'','?seq1')}
 let sv=test?{map:part==='hills'?'hills':'town',step:part==='home'?'home':part==='dusk'?'walk':'go',at:Math.max(0,parseInt(Q.get('at'))||0)}:saved();const hills=sv?.map==='hills';
 const[J0,T,S,cast,yardJ,raid,square,wayout,pic,picN]=await Promise.all([...[hills?'src/village/hills':'src/village/varnholde','src/village/story','content/chapters/sequence-1','assets/chapter1/cast','assets/chapter1/yard',...hills?[]:['content/scenes/prologue-yard-raid','content/scenes/prologue-square','content/scenes/prologue-way-out']].map(u=>get(u+'.json')),...hills?[0,0,0]:[],img('assets/chapter1/cast.webp'),img('assets/chapter1/cast_n.webp')]);
 for(const p of['hero','kael calm','kael grief',...hills?[]:['kael sky vow','father','mother','grandpa','captain']])img(face(p)).catch(()=>{});
 const J=hills?J0:{...J0,props:[...J0.props,SHED]},NAMES={...S.names,...T.names},F0=legs(T,S)[hills?'hills':'town'],bag=Bag.load(sv?.bag);if(sv&&sv.at>=F0.length)sv.at=0;if(sv?.step==='go'&&!bag.full())for(const i of S.items){bag.take(i.id,uid());bag.equip(i.id)}
 const pl=plan(J),trig=id=>J.triggers.find(t=>t.id===id),trig2=J.stages.square?.at,yardless=(x,z,u,w)=>z>-23.8&&w<-24&&Math.min(Math.abs(x),Math.abs(u))<2.7?(u<0||u===0&&x<0?-1:1):0,yard=J.stages.yard?.at;let g,f,folk,ui,lit=[],shut=[],smoke=[],tags=[],smT=0,frame3,scene=null,step=sv?sv.step:'arrive',at=sv?sv.at:0,mood='day',calm=0,moT=0,heard=false,ch=null,sails=null,spin=0;
 const save=()=>{if(!test)keep({map:hills?'hills':'town',step,at,bag:bag.save()})},go=(to,then)=>{try{sessionStorage.setItem('ashen.go','1')}catch(_){}location.href=location.pathname+'?seq1'+(to?'='+to:'');then&&then()};
 // straight on after the walk from one place to the next: no title in between
 let auto=false;try{auto=sessionStorage.getItem('ashen.go')==='1';sessionStorage.removeItem('ashen.go')}catch(_){}
 // step: arrive, yard, spar, spared, raid, walk (no way through the soldiers), lane, square, bell, home, take, bag, ready, wayout,
 //       go (on the way to fight or fire number at), fight, felled, leave, out, end
 // ---- the farm hill: steps, dry stone under every terrace, fields, orchards and the outer wall
 function hill(){const R=g.rnd,open=(x,z,d=1.2,w=.8)=>pl.street(x,z)>d&&pl.wall(x,z)>w;
  for(const s of J.streets){const[a,b]=s.from,u=s.to[0]-a,v=s.to[1]-b,l=Math.hypot(u,v),X=u/l,Z=v/l,r=Math.atan2(-Z,X);
   if(s.steps)for(let d=.2;d<l;d+=.62)g.prop('v_step',a+X*d,b+Z*d,r+Math.PI/2,1,{na:1,sx:s.width/3.7});
   // the side towards us shows its wall
   else if(Math.max(...s.y)>1.5){const q=X>0?1:-1;for(let d=-1;d<l+1;d+=2.02){const e=s.width/2+1.25,x=a+X*d-Z*q*e,z=b+Z*d+X*q*e;if(!open(x,z,.95,.3)||L.top(x,z+1.6)>L.top(x,z-1.2)-.25)continue;g.prop('v_terrace',x,z,X>0?r:r+Math.PI,1,{y:Math.min(L.top(x,z),L.top(x,z-1.2)-1.06),ao:.9})}}}
  let nth=0;for(const[x,z,w,d,k]of J.fields)if(k==='crop'&&nth++%3===2){for(let b=-d/2;b<=d/2;b+=1.25)for(let a=-w/2;a<=w/2;a+=.95)if(open(x+a,z+b,1.5,1))g.bush(x+a+R()*.15,z+b,.34+R()*.08)}
   else if(k==='crop'){for(let b=-d/2;b<=d/2;b+=1.2)for(let a=-w/2;a<=w/2;a+=2)if(open(x+a,z+b,1.5,1))g.prop('v_crop',x+a+R()*.2,z+b,(R()-.5)*.12,.95+R()*.25,{na:1})}
   else for(let b=-d/2;b<=d/2+.1;b+=2.9)for(let a=-w/2;a<=w/2+.1;a+=2.9)if(open(x+a,z+b,1.5,1))g.tree(x+a+(R()-.5)*.5,z+b+(R()-.5)*.5,R()*3|0,.5+R()*.12);
  const wall=(x,z,r)=>g.prop('v_wall',x,z,r,1,{ao:2.2,y:L.top(x,z)-.1}),[x0,z0,x1]=[-46.4,-46,44];for(let x=x0+3;x<x1+1;x+=5.9)if(Math.abs(x)>7.4)wall(x,z0,0);for(const q of[-1,1])wall(q*8.3,z0,0);for(let z=z0+3;z<24;z+=5.9){wall(x0,z,Math.PI/2);wall(x1,z,-Math.PI/2)}
  const field=(x,z)=>J.fields.some(q=>Math.abs(x-q[0])<q[2]/2+1&&Math.abs(z-q[1])<q[3]/2+1);
  for(let i=0,n=0;i<5200&&n<330;i++){const x=-58+R()*114,z=-56+R()*88,out=z<z0-2||x<x0-2||x>x1+2;if(!open(x,z,1.7,1.3)||field(x,z)||Math.abs(z-z0)<2||Math.abs(x)<4&&z<z0)continue;n++;const q=R();if(out)q<.4?g.pine(x,z,.9+R()*.4):g.tree(x,z,n%3,.8+R()*.3);else if(q<.2&&pl.street(x,z)>2.4)g.tree(x,z,n%3,.55+R()*.2);else if(q<.62)g.bush(x,z,.4+R()*.45);else g.prop('rk'+(q<.8?1:3),x,z,R()*6,.25+R()*.45,{ao:.6})}}
 // the colours of the hill follow the way up
 const night=y=>{const k=ss(.8,5.4,y);for(const n in NIGHT)g.RG[0][n]=NIGHT[n].map((v,i)=>mix(EVE[n][i],v,k))};
 // what is in the bag goes on: the numbers for the fight, and for both of them the pictures in armour
 const arm=()=>{const q=bag.stats();Object.assign(f,{edge:q.edge,coat:q.coat});if(!f.spar&&f.hero.gear!==q.gear&&!f.equip(q.gear))f.hero.gear=q.gear;for(const e of[f.hero,f.kael])e.s.wear(bag.full()?g.steel:null)};
 const found=n=>{const w=S.bag_lesson.find(q=>q.id===n);return w};
 const still=[],temps=[],veil={v:1,to:1,sp:1},say=t=>{const d=$('#dlg');if(!t){d.classList.remove('on');$('#advance').hidden=true;return}const p=$('#face');p.hidden=!t.portrait;if(t.portrait)p.src=face(t.portrait);$('#who').textContent=NAMES[t.who]||'';$('#txt').textContent=t.text;$('#advance').hidden=false;d.classList.add('on')};
 const fadeTo=(to,dur=.6)=>{veil.to=to;veil.sp=1/Math.max(.05,dur);if(!dur)frame3.style.opacity=veil.v=to};
 // the names that come up on the way, one for each kind of street
 const names=[...new Set(J.streets.map(s=>s.name||s.id))];
 const queue=[],V={J,T,pl,dark:()=>veil.v>.95,pack:{atlas:cast.atlas,pal:cast.pal,pic,picN},face,auto,hills,bag,ui:()=>ui,get start(){return step==='arrive'||step==='yard'?[29,.6]:step==='go'?F0[at].back:step==='out'?[0,-37]:step==='home'?[.4,-15.6]:[yard[0]+1,yard[1]]},get kael(){const[x,z]=V.start;return step==='arrive'||step==='yard'?[yard[0]-1,yard[1]]:[x-1.2,z+.3]},get folk(){return folk},get step(){return step},get at(){return at},get mood(){return mood},get glow(){return mood==='day'?1:hills?2.1:1.8},get scene(){return scene},still,temps,
  names:names.map((n,i)=>[n.toUpperCase(),i?'':hills?'Varnholde, after dark':'Varnholde, before the bells']),
  where:(x,z)=>Math.max(0,names.indexOf((s=>s.name||s.id)(pl.at(x,z)))),
  lay(){for(const d of DECKS)d[0]=d[1]=1e4;for(const m of L.MOUTHS)m[0]=m[1]=1e4;L.lay(pl)},
  // ---- what stands in the village. h: game.js's own ways to put things down
  world(h){g=h;Object.assign(g.shapes,shapes(),unpack(yardJ));Object.assign(g.RG[0],DAY);for(const n of['v_shed','v_step','v_terrace','v_crop','v_sails'])if(!g.shapes[n])throw Error(n);
   for(const o of[...J.buildings,...J.props]){const n=o.n||1,[x,z]=o.at,r=o.rot||0,c=Math.cos(r),s=Math.sin(r),at=(a,b)=>[x+c*a+s*b,z-s*a+c*b];if(o.asset==='v_lamp'){g.lamp(x,z,r);continue}if(o.asset==='v_fire'){g.wayfire(x,z);continue}if(o.asset==='v_torch'){g.prop('v_torch',x,z,0,1,{ao:.5});g.fire(x,L.top(x,z)+1.72,z+.03,.5,6,[3.2,1.3,.36]);continue}if(!g.shapes[o.asset])continue;
    for(let i=0;i<n;i++){const[px,pz]=at((i-(n-1)/2)*2,0),big=/house|gate|barn|mill/.test(o.asset),y=big?Math.min(...[[-3,-2],[3,-2],[-3,2],[3,2]].map(q=>L.top(...at(...q)))):undefined,put=(k)=>g.prop(k,px,pz,r,1,{y,ao:big?3.4:1.1,na:k!==o.asset});const m=put(o.asset);if(o.asset==='v_gallows')V.gallows=m;if(o.asset==='v_mill'){const y=m.position.y+5.5;sails=g.loose(g.prop('v_sails',px,pz+2.2,0,1,{y,na:1}));sails.at=[px,y,pz+2.2]}
     if(big){g.fade(m);const H=g.shapes[o.asset].boundingBox.max.y;for(const q of[-2,0,2])for(const v of[.35,.75])g.hides.push([...(p=>[p[0],m.position.y+H*v,p[1]])(at(q,0)),1.9])}
     if(g.shapes[o.asset+'_lit']){const a=put(o.asset+'_lit'),b=put(o.asset+'_shut');g.fade(a);g.fade(b);lit.push(a);shut.push(b);a.home=o.home;if(SMOKE[o.asset]){const[u,v,w]=SMOKE[o.asset],p=at(u,w);smoke.push([p[0],m.position.y+v,p[1]])}const p=at(0,3.4);g.glow.push([p[0],p[1],4,.75])}}}
   if(hills)return hill();
   ch=g.chest(...CHEST);
   // the town wall, and the woods behind it
   const[x0,z0,x1,z1]=[-43.5,-33.5,33,21],wall=(x,z,r)=>g.prop('v_wall',x,z,r,1,{ao:2.2,y:L.top(x,z)-.1});for(let x=x0+3;x<x1+1;x+=5.9){if(Math.abs(x+.6)>7.4)wall(x,z0,0);wall(x,z1,Math.PI)}for(let z=z0+3;z<z1+1;z+=5.9){if(Math.abs(z-6)>7.4)wall(x0,z,Math.PI/2);if(Math.abs(z)>7)wall(x1,z,-Math.PI/2)}for(const s of[-1,1])wall(x1,s*8.2,-Math.PI/2);V.crow=g.prop('v_crow',-33.2,9.3,.5,1,{y:L.top(-33.2,9.3)+1.02,ao:.2});
   for(const[x,z,r]of[[-28.6,-7.6,.2],[2.6,12.2,0],[-32.6,11.4,.1],[24,6.6,.05]])g.prop('v_line',x,z,r,1,{ao:1});
   const far=(x,z)=>x<x0-3||x>x1+4||z<z0-3||z>z1+2.5,R=g.rnd;for(let i=0,n=0;i<900&&n<130;i++){const x=-60+R()*112,z=-52+R()*86;if(!far(x,z)||Math.abs(z)<5&&x>0||Math.abs(z-6)<4.5&&x<0||Math.abs(x+.6)<4.5&&z<0||z>27)continue;n++;R()<.3&&z<0?g.pine(x,z,.9+R()*.4):z>z1?g.bush(x,z,.8+R()*.6):g.tree(x,z,n%3,.85+R()*.3)}
   // a green corner wherever there is room between the houses
   for(let i=0,n=0;i<2600&&n<95;i++){const x=x0+2+R()*(x1-x0-4),z=z0+2+R()*(z1-z0-4),d=pl.street(x,z),w=pl.wall(x,z);if(d<1.5||w<.7)continue;n++;if(w>2.3&&d>2.6&&z<16&&R()<.45)g.tree(x,z,n%3,.62+R()*.2);else if(R()<.6)g.bush(x,z,.45+R()*.4);else g.prop('rk'+(R()<.5?1:3),x,z,R()*6,.25+R()*.35,{ao:.6})}},
  // ---- people
  people(Spr){const mk=(look,s)=>{const p=new Spr(look,s);p.g.visible=false;return p};V.dress=mk;
   const box=document.createElement('div');box.className='voices';box.style.cssText='position:absolute;inset:0;pointer-events:none;overflow:hidden';document.body.append(box);
   folk=new Folk(J,{rnd:Math.random,keep:(x,z)=>{L.fix(x,z,1);return L.OUT},on:({p,text})=>{const d=document.createElement('p');d.textContent=text;d.style.cssText='position:absolute;margin:0;width:max-content;max-width:170px;transform:translate(-50%,-100%);font:600 14px/1.25 "Palatino Linotype",Palatino,Georgia,serif;color:#fff1cf;text-align:center;text-shadow:0 1px 3px #000,0 0 6px #000;transition:opacity .4s';box.append(d);tags.push({p,d,t:3.2})}});
   folk.P.forEach((p,i)=>p.s=mk(cast.atlas[p.look+'_b']&&i%2?p.look+'_b':p.look));
   if(hills)still.push({id:'farmer',look:'labourer_b',x:-22.9,z:-6.3,face:-1,when:()=>at<3});else{for(const q of T.stand)still.push({...q,x:q.at[0],z:q.at[1],day:true});for(const q of T.family)still.push({...q,x:yard[0]+q.at[0],z:yard[1]+q.at[1],day:true,kin:true});LINE.forEach(([x,z],i)=>still.push({id:i===1?'soldier':'soldier_'+i,look:i===1?'levy':'pikeman',x,z,face:i>1?-1:1,vw:2,lines:[S.walk_no_fight.barrier[0]],when:()=>step==='walk'||step==='lane'||step==='square'}))}
   for(const q of still)Object.assign(q,{px:q.x,pz:q.z,a:'idle',vw:q.vw||0,t:Math.random()*2,rp:0,s:mk(q.look),face0:q.face});
   frame3=$('#fade')||document.createElement('div');frame3.id='fade';frame3.style.transition='none';$('.hud').before(frame3);
   $('#pl .n').textContent='THE RUNNER';$('#pl img').src=face('hero');$('#again').textContent=T.again;
   const sk=$('#skip'),hold=on=>{sk.classList.toggle('holding',on);scene&&scene.hold(on)};sk.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();try{sk.setPointerCapture(e.pointerId)}catch(_){}hold(true)});for(const k of['pointerup','pointercancel','lostpointercapture'])sk.addEventListener(k,()=>hold(false));
   addEventListener('keydown',e=>{if(e.code==='Escape'&&scene&&!e.repeat)hold(true)});addEventListener('keyup',e=>{if(e.code==='Escape')hold(false)});
   $('#dlg').addEventListener('pointerdown',e=>{if(scene){e.preventDefault();e.stopPropagation();V.press()}});
   ui=bagScreen({$,bag,S,free:()=>V.calmNow(),pause:g.pause,sfx:g.sfx,on:what=>{g.refresh();if(what==='equip'){arm();save()}else if(what==='close'&&step==='bag'&&bag.full()){step='ready';calm=0;g.refresh()}}});ui.show(bag.items().length>0);
   if(sv&&!test){const a=document.createElement('a');a.href=location.pathname+'?seq1=new';a.textContent='Start again from the beginning';a.style.cssText='margin-top:20px;padding:12px 18px;color:#e6c67c;pointer-events:auto;font-size:15px';a.addEventListener('pointerdown',e=>e.stopPropagation());$('#title').append(a)}
   V.set(step==='arrive'?'day':'dusk')},
  // nobody is fighting and nothing is being said, so there is time to look into the bag
  calmNow:()=>!scene&&step!=='spar'&&step!=='fight'&&!(f&&f.E.some(e=>e.team&&!e.dead&&!e.post)),
  // keys and gamepad buttons the bag wants for itself. True when it took them
  key:c=>!scene&&!!ui&&ui.key(c),pad:ed=>!scene&&!!ui&&ui.pad(ed),
  // the picture of a fighter. foes wear what the story says: a soldier sits down when he is beaten, and stays there
  spr(e){const look=e.type==='hero'||e.type==='kael'?e.type:queue.shift();return look&&cast.atlas[look]?new V.Fighter(look,e.type):null},
  // draw everyone who is not a fighter, between the last two steps
  draw(h,k,dt){const one=(p,on)=>{p.s.m.visible=on;if(!on)return;const u=p.s.u,x=p.px+(p.x-p.px)*k,z=p.pz+(p.z-p.pz)*k,go=p.a==='walk'||p.a==='run';u.uPos.value.set(x,L.top(x,z)+.02+(p.lift||0),z);u.uFlip.value=p.face<0?1:0;p.s.set(go?'run':p.a,go?p.rp%1:p.a==='idle'?p.t/1.9%1:p.t,p.view??p.vw)},c=V.eye()||h,near=p=>Math.abs(p.x-c.x)<15&&Math.abs(p.z-c.z)<26;
   for(const p of folk.P)one(p,p.on&&!p.gone&&near(p));for(const p of still)one(p,V.here(p)&&near(p));for(const p of temps)one(p,near(p));
   for(let i=tags.length;i--;){const q=tags[i];q.t-=dt;if(q.t<0||!q.p.on||scene){q.d.remove();tags.splice(i,1);continue}const v=g.screen(q.p.x,L.top(q.p.x,q.p.z)+2.05,q.p.z);q.d.style.left=`clamp(var(--bl,86px),${v[0]*100}%,var(--br,100% - 86px))`;q.d.style.top=Math.min(v[1],g.screen(h.ix,h.y+2.35,h.iz)[1])*100+'%';q.d.style.opacity=q.t<.4||v[1]>1.05?0:1}
   if(veil.v!==veil.to){const d=veil.sp*dt;veil.v=Math.abs(veil.to-veil.v)<=d?veil.to:veil.v+Math.sign(veil.to-veil.v)*d;frame3.style.opacity=veil.v}
   if(sails&&near({x:sails.at[0],z:sails.at[2]})){spin-=dt*.42;sails.matrix.makeRotationZ(spin).setPosition(...sails.at);sails.matrixWorld.copy(sails.matrix)}
   if(ch&&ch.open&&ch.t<1){ch.t=Math.min(1,ch.t+dt*1.6);g.lidAt(ch)}ui.tick(dt,{glow:step==='bag',touch:document.body.classList.contains('touch')});
   if((smT-=dt)<0){smT=.16;for(const[x,y,z]of smoke)if(Math.abs(x-h.x)<14&&z<h.z+8&&z>h.z-26&&mood==='day')g.emit(x+(Math.random()-.5)*.3,y,z,.25+Math.random()*.2,.75+Math.random()*.4,0,3.4,[.20,.19,.19],5+Math.random()*4,-.03,.05)}},
  here:p=>p.when?p.when():mood==='day'&&!(p.kin&&step==='raid'),
  stepFolk(dt,h){folk.step(dt,h);for(const p of still){if(!V.here(p))continue;p.px=p.x;p.pz=p.z;p.t+=dt;const X=h.x-p.x,Z=h.z-p.z,d=Math.hypot(X,Z);p.face=d<2.6&&Math.abs(X)>.2?Math.sign(X):p.face0;if(d<.62&&d>.01){h.x=p.x+X/d*.62;h.z=p.z+Z/d*.62;h.clampPos()}}
   // the line of soldiers: nobody gets past, and nobody draws a sword
   if(!hills&&(step==='walk'||step==='lane'||step==='square'))for(const e of[h,f.kael])if(Math.abs(e.x)<3.8&&e.z<-5.7&&e.z>-9){e.z=-5.7;e.vz=Math.max(0,e.vz)}},
  set(m){mood=m;Object.assign(g.RG[0],m==='day'?DAY:DUSK,{dead:T.dead});folk.set(m);lit.forEach((o,i)=>{o.visible=m==='day'||(hills?!!o.home||i%4===2:i%9===4)});shut.forEach((o,i)=>{o.visible=!lit[i].visible});if(V.crow)V.crow.visible=m==='day';if(hills)night(0);g.music(m==='day'?null:'dark')},
  // ---- scenes
  // where the camera looks while a scene plays, or null
  eye(){const e=scene&&scene.eye();return e&&{x:e.x,z:e.z,y:L.top(e.x,e.z)+e.y,zoom:e.zoom,pitch:e.pitch,snap:veil.v>.95}},
  press(){scene&&scene.press()},
  play(J1,at1,then){tags.forEach(q=>q.t=0);g.pause(true);document.body.classList.add('cutscene');$('#skip').hidden=J1.skippable===false;say(null);
   scene=openScene(J1,at1,{fade:fadeTo,say,sfx:g.sfx,shake:g.shake,music:g.music,
    bind:id=>{const b=id==='hero'?f.hero:id==='kael'?f.kael:still.find(p=>p.id===id)||f.E.find(e=>e.team)||f.kael;b.tn=0;b.back=false;return b},
    spawn(asset){const look=WEAR(asset),a={x:0,z:0,px:0,pz:0,face:1,vw:0,a:'idle',t:Math.random(),rp:0,look,s:V.dress(look,look==='hanged'?1.5:1),stays:look==='hanged'};if(look==='hanged')V.gallows.visible=false;temps.push(a);return a},
    drop(a){a.s.kill();temps.splice(temps.indexOf(a),1)},stride:(a,v)=>a.look==='cavalry'?3.4:/merchant|elder|mother|grandpa/.test(a.look||'')?1.5:1.92,
    // nobody walks through the gallows
    path([x,z],[u,w]){const G=yardless(x,z,u,w);return G?[[G*3,-22.2],[G*3,-25.4],[u,w]]:[[u,w]]},
    end(q){for(const b of Object.values(q.A))if(!b.temp&&b.sim&&!b.dead)f.put(b,b.x,b.z);scene=null;g.music(mood==='day'?null:'dark');$('#skip').hidden=true;$('#skip').classList.remove('holding');document.body.classList.remove('cutscene');g.pause(false);then&&then()}});
   },
  say(lines,on,then,o){const who={hero:{bind:'hero'},kael:{bind:'kael'}};for(const l of lines)who[l[0]]||={bind:l[0]};who[on]||={bind:on};const t=talk('talk',who,on,lines);if(o)t.segments[0].cues[0]=Object.assign(t.segments[0].cues[0],o);V.play(t,[0,0],then)},
  // what is within reach of the hand: {n: what the button says, use()}
  hand(h){if(step==='spar')return{n:'End the lesson',use:()=>V.sparred()};if(step==='fight')return null;const by=(p,r)=>Math.hypot(p[0]-h.x,p[1]-h.z)<r;
   if((step==='home'||step==='take')&&by(CHEST,2.3))return step==='take'?{n:'Take gear',use(){for(const i of S.items)bag.take(i.id,uid());step='bag';calm=0;g.sfx('flask');g.area(found('take').done.toUpperCase(),S.items.map(i=>i.name).join(', '));ui.show(true);save();g.refresh()}}:{n:'Open',use(){step='opening';ch.open=1;g.sfx('chest');g.flash(ch.x,ch.y+.9,ch.z+.5,[2.6,1.8,.7],5,1);g.burst(ch.x,ch.y+.6,ch.z+.2,26,1.8,[2.4,1.6,.5],1.1,-1,2);V.say(S.go_home.chest,'kael',()=>{step='take';calm=0;g.refresh()})}};
   if(step==='go'&&F0[at].rest&&by(F0[at].at,2.1))return{n:'Rest',use(){const[x,z]=F0[at].at,y=L.top(x,z);h.hp=h.mhp;h.fl=3;f.kael.hp=f.kael.mhp;g.sfx('fire');g.flash(x,y+.7,z+.4,[4,1.9,.5],8,.9);g.burst(x,y+.6,z+.2,30,2,[3,1.4,.3],1.2,-1.5,2);V.say(F0[at].rest,'kael',()=>V.next())}};
   if(!hills&&/home|take|bag/.test(step)&&by([-30,-1.2],1.5))return{n:'Look',use:()=>V.say(S.go_home.cellar,'kael')};
   for(const p of still)if(p.lines&&V.here(p)&&Math.hypot(p.x-h.x,p.z-h.z)<1.7)return{n:'Talk',use(){h.turn(Math.sign(p.x-h.x)||1);V.say(p.lines,p.id)}};
   if(!hills)for(const q of T.looks)if(Math.hypot(q.at[0]-h.x,q.at[1]-h.z)<1.7)return{n:'Look',use:()=>g.read(q.name,q[mood])};return null},
  // ---- the way through: gate, yard, sparring, raid, three fights, square
  // a life begins, or begins again: hero and Kael already stand where start and kael say
  begin(sim){f=sim;f.ease=.68;calm=0;if(step==='end'){go('new');return}if(step==='fight'||step==='felled')step='go';if(step==='spar'||step==='spared')step='yard';if(step==='lane'||step==='square')step='walk';f.kael.post=step==='arrive'||step==='yard';if(step==='go')V.wave();
   if(!hills&&(step==='home'||step==='go')){for(const p of folk.P)p.gone=true;V.gallows.visible=false;if(!temps.some(a=>a.look==='hanged'))temps.push({x:0,z:-24.2,px:0,pz:-24.2,face:1,vw:0,a:'idle',t:0,rp:0,look:'hanged',s:V.dress('hanged',1.5)})}
   arm();veil.v=1;fadeTo(0,.9);$('#again').textContent=T.again},
  // the page lights up when the player begins
  open(){veil.v=1;frame3.style.opacity=1;fadeTo(0,1.2)},
  // one step of a scene: whoever is not in it goes on with the day
  act(dt){if(!scene)return;const A=new Set(Object.values(scene.A));scene.step(dt);if(mood==='day'&&step!=='raid')folk.step(dt,f.hero);for(const p of still)if(!A.has(p)){p.px=p.x;p.pz=p.z;p.t+=dt}for(const b of f.E)if(!b.dead){if(!A.has(b)){b.px=b.x;b.pz=b.z;b.t+=dt;if(b.busy||b.a==='run')b.play('idle')}b.y=L.top(b.x,b.z)}else b.t=Math.min(b.dur||1,b.t+dt)},
  // the next enemies take their places. Whoever sat down beaten in the last fight stays where he is
  wave(){for(const e of f.E)if(e.dead&&e.s.stays&&e.look)temps.push({x:e.x,z:e.z,px:e.x,pz:e.z,face:e.face,vw:0,a:'beaten',t:0,rp:0,look:e.look,s:V.dress(e.look)});const F=F0[at].foes||[];queue.splice(0,9,...F.map(q=>q[3]));f.foes(F.map(q=>q.slice(0,3)));f.E.filter(e=>e.team).forEach((e,i)=>{e.hp=e.mhp=F[i][4];e.look=F[i][3];e.post=true;e.alpha=0})},
  // one fight or one rest is behind them: this is also where they come back to
  next(){const h=f.hero;h.hp=h.mhp;h.fl=3;f.kael.hp=f.kael.mhp;calm=0;if(++at<F0.length){step='go';V.wave();save()}else step=hills?'out':'leave';g.refresh()},
  goal(){const W=S.walk_no_fight,L0=found('take'),P=(p,n)=>({at:p,n}),t=step==='yard'||step==='arrive'?P(trig('yard').at,"Find Kael's yard"):step==='walk'?P([0,-3],W.goal):step==='lane'?P([-17.8,-9],W.goal):step==='square'?P(trig('square').at,W.goal):step==='home'?P([-28.1,-.9],S.go_home.goal):step==='take'||step==='opening'?P([-28.1,-.9],L0.goal):step==='bag'?{n:ui.goal()}:step==='go'?P(F0[at].at,F0[at].goal):step==='out'?P(trig('out').at,S.outer_wall.goal):null;return t&&t.at?{x:t.at[0],z:t.at[1],id:'story',n:t.n}:{id:'story',n:step==='fight'?'Fight beside Kael':t?t.n:''}},
  flow(h,sim,dt){f=sim;const near=(p,r)=>Math.hypot(h.x-p[0],h.z-p[1])<r,to=s=>{step=s;calm=0;g.refresh()};calm+=dt;for(const e of f.E){if(e.dead&&(e.s.stays||e.type==='sentinel'))e.dt=0;if(e.team&&!e.dead&&e.alpha<1)e.alpha=Math.min(1,e.alpha+dt*1.6)}if(hills&&(moT-=dt)<0){moT=.3;night(h.y)}
   if(step==='arrive'){if(calm>.5)V.say(T.arrive,'salt',()=>to('yard'))}
   else if(step==='yard'){if(near(trig('yard').at,trig('yard').r)&&!h.busy)V.say(T.yard,'kael',()=>{f.kael.post=false;to('spar');f.startSpar()},{focus:{x:yard[0]+2.4,z:yard[1]-1.6},zoom:1,pitch:.46})}
   else if(step==='spared'){if(calm>1.5&&veil.to===0)fadeTo(1,.5);if(veil.v===1){f.stopSpar();step='raid';f.put(h,yard[0]-.7,yard[1]-.3);f.put(f.kael,yard[0]+1.7,yard[1]-.4);V.play(raid,yard,()=>{V.set('dusk');fadeTo(0,1);V.say(T.after,'kael',()=>{f.kael.post=false;to('walk')})})}}
   // no swords yet: soldiers close the street, so they go round
   else if(step==='walk'){if(near([-17.8,-9],2.6)&&!h.busy)V.say(S.walk_no_fight.lane,'kael',()=>to('square'));else if(near([0,-4.2],2.9)&&!h.busy)V.say(S.walk_no_fight.barrier,'soldier',()=>to('lane'),{focus:{x:.6,z:-5},zoom:.95})}
   else if(step==='lane'){if(near([-17.8,-9],2.6)&&!h.busy)V.say(S.walk_no_fight.lane,'kael',()=>to('square'))}
   else if(step==='square'){const t=trig('square');if(near(t.at,t.r)&&!h.busy){fadeTo(1,.35);to('bell')}}
   else if(step==='bell'){if(veil.v===1){for(const p of folk.P)p.gone=true;f.put(h,.9,-14.6);f.put(f.kael,-.4,-14.4);V.play(square,trig2,()=>{fadeTo(0,1.4);V.say(S.go_home.start,'kael',()=>{to('home');save()})})}}
   else if(step==='ready'){if(calm>.7&&veil.to===0)fadeTo(1,.5);if(veil.v===1){step='wayout';f.put(h,yard[0]-.6,yard[1]+.2);f.put(f.kael,yard[0]+.7,yard[1]-.2);V.play(wayout,yard,()=>{at=0;f.kael.post=false;V.wave();to('go');save();fadeTo(0,.8);g.area('GET OUT','Up the hill, before dawn')})}}
   else if(step==='go'){const F=F0[at];if(!F.rest&&(near(F.at,F.r)||f.E.some(e=>e.team&&!e.post))&&!h.busy){const on=()=>{for(const e of f.E)e.post=false;to('fight')};F.open?V.say(F.open,F.open[0][0],on,{focus:{x:(F.foes[0][1]+h.x)/2,z:(F.foes[0][2]+h.z)/2},zoom:1}):on()}}
   else if(step==='fight'){if(!f.E.some(e=>e.team&&!e.dead))to('felled')}
   else if(step==='felled'){if(calm>1.3&&!h.dead&&!h.busy){const w=F0[at].won;w?V.say(w,w[0][0],V.next):V.next()}}
   else if(step==='leave'){if(calm>.3&&veil.to===0)fadeTo(1,.9);if(veil.v===1){to('gone');if(!test)keep({map:'hills',step:'go',at:0,bag:bag.save()});go(test?'hills':'')}}
   else if(step==='out'){if(near(trig('out').at,trig('out').r)){to('end');if(!test)keep(null);g.end({...S.end,again:T.end.again});fadeTo(.55,1.6)}}},
  sparred(){if(step==='spar'){step='spared';calm=0;return 1}},
  map({c,s,x0,z0}){const x=c.getContext('2d');for(const b of J.buildings){const[w,d]=[6,4.6];x.save();x.translate((b.at[0]-x0)*s,(b.at[1]-z0)*s);x.rotate(-(b.rot||0));x.fillStyle='#5b4236';x.fillRect(-w/2*s,-d/2*s,w*s,d*s);x.fillStyle='#8a6a52';x.fillRect(-w/2*s,-d/2*s,w*s,d/2*s);x.restore()}}};
 return V}
