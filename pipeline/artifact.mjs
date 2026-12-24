// Turn dist-artifact/index.html (from `vite build --mode artifact`) into the Claude artifact's page:
// the artifact wraps the page in its own <html>/<head>/<body>, so only the title, links, styles, body
// content and scripts are kept. Writes dist-artifact/page.html and lists the files to publish.
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const DIR = 'dist-artifact';
const html = readFileSync(join(DIR, 'index.html'), 'utf8');
const head = html.match(/<head>([\s\S]*?)<\/head>/)[1];
const body = html.match(/<body>([\s\S]*?)<\/body>/)[1];
const all = (re) => [...head.matchAll(re)].map((m) => m[0]);
const keep = [
  ...all(/<title>[\s\S]*?<\/title>/g),
  '<meta name="claude:search" content="History Globe: a 3D globe of the world\'s borders on any date from 300,000 BC to today. Drag the timeline or type a date, tap a country for its name and history, and follow guided tours of the fall of Rome, the Mongol Empire, World War I and the breakup of the USSR. A dark interactive historical atlas, world history map or map of empires.">',
  ...all(/<link\b[^>]*>/g).filter((t) => !/rel="(icon|manifest|apple-touch-icon)"/.test(t)),
  ...all(/<style\b[\s\S]*?<\/style>/g),
  ...all(/<script\b[\s\S]*?<\/script>/g),
];
const page = [
  ...keep,
  // Single dark look by design; full-height map inside the artifact's safe-area padding.
  '<style>:root{color-scheme:dark;background:#0b1320}html,body{height:100%;background:#0b1320}</style>',
  body.trim(),
].join('\n');
writeFileSync(join(DIR, 'page.html'), page + '\n');

const files = [];
const walk = (d) => {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) walk(p);
    else if (!/^(index|page)\.html$/.test(f) || d !== DIR) files.push(relative(DIR, p).split('\\').join('/'));
  }
};
walk(DIR);
writeFileSync(join(DIR, 'files.json'), JSON.stringify(files, null, 1));
const total = files.reduce((n, f) => n + statSync(join(DIR, f)).size, 0);
console.log(`page.html + ${files.length} files, ${(total / 1e6).toFixed(1)} MB`);
