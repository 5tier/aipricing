// Creates one issue per drift event instead of letting price changes evaporate into a CI log.
// Deduplicates by reusing an open issue carrying the same marker.
import { readFile } from 'node:fs/promises';

const token = process.env.GH_TOKEN;
const repo = process.env.REPO;
if (!token || !repo) { console.log('GH_TOKEN/REPO not set; skipping issue'); process.exit(0); }

let report;
try { report = JSON.parse(await readFile(new URL('../data/latest-report.json', import.meta.url), 'utf8')); }
catch { console.log('no report; skipping'); process.exit(0); }

const hasProblem = report.changes?.length || report.errors?.length || report.warnings?.length;
if (!hasProblem) { console.log('no drift or failures; nothing to report'); process.exit(0); }

const title = `Price drift / scrape failure — ${report.at.slice(0, 10)}`;
const MARKER = '<!-- aipricing-drift -->';
const api = `https://api.github.com/repos/${repo}`;
const H = { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json' };

const open = await (await fetch(`${api}/issues?state=open&labels=price-drift&per_page=20`, { headers: H })).json();
const existing = Array.isArray(open) ? open.find((i) => (i.body ?? '').includes(MARKER)) : null;

const lines = [
  MARKER, '',
  `Scrape run: \`${report.at}\``, '',
];
if (report.errors?.length) lines.push('### Failed sources', ...report.errors.map((e) => `- ✗ ${e}`), '');
if (report.warnings?.length) lines.push('### Partial failures', ...report.warnings.map((w) => `- ⚠ ${w}`), '');
if (report.changes?.length) lines.push('### Price changes vs last shipped snapshot', ...report.changes.map((c) => `- ${c}`), '');
lines.push('_Site deploys only when the completeness gate passes; a failed source omits that vendor rather than publishing stale numbers._');

if (existing) {
  await fetch(`${api}/issues/${existing.number}`, { method: 'PATCH', headers: { ...H, 'content-type': 'application/json' }, body: JSON.stringify({ body: lines.join('\n') }) });
  console.log(`updated issue #${existing.number}`);
} else {
  const r = await fetch(`${api}/issues`, {
    method: 'POST', headers: { ...H, 'content-type': 'application/json' },
    body: JSON.stringify({ title, body: lines.join('\n'), labels: ['price-drift'] }),
  });
  console.log(`opened issue: ${r.status} ${(await r.text()).slice(0, 200)}`);
}
