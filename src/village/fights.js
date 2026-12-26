// Where the fights of Sequence 1 stand, in order. The words are the Story's, from story.json (T) and content/chapters/sequence-1.json (S).
// foes: [kind, x, z, what he looks like ('' is the picture of the open game), health]. at and r: how near wakes the fight. back: where the friends stand up again.
export function legs(T,S){const old=id=>T.fights.find(f=>f.id===id),hill=id=>S.night_hills.places.find(p=>p.id===id),G=S.hill_gate,O=S.outer_wall,
 place=(id,o)=>{const p=hill(id);return{id,goal:p.goal,open:p.open,won:p.won,...o}};
 return{
 town:[
  {id:'well',goal:G.goal,at:[-21.5,1],r:6.4,back:[-30,3.6],open:old('well').open,won:old('well').won,foes:[['hollow',-20.4,2,'',50],['hollow',-16.2,1.6,'',50]]},
  {id:'cross',goal:G.goal,at:[-6.5,0],r:6.5,back:[-15.4,1.2],open:old('cross').open,won:[old('cross').won[0]],foes:[['wolf',-2.6,1.9,'hound',56],['hollow',2.6,1.6,'',56]]},
  // nobody speaks: two men are left to watch the square
  {id:'square',goal:G.goal,at:[0,-13.4],r:4.4,back:[.2,-3.6],foes:[['hollow',2.4,-17.6,'levy',60],['archer',7.4,-19.4,'crossbow',36]]},
  {id:'gate',goal:G.goal,at:[-.6,-29.6],r:5.4,back:[3.6,-17.6],open:G.open,won:G.won,foes:[['hollow',-2.1,-30.4,'levy',64],['hollow',.9,-30.2,'levy',64],['archer',-.6,-31.8,'crossbow',36]]}],
 hills:[
  place('orchard_steps',{at:[18,.6],r:4.8,back:[26,4.6],foes:[['wolf',14.4,1.6,'hound',60],['hollow',12.2,-.6,'levy',66]]}),
  place('goat_yards',{at:[-18.4,-1.4],r:5,back:[-8.6,-.8],foes:[['hollow',-24.6,-3.4,'',54],['hollow',-26.4,.6,'',54],['hollow',-28.4,-2.6,'',54]]}),
  {id:'mill_steps',goal:hill('mill_terrace').goal,at:[-31,-9.6],r:4,back:[-28.6,-2.4],foes:[['wolf',-30.6,-14.4,'hound',56]]},
  place('mill_terrace',{at:[-22.6,-17],r:5,back:[-30.8,-16.4],foes:[['hollow',-16.4,-15.8,'levy',66],['hollow',-15.4,-18.4,'levy',66],['wolf',-18.2,-17.2,'hound',56],['archer',-9.6,-17,'crossbow',36]]}),
  {id:'barn_lane',goal:hill('high_barns').goal,at:[9,-18.5],r:5,back:[-3.6,-17.8],foes:[['hollow',14.8,-19.2,'levy',66],['archer',19.4,-18.6,'crossbow',36]]},
  {id:'high_barns',goal:hill('high_barns').goal,rest:hill('high_barns').rest,at:[23.4,-31.4],back:[24,-29]},
  {id:'outer_wall',goal:O.goal,at:[2.6,-36.4],r:7,back:[13,-32.8],open:O.open,won:O.won,foes:[['sentinel',-1.6,-40,'',150],['hollow',2,-41,'levy',66]]}]}}
