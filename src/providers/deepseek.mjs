import { get, toText } from '../fetch.mjs';

export const id = 'deepseek';
export const vendor = 'DeepSeek';
export const tier = 3;
export const product = 'DeepSeek API';
export const sourceUrl = 'https://api-docs.deepseek.com/quick_start/pricing';

// DeepSeek sells no consumer subscription at all. Publishing it as "no plan" is more useful than
// omitting it, because the absence is itself the comparison point against Claude Pro / ChatGPT Plus.
export async function scrape() {
  const res = await get(sourceUrl);
  if (!res.ok) return { ok: false, error: res.error ?? `HTTP ${res.status}`, rows: [] };
  const text = toText(res.body);

  const hasFlash = text.includes('deepseek-flash');
  const hasPro = text.includes('deepseek-v4-pro');
  if (!hasFlash || !hasPro) return { ok: false, error: 'model names not found on pricing page', rows: [] };

  // Pull each labelled price row rather than hardcoding values we already know drift.
  const grab = (label) => {
    const i = text.indexOf(label);
    if (i < 0) return null;
    return (text.slice(i, i + 120).match(/\$[0-9]+(?:\.[0-9]+)?/g) ?? []).slice(0, 2);
  };
  const cacheMiss = grab('1M INPUT TOKENS (CACHE MISS)');
  const output = grab('1M OUTPUT TOKENS');

  const note = [cacheMiss && `input (cache miss) ${cacheMiss.join(' / ')}`, output && `output ${output.join(' / ')}`]
    .filter(Boolean).join('; ');

  return {
    ok: true,
    rows: [{
      id: 'deepseek.api',
      vendor, tier, product, plan: 'API only — no subscription', kind: 'api', currency: 'USD',
      monthly: null, display: 'pay-as-you-go',
      quota: note || 'per-token metered; off-peak is half price',
      offPeak: '-50% off-peak',
      sourceUrl, fetchedAt: new Date().toISOString(), strategy: res.strategy,
      raw: text.slice(text.indexOf('PRICING'), text.indexOf('PRICING') + 140),
    }],
  };
}
