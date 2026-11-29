// Gate before deploy. A scrape that quietly returns nothing is worse than one that fails loudly:
// an empty table reads as "these vendors are free". So we refuse to build a thin site, and we
// compare against the last shipped snapshot so any price movement is visible in CI output.
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const DATA = new URL('../data/prices.json', import.meta.url);
const PREV = new URL('../data/previous.json', import.meta.url);
const current = JSON.parse(await readFile(DATA, 'utf8'));

const errors = [];
const warnings = [];

// Minimum rows per provider. If a redesign strips a section, row count drops before anything else
// does — this is the earliest signal available without a human reading the page.
const MIN_ROWS = { anthropic: 4, copilot: 3, kimi: 3, glm: 4, qwen: 1, xiaomi: 3, deepseek: 1 };

for (const [id, min] of Object.entries(MIN_ROWS)) {
  const src = current.sources.find((s) => s.id === id);
  if (!src || !src.ok) { errors.push(`${id}: source failed (${src?.error ?? 'missing'})`); continue; }
  if (src.rowCount < min) errors.push(`${id}: only ${src.rowCount} rows, expected ≥${min}`);
  if (src.failures?.length) warnings.push(`${id}: partial failures — ${src.failures.join('; ')}`);
}

let previous = null;
try { previous = JSON.parse(await readFile(PREV, 'utf8')); } catch { /* first run */ }

const changes = [];
if (previous) {
  const prevById = new Map(previous.rows.map((r) => [r.id, r]));
  for (const row of current.rows) {
    const before = prevById.get(row.id);
    if (!before) { changes.push(`+ ${row.vendor} ${row.plan}: ${row.display} (new)`); continue; }
    if (before.monthly !== row.monthly || before.currency !== row.currency) {
      changes.push(`Δ ${row.vendor} ${row.plan}: ${before.display} → ${row.display}`);
    }
  }
  for (const row of previous.rows) {
    if (!current.rows.some((r) => r.id === row.id)) changes.push(`- ${row.vendor} ${row.plan} disappeared`);
  }
}

console.log(`rows: ${current.rows.length}  sources ok: ${current.sources.filter((s) => s.ok).length}/${current.sources.length}`);
if (changes.length) { console.log('\nprice changes vs last shipped snapshot:'); for (const c of changes) console.log('  ' + c); }
if (warnings.length) { console.log('\nwarnings:'); for (const w of warnings) console.log('  ⚠ ' + w); }
if (errors.length) { console.error('\nERRORS:'); for (const e of errors) console.error('  ✗ ' + e); }

// Ship the snapshot only when nothing errored, so `previous` always reflects real published data.
if (!errors.length) {
  await mkdir(new URL('../data/', import.meta.url), { recursive: true });
  await writeFile(PREV, JSON.stringify(current, null, 2));
}

await writeFile(new URL('../data/latest-report.json', import.meta.url),
  JSON.stringify({ at: current.fetchedAt, errors, warnings, changes, priceChanged: changes.length > 0 }, null, 2));

process.exit(errors.length ? 1 : 0);
