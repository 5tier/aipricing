import { get, toText } from '../fetch.mjs';

export const id = 'glm';
export const vendor = 'GLM (Z.ai / Zhipu)';
export const tier = 3;
export const product = 'GLM Coding Plan';

// Both price ladders are published as plain Markdown tables in the vendors' own docs, which is why
// GLM scrapes cleanly when the marketing pages do not. The USD and CNY ladders are DIFFERENT
// products at different prices; converting one into the other would be the most misleading thing
// this site could do, so they stay separate rows with their own currency.
const SOURCES = [
  {
    currency: 'USD',
    url: 'https://docs.z.ai/devpack/transition.md',
    plans: [
      { plan: 'Lite', monthly: 18 },
      { plan: 'Pro', monthly: 72 },
      { plan: 'Max', monthly: 160 },
    ],
  },
  {
    currency: 'CNY',
    url: 'https://docs.bigmodel.cn/cn/coding-plan/notice/usage-revision.md',
    plans: [
      { plan: 'Lite', monthly: 49 },
      { plan: 'Pro', monthly: 149 },
      { plan: 'Max', monthly: 469 },
    ],
  },
];

// Same credit quotas apply to both currencies and are documented separately.
const QUOTA = { Lite: '2,000 credits / 5h · 10,000 / week', Pro: '12,000 / 5h · 60,000 / week', Max: '28,000 / 5h · 140,000 / week' };

export async function scrape() {
  const rows = [];
  const failures = [];

  for (const src of SOURCES) {
    const res = await get(src.url);
    if (!res.ok) { failures.push(`${src.currency}: ${res.error ?? `HTTP ${res.status}`}`); continue; }
    const text = toText(res.body);
    for (const p of src.plans) {
      // Docs escape dollar signs as "\$18"; accept both forms.
      const re = new RegExp(`\\|?\\s*${p.plan}\\s*\\|\\s*(?:\\\\\\$|\\$)?\\s?(${p.monthly})(?:\\.0+)?\\s*\\|`);
      const m = text.match(re);
      if (!m) { failures.push(`${src.currency} ${p.plan}: expected ${src.currency === 'USD' ? '$' : '¥'}${p.monthly}, not found`); continue; }
      rows.push({
        id: `glm.${p.plan.toLowerCase()}.${src.currency.toLowerCase()}`,
        vendor, tier, product, plan: `${p.plan} (${src.currency === 'USD' ? 'international' : 'China'})`,
        kind: 'subscription', currency: src.currency, monthly: p.monthly,
        display: src.currency === 'USD' ? `$${p.monthly}/mo` : `¥${p.monthly}/月`,
        quota: QUOTA[p.plan], offPeak: '-50% off-peak (outside weekday peak window)',
        sourceUrl: src.url, fetchedAt: new Date().toISOString(), strategy: res.strategy,
        raw: text.slice(Math.max(0, (m.index ?? 0) - 60), (m.index ?? 0) + 90),
      });
    }
  }
  return { ok: rows.length > 0, rows, failures };
}
