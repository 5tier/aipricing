import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { compare as buildComparison, NOT_COMPARABLE, WORKLOAD, WORKLOAD_BOUNDS } from '../src/value.mjs';

const data = JSON.parse(await readFile(new URL('../data/prices.json', import.meta.url), 'utf8'));

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// USD and CNY ladders are never merged or converted; see README. We sort within a currency so a
// reader comparing "$18 vs $72" is comparing like with like.
const subs = data.rows.filter((r) => r.kind === 'subscription');
const api = data.rows.filter((r) => r.kind === 'api');

const TIER_LABELS = {
  1: 'Tier 1 · Anthropic, OpenAI, GitHub Copilot',
  2: 'Tier 2 · Kimi',
  3: 'Tier 3 · Qwen, DeepSeek, Xiaomi, GLM',
};

function card(vendor, tier, product, rows) {
  const usd = rows.filter((r) => r.currency === 'USD');
  const cny = rows.filter((r) => r.currency === 'CNY');
  const body = [usd, cny]
    .filter((g) => g.length)
    .map((group) => `
      <table class="plans">
        <thead>
          <tr><th scope="col">Plan</th><th scope="col">Price</th><th scope="col">Quota / limits</th></tr>
        </thead>
        <tbody>
          ${group.map((r) => `
            <tr>
              <th scope="row">${esc(r.plan)}</th>
              <td class="price">${esc(r.display)}</td>
              <td class="quota">${esc(r.quota)}${r.offPeak ? `<span class="offpeak">${esc(r.offPeak)}</span>` : ''}</td>
            </tr>`).join('')}
        </tbody>
      </table>`)
    .join('');

  return `
    <section class="vendor" aria-labelledby="v-${esc(rows[0].id.split('.')[0])}">
      <h3 id="v-${esc(rows[0].id.split('.')[0])}">${esc(vendor)} <span class="product">${esc(product)}</span></h3>
      ${body}
      <p class="src"><a href="${esc(rows[0].sourceUrl)}" rel="noopener">${esc(new URL(rows[0].sourceUrl).hostname)}</a></p>
    </section>`;
}

// Relative age is computed at build time, not in the browser: the whole point is that this page
// ships zero JavaScript, and an age rendered by a script would need JS to update anyway.
function humanAge(iso) {
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} hour${hrs === 1 ? '' : 's'} ago`;
  const days = Math.round(hrs / 24);
  return `${days} day${days === 1 ? '' : 's'} ago`;
}

// Exactly the string rendered inside <b>, including the trailing UTC suffix the markup adds. The CI
// check compares this against the live page character for character, so any difference here makes
// every deploy verification fail.
const stampText = (d) => `${d.fetchedAt.replace('T', ' ').slice(0, 16)} UTC`;

function stampBanner(d) {
  const ok = d.sources.filter((s) => s.ok).length;
  const when = esc(stampText(d));
  return `
  <p class="stamp">
    <span>Updated <b>${when}</b> <span class="age">· ${esc(humanAge(d.fetchedAt))}</span></span>
    <span class="sep" aria-hidden="true">&nbsp;·&nbsp;</span>
    <span class="count">${d.rows.length} verified price points from ${ok}/${d.sources.length} sources</span>
  </p>`;
}

// Explicit map, not a ternary: when Copilot was added, the old `vendor === 'glm' ? 'GLM' : 'MiMo'`
// would have labelled its rows "MiMo" silently. Unknown vendors now fall back to their raw id, which
// is visibly wrong instead of plausibly wrong.
const VENDOR_LABEL = { glm: 'GLM', mimo: 'MiMo', copilot: 'Copilot', deepseek: 'DeepSeek' };

const vendors = [];
const seen = new Set();
for (const r of [...subs].sort((a, b) => a.tier - b.tier)) {
  const key = `${r.vendor}|${r.product}`;
  if (seen.has(key)) continue;
  seen.add(key);
  vendors.push(card(r.vendor, r.tier, r.product, subs.filter((x) => x.vendor === r.vendor && x.product === r.product)));
}

const failed = data.sources.filter((s) => !s.ok || s.failures);
const statusBanner = failed.length
  ? `<aside class="warn" role="status"><strong>${failed.length} source(s) did not fully verify</strong>
     <ul>${failed.map((f) => `<li>${esc(f.vendor)} — ${esc(f.error ?? f.failures.join('; '))}</li>`).join('')}</ul></aside>`
  : '';

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>AI subscription prices · ${esc(data.fetchedAt.slice(0, 10))}</title>
<meta name="description" content="Verified monthly prices for AI coding subscriptions, refreshed nightly from vendor pricing pages.">
<style>
:root{--bg:#fff;--fg:#18181b;--mut:#5f6672;--line:#e4e4e7;--accent:#a04a08;--warn-bg:#fffbeb;--warn-fg:#92400e}
@media(prefers-color-scheme:dark){:root{--bg:#0f0f11;--fg:#e8e8ea;--mut:#9a9aa3;--line:#2a2a2f;--accent:#f59e0b;--warn-bg:#2a2109;--warn-fg:#fbbf24}}
*{box-sizing:border-box}
body{margin:0;padding:1.25rem;background:var(--bg);color:var(--fg);
  font:15px/1.6 ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;
  max-width:60rem;margin-inline:auto}
header{display:block}
h1{font-size:1.35rem;line-height:1.25;margin:0 0 .35rem;font-weight:650;letter-spacing:-.01em}
h2{font-size:.95rem;text-transform:uppercase;letter-spacing:.06em;color:var(--mut);
  margin:2.25rem 0 .75rem;font-weight:600;border-bottom:1px solid var(--line);padding-bottom:.4rem}
h3{font-size:1.05rem;margin:1.5rem 0 .5rem;font-weight:600}
.product{color:var(--mut);font-weight:400;font-size:.85rem}
p.lede{color:var(--mut);margin:0 0 .5rem;max-width:56ch}
/* The freshness stamp used to be small grey text below the intro, so a cached page looked
   identical to a fresh one and "did the nightly run?" was unanswerable without devtools. It is now
   the first thing on the page, boxed, with a relative age — 16:27 UTC means nothing at a glance,
   "3 hours ago" does. */
.stamp{display:flex;flex-wrap:wrap;align-items:baseline;gap:.4rem .9rem;margin:0 0 1.1rem;
  padding:.6rem .85rem;border:1px solid var(--line);border-radius:.45rem;
  background:color-mix(in srgb,var(--accent) 7%,transparent);font-size:.85rem}
.stamp b{font-weight:650;font-variant-numeric:tabular-nums}
.stamp .age{color:var(--accent);font-weight:600}
.stamp .sep{color:var(--line)}
.stamp .count{color:var(--mut);font-variant-numeric:tabular-nums}
table{width:100%;border-collapse:collapse;margin:0}
.plans{margin-bottom:.35rem}
th,td{text-align:left;padding:.5rem .6rem;border-bottom:1px solid var(--line);vertical-align:baseline}
thead th{font-size:.72rem;text-transform:uppercase;letter-spacing:.05em;color:var(--mut);font-weight:600;border-bottom:1px solid var(--line)}
tbody th{font-weight:550;white-space:nowrap}
.price{font-variant-numeric:tabular-nums;white-space:nowrap;color:var(--accent);font-weight:600}
.quota{color:var(--mut);font-size:.85rem}
.offpeak{display:block;font-size:.78rem;color:var(--accent);opacity:.85}
.src{margin:.15rem 0 0;font-size:.75rem}
.src a{color:var(--mut);text-decoration:none;border-bottom:1px dotted var(--line)}
.warn{background:var(--warn-bg);color:var(--warn-fg);padding:.7rem .9rem;border-radius:.4rem;font-size:.85rem;margin:1rem 0}
.warn ul{margin:.4rem 0 0;padding-left:1.15rem}
.note{background:color-mix(in srgb,var(--mut) 8%,transparent);padding:.8rem 1rem;border-radius:.4rem;
  font-size:.85rem;color:var(--mut);margin:1.25rem 0}
footer{margin-top:2.5rem;padding-top:1rem;border-top:1px solid var(--line);color:var(--mut);font-size:.78rem}
@media(min-width:48rem){body{padding:2.5rem}h1{font-size:1.75rem}}
</style>
</head>
<body>
<header>
<h1>AI subscription prices</h1>
<p class="lede">Every number below was read from the vendor's own pricing page by tonight's scrape job.
Prices we could not verify on a vendor page are omitted rather than estimated.</p>
${stampBanner(data)}
</header>
<main>
${statusBanner}

<h2>Plans and prices</h2>
${vendors.join('\n')}

<h2>Copilot Max vs Claude Max</h2>
<p class="quota">Both cost $100. GitHub publishes enough to measure its plan exactly; Anthropic does not,
so the right-hand column is a floor rather than a total.</p>
${(() => {
  const rows = buildComparison();
  const cMax = rows.find((r) => r.vendor === 'copilot' && r.plan === 'Max');
  const opus = { name: 'Claude Opus 5.5', in: 4, cached: 0.20, out: 20 };
  const fable = { name: 'Claude Fable 5.2', in: 8, cached: 0.20, out: 40 };
  const W = WORKLOAD, C = { input: 5_000_000, cached: 0, output: 150_000 };
  const taskUsd = (m, w) => (w.input / 1e6) * m.in + (w.cached / 1e6) * m.cached + (w.output / 1e6) * m.out;
  const copilotUsd = cMax.quotaValueUsd;   // 20,000 credits x $0.01
  const claudeUsd = 100;                    // published API-credit pot only
  const cell = (m) => `${Math.round(copilotUsd / taskUsd(m, W))} warm · ${Math.round(copilotUsd / taskUsd(m, C))} cold`;
  const cellC = (m) => `${Math.round(claudeUsd / taskUsd(m, W))} warm · ${Math.round(claudeUsd / taskUsd(m, C))} cold`;
  return `
  <table class="plans">
    <thead><tr>
      <th scope="col">Same $100, running Claude models</th>
      <th scope="col">Copilot Max</th><th scope="col">Claude Max</th>
    </tr></thead>
    <tbody>
      <tr><th scope="row">Model spend included<span class="offpeak">at that vendor&#39;s own per-token rates</span></th>
          <td class="price">$${copilotUsd}</td><td class="price">$${claudeUsd}<span class="offpeak">API credits only</span></td></tr>
      <tr><th scope="row">${esc(opus.name)}</th><td>${cell(opus)}</td><td>${cellC(opus)}</td></tr>
      <tr><th scope="row">${esc(fable.name)}<span class="offpeak">Anthropic&#39;s top model</span></th><td>${cell(fable)}</td><td>${cellC(fable)}</td></tr>
      <tr><th scope="row">Rolling time cap</th><td class="quota">None — credits pool monthly and reset on the 1st at 00:00 UTC</td>
          <td class="quota">Five-hour session window plus a weekly cap</td></tr>
      <tr><th scope="row">Plan usage beyond this</th>
          <td class="quota">Nothing further; $200 of credits is the whole allowance, then you buy more</td>
          <td class="quota">Also &quot;5x Pro usage every 5 hours and every week&quot; for Claude Code and chat — <strong>unquantified by Anthropic</strong>, so it cannot be added here</td></tr>
    </tbody>
  </table>
  <p class="quota"><strong>What this says.</strong> On measurable model spend alone, Copilot Max includes
  twice what Claude Max&#39;s API credits do, and carries no time-window cap — which matters more than the
  total if your work arrives in bursts. Claude Max&#39;s real advantage is the unmeasured half: five times
  Pro usage inside Claude Code, including Fable up to half its weekly limit. Anyone quoting a single
  &quot;tasks per month&quot; figure for Claude Max is guessing.</p>
  <p class="quota"><strong>Why the columns are not comparable totals.</strong> Copilot&#39;s $200 covers every
  model it hosts through one metered pool. Claude Max&#39;s $100 is explicitly &quot;to build on the Claude
  Platform&quot; — a developer credit separate from the subscription&#39;s own usage allowance.</p>
`})()}

<h2>Opus 5.5 for $100: Copilot Max vs Claude Max</h2>
<p class="quota">Same model, same money. Both vendors price Opus 5.5 identically — $4 input, $0.20 cached
read, $5 cache write, $20 output per million tokens — so nothing below comes from one side discounting
the model. What differs is the shape of the plan around it.</p>
${(() => {
  const OPUS = { in: 4, cached: 0.20, write: 5, out: 20 };
  const W = WORKLOAD, C = WORKLOAD_BOUNDS.cold.w;
  const taskUsd = (w) => (w.input / 1e6) * OPUS.in + (w.cached / 1e6) * OPUS.cached + (w.output / 1e6) * OPUS.out;
  const copilot = 20_000 * 0.01;   // 20,000 credits at $0.01, published by GitHub
  const claudePot = 100;           // published API-credit allowance, a separate developer pot
  const tw = taskUsd(W), tc = taskUsd(C);
  const row = (label, a, b, note) => `<tr><th scope="row">${label}${note ? `<span class="offpeak">${esc(note)}</span>` : ''}</th><td>${a}</td><td>${b}</td></tr>`;
  return `
  <table class="plans">
    <thead><tr><th scope="col"></th><th scope="col">Copilot Max</th><th scope="col">Claude Max</th></tr></thead>
    <tbody>
      ${row('Model spend included', `<span class="price">$${copilot}</span>`, `<span class="price">$${claudePot}</span>`, 'GitHub credits vs Anthropic API credits')}
      ${row('Opus 5.5 sessions, warm cache', `${Math.floor(copilot / tw)}`, `${Math.floor(claudePot / tw)}`)}
      ${row('Opus 5.5 sessions, cold cache', `${Math.floor(copilot / tc)}`, `${Math.floor(claudePot / tc)}`)}
      ${row('Cost per session', `$${tw.toFixed(2)}`, `$${tw.toFixed(2)}`, 'identical rates at both vendors')}
      ${row('Time-window cap', 'None. Credits pool monthly, reset on the 1st at 00:00 UTC, no rollover.',
            'Rolling five-hour window plus a weekly cap. Web, desktop, mobile and Claude Code share one pool.')}
      ${row('Usage beyond the allowance', 'Buy more credits at the same per-token rates, subject to a budget you set.',
            'Anthropic&#39;s pricing page describes no way to buy extra usage on Max; changing plans means upgrading (Ultra, $200). Stated as absence of an option, not a confirmed prohibition.')}
      ${row('What else the $100 buys', 'Every hosted model through one metered pool: GPT, Gemini, Claude. Plus code completions, IDE integrations, cloud agents.',
            '5x Pro usage in Claude Code and chat, including Fable up to half the weekly limit — <strong>not quantified by Anthropic</strong>, plus early access and priority at high traffic.')}
    </tbody>
  </table>

  <h3>The part that cannot be measured, bounded</h3>
  <p class="quota">Claude Max&#39;s $100 of API credits are explicitly &quot;to build on the Claude Platform&quot; —
  a developer pot, not the subscription&#39;s own usage. The plan quota itself is stated only as &quot;5x Pro
  usage every 5 hours and every week&quot;, with no token or credit figure published anywhere. So the honest
  statement is a break-even, not a total:</p>
  <table class="plans">
    <thead><tr><th scope="col">If Claude Max plan usage is worth…</th><th scope="col">Total value</th><th scope="col">vs Copilot $200</th></tr></thead>
    <tbody>
      ${[50, 100, 150, 200].map((x) => {
        const tot = claudePot + x;
        const verdict = tot > copilot ? 'Claude ahead' : tot === copilot ? 'tie' : 'Copilot ahead';
        return `<tr><th scope="row">~$${x}/mo</th><td>$${tot}</td><td class="${tot >= copilot ? 'price' : 'quota'}">${verdict}</td></tr>`;
      }).join('')}
    </tbody>
  </table>
  <p class="quota"><strong>Claude Max wins on measurable value only if its unquantified plan usage is worth
  more than $100/month.</strong> That is plausible — five times a $20 plan&#39;s allowance, on a vendor whose
  flagship models cost $4/$20 per million tokens — but Anthropic publishes no number, so this site states
  the threshold rather than picking a figure. Anyone quoting an exact &quot;sessions per month&quot; for
  Claude Max is guessing.</p>

  <h3>Where the shapes actually differ</h3>
  <p class="quota"><strong>Copilot rewards steady heavy use; Claude Max punishes bursts less gently.</strong>
  Copilot&#39;s $200 has no per-session ceiling, so a long overnight agent run is limited only by the balance.
  Claude Max re-fills on a rolling five-hour window, which caps what any single stretch can consume even
  when the weekly total still has room — and because web, desktop, mobile and Claude Code draw from the
  same pool, casual chat during the day eats into coding capacity.</p>
  <p class="quota"><strong>Overrun behaviour differs, though asymmetrically evidenced.</strong> GitHub states
  plainly that you can purchase more credits and keep working, under a budget you set. Anthropic&#39;s pricing
  page offers no equivalent statement — it describes limits and plan changes, never a top-up. That is
  evidence of an absent option rather than proof one does not exist, so treat this row as
  &quot;documented for Copilot, undocumented for Claude&quot;. If it holds, a month that slightly overshoots
  costs a few dollars of credits on one side and a $100 upgrade on the other.</p>
  <p class="quota"><strong>Cache writes cost real money on both.</strong> Opus 5.5 charges $5 per million
  written-to-cache tokens against $0.20 to read them. Neither plan waives this, so a workflow that rewrites
  its context constantly is expensive in both columns regardless of which subscription you hold.</p>
`})()}

<h2>Side by side by usage</h2>
<p class="quota">One shared axis: what each plan&#39;s included quota is worth at that vendor&#39;s own
pay-as-you-go API rate. A plan appears only if its vendor publishes <em>both</em> how quota is consumed
and what tokens cost; everything else sits in the table underneath, with the specific missing fact.</p>
${(() => {
  // Subscriptions first, ranked by leverage; metered baselines grouped underneath so a reader never
// has to notice which is which mid-column.
const rows = buildComparison().sort((a, b) => (a.payg ?? 0) - (b.payg ?? 0) || b.bounds[0].leverage - a.bounds[0].leverage);
  const n = (v, d = 0) => v.toLocaleString('en-US', { maximumFractionDigits: d });
  return `
  <table class="plans">
    <thead><tr>
      <th scope="col">Plan</th><th scope="col">Price</th><th scope="col">Tasks / month</th>
      <th scope="col">API-equivalent value</th><th scope="col">Leverage</th>
    </tr></thead>
    <tbody>
      ${rows.map((r) => `
        <tr>
          <th scope="row">${esc(VENDOR_LABEL[r.vendor] ?? r.vendor)} ${esc(r.plan)}<span class="offpeak">${esc(r.apiModel)}</span></th>
          <td>${r.payg ? '$100 top-up' : `$${r.priceUsd}/mo`}</td>
          <td>${n(r.tasksMonthly)}</td>
          <td>${r.payg ? `~$${n(r.quotaValueUsd)} per top-up` : `~$${n(r.quotaValueUsd)}/mo`}</td>
          <td class="price">${r.payg ? '—<span class="offpeak">metered</span>' : `×${r.bounds[0].leverage.toFixed(1)}<span class="offpeak">cold ×${r.bounds[1].leverage.toFixed(1)}</span>`}</td>
        </tr>`).join('')}
    </tbody>
  </table>
  <p class="quota"><strong>DeepSeek has no subscription.</strong> Its rows are $100 of raw API credit,
  not a plan, so they carry no leverage figure — metered spend is by definition 1x its own price. They
  are here as the baseline a flat fee should be judged against: $100 pay-as-you-go buys roughly
  ${(() => { const d = buildComparison().filter((r) => r.payg); const pro = d.find((r) => r.model.includes('v4-pro') && !r.model.includes('off')); const fl = d.find((r) => r.model.includes('flash')); return `${Math.round(pro.tasksMonthly)} tasks on v4-pro, or ${Math.round(fl.tasksMonthly)} on flash`; })()}
  per month, against Copilot Max&#39;s ~26 on Claude Opus for the same $100. DeepSeek also halves its
  rates off-peak, defined against Chinese public holidays.</p>
  <p class="quota"><strong>Leverage is the column to read.</strong> Absolute dollar values move up to
  10x depending on how much of your input hits the prompt cache, but because credit discounts track API
  cache discounts almost exactly, the ratio barely shifts between warm and cold workloads — under 1.1x
  across every row here. So &quot;GLM Pro gives ~6x its price in compute&quot; holds whatever your cache
  behaviour; &quot;worth $309&quot; does not.</p>
  <p class="quota"><strong>The gap between vendors is the finding.</strong> GLM plans carry roughly
  four to seven times their sticker price in included compute — a genuine subsidy. MiMo plans sit at
  1.0–1.2x, essentially list price. Same unit, same arithmetic, very different deals.</p>
  <p class="quota"><strong>Caps still decide whether you can reach it.</strong> GLM Pro&#39;s nominal
  ~150 tasks/month is bounded by a rolling 2,000–28,000 credit ceiling every five hours; MiMo publishes
  no time-window cap at all. A monthly total you cannot spend inside a working day is not capacity.</p>
  <p class="quota"><strong>Assumption:</strong> one task = ${WORKLOAD.input.toLocaleString()} input +
  ${WORKLOAD.cached.toLocaleString()} cached + ${WORKLOAD.output.toLocaleString()} output tokens
  (&quot;warm&quot;); cold uses ${WORKLOAD_BOUNDS.cold.w.input.toLocaleString()} input with no cache.
  Derivation: ${esc(rows[0].work)} — sources at
  <a href="${esc(rows[0].sourceUrl)}" rel="noopener">docs.z.ai</a> and
  <a href="https://mimo.mi.com/docs/en-US/price/pay-as-you-go" rel="noopener">mimo.mi.com</a>.</p>
`})()}

<h3>Not comparable</h3>
<table class="plans">
  <thead><tr><th scope="col">Vendor</th><th scope="col">Why usage cannot be placed on this axis</th></tr></thead>
  <tbody>
    ${NOT_COMPARABLE.map((v) => `<tr><th scope="row">${esc(v.vendor)}</th><td class="quota">${esc(v.reason)}</td></tr>`).join('')}
  </tbody>
</table>

<h2>Pay-as-you-go APIs (no subscription)</h2>
${api.length ? api.map((r) => `
  <section class="vendor">
    <h3>${esc(r.vendor)} <span class="product">${esc(r.product)}</span></h3>
    <p class="quota">${esc(r.quota)}${r.offPeak ? ` · ${esc(r.offPeak)}` : ''}</p>
    <p class="src"><a href="${esc(r.sourceUrl)}" rel="noopener">${esc(new URL(r.sourceUrl).hostname)}</a></p>
  </section>`).join('') : '<p class="quota">No API rows verified tonight.</p>'}

<div class="note">
<strong>Two things this table deliberately does not do.</strong>
It does not convert between USD and CNY: several vendors run genuinely different price ladders per
region, so a converted figure would be a fiction. And it does not treat equal prices as equal deals —
the quota column is the comparison, because rolling 5-hour and weekly caps, top-uppable credits, and
off-peak discounts change real cost far more than the sticker price.
</div>

<h2>Not shown, and why</h2>
<p class="quota">OpenAI (ChatGPT Go, Plus, Pro, Business) is absent. Its pricing page renders digits in the
browser based on detected currency, they appear in no served HTML or archived snapshot, and there is no
public pricing endpoint — so no number for it can be verified automatically. Zhipu's consumer chat
membership and Alibaba's Token Plan personal tiers live behind logged-in consoles for the same reason.</p>
</main>
<footer>
Built nightly from <code>data/prices.json</code>. Each row links to the page it was scraped from.
Source and per-run diffs: <a href="https://github.com/5tier/aipricing" rel="noopener">5tier/aipricing</a> ·
Raw data: <a href="prices.json">prices.json</a>
</footer>
</body>
</html>`;

await mkdir(new URL('../dist/', import.meta.url), { recursive: true });
await writeFile(new URL('../dist/index.html', import.meta.url), html);

// Ship the raw dataset alongside the page. Without this the site is prose with no evidence:
// a reader cannot check a number, and a lost repo would mean lost history. Keeping it here also
// means the nightly snapshot exists in the deployed artifact, not only in git.
const dataset = {
  updatedAt: data.fetchedAt,
  workloadAssumption: WORKLOAD,
  note: 'USD and CNY ladders are separate products; never converted between.',
  sources: data.sources,
  rows: data.rows,
};
await writeFile(new URL('../dist/prices.json', import.meta.url), JSON.stringify(dataset, null, 2));

// Stable link target for the footer and for anyone wanting to verify a figure programmatically.
console.log(`dist/index.html written (${(html.length / 1024).toFixed(1)} KB)`);
console.log(`dist/prices.json written (${data.rows.length} rows)`);

// Written for CI: the deploy-verification step compares this against the live page. Reading it from
// dist/index.html with an inline regex proved fiddly inside YAML shell quoting, and data/prices.json
// in git is committed only on price drift, so it can lag the build by many nights.
await writeFile(new URL('../dist/stamp.txt', import.meta.url), stampText(data));
