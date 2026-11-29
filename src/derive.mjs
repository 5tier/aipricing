// Derives "what your money buys" where a vendor publishes BOTH sides of the equation:
// how credits are consumed, and what the same tokens cost on their own API. Both facts come from
// the vendor, so the arithmetic is auditable rather than invented.
//
// The workload mix below is OUR assumption, not theirs. It is exported and rendered alongside every
// derived figure, because changing it moves the answer by an order of magnitude — hiding it would
// dress an assumption up as a measurement.

// Typical agentic coding task: a large cached system prompt + codebase context, modest output.
export const WORKLOAD = { input: 1_000_000, cached: 4_000_000, output: 150_000 };

// coefIn/coefCached/coefOut: docs.z.ai/devpack/overview.md  ·  apiIn/apiOut: docs.z.ai/guides/overview/pricing.md
export const GLM_MODELS = [
  { name: 'GLM-5.3',       coefIn: 6.9,  coefCached: 1.7,  coefOut: 24, apiIn: 1.4,  apiOut: 4.4 },
  { name: 'GLM-5.3-Flash', coefIn: 1.15, coefCached: 0.28, coefOut: 4,  apiIn: 0.15, apiOut: 0.50 },
];

const WEEKLY_CREDITS = { Lite: 10_000, Pro: 60_000, Max: 140_000 };
const FIVE_H_CREDITS = { Lite: 2_000, Pro: 12_000, Max: 28_000 };

export function creditsPerTask(m, w = WORKLOAD) {
  return (w.input * m.coefIn + w.cached * m.coefCached + w.output * m.coefOut) / 10_000;
}
export function apiCostPerTask(m, w = WORKLOAD) {
  return (w.input / 1e6) * m.apiIn + (w.output / 1e6) * m.apiOut;
}

// Returns one row per GLM plan/model pair with the full working attached.
export function deriveGlm() {
  const out = [];
  for (const m of GLM_MODELS) {
    const perTask = creditsPerTask(m);
    const cost = apiCostPerTask(m);
    for (const [plan, weekly] of Object.entries(WEEKLY_CREDITS)) {
      const tasks = weekly / perTask;
      out.push({
        plan, model: m.name,
        weeklyCredits: weekly,
        fiveHourCredits: FIVE_H_CREDITS[plan],
        tasksWeekly: tasks,
        // The binding constraint: 5h quota refills dynamically, but a heavy session hits it long
        // before the weekly pool runs dry. Showing both is the point of this view.
        tasksPerFiveHours: FIVE_H_CREDITS[plan] / perTask,
        weeklyApiEquivalent: tasks * cost,
        monthlyApiEquivalent: tasks * cost * 4.33,
        work: `${weekly.toLocaleString()} credits ÷ ${perTask.toFixed(0)} credits/task × $${cost.toFixed(2)}/task`,
      });
    }
  }
  return out;
}
