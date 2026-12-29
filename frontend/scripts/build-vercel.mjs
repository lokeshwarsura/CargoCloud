// Turns the built website and the API into the folder layout Vercel deploys (its Build Output API).
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { cp } from 'node:fs/promises'; // cpSync crashes on Windows when the folder name is not plain English
import { build } from 'esbuild';

const out = '.vercel/output', api = `${out}/functions/api.func`;
rmSync(out, { recursive: true, force: true });
mkdirSync(api, { recursive: true });
await cp('dist', `${out}/static`, { recursive: true });

await build({
  entryPoints: ['server/vercel.ts'], outfile: `${api}/index.mjs`, bundle: true, platform: 'node', format: 'esm', target: 'node22',
  banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
});
// Mumbai, next to the database.
writeFileSync(`${api}/.vc-config.json`, JSON.stringify({ runtime: 'nodejs22.x', handler: 'index.mjs', launcherType: 'Nodejs', shouldAddHelpers: false, maxDuration: 20, regions: ['bom1'] }));
writeFileSync(`${out}/config.json`, JSON.stringify({
  version: 3,
  routes: [
    { src: '/(.*)', headers: { 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'strict-origin-when-cross-origin' }, continue: true },
    { src: '/assets/(.*)', headers: { 'Cache-Control': 'public, max-age=31536000, immutable' }, continue: true },
    { src: '/api/.*', dest: '/api' },
    { src: '/ai/(.*)', dest: 'https://cargocloud-ai.vercel.app/$1' },
    { handle: 'filesystem' },
  ],
}));
