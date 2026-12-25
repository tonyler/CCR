// Which picture shows which action. The rules have actions and lengths the sprites were not drawn for, so those borrow frames:
// swings and the flask are stretched so the blade still lands on time, and the shield's pictures are stretched to the parry and the block.
// Enemies have no picture of their own for standing open after a parry, except the Sentinel: they hold a frame of being hurt.
import{ATK,DUR,GUARD,HERO,PARRY}from './rules/data.ts';
const line=(t,...p)=>{for(let i=1;i<p.length;i++)if(t<=p[i][0]||i===p.length-1){const[a,u]=p[i-1],[b,v]=p[i];return u+(v-u)*Math.min(1,Math.max(0,(t-a)/(b-a)))}};
const swing=(a,hit,dur)=>t=>[a,line(t,[0,0],[ATK.hero[a].hit,hit],[ATK.hero[a].end,hit+.055],[DUR.hero[a],dur])];
const stun=(type,held,dur)=>t=>['hurt',line(t,[0,0],[.1,held],[DUR[type].stun-.2,held],[DUR[type].stun,dur])];
export const FIT={
 hero:{atk1:swing('atk1',.075,.42),atk2:swing('atk2',.075,.42),atk3:swing('atk3',.15,.6),
  drink:t=>['drink',line(t,[0,0],[HERO.sipAt,.34],[DUR.hero.drink,.72])],
  parry:t=>['parry',line(t,[0,.034],[PARRY.from,.093],[PARRY.to,.24],[PARRY.end,.42])], // the shield is up and out while it can catch a blow
  deflect:t=>['parry',line(t,[0,.142],[.14,.24],[DUR.hero.deflect,.42])],
  guard:t=>['block',line(t,[0,.05],[.1,.21])],
  jolt:t=>['block_hit',line(t,[0,0],[GUARD.jolt,.26])],
  joltBig:t=>['block_hit',line(t,[0,0],[GUARD.joltBig,.26])],
  broken:t=>['open',line(t,[0,0],[GUARD.broken,.85])]},
 hollow:{stun:stun('hollow',.12,.29)},archer:{stun:stun('archer',.12,.29)},wolf:{stun:stun('wolf',.12,.31)},warden:{stun:stun('warden',.3,.69)}};
// the picture for action a of a body, t seconds in: [name in the atlas, time in it]
export const pose=(type,a,t)=>{const f=FIT[type]&&FIT[type][a];return f?f(t):[a,t]};
