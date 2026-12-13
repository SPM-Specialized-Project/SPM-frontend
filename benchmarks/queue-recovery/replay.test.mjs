import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, readFile, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createIssueDetectionService } from '../../backend/issue-detection.mjs';

const root = path.dirname(fileURLToPath(import.meta.url));
const output = path.join(root, 'runs', 'replay.json');
await mkdir(path.dirname(output), { recursive: true });
await writeFile(output, '[]');
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const percentile = (values, q) => [...values].sort((a,b) => a-b)[Math.ceil(values.length*q)-1];

for (let trial = 1; trial <= 3; trial++) {
  test(`controlled replay trial ${trial}: 200 deliveries, 100 unique events`, { timeout: 120000 }, async () => {
    const directory = await mkdtemp(path.join(os.tmpdir(), 'cv-codepulse-audit-'));
    let release;
    const gate = new Promise(resolve => { release = resolve; });
    const order = [];
    const sourceCode = 'int main() { return 0; }';
    const service = createIssueDetectionService({
      file: path.join(directory, 'issue-detection.json'),
      resolveSnapshot: async id => ({ id, sourceCode, hash: `hash-${id}`, revision: 1 }),
      evaluate: async input => {
        order.push(input.eventSequence);
        await gate;
        return { findings: [{
          problemTypeId: 'BOUNDARY_FAILURE',
          rationale: 'Controlled failed-test evidence for replay verification.',
          evidence: [{ kind: 'TEST', executionId: input.executionContextId, testCaseId: 'empty-input', status: 'WRONG_ANSWER' }],
        }] };
      },
    });
    const makeInput = seq => ({
      workspace: { id: 'audit-workspace', classroomId: 'audit-classroom', assignmentId: 'audit-problem', ownerEmail: 'audit@example.test' },
      snapshot: { id: `snapshot-${seq}`, hash: `hash-snapshot-${seq}`, revision: 1 },
      assignmentVersion: { id: 'audit-problem-v1', assignmentId: 'audit-problem', version: 1, title: 'Controlled boundary case' },
      milestone: 'RUN', executionId: `execution-${seq}`,
      execution: { id: `execution-${seq}`, state: 'FINISHED', status: 'COMPLETED_WITH_FAILURES', results: [{testCaseId: 'empty-input', status: 'WRONG_ANSWER', passed: false}] },
      eventId: `audit-event-${seq}`, eventSequence: seq,
    });
    try {
      await service.initialize();
      const inputs = [];
      for (let seq = 100; seq >= 1; seq--) inputs.push(makeInput(seq), makeInput(seq));
      const started = performance.now();
      const durations = [];
      const accepted = await Promise.all(inputs.map(async input => {
        const t0 = performance.now();
        const result = await service.trigger(input);
        durations.push(performance.now() - t0);
        return result;
      }));
      const acceptedMs = performance.now() - started;
      assert.equal(new Set(accepted.map(x => x.id)).size, 100);
      const beforeRelease = await service.listAssessments('audit-classroom');
      assert.equal(beforeRelease.length, 100);
      assert.equal(beforeRelease.filter(x => ['EVALUATED','FAILED','INSUFFICIENT_EVIDENCE'].includes(x.state)).length, 0);
      release();
      const deadline = performance.now() + 90000;
      let assessments;
      do {
        assessments = await service.listAssessments('audit-classroom');
        if (assessments.every(x => x.state === 'EVALUATED')) break;
        if (performance.now() > deadline) throw new Error('Timed out draining audit events');
        await delay(20);
      } while (true);
      assert.equal(assessments.length, 100);
      assert.deepEqual(order, Array.from({length:100}, (_,i) => i+1));
      const cases = await service.listIssueCases('audit-classroom');
      assert.equal(cases.length, 1);
      let reports=[];
      try { reports=JSON.parse(await readFile(output,'utf8')); } catch {}
      reports.push({ trial, deliveries:200, concurrent_calls:200, unique_events:100,
        assessment_records:assessments.length, evaluator_calls:order.length, duplicate_assessments:0,
        order_correct:true, active_issue_cases:cases.length, all_requests_returned_before_evaluator_release:true,
        accept_all_ms:acceptedMs, trigger_p50_ms:percentile(durations,.5), trigger_p95_ms:percentile(durations,.95),
        total_ms:performance.now()-started,
        scope:'Local exported-service test; file-backed fixture repository; deterministic injected provider; no HTTP network, PostgreSQL or LLM performance claim.' });
      await writeFile(output, JSON.stringify(reports,null,2));
    } finally {
      release();
      const resolved=path.resolve(directory);
      assert.ok(resolved.startsWith(path.resolve(os.tmpdir())+path.sep) && path.basename(resolved).startsWith('cv-codepulse-audit-'));
      await rm(resolved,{recursive:true,force:true});
    }
  });
}
