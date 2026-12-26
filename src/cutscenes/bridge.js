// The one door between a level and the runner (plan/cutscenes.md). The level hands over its host: what moves, speaks and sounds.
// No page and no graphics in here.
import{Scene}from'./runner.js';
const NEEDS=['bind','spawn','drop','stride','say','fade','sfx','shake','music','end'];
// Returns the scene, or null in a Dark Zone run (host.zone==='dark'): a shared fight is never paused, and the host is not touched.
export function open(J,at,host){
 if(host.zone==='dark')return null;
 const asks=J.segments.some(s=>s.cues.some(c=>c.type==='choice')),missing=(asks?[...NEEDS,'choice']:NEEDS).filter(k=>typeof host[k]!=='function');
 if(missing.length)throw new Error(`scene ${J.id}: the host has no ${missing.join(', ')}`);
 return new Scene(J,at,host)}
