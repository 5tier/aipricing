// Two fetch strategies, tried in order:
//   direct  - plain HTTP GET. Fast, no third party, but only sees server-rendered HTML.
//   jina    - r.jina.ai renders JS first. Needed for SPAs (Kimi, MiMo). Third-party dependency,
//             rate-limits us, and can fail. When it fails we report "unavailable", never a stale number.
const UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36';

export async function get(url, { strategy = 'direct', timeoutMs = 45_000 } = {}) {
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
