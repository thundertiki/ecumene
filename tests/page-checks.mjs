// Runs the page checks (tests/*-check.mjs) against a dev server of its own, two at a time, longest first, and prints
// the output of each as it ends. Exit code 1 when any fails.
// Usage: npm run check:pages [-- ui search] [-- --shard=1/3], the names without "-check.mjs".
import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

/** The long checks, in parts that do not depend on each other. */
const PARTS = { 'tours-ui': ['phone', 'wide', 'real', 'links'], ui: ['fixes', 'sheet', 'bar', 'desktop'], states: ['map', 'links'], dates: ['layout', 'controls', 'drag'], today: ['event', 'links', 'capitals', 'picker', 'opening'] };
const LIMIT = 10 * 60_000; // a hung browser must not hold the deploy for hours

const args = process.argv.slice(2);
const names = args.filter((a) => !a.startsWith('--'));
const [shard, shards] = (args.find((a) => a.startsWith('--shard='))?.slice(8) ?? '1/1').split('/').map(Number);
const dir = new URL('./', import.meta.url);
const all = readdirSync(dir).filter((f) => f.endsWith('-check.mjs')).map((f) => f.replace('-check.mjs', ''));
const unknown = names.filter((n) => !all.includes(n));
if (unknown.length) {
  console.error(`No page check named ${unknown.join(', ')}. There are: ${all.join(', ')}`);
  process.exit(1);
}
const jobs = all
  .filter((n) => !names.length || names.includes(n))
  .flatMap((n) => (PARTS[n] ?? [undefined]).map((part) => ({ name: n, part })))
  .sort((a, b) => Number(!a.part) - Number(!b.part))
  .filter((_, i) => i % shards === shard - 1);

// Port 5174 may belong to a dev server for another copy of the code: vite takes the next free one.
const server = await createServer({ server: { port: 5174 }, logLevel: 'error' });
await server.listen();
const HG_URL = server.resolvedUrls.local[0];

const failed = [];
async function run({ name, part }) {
  const label = part ? `${name} (${part})` : name;
  const t0 = Date.now();
  let out = '';
  const code = await new Promise((done) => {
    const p = spawn(process.execPath, [fileURLToPath(new URL(`${name}-check.mjs`, dir)), ...(part ? [part] : [])], { env: { ...process.env, HG_URL } });
    const timer = setTimeout(() => { out += `stopped after ${LIMIT / 60_000} minutes\n`; p.kill(); }, LIMIT);
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (out += d));
    p.on('close', (c) => { clearTimeout(timer); done(c ?? 1); });
  });
  if (code) failed.push(label);
  console.log(`\n=== ${label}: ${code ? 'FAILED' : 'passed'} in ${Math.round((Date.now() - t0) / 1000)} s\n${out.trimEnd()}`);
}
const queue = [...jobs];
await Promise.all([1, 2].map(async () => { while (queue.length) await run(queue.shift()); }));
await server.close();
console.log(failed.length ? `\nFAILED: ${failed.join(', ')}` : `\nAll ${jobs.length} page checks passed`);
process.exit(failed.length ? 1 : 0);
