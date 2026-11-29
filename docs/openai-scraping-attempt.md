# Why ChatGPT is not on this site

Attempted 2026-11-29. `https://chatgpt.com/pricing/` ships **price tokens, not prices**.

## What the page does contain

The Next.js RSC flight payload carries a complete label taxonomy and placeholder keys:

```
"ChatGPT Pricing > Consumer > Free > Price"
"ChatGPT Pricing > Consumer > Go > Price [India - Go] [august_2025_pricing_regional]"
"ChatGPT Pricing > Consumer > Plus > Price"
"ChatGPT Pricing > Consumer > Pro $100 > Price"
"priceToken","chatgpt.team.premium.yearly.2026","/ month","Annual billing"
"{prices.chatgpt.team.premium.yearly.2026}/month if billed annually.
 {prices.chatgpt.team.premium.monthly.2026}/month if billed monthly."
```

Seven distinct price keys are referenced: `prices.chatgpt.pro`, `.pro.500`, `.pro.5x`,
`.team.monthly.2026`, `.team.yearly.2026`, `.team.premium.monthly.2026`,
`.team.premium.yearly.2026`. Values are resolved at runtime from a source that is not in the document.

## What was checked and found empty

| Check | Result |
| --- | --- |
| Digits within 1.4 KB of each `> Price` node in the flight data | none |
| `amount` / `cents` / `unitPrice` fields in HTML or JS | none |
| All 31 `/cdn/assets/*.js` bundles (~20 MB) for a price map | none |
| `GET /backend-api/{plans,payments/plans,consumer/plans,billing/plans}` | 404 all |
| `GET /api/pricing/v1/prices` | returns the SPA shell, not JSON |
| Wayback snapshot 20261126015255 | same empty `tabular-nums` spans |
| help.openai.com article search | unreachable |

The `[India - Go]` and `august_2025_pricing_regional` tags explain the architecture: one build serves
every currency, so prices cannot be baked into markup.

## Tempting but wrong

`Pro $100` appears as an analytics label, and help.openai.com independently confirms Pro
100/200/500 = $100/$200/$500. Still not usable here: an analytics label is not a price field, it covers
only one plan, and inferring Go/Plus from label strings is exactly the fabrication this project
excludes. Under the omit rule (see README), ChatGPT has no row.

## Options if OpenAI should appear

1. Find the endpoint the client calls to resolve `prices.*` — needs a logged-in session, which puts us
   back to console-gated data.
2. Manual allowlisted override for OpenAI alone, labelled "reported, not scraped". Breaks the
   single-source-of-truth property of the pipeline and needs its own review discipline.
3. Switch the omit policy to "show labelled", publishing secondary-source figures with visible
   provenance.
