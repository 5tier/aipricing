import { mkdir, writeFile } from 'node:fs/promises';
import { providers } from '../src/index.mjs';

const OUT = new URL('../data/', import.meta.url);
await mkdir(OUT, { recursive: true });

const started = new Date();
const results = await Promise.allSettled(providers.map((p) => p.scrape()));

const rows = [];
const sources = [];

results.forEach((r, i) => {
  const p = providers[i];
  if (r.status === 'rejected') {
    sources.push({ id: p.id, vendor: p.vendor, ok: false, error: String(r.reason), rowCount: 0 });
    console.log(`✗ ${p.vendor.padEnd(28)} threw: ${r.reason}`);
    return;
  }
  const { ok, rows: pr, failures = [], error } = r.value;
  rows.push(...pr);
  sources.push({
    id: p.id, vendor: p.vendor, ok, rowCount: pr.length,
    error: error ?? null, failures: failures.length ? failures : null,
  });
  const mark = ok && !failures.length ? '✓' : ok ? '⚠' : '✗';
  const detail = error ? error : failures.length ? failures.join('; ') : `${pr.length} plans`;
  console.log(`${mark} ${p.vendor.padEnd(28)} ${detail}`);
});

const snapshot = {
  fetchedAt: started.toISOString(),
  finishedAt: new Date().toISOString(),
  rowSource: rows.length,
  sources,
  rows: rows.sort((a, b) => a.tier - b.tier || a.monthly - b.monthly),
};

await writeFile(new URL('prices.json', OUT), JSON.stringify(snapshot, null, 2));
console.log(`\n${rows.length} price points → data/prices.json`);
console.log(`providers ok: ${sources.filter((s) => s.ok).length}/${providers.length}`);
