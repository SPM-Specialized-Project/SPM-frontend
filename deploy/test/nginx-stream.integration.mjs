import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { get } from 'node:http';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const docker = (...args) => execFileSync('docker', args, { encoding: 'utf8', timeout: 120_000, stdio: ['ignore', 'pipe', 'pipe'] });
const directory = fileURLToPath(new URL('../nginx', import.meta.url));

test('Nginx flushes short SSE frames without relying on upstream X-Accel-Buffering', { timeout: 180_000 }, async () => {
  const id = randomUUID();
  const proxy = `spm-sse-proxy-${id}`;
  const upstream = `spm-sse-upstream-${id}`;
  try {
    docker('run', '-d', '--rm', '--name', proxy, '-p', '127.0.0.1::80', '-p', '127.0.0.1::18080',
      '--mount', `type=bind,source=${directory},target=/etc/nginx/conf.d,readonly`, 'nginx:stable-alpine');
    docker('exec', proxy, 'nginx', '-t');
    docker('run', '-d', '--rm', '--name', upstream, '--network', `container:${proxy}`, 'node:22-alpine',
      'node', '--input-type=module', '-e', `
        import http from 'node:http';
        for (const port of [4000, 4011]) http.createServer((req, res) => {
          res.writeHead(200, { 'Content-Type': 'text/event-stream' });
          res.write('event: draft\\ndata: {"revision":1}\\n\\n');
          const timer = setInterval(() => res.write(': keep-alive\\n\\n'), 15000);
          res.on('close', () => clearInterval(timer));
        }).listen(port, '0.0.0.0');
      `);
    const ports = JSON.parse(docker('inspect', proxy))[0].NetworkSettings.Ports;
    for (const port of ['80', '18080']) {
      const base = `http://127.0.0.1:${ports[`${port}/tcp`][0].HostPort}`;
      for (const route of ['/api/codepulse/workspaces/w-1/live-draft/events', '/api/codepulse/issue-notification-events', '/api/codepulse/issue-events']) {
        for (let attempt = 0; ; attempt++) {
          try {
            const frame = await new Promise((resolve, reject) => {
              const req = get(base + route, { timeout: 2_000 }, (res) => {
                if (res.statusCode !== 200) { res.resume(); reject(new Error(`SSE status ${res.statusCode}`)); return; }
                res.once('data', (data) => { resolve(data.toString()); req.destroy(); });
              });
              req.once('error', reject);
              req.once('timeout', () => req.destroy(new Error('SSE frame buffered')));
            });
            assert.match(frame, /"revision":1/);
            break;
          } catch (error) {
            if (attempt >= 10) throw error;
            await new Promise((resolve) => setTimeout(resolve, 200));
          }
        }
      }
    }
  } finally {
    for (const name of [upstream, proxy]) { try { docker('rm', '-f', name); } catch {} }
  }
});
