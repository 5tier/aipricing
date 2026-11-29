import { get, toText } from '../fetch.mjs';

export const id = 'kimi';
export const vendor = 'Kimi (Moonshot)';
export const tier = 2;
export const product = 'Kimi Membership';
export const sourceUrl = 'https://www.kimi.com/membership/pricing';

// This page is a JS SPA: the plain HTML contains no prices at all. We go through r.jina.ai, which
// renders it first and returns markdown like "$15/ month$19" (annual rate immediately followed by
// the struck-through monthly list price). If jina fails or the numbers move, we report unavailable
// rather than publishing last night's figures.
const PLANS = [
  { plan: 'Plus', anchor: 'Plus Efficiency upgrade', annual: 15, monthlyList: 19, credits: '1x agent credits' },
  { plan: 'Pro',  anchor: 'Pro Pro choice',          annual: 31, monthlyList: 39, credits: '2x agent credits; K3.1 Pro Highspeed' },
  { plan: 'Max',  anchor: 'Max Premium mode',        annual: 79, monthlyList: 99, credits: '5x agent credits; 1M context' },
  { plan: 'Ultra',anchor: 'Ultra Ultimate empowerment', annual: 159, monthlyList: 199, credits: '10x agent credits; 1M context' },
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
    const nums = (context.match(/\$([0-9]{1,3}(?:,[0-9]{3})?)/g) ?? []).map((s) => Number(s.slice(1).replace(/,/g, '')));
    if (nums[0] !== p.annual || nums[1] !== p.monthlyList) {
      failures.push(`${p.plan}: expected $${p.annual}/$${p.monthlyList}, page shows ${nums.join(', ') || 'nothing'}`);
      continue;
    }
    rows.push({
      id: `kimi.${p.plan.toLowerCase()}`,
      vendor, tier, product, plan: p.plan, kind: 'subscription', currency: 'USD',
      // We publish the true monthly list price as "monthly" so sorting reflects what you actually
      // pay without committing to a year; the cheaper annual rate is shown alongside.
      monthly: p.monthlyList, display: `$${p.monthlyList}/mo ($${p.annual}/mo annual)`,
      quota: p.credits, offPeak: null,
      sourceUrl, fetchedAt: new Date().toISOString(), strategy: res.strategy,
      raw: context.slice(0, 140),
    });
  }
  return { ok: rows.length > 0, rows, failures };
}
