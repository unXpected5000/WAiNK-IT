// Builds the static site into dist/. Every URL is relative, so it works at any path, on any host.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const { name } = JSON.parse(readFileSync('app.json', 'utf8')).expo;
rmSync('dist', { recursive: true, force: true });
execFileSync('npx', ['expo', 'export', '--platform', 'web', '--output-dir', 'dist'], { stdio: 'inherit', shell: process.platform === 'win32', env: { ...process.env, CI: '1', EXPO_NO_TELEMETRY: '1' } });

await build({ entryPoints: ['src/lib/ml/worker.ts'], bundle: true, minify: true, format: 'iife', target: 'safari16', outfile: 'dist/ml-worker.js', define: { 'import.meta.url': 'self.location.href' }, logLevel: 'error' });

mkdirSync('dist/fonts', { recursive: true });
for (const [family, w] of [['barlow-condensed', 600], ['figtree', 400]])
  for (const set of ['latin', 'latin-ext']) cpSync(`node_modules/@fontsource/${family}/files/${family}-${set}-${w}-normal.woff2`, `dist/fonts/${family}-${set}-${w}-normal.woff2`);

mkdirSync('dist/models', { recursive: true });
for (const f of readdirSync('assets/models')) if (!f.endsWith('.md')) cpSync(`assets/models/${f}`, `dist/models/${f}`);
cpSync('node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm', 'dist/models/ort.wasm');
const hash = createHash('sha256');
const files = {};
for (const f of readdirSync('dist/models').sort()) {
  hash.update(f).update(readFileSync(`dist/models/${f}`));
  files[f] = statSync(`dist/models/${f}`).size;
}
writeFileSync('dist/models/manifest.json', JSON.stringify({ version: hash.digest('hex').slice(0, 12), files }));

let html = readFileSync('dist/index.html', 'utf8').replaceAll('%APP_NAME%', name).replace(/(src|href)="\//g, '$1="./');
html = html.replace('</body>', `<script>if('serviceWorker' in navigator)addEventListener('load',()=>navigator.serviceWorker.register('./sw.js'))</script></body>`);
if (!html.includes('src="./_expo/')) throw new Error('App script not found in index.html');
writeFileSync('dist/index.html', html);
writeFileSync('dist/manifest.webmanifest', JSON.stringify({
  name, short_name: name, start_url: './', scope: './', display: 'standalone', background_color: '#12121f', theme_color: '#12121f',
  icons: [192, 512].map((n) => ({ src: `icon-${n}.png`, sizes: `${n}x${n}`, type: 'image/png', purpose: 'any maskable' })),
}));

const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? walk(`${d}/${f.name}`) : [`${d}/${f.name}`]));
const shell = walk('dist').filter((f) => !f.startsWith('dist/models/') && !/sw\.js$|metadata\.json$|index\.html$|\.map$/.test(f)).map((f) => f.replace('dist/', './'));
const id = createHash('sha256').update(html);
for (const f of shell) id.update(readFileSync(`dist/${f}`));
writeFileSync('dist/sw.js', readFileSync('public/sw.js', 'utf8').replace('%BUILD%', id.digest('hex').slice(0, 12)).replace('%FILES%', JSON.stringify(['./', './models/manifest.json', ...shell])));
writeFileSync('dist/.nojekyll', ''); // GitHub Pages would otherwise drop the _expo folder
if (!existsSync('dist/icon-192.png')) throw new Error('icons missing');
console.log(`dist/ ready: ${Math.round(walk('dist').reduce((n, f) => n + statSync(f).size, 0) / 1e6)} MB`);
