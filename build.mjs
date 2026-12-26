// Bundles src/ and assets/ into the single playable file, index.html.
// Sequence 1 goes into a file of its own, seq1/seq1.js, so that only /seq1 loads it. It borrows three, the land and the ground from the page.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { build } from 'esbuild';

const opt = { bundle: true, minify: true, format: 'esm', write: false, logLevel: 'warning' };
const borrow = { name: 'borrow', setup(b) {
  b.onResolve({ filter: /^three$|\/land\.js$|\/ground\.ts$/ }, a => ({ path: /three/.test(a.path) ? 'T' : /land/.test(a.path) ? 'L' : 'GR', namespace: 'page' }));
  b.onLoad({ filter: /.*/, namespace: 'page' }, a => ({ contents: `module.exports=globalThis.__ash.${a.path}`, loader: 'js' }));
} };
const seq = (await build({ ...opt, entryPoints: ['src/village/level.js'], plugins: [borrow] })).outputFiles[0].text;
fs.writeFileSync('seq1/seq1.js', seq);
const SEQ = JSON.stringify('seq1/seq1.js?' + createHash('sha256').update(seq).digest('hex').slice(0, 8));

const out = await build({ ...opt, entryPoints: ['src/game.js'], define: { SEQ } });
const js = out.outputFiles[0].text.replaceAll('</script', '<\\/script');
const { face_hero } = JSON.parse(fs.readFileSync('assets/assets.json', 'utf8'));
const html = fs.readFileSync('src/index.src.html', 'utf8').replace('%FH%', () => face_hero).replace('%JS%', () => js);
fs.writeFileSync('index.html', html);
console.log('index.html', (html.length / 1e6).toFixed(1), 'MB, seq1.js', (seq.length / 1e3).toFixed(0), 'KB');
