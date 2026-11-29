import { get, toText } from '../fetch.mjs';

export const id = 'qwen';
export const vendor = 'Qwen (Alibaba Model Studio)';
export const tier = 3;
export const product = 'Coding Plan';

// The Coding Plan is a multi-model bundle (qwen3.7-plus, kimi-k2.5, glm-5, MiniMax-M2.5), not
// Qwen-only, which surprises people reading a "Qwen price" column.
const SOURCES = [
  { currency: 'USD', url: 'https://www.alibabacloud.com/help/en/model-studio/coding-plan', monthly: 50, re: /\$\s?(\d+)\s*\/\s*Month/ },
  { currency: 'CNY', url: 'https://help.aliyun.com/zh/model-studio/coding-plan', monthly: 200, re: /¥\s?(\d+)\s*\/月/ },
];

export async function scrape() {
  const rows = [];
  const failures = [];
  for (const src of SOURCES) {
    const res = await get(src.url);
    if (!res.ok) { failures.push(`${src.currency}: ${res.error ?? `HTTP ${res.status}`}`); continue; }
    const text = toText(res.body);
    if (!/Lite\s+套餐自|stopped accepting new purchases/.test(text)) {
      failures.push(`${src.currency}: Lite-discontinuation notice missing; page may have changed shape`);
    }
    const m = text.match(src.re);
    if (!m) { failures.push(`${src.currency} Pro: expected ${src.currency === 'USD' ? '$' : '¥'}${src.monthly}, not found`); continue; }
    const seen = Number(m[1]);
    if (seen !== src.monthly) { failures.push(`${src.currency} Pro: expected ${src.monthly}, page says ${seen}`); continue; }
    rows.push({
      id: `qwen.pro.${src.currency.toLowerCase()}`,
      vendor, tier, product, plan: `Pro (${src.currency === 'USD' ? 'international' : 'China'})`,
      kind: 'subscription', currency: src.currency, monthly: seen,
      display: src.currency === 'USD' ? `$${seen}/mo` : `¥${seen}/月`,
      quota: '6,000 requests / 5h · 45,000 / week · 90,000 / month', offPeak: null,
      sourceUrl: src.url, fetchedAt: new Date().toISOString(), strategy: res.strategy,
      raw: text.slice(Math.max(0, (m.index ?? 0) - 80), (m.index ?? 0) + 80),
    });
  }
  return { ok: rows.length > 0, rows, failures };
}
