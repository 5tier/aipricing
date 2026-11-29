import { get, toText } from '../fetch.mjs';

export const id = 'anthropic';
export const vendor = 'Anthropic';
export const tier = 1;
export const product = 'Claude';
export const sourceUrl = 'https://www.anthropic.com/pricing';

// Anchoring on the plan's own marketing subtitle means a page redesign that reorders prices
// fails loudly instead of silently attributing Ultra's price to Pro.
// Anchoring on the plan's own marketing subtitle means a page redesign that reorders prices fails
// loudly instead of attributing Ultra's price to Pro.
//
// Anthropic prints the ANNUAL rate as the headline digit and the monthly price later in the same
// sentence ("$17 Per month with annual subscription discount ... $20 if billed monthly"). So we
// verify both digits separately: headline == annual, and a "$N if billed monthly" tail == monthly.
// Publishing only the headline would understate what a month-to-month subscriber pays by 15%.
const PLANS = [
  // Free has no billing at all, so annual: null means "verify the headline digit only".
  { plan: 'Free',   anchor: 'Free Try Claude $0',                                     annual: null, monthly: 0,   display: '$0',                 quota: 'Limited usage per 5h and per week' },
  { plan: 'Pro',    anchor: 'Pro For everyday work',                                  annual: 17,  monthly: 20,  display: '$20/mo ($17 annual)', quota: '5h + weekly limits; includes Claude Code' },
  { plan: 'Max',    anchor: 'Max For all-day work',                                   annual: null, monthly: 100, display: '$100/mo',            quota: '5x Pro usage, 5h + weekly; $100/mo API credits' },
  { plan: 'Ultra',  anchor: 'Ultra For your longest tasks',                           annual: null, monthly: 200, display: '$200/mo',            quota: '10x Pro weekly, no 5h limit; $200/mo API credits' },
  { plan: 'Team (standard seat)', anchor: 'Standard seat All Claude features',        annual: 20,  monthly: 25,  display: '$25/seat/mo ($20 annual)', quota: 'More usage than Pro' },
  { plan: 'Team (premium seat)',  anchor: 'Premium seat 5x more usage than standard', annual: 100, monthly: 125, display: '$125/seat/mo ($100 annual)', quota: '5x standard seat usage' },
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
    const context = text.slice(i, i + 220);

    // Headline digit must be the annual rate (or the flat price on plans without annual billing).
    const head = context.match(/\$\s?([0-9]{1,3}(?:,[0-9]{3})?)/);
    if (!head) { failures.push(`${p.plan}: no price near anchor`); continue; }
    const headPrice = Number(head[1].replace(/,/g, ''));
    const expectedHead = p.annual ?? p.monthly;
    if (headPrice !== expectedHead) {
      failures.push(`${p.plan}: headline expected $${expectedHead}, page says $${headPrice}`);
      continue;
    }

    // Where an annual option exists, the monthly figure is stated explicitly; verify it too so a
    // silent monthly-only price change cannot slip through behind an unchanged annual headline.
    let monthly = p.monthly;
    const tail = context.match(/\$\s?([0-9]{1,3})\s+if billed monthly/);
    if (p.annual !== null) {
      if (!tail) { failures.push(`${p.plan}: "if billed monthly" clause missing`); continue; }
      monthly = Number(tail[1]);
      if (monthly !== p.monthly) {
        failures.push(`${p.plan}: monthly expected $${p.monthly}, page says $${monthly}`);
        continue;
      }
    }

    rows.push({
      id: `${id}.${p.plan.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      vendor, tier, product, plan: p.plan, kind: 'subscription', currency: 'USD',
      monthly, display: p.display, quota: p.quota, offPeak: null,
      sourceUrl, fetchedAt: new Date().toISOString(), strategy: res.strategy,
      raw: context.slice(0, 160),
    });
  }
  return { ok: rows.length > 0, rows, failures };
}
