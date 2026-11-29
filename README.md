# aipricing

A static page comparing AI coding subscription prices, rebuilt every night from the vendors' own
pricing pages and deployed to GitHub Pages. No framework, no build-time dependencies, one HTML file.

## Pipeline

```
src/providers/*.mjs   one module per vendor: fetch + extract + self-verify
        ↓  npm run fetch
data/prices.json      every price point, each with sourceUrl + matched raw text
        ↓  npm run build
dist/index.html       the site
        ↓  npm run check
        gate: refuse to deploy a thin or broken dataset; diff against previous.json
        ↓
GitHub Pages          dist/index.html + dist/prices.json (raw data ships with the site)
                      + an issue opened whenever a price moves
```

`.github/workflows/nightly.yml` runs it at 02:00 UTC daily, on push to `main`, and on demand.

**Raw data is published, not just summarised.** Every deploy ships `dist/prices.json` with all rows,
their source URLs, matched raw text and fetch strategy, so any figure on the page can be checked
programmatically. The repo snapshot under `data/` is committed only on nights when a price actually
moved — an unchanged night would add a blob and no information, and a history of identical nightly
commits stops being a change history.

## Design decisions

**Prices are asserted, not just extracted.** Each provider declares the number it expects alongside
the anchor text it reads. A mismatch is a failure, not a publish. This is what makes an automated
scrape trustworthy: the site cannot silently start showing a wrong figure because a vendor moved a
`<div>`. Anthropic's Pro row verifies two digits independently — the annual headline ($17) *and* the
"$20 if billed monthly" tail — so a monthly-only price change cannot hide behind an unchanged headline.

**Anchoring on marketing copy.** Rows are located by plan subtitle ("Pro For everyday work",
"Max For sustained, high-volume agent workflows") rather than by position or by `$` alone. Copilot
prints six different dollar figures near each card; positional parsing would misattribute them.

**USD and CNY are never merged or converted.** GLM sells Lite at $18 internationally and ¥49 in
China (≈$7). These are different products at different prices, not one price in two currencies. A
converted column would be the single most misleading thing this site could do, so both ladders ship
as separate rows with their own currency.

**Quota is part of the price.** Two plans at "$20/mo" are not comparable when one has rolling 5-hour
and weekly ceilings, another has no time caps at all, and a third lets you buy more credits. The
quota and off-peak columns carry that, since real cost diverges from sticker price far more than the
headline suggests.

**Annual rates are labelled, never used as the headline.** Kimi advertises "$15/mo", which is the
price after committing for a year; month-to-month is $19. We sort and display on the true monthly
list price and show the annual rate beside it.

**Unverifiable numbers are omitted.** OpenAI's pricing page renders its digits client-side based on
detected currency; they appear in no served HTML, no Wayback snapshot, and no public endpoint. Same
for Zhipu's consumer membership and Alibaba's Token Plan personal tiers, which live behind logged-in
consoles. Those vendors simply do not appear, and the page says why in a "Not shown, and why" section
rather than quietly leaving a gap.

**Failures are loud.** `check.mjs` enforces a minimum row count per provider, exits non-zero, and
blocks the deploy. Drift opens a GitHub issue (`scripts/report-issue.mjs`) instead of dying in a log.
A dead scraper is treated as exactly as serious as a changed price.

## Coverage

| Vendor | Status | How |
| --- | --- | --- |
| Anthropic / Claude | ✅ scraped | direct HTML, anchored on plan subtitles |
| GitHub Copilot | ✅ scraped | direct HTML, anchors on plan subtitles |
| Kimi membership | ✅ scraped | JS-rendered via r.jina.ai |
| Xiaomi MiMo Token Plan | ✅ scraped | JS-rendered via r.jina.ai |
| GLM Coding Plan | ✅ scraped | plain Markdown docs tables, USD + CNY |
| Qwen Coding Plan | ✅ scraped | Alibaba Cloud docs, USD + CNY |
| DeepSeek | ✅ scraped (API only) | Docusaurus docs; no consumer plan exists |
| OpenAI ChatGPT | ❌ omitted | ships `prices.*` tokens, values resolved at runtime — see `docs/openai-scraping-attempt.md` |
| Qwen Token Plan (personal) | ❌ omitted | console-gated |
| Zhipu consumer membership | ❌ omitted | JS-gated, no public page |

## Working on it

```bash
node scripts/fetch.mjs    # scrape → data/prices.json
node scripts/build.mjs    # build → dist/index.html
node scripts/check.mjs    # gate + drift report
python3 -m http.server -d dist 8000
```

Requires Node ≥22 (global `fetch`). No dependencies, deliberately: the whole pipeline is ~500 lines
of standard library, and every dependency shipped to a nightly cron is one more thing that breaks at
02:00 with nobody watching.

### Adding a vendor

Add `src/providers/<name>.mjs` exporting `{ id, vendor, tier, product, sourceUrl, scrape() }`, return
rows matching `src/schema.js`, and register it in `src/index.mjs`. Set a floor in `MIN_ROWS` in
`scripts/check.mjs`. Test against the live page before committing:

```bash
node -e "import('./src/providers/name.mjs').then(m=>console.log(m.scrape()))"
```

### Third-party rendering dependency

Kimi and MiMo need `r.jina.ai` because they are client-rendered SPAs. That service rate-limits us:
the very first CI run got HTTP 401 from both while an identical request seconds later returned 200.
So `get()` retries transient statuses (401/403/408/429/5xx) with exponential backoff and skips
retries on 404, where a repeat attempt cannot help.

If jina still refuses after three attempts, those two vendors disappear from the page and the issue
bot reports it. That is an availability risk, not a correctness risk — a failed render produces no
rows, and no rows fails the deploy gate. The failure mode is a missing vendor plus an issue, never a
stale price left published overnight.

## Comparing by usage

`src/derive.mjs` computes "what your money buys" for vendors publishing both sides of the equation:
how quota is consumed, and what the same tokens cost on their own API. Today that is GLM only — its
docs give credit coefficients per model *and* API prices, so `credits ÷ credits-per-task × $-per-task`
is fully auditable and the working is printed beside every figure.

Everything else is listed under "Not comparable" with the specific reason: Copilot credits are dollars
but per-model multipliers aren't published anywhere reachable; Kimi publishes only relative multiples;
MiMo never defines a credit; Qwen bills request counts rather than tokens; Anthropic describes limits
qualitatively.

**The workload mix in `WORKLOAD` is our assumption, not a vendor fact.** It is rendered next to the
results because changing it moves answers by an order of magnitude — model choice alone swings GLM's
result ~8x. That variance is why there is no single "cost per token" column anywhere on the site.

## Known limitations

- Prices verified at scrape time only; a vendor can change price between runs.
- Team/enterprise seat pricing is partial (Anthropic covered; GLM team seats are quote-only).
- Usage limits are transcribed prose, not machine-checked, so the quota column can go stale while
  the price stays correct.
- Scraping depends on vendor page structure. Expect breakage on redesigns; the failure mode is a
  missing row plus an issue, never a plausible wrong number.
