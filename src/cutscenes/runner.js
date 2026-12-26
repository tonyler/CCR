// Plays a scene file (content/scenes/*.json, plan/cutscenes.md): keeps time, moves the actors, waits for the player.
// No page and no graphics in here. The host does what needs those:
//   bind(who), spawn(asset, id), drop(actor), stride(actor, speed) -> metres in one run cycle, path(from, to)? -> points on the way,
//   say(line or null), choice(cue)?, fade(to, dur), sfx(name), shake(amp, kick), music(mode), mood(preset, dur, exp)?,
//   end(scene, skipped, flags)
export const POSE = { wood_sword: 'ready', idle: 'idle', stagger: 'stagger', 'SHOVED DOWN': 'shoved_down', KNEEL: 'kneel', 'SKY VOW': 'sky_vow', hand_on_shoulder: 'hand_on_shoulder' };
export const HOLD = .5; // how long skip is held
const READ = .22; // a line cannot be tapped away sooner than this
const EASE = { linear: u => u, smooth: u => u * u * (3 - 2 * u), in: u => u * u, out: u => 1 - (1 - u) * (1 - u) };
// a cue that stops the clock until time passes or the player answers
export const waits = c => c.type === 'wait' || c.type === 'choice' || c.type === 'say' && c.wait === 'input';
// which way a body looks when it goes along (x, z): 0 to the side, 1 away, 2 at us, 3 straight away
export const heading = (x, z) => Math.abs(z) > 1.5 * Math.abs(x) ? z > 0 ? 2 : 3 : z < -.35 * Math.hypot(x, z) ? 1 : 0;

export class Scene {
  constructor(J, at, host) {
    Object.assign(this, { J, at, host, A: {}, flags: {}, seg: 0, left: [], clock: 0, block: null, bt: 0, held: 0, holding: false, quiet: 0, done: false, talking: false, dark: Infinity, t: 0, cam: null });
    for (const [id, c] of Object.entries(J.cast || {})) {
      const a = this.A[id] = c.bind ? host.bind(c.bind) : host.spawn(c.spawn, id);
      if (c.at) { a.x = a.px = at[0] + c.at[0]; a.z = a.pz = at[1] + c.at[1]; }
      if (c.face) a.face = c.face;
      a.temp = !c.bind; a.go = null;
      if (!a.dead) this.pose(a, 'idle');
    }
    this.part(0);
  }
  part(i) { this.seg = i; this.cues = [...this.J.segments[i].cues]; this.next(); }
  // the cues up to the next one that waits share one clock
  next() { const i = this.cues.findIndex(waits); this.left = this.cues.splice(0, i < 0 ? this.cues.length : i + 1); this.clock = 0; }
  pose(a, p, view = 0) { a.a = POSE[p] || p; a.t = 0; a.vw = view; }
  spot(f) {
    if (f.actor) { const a = this.A[f.actor]; return [a.x + (f.dx || 0), f.dy || 0, a.z + (f.dz || 0)]; }
    return [this.at[0] + f.x, f.y || 0, this.at[1] + f.z];
  }
  run(c) {
    const h = this.host, a = c.actor && this.A[c.actor];
    if (c.type === 'say') { this.talking = true; this.quiet = 0; h.say(c); }
    else if (c.type === 'choice') { this.talking = true; this.quiet = 0; h.choice(c); }
    else if (c.type === 'move') {
      let from = [a.x, a.z]; const way = [];
      for (const p of c.to) { const to = [this.at[0] + p[0], this.at[1] + p[1]]; way.push(...(h.path ? h.path(from, to) : [to])); from = to; }
      a.go = { way, speed: c.speed, faceEnd: c.faceEnd }; a.a = 'run';
    }
    else if (c.type === 'pose') { a.go = null; if (c.face) a.face = c.face; this.pose(a, c.pose, c.view || 0); }
    else if (c.type === 'cam') {
      const n = { focus: c.focus, zoom: c.zoom || 1, pitch: c.pitch || .5 }, o = this.cam ? this.eye() : null;
      this.cam = { o, n, t: 0, dur: c.dur || 0, ease: EASE[c.ease] || EASE.smooth };
    }
    else if (c.type === 'fade') { this.dark = c.to >= 1 ? this.t + (c.dur || 0) : Infinity; h.fade(c.to, c.dur); }
    else if (c.type === 'sfx') h.sfx(c.name);
    else if (c.type === 'shake') h.shake(c.amp, c.kick || [0, 0]);
    else if (c.type === 'music') h.music(c.mode);
    else if (c.type === 'mood') h.mood?.(c.preset, c.dur, c.exp);
    if (waits(c)) { this.block = c; this.bt = 0; }
  }
  // where the camera looks now: {x, y, z, zoom, pitch}; y is metres above the ground
  eye() {
    const c = this.cam; if (!c) return null;
    const [x, y, z] = this.spot(c.n.focus), b = { x, y, z, zoom: c.n.zoom, pitch: c.n.pitch }, k = c.dur ? c.ease(Math.min(1, c.t / c.dur)) : 1;
    if (!c.o || k === 1) return { ...b, k };
    for (const i in b) b[i] = c.o[i] + (b[i] - c.o[i]) * k;
    return { ...b, k };
  }
  get moving() { return Object.values(this.A).some(a => a.go); }
  resume() { this.block = null; this.quiet = .4; this.next(); }
  press() { if (this.block?.type === 'say' && this.bt > READ) this.resume(); }
  // answer a choice with the number of an option
  pick(i) {
    const c = this.block; if (c?.type !== 'choice' || this.bt <= READ || !c.options[i]) return;
    Object.assign(this.flags, c.options[i].setFlags); this.resume();
  }
  hold(on) { this.holding = on; if (!on) this.held = 0; }
  // skip stays shut while a question is still to come, so no answer is ever made for the player
  get asks() { return [this.block, ...this.left, ...this.cues, ...this.J.segments.slice(this.seg + 1).flatMap(s => s.cues)].some(c => c?.type === 'choice'); }
  step(dt) {
    if (this.done) return;
    if (this.holding && this.J.skippable !== false && !this.asks && (this.held += dt) >= HOLD) return this.finish(true);
    this.t += dt;
    if (this.cam) this.cam.t += dt;
    this.walk(dt);
    if (this.quiet > 0 && (this.quiet -= dt) <= 0 && !this.block && this.talking) { this.talking = false; this.host.say(null); }
    if (this.block) { this.bt += dt; if (this.block.type !== 'wait' || this.bt < this.block.dur) return; this.block = null; this.next(); }
    this.clock += dt;
    // a waiting cue goes off together with everything written before it
    const last = this.left.at(-1);
    if (last && waits(last) && this.clock >= (last.at || 0)) { const l = this.left; this.left = []; for (const c of l) this.run(c); return; }
    for (let i = 0; i < this.left.length; i++) if (this.clock >= (this.left[i].at || 0)) { this.run(this.left[i]); this.left.splice(i--, 1); }
    if (this.left.length || this.cues.length) return;
    const final = this.seg + 1 === this.J.segments.length;
    // on a black screen at the very end nobody is watching anyone walk
    if (final && this.t >= this.dark) return this.finish(false);
    // the last cues of a part run out before the next part begins
    const fades = this.J.segments[this.seg].cues.map((c, i, all) => c.type === 'fade' && !all.slice(i + 1).some(waits) ? (c.at || 0) + c.dur : 0);
    if (this.moving || this.clock < Math.max(0, ...fades)) return;
    final ? this.finish(false) : this.part(this.seg + 1);
  }
  walk(dt) {
    for (const a of Object.values(this.A)) {
      a.px = a.x; a.pz = a.z;
      if (!a.dead) a.t += dt;
      if (a.a === 'ready') a.t %= 1.6;
      const g = a.go; if (!g) continue;
      let run = g.speed * dt;
      while (run > 0 && g.way.length) {
        const [x, z] = g.way[0], X = x - a.x, Z = z - a.z, l = Math.hypot(X, Z);
        if (l <= run) { a.x = x; a.z = z; run -= l; g.way.shift(); continue; }
        a.vw = heading(X, Z); if (Math.abs(X) > .2 * l) a.face = X < 0 ? -1 : 1;
        a.x += X / l * run; a.z += Z / l * run; run = 0;
      }
      a.rp += g.speed * dt / this.host.stride(a, g.speed);
      if (!g.way.length) { a.go = null; if (g.faceEnd) a.face = g.faceEnd; this.pose(a, 'idle'); }
    }
  }
  // the one way out, played to the end or skipped: both leave the same world behind
  finish(skipped) {
    if (this.done) return;
    this.done = true; this.block = null; this.holding = false; this.host.say(null);
    if (skipped) {
      const fade = this.J.segments.flatMap(s => s.cues).filter(c => c.type === 'fade').at(-1);
      if (fade) this.host.fade(fade.to, 0);
    }
    const end = this.J.onEnd || {}, E = end.actors || {};
    Object.assign(this.flags, end.setFlags);
    for (const id in this.A) {
      const a = this.A[id], e = E[id]; a.go = null;
      if (e) { a.x = a.px = this.at[0] + e.at[0]; a.z = a.pz = this.at[1] + e.at[1]; if (e.face) a.face = e.face; }
      if (!a.temp) { if (!a.dead) this.pose(a, e?.pose || 'idle'); }
      else if (!a.stays) this.host.drop(a);
    }
    this.host.end(this, skipped, this.flags);
  }
}
// a talk is a scene with only lines: [who, portrait or '', text]
export const talk = (id, cast, on, lines, zoom = .86) => ({ id, skippable: true, cast, segments: [{ id, cues: [
  { type: 'cam', at: 0, focus: { actor: on, dx: .5, dy: .1 }, zoom, pitch: .45, dur: .7, ease: 'smooth' },
  ...lines.map(([who, portrait, text]) => ({ type: 'say', at: .08, who, portrait, text, wait: 'input' }))] }] });
