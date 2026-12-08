/**
 * Genera el pack de contenido publicable:
 *   public/content/manifest.json  → { version, pack, app, generatedAt, notes }
 *   public/content/pack.json      → { version, world }
 *
 * Vite copia public/ a dist/, así que tras `npm run build` basta subir
 * la carpeta dist/content/ a cualquier hosting estático (GitHub Pages,
 * Netlify…) y apuntar CONTENT_UPDATE_URLS (appMeta.ts) al manifiesto.
 *
 * La app con internet descargará el pack y lo aplicará al reiniciar,
 * sin reinstalar el exe.
 */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import esbuild from 'esbuild';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);

// 1) Compila el contenido TS a CJS en memoria y lo importa.
const out = path.join(root, 'node_modules/.tmp-content.cjs');
mkdirSync(path.dirname(out), { recursive: true });
await esbuild.build({
  entryPoints: [path.join(root, 'src/content/mundo1.ts')],
  outfile: out,
  bundle: true,
  platform: 'node',
  format: 'cjs',
  logLevel: 'silent',
});
const { mundo1, CONTENT_VERSION } = require(out);

if (!mundo1 || typeof CONTENT_VERSION !== 'number') {
  throw new Error('mundo1.ts no exporta mundo1 / CONTENT_VERSION');
}

// 2) Version de la app (package.json) para el manifiesto.
const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));

// 3) Escribe pack + manifiesto en public/content/.
const dir = path.join(root, 'public/content');
mkdirSync(dir, { recursive: true });

writeFileSync(
  path.join(dir, 'pack.json'),
  JSON.stringify({ version: CONTENT_VERSION, world: mundo1 }),
);
writeFileSync(
  path.join(dir, 'manifest.json'),
  JSON.stringify(
    {
      version: CONTENT_VERSION,
      pack: 'pack.json',
      app: pkg.version,
      generatedAt: new Date().toISOString(),
      notes: `Contenido de Códice ${pkg.version}`,
    },
    null,
    2,
  ),
);

console.log(`content-pack OK → public/content/ (contenido v${CONTENT_VERSION}, app ${pkg.version})`);
