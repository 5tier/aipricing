import { get, toText } from '../fetch.mjs';

export const id = 'copilot';
export const vendor = 'GitHub Copilot';
export const tier = 1;
export const product = 'GitHub Copilot';
export const sourceUrl = 'https://github.com/features/copilot/plans';

// GitHub renders "$ 10 USD" with a space, and prints credit allotments as extra "$15/$70/$200"
// figures nearby, so anchoring on the plan subtitle is what keeps us on the subscription price.
const PLANS = [
  { plan: 'Free', anchor: 'Free For getting started with GitHub Copilot', monthly: 0,  display: '$0',       credits: 'limited chat/agent use' },
  { plan: 'Pro',  anchor: 'Pro For everyday coding with agents',          monthly: 10, display: '$10/mo',   credits: '$15 total AI credits ($10 base + $5 flex)' },
  { plan: 'Pro+', anchor: 'Pro+ For more complex development',            monthly: 39, display: '$39/mo',   credits: '$70 total ($39 + $31 flex); premium models incl. Opus' },
  { plan: 'Max',  anchor: 'Max For sustained, high-volume agent workflows', monthly: 100, display: '$100/mo', credits: '$200 total ($100 + $100 flex); ~2.9x Pro+' },
];

export async function scrape() {
  const res = await get(sourceUrl);
  if (!res.ok) return { ok: false, error: res.error ?? `HTTP ${res.status}`, rows: [] };
  const text = toText(res.body);
  const rows = [];
  const failures = [];

  for (const p of PLANS) {
    const i = text.indexOf(p.anchor);
    if (i < 0) { failures.push(`${p.plan}: anchor not found`); continue; }
    const context = text.slice(i, i + 120);
    const m = context.match(/\$\s?([0-9]{1,3})\s*USD/);
    if (!m) { failures.push(`${p.plan}: no "$N USD" near anchor`); continue; }
    const seen = Number(m[1]);
    if (seen !== p.monthly) { failures.push(`${p.plan}: expected $${p.monthly}, page says $${seen}`); continue; }
    rows.push({
      id: `${id}.${p.plan.toLowerCase()}`,
      vendor, tier, product, plan: p.plan, kind: 'subscription', currency: 'USD',
      monthly: p.monthly, display: p.display, quota: p.credits, offPeak: null,
      sourceUrl, fetchedAt: new Date().toISOString(), strategy: res.strategy,
      raw: context.slice(0, 140),
    });
  }
  return { ok: rows.length > 0, rows, failures };
}
