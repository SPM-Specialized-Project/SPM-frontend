import { retry } from './retry.mjs';

export function connectionErrorDetail(error) {
  const details = new Set();
  const visit = (item, depth = 0) => {
    if (!item || depth > 4) return;
    if (item.message) details.add(item.message);
    if (item.code) details.add(item.code);
    visit(item.cause, depth + 1);
    for (const child of item.errors ?? []) visit(child, depth + 1);
  };
  visit(error);
  return [...details].join('; ');
}

export async function requestOk(url, {
  attempts = 8,
  initialDelayMs = 500,
  maxDelayMs = 4_000,
  request = fetch,
  wait,
  log = console.warn,
} = {}) {
  return retry(async () => {
    let response;
    try {
      response = await request(url, { redirect: 'follow', signal: AbortSignal.timeout(10_000) });
    } catch (error) {
      throw new Error(`Connection failed at ${url}: ${connectionErrorDetail(error)}`, { cause: error });
    }
    // Health probes only need headers; release the body even when retrying.
    await response.body?.cancel();
    if (!response.ok) {
      const error = new Error(`HTTP ${response.status} at ${url}`);
      error.retryable = [408, 429].includes(response.status) || response.status >= 500;
      throw error;
    }
    if (new URL(response.url).protocol !== 'https:' && url.startsWith('https://')) {
      const error = new Error(`Unexpected non-HTTPS redirect for ${url}`);
      error.retryable = false;
      throw error;
    }
  }, {
    attempts, initialDelayMs, maxDelayMs,
    ...(wait ? { wait } : {}),
    shouldRetry: (error) => error.retryable !== false,
    onRetry: (error, attempt, delayMs) => {
      log(`Health check failed (${error.message}); retrying in ${delayMs} ms (${attempt}/${attempts}).`);
    },
  });
}
