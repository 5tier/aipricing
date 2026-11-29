// Vendor-published API prices, USD per million tokens. This is the only axis on which plans from
// different vendors can be placed side by side: a subscription's quota converted to the tokens it
// really buys, then priced at that vendor's own pay-as-you-go rate.
//
// Each entry names the document it came from. If a vendor stops publishing either its quota or its
// API price, its plan drops out of the comparison rather than being estimated.
export const API_PRICES = {
  anthropic: {
    source: 'https://www.anthropic.com/pricing',
    models: [
      { name: 'Claude Opus 5.5', input: 8, cached: 0.20, output: 40 },
      { name: 'Claude Sonnet 5', input: 5, cached: 0.50, output: 20 },
    ],
  },
  kimi: {
    source: 'https://platform.kimi.ai/docs/pricing/chat.md',
    models: [
      { name: 'kimi-k3.1-pro', input: 2, cached: 0.20, output: 10 },
      { name: 'kimi-k3', input: 3, cached: 0.30, output: 15 },
    ],
  },
  glm: {
    source: 'https://docs.z.ai/guides/overview/pricing.md',
    models: [
      { name: 'GLM-5.3', input: 1.4, cached: 0.26, output: 4.4 },
      { name: 'GLM-5.3-Flash', input: 0.15, cached: 0.03, output: 0.50 },
    ],
  },
  // GitHub publishes both halves: 1 AI credit = $0.01 USD, and per-model token prices. That makes
  // Copilot fully comparable after all -- my earlier "not comparable" call was wrong, based on the
  // marketing page, which indeed omits multipliers. The docs page has them.
  copilot: {
    source: 'https://docs.github.com/en/copilot/reference/copilot-billing/models-and-pricing',
    creditUsd: 0.01,
    models: [
      { name: 'Claude Fable 5.2', input: 8.00, cached: 0.20, output: 40.00 },
      { name: 'Claude Opus 5.5', input: 4.00, cached: 0.20, output: 20.00 },
      { name: 'Claude Sonnet 5.5', input: 2.00, cached: 0.10, output: 10.00 },
      { name: 'Claude Haiku 5.5', input: 0.10, cached: 0.01, output: 0.50 },
      { name: 'GPT-5.3-Codex', input: 1.75, cached: 0.175, output: 14.00 },
    ],
  },
  // DeepSeek sells no subscription at all -- API credit only. Included so that "what $100 buys"
  // has a pay-as-you-go baseline beside the flat-fee plans. Note the off-peak discount is large
  // (exactly half) and its peak windows are defined against Chinese public holidays.
  deepseek: {
    source: 'https://api-docs.deepseek.com/quick_start/pricing',
    models: [
      { name: 'deepseek-flash peak', input: 0.30, cached: 0.006, output: 1.20 },
      { name: 'deepseek-flash off-peak', input: 0.15, cached: 0.003, output: 0.60 },
      { name: 'deepseek-v4-pro peak', input: 1.32, cached: 0.044, output: 3.96 },
      { name: 'deepseek-v4-pro off-peak', input: 0.66, cached: 0.022, output: 1.98 },
    ],
  },
  mimo: {
    source: 'https://mimo.mi.com/docs/en-US/price/pay-as-you-go',
    models: [
      { name: 'mimo-v2.6-pro', input: 0.435, cached: 0.0036, output: 0.87 },
      { name: 'mimo-v2.6-flash', input: 0.14, cached: 0.0028, output: 0.28 },
    ],
  },
};

// Credit-to-token conversion, published by the vendor where one exists.
// GLM: docs.z.ai/devpack/overview.md   MiMo: mimo.mi.com tokenplan subscription page
export const CREDIT_RATES = {
  glm: {
    'GLM-5.3': { input: 6.9, cached: 1.7, output: 24 },
    'GLM-5.3-Flash': { input: 1.15, cached: 0.28, output: 4 },
  },
  // GitHub publishes both halves: 1 AI credit = $0.01 USD, and per-model token prices. That makes
  // Copilot fully comparable after all -- my earlier "not comparable" call was wrong, based on the
  // marketing page, which indeed omits multipliers. The docs page has them.
  copilot: {
    source: 'https://docs.github.com/en/copilot/reference/copilot-billing/models-and-pricing',
    creditUsd: 0.01,
    models: [
      { name: 'Claude Fable 5.2', input: 8.00, cached: 0.20, output: 40.00 },
      { name: 'Claude Opus 5.5', input: 4.00, cached: 0.20, output: 20.00 },
      { name: 'Claude Sonnet 5.5', input: 2.00, cached: 0.10, output: 10.00 },
      { name: 'Claude Haiku 5.5', input: 0.10, cached: 0.01, output: 0.50 },
      { name: 'GPT-5.3-Codex', input: 1.75, cached: 0.175, output: 14.00 },
    ],
  },
  // DeepSeek sells no subscription at all -- API credit only. Included so that "what $100 buys"
  // has a pay-as-you-go baseline beside the flat-fee plans. Note the off-peak discount is large
  // (exactly half) and its peak windows are defined against Chinese public holidays.
  deepseek: {
    source: 'https://api-docs.deepseek.com/quick_start/pricing',
    models: [
      { name: 'deepseek-flash peak', input: 0.30, cached: 0.006, output: 1.20 },
      { name: 'deepseek-flash off-peak', input: 0.15, cached: 0.003, output: 0.60 },
      { name: 'deepseek-v4-pro peak', input: 1.32, cached: 0.044, output: 3.96 },
      { name: 'deepseek-v4-pro off-peak', input: 0.66, cached: 0.022, output: 1.98 },
    ],
  },
  mimo: {
    // Verified against the vendor's own worked example: 10M cache-miss tokens x 300 = 3,000M credits.
    'mimo-v2.6-pro': { input: 300, cached: 2.5, output: 600 },
    'mimo-v2.6-flash': { input: 100, cached: 2, output: 200 },
  },
};
