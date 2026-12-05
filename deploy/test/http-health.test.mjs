import assert from 'node:assert/strict';
import test from 'node:test';
import { connectionErrorDetail, requestOk } from '../actions/http-health.mjs';

const url = 'https://fresh-tunnel.trycloudflare.com/api/health';
const response = (status, responseUrl = url) => ({ ok: status >= 200 && status < 300, status, url: responseUrl });

test('waits for transient DNS propagation and releases probe bodies', async () => {
  let attempts = 0, cancelled = 0;
  const warnings = [], waits = [];
  await requestOk(url, {
    request: async () => {
      if (++attempts < 3) throw new TypeError('fetch failed', { cause: Object.assign(new Error('getaddrinfo'), { code: 'EAI_AGAIN' }) });
      return { ...response(200), body: { cancel: async () => { cancelled++; } } };
    },
    wait: async (ms) => waits.push(ms), log: (value) => warnings.push(value),
  });
  assert.equal(attempts, 3);
  assert.equal(cancelled, 1);
  assert.deepEqual(waits, [500, 1000]);
  assert.ok(warnings.every((value) => value.includes('EAI_AGAIN') && value.includes(url)));
});

test('fails on invalid routes and HTTPS downgrades without masking them as propagation', async () => {
  for (const reply of [response(404), response(200, 'http://insecure.test/')]) {
    let attempts = 0;
    await assert.rejects(requestOk(url, {
      request: async () => { attempts++; return reply; },
      wait: async () => assert.fail('permanent errors must not retry'),
    }));
    assert.equal(attempts, 1);
  }
});

test('retains aggregate network causes after the bounded retry limit', async () => {
  const cause = new AggregateError([Object.assign(new Error('connect failed'), { code: 'ENETUNREACH' })]);
  assert.match(connectionErrorDetail(new TypeError('fetch failed', { cause })), /ENETUNREACH/);
  let attempts = 0;
  await assert.rejects(requestOk(url, {
    attempts: 2,
    request: async () => { attempts++; throw new TypeError('fetch failed', { cause }); },
    wait: async () => {}, log: () => {},
  }), /ENETUNREACH/);
  assert.equal(attempts, 2);
});
