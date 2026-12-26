// Sampling follows the contact and recovery times in src/poses.js. A held key
// can last several game ticks without paying for another copy of the body.
const samples = {
  idle: [0, .25, .5, .75], run: [0, .125, .25, .375, .5, .625, .75, .875],
  go: [0, .05], stop: [0, .06, .12, .19], turn: [0, .05, .09],
  atk1: [0, .028, .05, .075, .105, .15, .29, .41],
  atk2: [0, .028, .05, .075, .105, .15, .29, .41],
  atk3: [0, .06, .125, .15, .185, .24, .4, .59],
  roll: [0, .05, .10, .16, .21, .27, .33, .39, .45],
  rgo: [0, .05, .09], rst: [0, .07, .12, .25],
  hurt: [0, .03, .12, .29], drink: [0, .14, .24, .36, .5, .72],
  block: [0, .08, .22], block_hit: [0, .05, .12, .26],
  parry: [0, .045, .11, .17, .25, .42], open: [0, .07, .18, .34, .58, .70, .85]
};

export function sparClips(actor, base, track) {
  const kael = actor === 'kael';
  const rest = {...base.idle.p(0), hL: [4, -4, -10]};
  // The blade sits ahead of the chest in guard. Recoil pulls the elbow
  // back, a parry beats outward, and a broken guard drops the point.
  const brace = {...rest, hy: -4, lean: .13, tw: .17, fL: [11,0], fR: [-9,0],
    hR: [14,0,9], hL: [5,1,-9], w: [.36,.86,.27], cs: 3};
  const recoil = {...brace, hx: -3, hy: -7, lean: -.24, hR: [8,3,11], w: [.08,.95,.25], cs: -6, cl: 4};
  const catchPose = {...brace, tw: .55, hy: -5, hR: [10,-2,12], w: [.34,.82,.4]};
  const beat = {...brace, lean: .22, tw: -.42, hR: [14,6,6], w: [.75,.52,-.4], hL: [-3,-4,-10], cs: 8, cl: 5};
  const thrown = {...recoil, tw: .46, hp: -.23, hR: [-4,7,13], w: [-.64,.72,.28], hL: [0,6,-13]};
  const down = {...brace, hy: -8, lean: .43, hp: .32, hR: [5,-11,11], w: [.44,-.86,.22], hL: [4,-10,-10], cs: 1};
  const defense = {
    block: track([[0,rest],[.08,brace],[.22,{...brace,hy:-4.7}]]),
    block_hit: track([[0,brace],[.05,recoil],[.12,{...recoil,hx:-1,lean:-.09}],[.26,brace]]),
    parry: track([[0,rest],[.045,catchPose],[.11,beat],[.17,{...beat,w:[.32,.68,-.68]}],[.25,beat],[.42,rest]]),
    open: track([[0,brace],[.07,thrown],[.18,{...thrown,hy:-5}],[.34,down],[.58,{...down,hp:.4}],[.70,down],[.85,rest]])
  };
  const clips = {};
  for (const [key, T] of Object.entries(samples)) {
    if (!defense[key] && !base[key]) continue;
    const pose = defense[key] || base[key].p;
    const d = defense[key] ? T.at(-1) : base[key].d;
    clips['wood_' + key] = {d, T, p(t) {
      const p = pose(t);
      return {...p, practice: true, shield: 0,
        // A shorter trainer and a narrower, higher guard distinguish Kael.
        ...(kael && defense[key] ? {hR:[p.hR[0]-1,p.hR[1]+2,p.hR[2]], fL:[p.fL[0]*.85,p.fL[1]]} : {})};
    }};
  }
  return clips;
}

// Same directional coverage as the lively parts of the core rig. Other
// directions use Spr.set's existing three-quarter fallback.
export function sparViews(clip) {
  if (['idle','run','go','stop','turn','roll','rgo','rst'].includes(clip) || clip.startsWith('atk')) return [0,1,2,3];
  return [0,1];
}
