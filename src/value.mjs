// The side-by-side comparison, on the one axis every vendor can be measured on:
//   plan price -> what the included quota is worth at that vendor's own pay-as-you-go API rate.
//
// A plan only appears if the vendor publishes BOTH its quota conversion and its API price. Where a
// vendor publishes one but not the other, it goes to the "not comparable" table with the reason.
// Nothing here is estimated or filled in from a similar-looking vendor.

import { API_PRICES, CREDIT_RATES } from './api-prices.mjs';

// Agentic-coding workload: large cached repo context, modest output. OUR assumption, rendered beside
// every figure. Changing it moves absolute values by an order of magnitude, which is why there is no
// single "cheapest plan" column anywhere on this site.
export const WORKLOAD = { input: 1_000_000, cached: 4_000_000, output: 150_000 };

// Two workload extremes, because cache behaviour dominates these numbers and nobody's real usage is
// exactly the assumed mix. Cached-heavy represents a warm coding session; cold represents fresh
// context every call. The LEVERAGE ratio between the two barely moves (credit discounts track API
// cache discounts almost exactly), so leverage is the trustworthy column and absolute dollars are not.
export const WORKLOAD_BOUNDS = {
  warm: { label: 'warm cache', w: { input: 1_000_000, cached: 4_000_000, output: 150_000 } },
  cold: { label: 'cold cache', w: { input: 5_000_000, cached: 0, output: 150_000 } },
};

const usdPerTask = (m, w = WORKLOAD) =>
  (w.input / 1e6) * m.input + (w.cached / 1e6) * (m.cached ?? m.input) + (w.output / 1e6) * m.output;

// The credit formula is NOT shared between vendors. GLM documents credits as token-weighted sum
// divided by 10,000; MiMo uses the raw weighted count with no divisor, confirmed by their own worked
// example (10M cache-miss tokens x 300 = 3,000M credits). Applying GLM's divisor to MiMo inflated
// every MiMo figure 10,000x, which is how "$100 buys $1.16M of API value" got produced.
const CREDIT_DIVISOR = { glm: 1e4, mimo: 1 };
const creditsPerTask = (vendor, r, w = WORKLOAD) =>
  ((w.input * r.input + w.cached * r.cached + w.output * r.output) / (CREDIT_DIVISOR[vendor] ?? 1));

// Weekly quotas are multiplied by 4.33 to reach a month; MiMo publishes monthly figures directly.
// fiveHour is the rolling cap where published: it, not the monthly total, decides a working day.
export const CONVERTIBLE_PLANS = [
  { vendor: 'glm', model: 'GLM-5.3', plan: 'Lite', priceUsd: 18, monthlyCredits: 10_000 * 4.33, fiveHourCredits: 2_000 },
  { vendor: 'glm', model: 'GLM-5.3', plan: 'Pro', priceUsd: 72, monthlyCredits: 60_000 * 4.33, fiveHourCredits: 12_000 },
  { vendor: 'glm', model: 'GLM-5.3', plan: 'Max', priceUsd: 160, monthlyCredits: 140_000 * 4.33, fiveHourCredits: 28_000 },

  { vendor: 'mimo', model: 'mimo-v2.6-pro', plan: 'Lite', priceUsd: 6, monthlyCredits: 4.1e9, fiveHourCredits: null },
  { vendor: 'mimo', model: 'mimo-v2.6-pro', plan: 'Standard', priceUsd: 16, monthlyCredits: 11e9, fiveHourCredits: null },
  { vendor: 'mimo', model: 'mimo-v2.6-pro', plan: 'Pro', priceUsd: 50, monthlyCredits: 38e9, fiveHourCredits: null },
  { vendor: 'mimo', model: 'mimo-v2.6-pro', plan: 'Max', priceUsd: 100, monthlyCredits: 82e9, fiveHourCredits: null },
];

export function compare() {
  return CONVERTIBLE_PLANS.map((p) => {
    const rate = CREDIT_RATES[p.vendor]?.[p.model];
    const price = API_PRICES[p.vendor]?.models.find((m) => m.name === p.model);
    if (!rate || !price) return null; // vendor stopped publishing one half; drop the row

    const cTask = creditsPerTask(p.vendor, rate);
    const cost = usdPerTask(price);
    const tasks = p.monthlyCredits / cTask;
    const value = tasks * cost;

    // Value range across the cache bounds; the ratio spread is what to read off.
    const bounds = Object.entries(WORKLOAD_BOUNDS).map(([k, { w }]) => {
      const c = usdPerTask(price, w) / creditsPerTask(p.vendor, rate, w);
      return { key: k, value: p.monthlyCredits * c, leverage: (p.monthlyCredits * c) / p.priceUsd };
    });

    return {
      ...p,
      bounds,
      tasksMonthly: tasks,
      tasksPerFiveHour: p.fiveHourCredits ? p.fiveHourCredits / cTask : null,
      quotaValueUsd: value,
      // >1 means the plan hands you more API-equivalent value than it costs. That is a subsidy, not
      // free money: the caps decide whether you can reach it.
      leverage: value / p.priceUsd,
      work: `${Math.round(p.monthlyCredits).toLocaleString()} credits ÷ ${cTask.toFixed(0)} per task × $${cost.toFixed(2)} per task`,
      sourceUrl: API_PRICES[p.vendor].source,
    };
  }).filter(Boolean);
}

// Plans that cannot be placed on this axis, each with the specific missing fact.
export const NOT_COMPARABLE = [
  { vendor: 'GitHub Copilot', reason: 'Credits are dollar-denominated ($15/$70/$200 total), so they compare in money, but the per-model multipliers needed to turn them into tokens are not published on any reachable page.' },
  { vendor: 'Kimi membership', reason: 'API prices are public (kimi-k3.1-pro $2/$10 per MTok), but membership quota is published only as relative multiples ("1x/2x/5x/10x agent credits") with no absolute quantity to convert.' },
  { vendor: 'Qwen Coding Plan', reason: 'Quota is request counts (6,000 per 5 h), not tokens or credits; a one-line prompt and a 200-step agent run bill identically, so no token equivalent exists.' },
  { vendor: 'Anthropic Claude', reason: 'API prices are public (Opus $8/$40 per MTok), but consumer plan limits are described qualitatively ("5x Pro usage") with no token or credit figure to convert.' },
];
