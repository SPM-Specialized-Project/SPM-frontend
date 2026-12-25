import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { pathToFileURL } from 'node:url';

const [repo, stateFile, outputFile] = process.argv.slice(2);
assert.ok(process.env.NODE_TEST_CONTEXT && !process.env.DATABASE_URL,'Fixture-mode benchmark only');
const { createIssueDetectionService } = await import(pathToFileURL(path.join(repo,'backend','issue-detection.mjs')));
const service = createIssueDetectionService({file:stateFile,evaluate:()=>new Promise(()=>{})});
const cpu0=process.cpuUsage();
const wall0=performance.now();
await service.initialize();
const elapsed=performance.now()-wall0;
const cpu=process.cpuUsage(cpu0);
const state=JSON.parse(fs.readFileSync(stateFile,'utf8'));
function stable(value) {
  if(Array.isArray(value)) return value.map(stable);
  if(value && typeof value==='object') return Object.fromEntries(Object.keys(value).filter(k=>k!=='updatedAt').sort().map(k=>[k,stable(value[k])]));
  return value;
}
const result={elapsed_ms:elapsed,cpu_ms:(cpu.user+cpu.system)/1000,assessments:state.assessments.length,
  pending:state.assessments.filter(a=>a.state==='PENDING').length,
  sequence_gaps:state.assessments.filter(a=>a.resultCode==='EVENT_SEQUENCE_GAP').length,
  final_state_sha256:createHash('sha256').update(JSON.stringify(stable(state))).digest('hex'),
  scope:'Restart queue initialization, fixture-backed local service, injected blocked evaluator; no PostgreSQL, network or LLM latency measurement.'};
fs.writeFileSync(outputFile,JSON.stringify(result,null,2));
// The benchmark ends before model work. The parent owns and removes the state directory.
process.stdout.write(JSON.stringify(result)+'\n',()=>process.exit(0));
