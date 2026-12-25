// Sequence 1, the living village: ?seq1 in the address. Everything about Varnholde that the page sees is in here; game.js only asks.
// ?seq1=dusk starts after the raid, to look at that mood on its own.
import*as L from'../land.js';import{DECKS,cl}from'../rules/ground.ts';import{plan}from'./plan.js';import{Folk}from'./folk.js';import{SMOKE,standIns}from'./shapes.js';
const DAY={dead:'',skt:[1.10,.98,.84],ray:[1,.72,.40],grade:[1.02,1,.96],sun:[3.6,2.5,1.42],sky:[.235,.300,.385],gnd:[.115,.095,.085],fog:[.150,.120,.100]},
DUSK={dead:'',skt:[.62,.74,1.12],ray:[.62,.62,.95],grade:[.90,.93,1.04],sun:[.62,.60,.92],sky:[.120,.155,.270],gnd:[.050,.055,.085],fog:[.055,.065,.115]};
// the cloth of each stand-in person, as red, green and blue
const DYE={merchant:[1.5,1.05,.35],elder:[.95,.9,1.25],woman:[.6,1.25,.75],labourer:[1.2,.8,.5],child:[1.4,1.3,.5]};
const GOALS={yard:"Find Kael's yard",spar:'',square:'Go to the square'};
export async function open(){
 const get=async u=>{const r=await fetch(u);if(!r.ok)throw Error(u+' '+r.status);return r.json()};
 let J;try{J=await get('content/village/varnholde.json')}catch(e){J=await get('src/village/stand-in.json')}
 const pl=plan(J),dusk0=new URLSearchParams(location.search).get('seq1')==='dusk',trig=id=>J.triggers.find(t=>t.id===id),yard=J.stages.yard.at;let g,folk,lit=[],shut=[],smoke=[],tags=[],smT=0,home,step=dusk0?'square':'yard',mood='day';
 // the names that come up on the way, one for each kind of street
 const names=[...new Set(J.streets.map(s=>s.name||s.id))];
 const V={J,pl,start:dusk0?[yard[0]+2,yard[1]]:[29,.6],kael:[yard[0]-1,yard[1]],get folk(){return folk},get step(){return step},get mood(){return mood},
  names:names.map((n,i)=>[n.toUpperCase(),i?'':'Varnholde, before the bells']),
  where:(x,z)=>Math.max(0,names.indexOf((s=>s.name||s.id)(pl.at(x,z)))),
  lay(){for(const d of DECKS)d[0]=d[1]=1e4;for(const m of L.MOUTHS)m[0]=m[1]=1e4;L.lay(pl)},
  // ---- what stands in the village. h: game.js's own ways to put things down
  world(h){g=h;Object.assign(g.shapes,standIns());Object.assign(g.RG[0],DAY);
   for(const o of[...J.buildings,...J.props]){const n=o.n||1,[x,z]=o.at,r=o.rot||0,c=Math.cos(r),s=Math.sin(r),at=(a,b)=>[x+c*a+s*b,z-s*a+c*b];if(o.asset==='v_lamp'){g.lamp(x,z,r);continue}if(!g.shapes[o.asset])continue;
    for(let i=0;i<n;i++){const[px,pz]=at((i-(n-1)/2)*2,0),big=/house|gate/.test(o.asset),y=big?Math.min(...[[-3,-2],[3,-2],[-3,2],[3,2]].map(q=>L.top(...at(...q)))):undefined,put=(k)=>g.prop(k,px,pz,r,1,{y,ao:big?3.4:1.1,na:k!==o.asset});const m=put(o.asset);
     if(big){g.fade(m);const H=g.shapes[o.asset].boundingBox.max.y;for(const q of[-2,0,2])for(const v of[.35,.75])g.hides.push([...(p=>[p[0],m.position.y+H*v,p[1]])(at(q,0)),1.9])}
     if(g.shapes[o.asset+'_lit']){const a=put(o.asset+'_lit'),b=put(o.asset+'_shut');g.fade(a);g.fade(b);lit.push(a);shut.push(b);if(SMOKE[o.asset]){const[u,v,w]=SMOKE[o.asset],p=at(u,w);smoke.push([p[0],m.position.y+v,p[1]])}const p=at(0,3.4);g.glow.push([p[0],p[1],4,.75])}}}
   // the town wall, and the woods behind it
   const[x0,z0,x1,z1]=[-43.5,-33.5,33,21],wall=(x,z,r)=>g.prop('v_wall',x,z,r,1,{ao:2.2,y:L.top(x,z)-.1});for(let x=x0+3;x<x1+1;x+=5.9){wall(x,z0,0);wall(x,z1,Math.PI)}for(let z=z0+3;z<z1+1;z+=5.9){wall(x0,z,Math.PI/2);if(Math.abs(z)>7)wall(x1,z,-Math.PI/2)}for(const s of[-1,1])wall(x1,s*8.2,-Math.PI/2);
   for(const[x,z,r]of[[-28.6,-7.6,.2],[2.6,12.2,0],[-32.6,11.4,.1],[24,6.6,.05]])g.prop('v_line',x,z,r,1,{ao:1});
   const far=(x,z)=>x<x0-3||x>x1+4||z<z0-3||z>z1+2.5,R=g.rnd;for(let i=0,n=0;i<900&&n<130;i++){const x=-60+R()*112,z=-52+R()*86;if(!far(x,z)||Math.abs(z)<5&&x>0||z>27)continue;n++;R()<.3&&z<0?g.pine(x,z,.9+R()*.4):z>z1?g.bush(x,z,.8+R()*.6):g.tree(x,z,n%3,.85+R()*.3)}
   // a green corner wherever there is room between the houses
   for(let i=0,n=0;i<2600&&n<95;i++){const x=x0+2+R()*(x1-x0-4),z=z0+2+R()*(z1-z0-4),d=pl.street(x,z),w=pl.wall(x,z);if(d<1.5||w<.7)continue;n++;if(w>2.3&&d>2.6&&z<16&&R()<.45)g.tree(x,z,n%3,.62+R()*.2);else if(R()<.6)g.bush(x,z,.45+R()*.4);else g.prop('rk'+(R()<.5?1:3),x,z,R()*6,.25+R()*.35,{ao:.6})}},
  // ---- people
  people(Spr,pal){const box=document.createElement('div');box.style.cssText='position:absolute;inset:0;pointer-events:none;overflow:hidden';document.body.append(box);
   folk=new Folk(J,{rnd:Math.random,keep:(x,z)=>{L.fix(x,z,1);return L.OUT},on:({p,text})=>{const d=document.createElement('p');d.textContent=text;d.style.cssText='position:absolute;margin:0;max-width:170px;transform:translate(-50%,-100%);font:600 14px/1.25 "Palatino Linotype",Palatino,Georgia,serif;color:#fff1cf;text-align:center;text-shadow:0 1px 3px #000,0 0 6px #000;transition:opacity .4s';box.append(d);tags.push({p,d,t:3.2})}});
   for(const p of folk.P){p.s=new Spr(p.look==='child'||p.look==='woman'?'hero':'kael',pal(DYE[p.look]||[1,1,1]),p.look==='child'?.74:1);p.s.g.visible=false}V.set(dusk0?'dusk':'day')},
  // put every person's picture between the last two steps
  draw(h,k,dt){for(const p of folk.P){const near=p.on&&Math.abs(p.x-h.x)<15&&Math.abs(p.z-h.z)<26;p.s.m.visible=near;if(!near)continue;const u=p.s.u,x=p.px+(p.x-p.px)*k,z=p.pz+(p.z-p.pz)*k;u.uPos.value.set(x,L.top(x,z)+.02,z);u.uFlip.value=p.face<0?1:0;p.s.set(p.a==='walk'?'run':'idle',p.a==='walk'?p.rp%1:p.t/1.9%1,p.view)}
   for(let i=tags.length;i--;){const q=tags[i];q.t-=dt;if(q.t<0||!q.p.on){q.d.remove();tags.splice(i,1);continue}const v=g.screen(q.p.x,L.top(q.p.x,q.p.z)+2.05,q.p.z);q.d.style.left=cl(v[0],.2,.8)*100+'%';q.d.style.top=v[1]*100+'%';q.d.style.opacity=q.t<.4?0:1}
   if((smT-=dt)<0){smT=.16;for(const[x,y,z]of smoke)if(Math.abs(x-h.x)<14&&z<h.z+8&&z>h.z-26&&mood==='day')g.emit(x+(Math.random()-.5)*.3,y,z,.25+Math.random()*.2,.75+Math.random()*.4,0,3.4,[.20,.19,.19],5+Math.random()*4,-.03,.05)}},
  stepFolk(dt,h){folk.step(dt,h)},
  set(m){mood=m;Object.assign(g.RG[0],m==='day'?DAY:DUSK);folk.set(m);lit.forEach((o,i)=>{o.visible=m==='day'||i%9===4});shut.forEach((o,i)=>{o.visible=!lit[i].visible})},
  // ---- the way through: walk to the yard, spar, then the square. Cutscenes hook in at V.cut(id), which gives back a promise
  cut:null,
  goal(){const t=step==='yard'||step==='square'?trig(step):null;return t?{x:t.at[0],z:t.at[1],id:'story',n:GOALS[step]}:{id:'story',n:GOALS[step]||''}},
  async flow(h,f){const t=trig(step);if(!t||Math.hypot(h.x-t.at[0],h.z-t.at[1])>t.r)return;if(step==='yard'){step='spar';f.kael.post=false;f.startSpar()}else if(step==='square'){step='end';await(V.cut&&V.cut('prologue-square'));g.end()}},
  async sparred(f){if(step!=='spar')return;step='raid';await new Promise(r=>setTimeout(r,1600));f.stopSpar();await(V.cut&&V.cut('prologue-yard-raid'));V.set('dusk');step='square';g.refresh()},
  map({c,s,x0,z0}){const x=c.getContext('2d');for(const b of J.buildings){const[w,d]=[6,4.6];x.save();x.translate((b.at[0]-x0)*s,(b.at[1]-z0)*s);x.rotate(-(b.rot||0));x.fillStyle='#5b4236';x.fillRect(-w/2*s,-d/2*s,w*s,d*s);x.fillStyle='#8a6a52';x.fillRect(-w/2*s,-d/2*s,w*s,d/2*s);x.restore()}}};
 return V}
