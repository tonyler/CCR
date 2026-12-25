// Which picture shows which action. The rules have actions and lengths the sprites were not drawn for, so those borrow frames:
// swings and the flask are stretched so the blade still lands on time, the shield uses the drawn-back stance of the first swing.
// When real pictures arrive, put them in the atlas and delete the line here.
import{ATK,DUR,GUARD,HERO,PARRY}from './rules/data.ts';
const line=(t,...p)=>{for(let i=1;i<p.length;i++)if(t<=p[i][0]||i===p.length-1){const[a,u]=p[i-1],[b,v]=p[i];return u+(v-u)*Math.min(1,Math.max(0,(t-a)/(b-a)))}};
const swing=(a,hit,dur)=>t=>[a,line(t,[0,0],[ATK.hero[a].hit,hit],[ATK.hero[a].end,hit+.055],[DUR.hero[a],dur])];
const stun=(type,held,dur)=>t=>['hurt',line(t,[0,0],[.1,held],[DUR[type].stun-.2,held],[DUR[type].stun,dur])];
export const FIT={
 hero:{atk1:swing('atk1',.075,.42),atk2:swing('atk2',.075,.42),atk3:swing('atk3',.15,.6),
  drink:t=>['drink',line(t,[0,0],[HERO.sipAt,.34],[DUR.hero.drink,.72])],
  parry:t=>t<PARRY.to?['atk1',line(t,[0,0],[PARRY.from,.045])]:['atk2',line(t,[PARRY.to,.24],[PARRY.end,.41])],
  deflect:t=>['atk2',line(t,[0,.085],[.1,.16],[DUR.hero.deflect,.4])],
  guard:()=>['atk1',.045],
  jolt:t=>t<GUARD.jolt*.6?['hurt',.02]:['atk1',.045],
  joltBig:t=>t<GUARD.joltBig*.7?['hurt',.06]:['atk1',.045],
  broken:t=>['hurt',line(t,[0,0],[.12,.12],[GUARD.broken-.2,.15],[GUARD.broken,.29])]},
 hollow:{stun:stun('hollow',.12,.29)},archer:{stun:stun('archer',.12,.29)},wolf:{stun:stun('wolf',.12,.31)},warden:{stun:stun('warden',.3,.69)}};
// the picture for action a of a body, t seconds in: [name in the atlas, time in it]
export const pose=(type,a,t)=>{const f=FIT[type]&&FIT[type][a];return f?f(t):[a,t]};
