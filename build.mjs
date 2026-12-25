// Bundles src/ and assets/ into the single playable file, index.html
import fs from 'node:fs';
import { build } from 'esbuild';

const out = await build({ entryPoints: ['src/game.js'], bundle: true, minify: true, format: 'esm', write: false, logLevel: 'warning' });
const js = out.outputFiles[0].text.replaceAll('</script', '<\\/script');
const { face_hero } = JSON.parse(fs.readFileSync('assets/assets.json', 'utf8'));
const html = fs.readFileSync('src/index.src.html', 'utf8').replace('%FH%', () => face_hero).replace('%JS%', () => js);
fs.writeFileSync('index.html', html);
console.log('index.html', (html.length / 1e6).toFixed(1), 'MB');
