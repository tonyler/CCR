// Sequence 1, the living village: ?seq1 in the address. Everything about Varnholde that the page sees is in here; game.js only asks.
// ?seq1=dusk starts after the raid, to look at that mood on its own.
import*as L from'../land.js';import{DECKS,cl}from'../rules/ground.ts';import{plan}from'./plan.js';import{Folk}from'./folk.js';import{SMOKE,shapes,unpack}from'./shapes.js';import{talk}from'../cutscenes/runner.js';import{open as openScene}from'../cutscenes/bridge.js';
const DAY={dead:'',skt:[1.10,.98,.84],ray:[1,.72,.40],grade:[1.02,1,.96],sun:[3.6,2.5,1.42],sky:[.235,.300,.385],gnd:[.115,.095,.085],fog:[.150,.120,.100]},
DUSK={dead:'',skt:[.70,.84,1.18],ray:[.62,.62,.95],grade:[1.04,1.05,1.14],sun:[1.25,1.30,1.90],sky:[.300,.370,.600],gnd:[.150,.140,.190],fog:[.090,.110,.190]};
// which pictures an actor of a scene file wears
const WEAR=a=>({kael_family_hanged_7:'hanged',cinder_hound:'hound'}[a]||a.replace(/^kael_sibling_/,'sib_').replace(/^(kael|army|villager)_/,''));
const FACES='assets/chapter1/portraits/',face=p=>FACES+p.toLowerCase().replaceAll(' ','_')+'.webp',$=q=>document.querySelector(q);
export async function open({img}){
 const get=async u=>{const r=await fetch(u);if(!r.ok)throw Error(u+' '+r.status);return r.json()};
 const[J,T,raid,square,cast,yardJ,pic,picN]=await Promise.all([...['src/village/varnholde','src/village/story','content/scenes/prologue-yard-raid','content/scenes/prologue-square','assets/chapter1/cast','assets/chapter1/yard'].map(u=>get(u+'.json')),img('assets/chapter1/cast.webp'),img('assets/chapter1/cast_n.webp')]);
 for(const p of['hero','kael calm','kael grief','kael sky vow','father','mother','grandpa','captain'])img(face(p)).catch(()=>{});
 const pl=plan(J),dusk0=new URLSearchParams(location.search).get('seq1')==='dusk',trig=id=>J.triggers.find(t=>t.id===id),trig2=J.stages.square.at,yardless=(x,z,u,w)=>z>-23.8&&w<-24&&Math.min(Math.abs(x),Math.abs(u))<2.7?(u<0||u===0&&x<0?-1:1):0,yard=J.stages.yard.at;let g,f,folk,lit=[],shut=[],smoke=[],tags=[],smT=0,frame3,scene=null,step=dusk0?'go':'arrive',at=0,mood='day',calm=0,first=true;
 // step: arrive, yard, spar, spared, raid, go (on the way to fight number at), fight, felled, square, end
 const still=[],temps=[],veil={v:1,to:1,sp:1},say=t=>{const d=$('#dlg');if(!t){d.classList.remove('on');$('#advance').hidden=true;return}const p=$('#face');p.hidden=!t.portrait;if(t.portrait)p.src=face(t.portrait);$('#who').textContent=T.names[t.who]||'';$('#txt').textContent=t.text;$('#advance').hidden=false;d.classList.add('on')};
 const fadeTo=(to,dur=.6)=>{veil.to=to;veil.sp=1/Math.max(.05,dur);if(!dur)frame3.style.opacity=veil.v=to};
 // the names that come up on the way, one for each kind of street
 const names=[...new Set(J.streets.map(s=>s.name||s.id))];
 const queue=[],V={J,T,pl,dark:()=>veil.v>.95,pack:{atlas:cast.atlas,pal:cast.pal,pic,picN},face,get start(){return step==='arrive'||step==='yard'?[29,.6]:step==='spar'||step==='spared'?[yard[0]+1,yard[1]]:at<T.fights.length?T.fights[at].back:[.4,-8]},get kael(){const[x,z]=V.start;return step==='arrive'||step==='yard'?[yard[0]-1,yard[1]]:[x-1.2,z+.3]},get folk(){return folk},get step(){return step},get at(){return at},get mood(){return mood},get scene(){return scene},still,temps,
  names:names.map((n,i)=>[n.toUpperCase(),i?'':'Varnholde, before the bells']),
  where:(x,z)=>Math.max(0,names.indexOf((s=>s.name||s.id)(pl.at(x,z)))),
  lay(){for(const d of DECKS)d[0]=d[1]=1e4;for(const m of L.MOUTHS)m[0]=m[1]=1e4;L.lay(pl)},
  // ---- what stands in the village. h: game.js's own ways to put things down
  world(h){g=h;Object.assign(g.shapes,shapes(),unpack(yardJ));Object.assign(g.RG[0],DAY);
   for(const o of[...J.buildings,...J.props]){const n=o.n||1,[x,z]=o.at,r=o.rot||0,c=Math.cos(r),s=Math.sin(r),at=(a,b)=>[x+c*a+s*b,z-s*a+c*b];if(o.asset==='v_lamp'){g.lamp(x,z,r);continue}if(!g.shapes[o.asset])continue;
    for(let i=0;i<n;i++){const[px,pz]=at((i-(n-1)/2)*2,0),big=/house|gate/.test(o.asset),y=big?Math.min(...[[-3,-2],[3,-2],[-3,2],[3,2]].map(q=>L.top(...at(...q)))):undefined,put=(k)=>g.prop(k,px,pz,r,1,{y,ao:big?3.4:1.1,na:k!==o.asset});const m=put(o.asset);if(o.asset==='v_gallows')V.gallows=m;
     if(big){g.fade(m);const H=g.shapes[o.asset].boundingBox.max.y;for(const q of[-2,0,2])for(const v of[.35,.75])g.hides.push([...(p=>[p[0],m.position.y+H*v,p[1]])(at(q,0)),1.9])}
     if(g.shapes[o.asset+'_lit']){const a=put(o.asset+'_lit'),b=put(o.asset+'_shut');g.fade(a);g.fade(b);lit.push(a);shut.push(b);if(SMOKE[o.asset]){const[u,v,w]=SMOKE[o.asset],p=at(u,w);smoke.push([p[0],m.position.y+v,p[1]])}const p=at(0,3.4);g.glow.push([p[0],p[1],4,.75])}}}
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
   for(const q of T.stand)still.push({...q,x:q.at[0],z:q.at[1],day:true});for(const q of T.family)still.push({...q,x:yard[0]+q.at[0],z:yard[1]+q.at[1],day:true,kin:true});
   for(const q of still)Object.assign(q,{px:q.x,pz:q.z,a:'idle',vw:0,t:Math.random()*2,rp:0,s:mk(q.look),face0:q.face});
   frame3=$('#fade')||document.createElement('div');frame3.id='fade';frame3.style.transition='none';$('.hud').before(frame3);
   $('#pl .n').textContent='THE RUNNER';$('#pl img').src=face('hero');$('#again').textContent=T.again;
   const sk=$('#skip'),hold=on=>{sk.classList.toggle('holding',on);scene&&scene.hold(on)};sk.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();try{sk.setPointerCapture(e.pointerId)}catch(_){}hold(true)});for(const k of['pointerup','pointercancel','lostpointercapture'])sk.addEventListener(k,()=>hold(false));
   addEventListener('keydown',e=>{if(e.code==='Escape'&&scene&&!e.repeat)hold(true)});addEventListener('keyup',e=>{if(e.code==='Escape')hold(false)});
   $('#dlg').addEventListener('pointerdown',e=>{if(scene){e.preventDefault();e.stopPropagation();V.press()}});
   V.set(dusk0?'dusk':'day')},
  // the picture of a fighter. foes wear what the story says: a soldier sits down when he is beaten, and stays there
  spr(e){const look=e.type==='hero'||e.type==='kael'?e.type:queue.shift();return look&&cast.atlas[look]?new V.Fighter(look,e.type):null},
  // draw everyone who is not a fighter, between the last two steps
  draw(h,k,dt){const one=(p,on)=>{p.s.m.visible=on;if(!on)return;const u=p.s.u,x=p.px+(p.x-p.px)*k,z=p.pz+(p.z-p.pz)*k,go=p.a==='walk'||p.a==='run';u.uPos.value.set(x,L.top(x,z)+.02+(p.lift||0),z);u.uFlip.value=p.face<0?1:0;p.s.set(go?'run':p.a,go?p.rp%1:p.a==='idle'?p.t/1.9%1:p.t,p.view??p.vw)},c=V.eye()||h,near=p=>Math.abs(p.x-c.x)<15&&Math.abs(p.z-c.z)<26;
   for(const p of folk.P)one(p,p.on&&!p.gone&&near(p));for(const p of still)one(p,V.here(p)&&near(p));for(const p of temps)one(p,true);
   for(let i=tags.length;i--;){const q=tags[i];q.t-=dt;if(q.t<0||!q.p.on||scene){q.d.remove();tags.splice(i,1);continue}const v=g.screen(q.p.x,L.top(q.p.x,q.p.z)+2.05,q.p.z);q.d.style.left=`clamp(var(--bl,86px),${v[0]*100}%,var(--br,100% - 86px))`;q.d.style.top=Math.min(v[1],g.screen(h.ix,h.y+2.35,h.iz)[1])*100+'%';q.d.style.opacity=q.t<.4||v[1]>1.05?0:1}
   if(veil.v!==veil.to){const d=veil.sp*dt;veil.v=Math.abs(veil.to-veil.v)<=d?veil.to:veil.v+Math.sign(veil.to-veil.v)*d;frame3.style.opacity=veil.v}
   if((smT-=dt)<0){smT=.16;for(const[x,y,z]of smoke)if(Math.abs(x-h.x)<14&&z<h.z+8&&z>h.z-26&&mood==='day')g.emit(x+(Math.random()-.5)*.3,y,z,.25+Math.random()*.2,.75+Math.random()*.4,0,3.4,[.20,.19,.19],5+Math.random()*4,-.03,.05)}},
  here:p=>mood==='day'&&!(p.kin&&step==='raid'),
  stepFolk(dt,h){folk.step(dt,h);for(const p of still){if(!V.here(p))continue;p.px=p.x;p.pz=p.z;p.t+=dt;const X=h.x-p.x,Z=h.z-p.z,d=Math.hypot(X,Z);p.face=d<2.6&&Math.abs(X)>.2?Math.sign(X):p.face0;if(d<.62&&d>.01){h.x=p.x+X/d*.62;h.z=p.z+Z/d*.62;h.clampPos()}}},
  set(m){mood=m;Object.assign(g.RG[0],m==='day'?DAY:DUSK,{dead:T.dead});folk.set(m);lit.forEach((o,i)=>{o.visible=m==='day'||i%9===4});shut.forEach((o,i)=>{o.visible=!lit[i].visible});V.crow.visible=m==='day';g.music(m==='day'?null:'dark')},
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
  say(lines,on,then,o){const who={hero:{bind:'hero'},kael:{bind:'kael'}};for(const l of lines)who[l[0]]||={bind:l[0]};const t=talk('talk',who,on,lines);if(o)t.segments[0].cues[0]=Object.assign(t.segments[0].cues[0],o);V.play(t,[0,0],then)},
  // what is within reach of the hand: {n: what the button says, use()}
  hand(h){if(step==='spar')return{n:'End the lesson',use:()=>V.sparred()};if(step==='fight')return null;
   for(const p of still)if(p.lines&&V.here(p)&&Math.hypot(p.x-h.x,p.z-h.z)<1.7)return{n:'Talk',use(){h.turn(Math.sign(p.x-h.x)||1);V.say(p.lines,p.id)}};
   for(const q of T.looks)if(Math.hypot(q.at[0]-h.x,q.at[1]-h.z)<1.7)return{n:'Look',use:()=>g.read(q.name,q[mood])};return null},
  // ---- the way through: gate, yard, sparring, raid, three fights, square
  // a life begins, or begins again: hero and Kael already stand where start and kael say
  begin(sim){f=sim;f.ease=.55;calm=0;if(step==='end'){step='arrive';at=0;V.gallows.visible=true;for(const a of temps.splice(0))a.s.kill();for(const p of folk.P)p.gone=false;V.set('day')}if(step==='fight'||step==='felled')step='go';if(step==='spar'||step==='spared')step='yard';f.kael.post=step==='arrive'||step==='yard';if(step==='go')V.wave();veil.v=1;fadeTo(0,.9);$('#again').textContent=T.again;const o=$('#onward');o&&o.remove()},
  // the page lights up when the player begins
  open(){veil.v=1;frame3.style.opacity=1;fadeTo(0,1.2)},
  // one step of a scene: whoever is not in it goes on with the day
  act(dt){if(!scene)return;const A=new Set(Object.values(scene.A));scene.step(dt);if(mood==='day'&&step!=='raid')folk.step(dt,f.hero);for(const p of still)if(!A.has(p)){p.px=p.x;p.pz=p.z;p.t+=dt}for(const b of f.E)if(!b.dead){if(!A.has(b)){b.px=b.x;b.pz=b.z;b.t+=dt;if(b.busy||b.a==='run')b.play('idle')}b.y=L.top(b.x,b.z)}else b.t=Math.min(b.dur||1,b.t+dt)},
  wave(){const F=T.fights[at];queue.splice(0,9,...F.foes.map(q=>q[3]));f.foes(F.foes.map(q=>q.slice(0,3)));f.E.filter(e=>e.team).forEach((e,i)=>{e.hp=e.mhp=F.foes[i][4];e.post=true})},
  goal(){const t=step==='yard'||step==='arrive'?{at:trig('yard').at,n:"Find Kael's yard"}:step==='go'?{at:T.fights[at].at,n:T.fights[at].goal}:step==='square'?{at:trig('square').at,n:T.squareGoal}:null;return t&&t.at?{x:t.at[0],z:t.at[1],id:'story',n:t.n}:{id:'story',n:step==='fight'?'Fight beside Kael':''}},
  flow(h,sim,dt){f=sim;const near=(p,r)=>Math.hypot(h.x-p[0],h.z-p[1])<r,to=s=>{step=s;calm=0;g.refresh()};calm+=dt;for(const e of f.E)if(e.dead&&e.s.stays)e.dt=0;
   if(step==='arrive'){if(calm>.5)V.say(T.arrive,'salt',()=>to('yard'))}
   else if(step==='yard'){if(near(trig('yard').at,trig('yard').r)&&!h.busy)V.say(T.yard,'kael',()=>{f.kael.post=false;to('spar');f.startSpar()},{focus:{x:yard[0]+2.4,z:yard[1]-1.6},zoom:1,pitch:.46})}
   else if(step==='spared'){if(calm>1.5&&veil.to===0)fadeTo(1,.5);if(veil.v===1){f.stopSpar();step='raid';f.put(h,yard[0]-.7,yard[1]-.3);f.put(f.kael,yard[0]+1.7,yard[1]-.4);V.play(raid,yard,()=>{V.set('dusk');fadeTo(0,1);V.say(T.after,'kael',()=>{f.kael.post=false;at=0;V.wave();to('go')})})}}
   else if(step==='go'){const F=T.fights[at];if((near(F.at,F.r)||f.E.some(e=>e.team&&!e.post))&&!h.busy)V.say(F.open,F.open[0][0],()=>{for(const e of f.E)e.post=false;to('fight')},{focus:{x:(F.foes[0][1]+h.x)/2,z:(F.foes[0][2]+h.z)/2},zoom:1})}
   else if(step==='fight'){if(!f.E.some(e=>e.team&&!e.dead))to('felled')}
   else if(step==='felled'){if(calm>1.3&&!h.dead&&!h.busy)V.say(T.fights[at].won,T.fights[at].won[0][0],()=>{h.hp=h.mhp;h.fl=3;f.kael.hp=f.kael.mhp;if(++at<T.fights.length){V.wave();to('go')}else to('square')})}
   else if(step==='square'){const t=trig('square');if(near(t.at,t.r)&&!h.busy){fadeTo(1,.35);to('bell')}}
   else if(step==='bell'){if(veil.v===1){f.clearFoes();for(const p of folk.P)p.gone=true;f.put(h,.9,-14.6);f.put(f.kael,-.4,-14.4);V.play(square,trig2,()=>{to('end');g.end(T.end);fadeTo(.55,1.6)})}}},
  sparred(){if(step==='spar'){step='spared';calm=0;return 1}},
  map({c,s,x0,z0}){const x=c.getContext('2d');for(const b of J.buildings){const[w,d]=[6,4.6];x.save();x.translate((b.at[0]-x0)*s,(b.at[1]-z0)*s);x.rotate(-(b.rot||0));x.fillStyle='#5b4236';x.fillRect(-w/2*s,-d/2*s,w*s,d*s);x.fillStyle='#8a6a52';x.fillRect(-w/2*s,-d/2*s,w*s,d/2*s);x.restore()}}};
 return V}
