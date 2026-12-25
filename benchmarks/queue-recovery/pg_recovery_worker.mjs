import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {performance} from 'node:perf_hooks';
import {pathToFileURL} from 'node:url';

const [repo, operation, inputFile, outputFile] = process.argv.slice(2);
const url = new URL(process.env.DATABASE_URL);
assert.ok(['127.0.0.1','localhost'].includes(url.hostname) && url.pathname === '/cv_nvidia_bench', 'Dedicated local benchmark database required');
const mod = file => import(pathToFileURL(path.join(repo,'backend',file)));
const {databasePool,closeDatabase} = await mod('repositories/postgres.mjs');
const {issueStateRepository,fixtureMode} = await mod('repositories/index.mjs');
const {issueCollections} = await mod('repositories/model.mjs');
const {createIssueDetectionService,APPROVED_PROBLEM_TYPES} = await mod('issue-detection.mjs');
assert.equal(fixtureMode,false);
assert.equal((await databasePool().query('SELECT current_database() AS db')).rows[0].db,'cv_nvidia_bench');
const store = issueStateRepository('unused',()=>({}));
function stable(v) {
  if(Array.isArray(v)) return v.map(stable);
  if(v && typeof v==='object') return Object.fromEntries(Object.keys(v).filter(k=>k!=='updatedAt').sort().map(k=>[k,stable(v[k])]));
  return v;
}
if(operation==='recover') {
  const seed=JSON.parse(fs.readFileSync(inputFile,'utf8'));
  await store.mutate(state=>{
    for(const name of issueCollections) state[name]=seed[name]??[];
    state.problemTypes=structuredClone(APPROVED_PROBLEM_TYPES);
  });
  const service=createIssueDetectionService({file:'unused',evaluate:()=>new Promise(()=>{})});
  const cpu0=process.cpuUsage(), wall0=performance.now();
  await service.initialize();
  const elapsed=performance.now()-wall0, cpu=process.cpuUsage(cpu0);
  fs.writeFileSync(outputFile,JSON.stringify({elapsed_ms:elapsed,cpu_ms:(cpu.user+cpu.system)/1000,
    assessments:seed.assessments.length,
    scope:'Real PostgreSQL repositories, service.initialize() including committed transactions; no model work. Seeding/imports/process startup excluded.'},null,2));
  // Exit synchronously before the scheduled model pump runs. A separate process
  // reads the committed state, so no scheduler is monkey-patched for timing.
  process.exit(0);
} else if(operation==='snapshot') {
  const state=await store.read();
  const result=JSON.parse(fs.readFileSync(outputFile,'utf8'));
  Object.assign(result,{pending:state.assessments.filter(a=>a.state==='PENDING').length,
    sequence_gaps:state.assessments.filter(a=>a.resultCode==='EVENT_SEQUENCE_GAP').length,
    final_state_sha256:createHash('sha256').update(JSON.stringify(stable(state))).digest('hex'),
    postgres_version:(await databasePool().query('SHOW server_version')).rows[0].server_version});
  assert.equal(result.pending,result.assessments,'No model pump should run inside the recovery measurement');
  fs.writeFileSync(outputFile,JSON.stringify(result,null,2));
  await closeDatabase();
} else throw new Error('Unknown operation');
