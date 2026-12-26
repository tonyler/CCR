// The bag on the screen: a button under the small map, and a panel over the paused game with three places and what is in the bag.
// What is owned and worn is in rules/bag.ts. The look is the Interface's: plan and mockups in media/interface/gear.
import{KINDS,SLOTS}from'../rules/bag.ts';
const LABEL={weapon:'Weapon',shield:'Shield',armor:'Armour'},SHORT={road_sword:'Hits harder than wood',iron_rim_shield:'Block and parry with it',padded_coat:'You take less damage'};
const CSS=`#bagb,#bagp button{font-family:inherit;color:#f3e8cf;touch-action:none;cursor:pointer;pointer-events:auto}
#bagb{position:absolute;right:max(18px,env(safe-area-inset-right));top:128px;min-height:44px;padding:0 20px;font-size:15px;border:1px solid #cdb27a;border-radius:24px;background:#17121dcc}
#bagb[hidden],#bagp[hidden],#bagh[hidden]{display:none}
@keyframes bagg{0%,100%{box-shadow:0 0 0 3px #ffd77a99}50%{box-shadow:0 0 0 8px #ffd77a44}}
#bagb.glow,#bagp .glow{border-color:#ffd77a!important;animation:bagg 1.1s ease-in-out infinite}
#bagh{position:absolute;left:50%;bottom:150px;transform:translateX(-50%);padding:9px 16px;font-size:16px;text-align:center;background:#17121dee;border-left:2px solid #ffd77a;white-space:nowrap}
#bagp{position:fixed;left:0;right:0;bottom:0;z-index:4;padding:12px 14px calc(14px + env(safe-area-inset-bottom));background:#17121df2;border-top:1px solid #cdb27a;color:#f3e8cf;text-shadow:none;display:grid;gap:8px}
#bagp .s{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}#bagp .s div{min-height:60px;padding:7px 4px;text-align:center;font-size:14px;line-height:1.4;border:1px dashed #cdb27a77;border-radius:8px;color:#f3e8cf88}#bagp .s b{display:block;font-weight:400;color:#e6c67c}#bagp .s .on{border:1px solid #cdb27a;color:#f3e8cf}
#bagp .h{font-size:14px;text-align:center;color:#ffd77a}
#bagp .r{display:flex;align-items:center;gap:10px;min-height:52px;padding:6px 12px;text-align:left;font-size:16px;line-height:1.2;border:1px solid #cdb27a55;border-radius:8px;background:#1d1724}#bagp .r span{flex:1}#bagp .r small{display:block;font-size:13px;color:#f3e8cfaa;margin-top:2px}#bagp .r em{font-style:normal;font-size:14px;color:#e6c67c}#bagp img{width:36px;height:36px;object-fit:contain;image-rendering:pixelated}
#bagp .c{min-height:48px;font-size:16px;border:1px solid #cdb27a;border-radius:24px;background:#1d1724}#bagp .c:disabled{opacity:.4;border-color:#cdb27a55;cursor:default}#bagp .at{outline:2px solid #fff3b0;outline-offset:1px}
body.bag :is(#ctl,#use,#dlg,#bagb,#bagh,#boss,#hint,#area){visibility:hidden}body.cutscene :is(#bagb,#bagh,#bagp){visibility:hidden}body:has(#onward) :is(#bagb,#bagh){display:none}
@media(min-width:601px){#bagp{left:50%;right:auto;width:min(560px,100%);transform:translateX(-50%);border:1px solid #cdb27a;border-bottom:0;border-radius:12px 12px 0 0}}
@media(max-width:600px){#bagb{top:calc(var(--tp,0px) + 168px)}#bagh{left:18px;right:18px;bottom:290px;transform:none;white-space:normal}}
@media(max-height:460px){#bagb{top:104px;min-height:40px}#bagh{bottom:auto;top:48px;font-size:14px}#bagp{left:auto;right:0;top:0;bottom:0;transform:none;width:min(330px,46vw);border-radius:0;align-content:start;gap:6px;padding:40px 12px 8px}#bagp .s div{min-height:46px;font-size:12px;padding:4px 2px}#bagp .r{min-height:46px;font-size:14px}#bagp .r small{font-size:12px}#bagp .c{min-height:44px}#bagp .h{font-size:12px}#bagp img{width:28px;height:28px}}`;
// o: $, bag, S (the words), free() may it open now, pause(on), sfx(name), on(what) after open, equip, close
export function bagScreen({$,bag,S,free,pause,sfx,on}){
 const el=(t,id,host)=>{const e=document.createElement(t);if(id)e.id=id;host.append(e);return e},hud=$('.hud'),css=el('style','',document.head);css.textContent=CSS;
 const btn=el('button','bagb',hud),tip=el('div','bagh',hud),box=el('div','bagp',document.body),lesson=id=>S.bag_lesson.find(q=>q.id===id),name=id=>S.items.find(i=>i.id===id).name;
 btn.hidden=tip.hidden=box.hidden=true;let shown=false,isOpen=false,at=0,taught=bag.full(),teach=false,pad=false,keys=false;
 const left=()=>bag.items().filter(i=>!bag.worn(i.uid)),opts=()=>[...box.querySelectorAll('.r,.c:not(:disabled)')];
 const mark=()=>{const o=opts();at=Math.max(0,Math.min(at,o.length-1));o.forEach((b,i)=>b.classList.toggle('at',(keys||pad)&&i===at))};
 function draw(){const E=bag.equipped(),rest=left();box.replaceChildren();const s=el('div','',box);s.className='s';
  for(const k of SLOTS){const d=el('div','',s),b=el('b','',d);b.textContent=LABEL[k];d.append(E[k]?name(E[k].id):'Empty');d.className=E[k]?'on':''}
  if(rest.length){const h=el('div','',box);h.className='h';h.textContent=pad?'Up and down to choose, A to put it on':keys||!document.body.classList.contains('touch')?'Click a thing to put it on, or use the arrows and E':'Tap a thing to put it on'}
  rest.forEach((i,n)=>{const b=el('button','',box);b.className='r'+(n?'':' glow');const im=el('img','',b);im.alt='';im.onerror=()=>im.remove();im.src=`assets/chapter1/items/${i.id}.webp`;const t=el('span','',b);t.textContent=name(i.id);const q=el('small','',t);q.textContent=SHORT[i.id]||'';const e=el('em','',b);e.textContent='Equip';hit(b,()=>equip(i.uid))});
  const c=el('button','',box);c.className='c'+(bag.full()?' glow':'');c.textContent='Close';c.disabled=!bag.full();hit(c,close);mark()}
 // a press on the panel never reaches the game under it
 const hit=(b,f)=>{b.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation()});b.addEventListener('click',e=>{e.stopPropagation();if(!b.disabled)f()})};
 box.addEventListener('pointerdown',e=>e.stopPropagation());hit(btn,()=>open());
 function open(){if(isOpen||!shown||!free())return false;isOpen=true;at=0;pause(true);document.body.classList.add('bag');box.hidden=false;draw();on('open');return true}
 function equip(u){if(!bag.equip(u))return;sfx('parry');at=0;draw();on('equip')}
 function close(){if(!isOpen||!bag.full())return;isOpen=false;taught=true;box.hidden=true;document.body.classList.remove('bag');pause(false);on('close')}
 const move=d=>{const n=opts().length;at=(at+d+n)%n;mark()},go=()=>{const b=opts()[at];b&&b.click()};
 return{show(v){shown=v},get open(){return isOpen},
  // what the line at the top of the screen asks for
  goal(){if(!isOpen)return lesson('open_bag').goal;const i=left()[0];return i?lesson('equip_'+KINDS[i.id].slot).goal:lesson('close').goal},
  tick(dt,{glow,touch}){const see=shown&&(isOpen||free());btn.hidden=!see;const n=left().length;btn.textContent=n?'Bag '+n:'Bag';teach=glow&&!taught;btn.classList.toggle('glow',teach);tip.hidden=!(see&&teach&&!isOpen);if(!tip.hidden)tip.textContent='New gear is in your bag. '+(pad?'Press the menu button.':touch?'Tap Bag to open it.':'Press B to open it.')},
  key(c){pad=false;if(!isOpen){if(c==='KeyB'||c==='KeyI')return open();return false}
   if(!keys){keys=true;draw()}if(c==='ArrowDown'||c==='KeyS'||c==='ArrowRight'||c==='KeyD')move(1);else if(c==='ArrowUp'||c==='KeyW'||c==='ArrowLeft'||c==='KeyA')move(-1);else if(c==='KeyE'||c==='Enter'||c==='Space')go();else if(c==='KeyB'||c==='KeyI'||c==='Escape')close();return true},
  pad(ed){if(!isOpen){if(ed(9)){pad=true;return open()}return false}
   if(!pad&&[0,1,9,12,13].some(ed)){pad=true;draw()}if(ed(13)||ed(15))move(1);else if(ed(12)||ed(14))move(-1);else if(ed(0))go();else if(ed(1)||ed(9))close();return true}}}
