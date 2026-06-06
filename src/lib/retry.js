/**
 * Retry with exponential backoff for transient Yahoo IMAP failures
 * (rate limiting on bulk UID FETCH, throttling, socket timeouts).
 * Auth and "not found" errors are never retried.
 */

const TRANSIENT_PATTERNS = [
  /rate limit/i,
  /throttl/i,
  /\btimeout\b/i,
  /\btimed out\b/i,
  /ECONNRESET/,
  /EPIPE/,
  /socket/i,
  /connection (?:closed|lost|not available)/i,
  /\bUNAVAILABLE\b/i,
];

const PERMANENT_PATTERNS = [
  /AUTHENTICATIONFAILED/i,
  /invalid credentials/i,
  /NONEXISTENT/i,
  /folder not found/i,
];

export function isTransient(err) {
  const msg = `${err?.responseText || ''} ${err?.message || ''}`;
  if (PERMANENT_PATTERNS.some((re) => re.test(msg))) return false;
  return TRANSIENT_PATTERNS.some((re) => re.test(msg));
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function withRetry(fn, { attempts = 3, baseDelayMs = 500 } = {}) {
  let lastErr;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (i === attempts - 1 || !isTransient(err)) throw err;
      const delay = baseDelayMs * 3 ** i + Math.random() * 250;
      console.error(`[yahoo-mail-mcp] transient error, retry ${i + 1}/${attempts - 1} in ${Math.round(delay)}ms: ${err.message}`);
      await sleep(delay);
    }
  }
  throw lastErr;
}
