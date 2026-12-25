// The game as it was before the rules moved out, for comparing. It cuts the fighting part out of the old src/game.js
// (from git history) and runs it with drawing and sound switched off. Only record.mjs uses this; `npm test` does not.
import { execFileSync } from 'node:child_process';
import * as L from '../../src/land.js';

export const OLD = '548ff2c';
const src = execFileSync('git', ['show', OLD + ':src/game.js'], { encoding: 'utf8', maxBuffer: 1e8 });
const line = s => { const i = src.indexOf(s); if (i < 0) throw Error('not found: ' + s); return i; };
const cut = (a, b) => src.slice(line(a), line(b));
// dice that decide something go to rnd; dice for sparks and dust stay out of the count
const dice = s => s.replaceAll('Math.random()', 'rnd()');
function swap(s, ...pairs) { for (const a of pairs) { if (s.split(a).length !== 2) throw Error('expected once: ' + a); s = s.replace(a, dice(a)); } return s; }

const code = [
  "const cl=" + src.split('const $=q=>document.querySelector(q),cl=')[1].split('\n')[0],
  cut('const WX=L.WX', '// ---- renderer'),
  cut('const hashSolids=', '// room for something to stand'),
  'let solids=[],SG=new Map();',
  swap(cut('// ---- game state', '// marks in the snow'), 't:Math.random()*1.5'),
  swap(cut('function strike(', 'let sayT=0'), 'c.dmg*(.9+Math.random()*.2)|0,e,c', 'o.c.dmg*(.9+Math.random()*.2)|0,o,o.c'),
  swap(cut('function clearFoes(', 'let areaT=0'), '.4+Math.random()*.6'),
  cut('const put=(e,', '// used by the tests: stand'),
  cut('const CR=[]', '// ---- slow housekeeping'),
  cut('function aim(', 'let near=0'), 'let near=0,nearO=null;',
  cut('const home=', 'function foe('), dice(cut('function foe(', 'const cp=V3')),
  cut('function step(raw)', '// put the pictures between'),
].join('\n').replace("const AT=ASSETS.atlas", 'const AT=ATLAS');

const off = ['burst', 'sfx', 'flash', 'arc', 'spark', 'gust', 'cut', 'drop', 'stamp', 'emit', 'padBuzz', 'pop', 'say', 'area', 'setTimeout'];
const make = new Function('L', 'ATLAS', 'rnd', 'SOLIDS', `
let buf='',bufT=0,WISH=[0,0,0];const wish=()=>WISH,U={},BF=[],CH=[],signs=[],FOES=[],navigator={};
const $=()=>({style:{}}),use=()=>{},Spr=class{kill(){}set(){}};
const ${off.map(n => n + '=()=>{}').join(',')};
${code}
solids=SOLIDS;hashSolids();
return{
 begin(h,k){for(const o of[...shots])shotGone(o);E=[];waves=[];CR.length=0;LY=99;G.kills=0;G.slow=0;hero=new Ent('hero',h.x,h.z,{hp:h.hp,team:0,st:100,fl:h.fl});kael=new Ent('kael',k.x,k.z,{hp:140,team:0});put(hero,h.x,h.z);put(kael,k.x,k.z)},
 foes(l){FOES.length=0;FOES.push(...l);foes()},put,swing:(e,a)=>swing(e,a),
 press(k){buf=k;bufT=.25},step(raw,w){WISH=w;step(raw)},
 get E(){return E},set E(v){E=v},get hero(){return hero},get kael(){return kael},get shots(){return shots},get waves(){return waves},
 get state(){return G.state},set state(v){G.state=v},get slow(){return G.slow},get kills(){return G.kills},get felled(){return!!G.felled},get t(){return G.t}}`);
export const oldGame = ({ rnd, solids, atlas }) => make(L, atlas, rnd, solids);
