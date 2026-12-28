import { defineConfig, Plugin } from 'vite';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

/**
 * Writes dist/sw.js: an offline cache for the installed web app (GitHub Pages). The app's own code is cached under a name
 * made from the built files; each file from public/ is listed with a hash of its own, so that a release only downloads
 * those that changed.
 */
function serviceWorker(): Plugin {
  let publicDir = 'public';
  return {
    name: 'hg-service-worker',
    apply: 'build',
    configResolved(config) {
      publicDir = config.publicDir;
    },
    generateBundle(_, bundle) {
      const walk = (d: string): string[] =>
        readdirSync(d).flatMap((f) => {
          const p = join(d, f);
          return statSync(p).isDirectory() ? walk(p) : [p];
        });
      const files = Object.fromEntries(
        walk(publicDir).sort().map((p) => [
          relative(publicDir, p).replaceAll('\\', '/'),
          createHash('sha256').update(readFileSync(p)).digest('hex').slice(0, 16),
        ])
      );
      const built = Object.keys(bundle).filter((f) => !f.endsWith('.map')).sort();
      const version = JSON.parse(readFileSync('package.json', 'utf8')).version;
      const name = createHash('sha256').update(built.join()).digest('hex').slice(0, 10);
      const src = readFileSync('src/sw.js', 'utf8')
        .replace('__CACHE__', `hg-${version}-${name}`)
        .replace('__SHELL__', JSON.stringify(['./', ...built]))
        .replace('__FILES__', JSON.stringify(files));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: src });
    },
  };
}

// Relative base so the built site works from any path (GitHub Pages, app://, Capacitor).
export default defineConfig({ base: './', plugins: [serviceWorker()], build: { chunkSizeWarningLimit: 2000 } });
