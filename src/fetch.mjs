// Two fetch strategies, tried in order:
//   direct  - plain HTTP GET. Fast, no third party, but only sees server-rendered HTML.
//   jina    - r.jina.ai renders JS first. Needed for SPAs (Kimi, MiMo). Third-party dependency,
//             rate-limits us, and can fail. When it fails we report "unavailable", never a stale number.
const UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36';

// Transient failure is the normal case for a nightly job hitting other people's websites: the
// first CI run hit HTTP 401 from r.jina.ai while an identical request seconds later succeeded.
// Without retries one rate-limit blip blocks the deploy and files a false drift alarm, which trains
// everyone to ignore the alarm. We retry with backoff and only then report unavailable.
const RETRY_STATUSES = new Set([401, 403, 408, 425, 429, 500, 502, 503, 504]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function get(url, { strategy = 'direct', timeoutMs = 45_000, attempts = 3 } = {}) {
  let last;
  for (let i = 1; i <= attempts; i++) {
    last = await once(url, { strategy, timeoutMs });
    if (last.ok) return last;
    // A 404 means the page moved; retrying cannot help and wastes the run.
    const worthRetrying = last.status === 0 || RETRY_STATUSES.has(last.status);
    if (!worthRetrying || i === attempts) return { ...last, attempts: i };
    const backoff = 2_000 * 2 ** (i - 1);
    console.log(`  ↻ ${strategy} ${url} → ${last.error ?? `HTTP ${last.status}`}, retry ${i + 1}/${attempts} in ${backoff / 1000}s`);
    await sleep(backoff);
  }
  return last;
}

async function once(url, { strategy, timeoutMs }) {
  const target = strategy === 'jina' ? `https://r.jina.ai/${url}` : url;
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), timeoutMs);
  try {
    const res = await fetch(target, {
      headers: { 'User-Agent': UA, Accept: 'text/html,*/*', 'Accept-Language': 'en-US,en;q=0.9' },
      signal: ac.signal,
      redirect: 'follow',
    });
    if (!res.ok) {
      const detail = res.status === 401 || res.status === 403
        ? ` (body: ${(await res.text()).slice(0, 160).replace(/\s+/g, ' ')})`
        : '';
      return { ok: false, status: res.status, body: '', strategy, error: `HTTP ${res.status}${detail}` };
    }
    return { ok: true, status: res.status, body: await res.text(), strategy };
  } catch (err) {
    return { ok: false, status: 0, body: '', strategy, error: err.name === 'AbortError' ? 'timeout' : String(err) };
  } finally {
    clearTimeout(timer);
  }
}

// Vendor pages are dense HTML; stripping tags makes regex extraction far more reliable
// because "$" and the plan name end up adjacent instead of separated by markup.
export function toText(html) {
  return html
    .replace(/<(script|style|noscript)[\s\S]*?<\/\1>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#39;|&rsquo;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ');
}
