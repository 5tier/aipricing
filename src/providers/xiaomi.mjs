import { get, toText } from '../fetch.mjs';

export const id = 'xiaomi';
export const vendor = 'Xiaomi MiMo';
export const tier = 3;
export const product = 'MiMo Token Plan';
export const sourceUrl = 'https://platform.xiaomimimo.com/';

// Also a JS SPA, so rendered via r.jina.ai. Rendered output looks like "$88/ mo$100" then
// "Pay Yearly" then "$144 off": discounted annual rate, monthly list price, annual saving.
const PLANS = [
  { plan: 'Lite',     anchor: 'Lite Light Use',      annual: 5.28,  monthlyList: 6,   credits: '49.2B credits (yearly total)' },
  { plan: 'Standard', anchor: 'Standard Daily Work', annual: 14.08, monthlyList: 16,  credits: '132B credits = 2.7x Lite' },
  { plan: 'Pro',      anchor: 'Pro Pro Dev',         annual: 44,    monthlyList: 50,  credits: '456B credits = 9.3x Lite' },
  { plan: 'Max',      anchor: 'Max Power Dev',       annual: 88,    monthlyList: 100, credits: '984B credits = 20x Lite' },
];

export async function scrape() {
  const res = await get(sourceUrl, { strategy: 'jina' });
  if (!res.ok) return { ok: false, error: `jina: ${res.error ?? `HTTP ${res.status}`}`, rows: [] };
  const text = toText(res.body);
  const rows = [];
  const failures = [];

  for (const p of PLANS) {
    const i = text.indexOf(p.anchor);
    if (i < 0) { failures.push(`${p.plan}: anchor not found via renderer`); continue; }
    const context = text.slice(i, i + 120);
    const nums = (context.match(/\$([0-9]+(?:\.[0-9]{1,2})?)/g) ?? []).map((s) => Number(s.slice(1)));
    if (nums[0] !== p.annual || nums[1] !== p.monthlyList) {
      failures.push(`${p.plan}: expected $${p.annual}/$${p.monthlyList}, page shows ${nums.join(', ') || 'nothing'}`);
      continue;
    }
    rows.push({
      id: `xiaomi.${p.plan.toLowerCase()}`,
      vendor, tier, product, plan: p.plan, kind: 'subscription', currency: 'USD',
      monthly: p.monthlyList, display: `$${p.monthlyList}/mo ($${p.annual}/mo annual)`,
      // The distinguishing feature of this plan family: no rolling time-window caps at all.
      quota: `${p.credits}; no weekly cap, no 5-hour cap`, offPeak: '-20% credits 00:00-08:00 Beijing',
      sourceUrl, fetchedAt: new Date().toISOString(), strategy: res.strategy,
      raw: context.slice(0, 140),
    });
  }
  return { ok: rows.length > 0, rows, failures };
}
