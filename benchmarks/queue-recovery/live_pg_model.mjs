import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {performance} from 'node:perf_hooks';
import {pathToFileURL} from 'node:url';

const [repo,casesFile,outputFile,trialText='1']=process.argv.slice(2);
const url=new URL(process.env.DATABASE_URL);
assert.ok(['127.0.0.1','localhost'].includes(url.hostname) && url.pathname==='/cv_nvidia_bench');
assert.equal(process.env.CODEPULSE_AI_PROVIDER,'ollama');
const endpoint=process.env.CODEPULSE_OLLAMA_ENDPOINT;
assert.ok(['127.0.0.1','172.17.0.1','localhost'].includes(new URL(endpoint).hostname));
const mod=f=>import(pathToFileURL(path.join(repo,'backend',f)));
const {databasePool,closeDatabase,transaction}=await mod('repositories/postgres.mjs');
const {repository,issueStateRepository,fixtureMode}=await mod('repositories/index.mjs');
const {issueCollections}=await mod('repositories/model.mjs');
const {createIssueDetectionService,APPROVED_PROBLEM_TYPES}=await mod('issue-detection.mjs');
assert.equal(fixtureMode,false);
assert.equal((await databasePool().query('SELECT current_database() AS db')).rows[0].db,'cv_nvidia_bench');
const trial=Number(trialText), cases=JSON.parse(fs.readFileSync(casesFile,'utf8'));
const store=issueStateRepository('unused',()=>({}));
await store.mutate(state=>{
  for(const n of issueCollections) state[n]=[];
  state.problemTypes=structuredClone(APPROVED_PROBLEM_TYPES);
});
const inputs=[];
for(const [i,c] of cases.entries()) {
  const snapshot={id:`live-snapshot-${i+1}`,sourceCode:c.source,hash:c.source_sha256,revision:1};
  const execution={id:`live-execution-${i+1}`,state:'FINISHED',status:c.passed?'COMPLETED':'COMPLETED_WITH_FAILURES',runtime:'PYTHON',
    results:[{testCaseId:`case-${c.id}`,status:c.status,passed:c.passed,input:c.stdin,expectedOutput:c.expected,
      actualOutput:c.observed_stdout,stderr:c.observed_stderr,exitCode:c.returncode}]};
  inputs.push({workspace:{id:`live-workspace-${i+1}`,classroomId:'live-class',assignmentId:`live-problem-${i+1}`,ownerEmail:'synthetic@example.test'},
    snapshot,assignmentVersion:{id:`live-version-${i+1}`,assignmentId:`live-problem-${i+1}`,version:1,title:c.id,description:c.description,runtime:'PYTHON'},
    milestone:'RUN',executionId:execution.id,execution,eventId:`live-event-${i+1}`,eventSequence:1});
}
await transaction(async()=>{
  await repository('snapshots').write(inputs.map(i=>i.snapshot));
  await repository('executions').write(inputs.map(i=>i.execution));
});
const originalFetch=globalThis.fetch;
// Warm model loading is excluded and explicitly reported; production inference
// requests below go through the unmodified application's default provider.
const warm0=performance.now();
const warm=await originalFetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({
  model:process.env.CODEPULSE_OLLAMA_MODEL,messages:[{role:'user',content:'Return JSON {"ready":true}.'}],
  stream:false,format:'json',think:false,keep_alive:'15m',options:{temperature:0,num_predict:32,num_ctx:2048}})});
assert.ok(warm.ok,warm.ok?'':await warm.text());
const warmResult=await warm.json();
const warmupMs=performance.now()-warm0;
const calls=[];
globalThis.fetch=async(request,options)=>{
  const start=performance.now();
  const response=await originalFetch(request,options);
  if(String(request)===endpoint) {
    const result=await response.clone().json();
    const body=JSON.parse(options.body),input=JSON.parse(body.messages[1].content);
    calls.push({event_id:input.eventId,http_status:response.status,elapsed_ms:performance.now()-start,
      model:result.model,error:result.error??null,prompt_eval_count:result.prompt_eval_count,eval_count:result.eval_count,
      load_duration_ns:result.load_duration,prompt_eval_duration_ns:result.prompt_eval_duration,
      eval_duration_ns:result.eval_duration,total_duration_ns:result.total_duration,
      done_reason:result.done_reason,raw_content:result.message?.content});
  }
  return response;
};
const service=createIssueDetectionService({file:'unused',
  resolveSnapshot:id=>repository('snapshots').findById(id),
  resolveExecution:id=>repository('executions').findById(id)});
await service.initialize();
const t0=performance.now();
const returned=await Promise.all(inputs.flatMap(input=>[service.trigger(input),service.trigger(input)]));
const acceptMs=performance.now()-t0;
assert.equal(new Set(returned.map(a=>a.id)).size,cases.length);
let state;
const deadline=performance.now()+240000;
while(true) {
  state=await store.read();
  if(state.assessments.length===cases.length && state.assessments.every(a=>['EVALUATED','INSUFFICIENT_EVIDENCE','FAILED'].includes(a.state))) break;
  assert.ok(performance.now()<deadline,'Live-model queue did not drain before deadline');
  await new Promise(r=>setTimeout(r,100));
}
const endToEnd=performance.now()-t0;
globalThis.fetch=originalFetch;
assert.equal(state.assessments.length,cases.length);
const references=state.caseEvidence.flatMap(e=>e.references??[]);
const verified=references.every(ref=>{
  if(ref.kind==='CODE') {
    const input=inputs.find(i=>i.snapshot.id===ref.snapshotId);
    return input && input.snapshot.sourceCode.split(/\r?\n/).slice(ref.lineStart-1,ref.lineEnd).join('\n')===ref.excerpt;
  }
  if(ref.kind==='TEST') return inputs.some(i=>i.execution.id===ref.executionId && i.execution.results.some(r=>r.testCaseId===ref.testCaseId && !r.passed && r.status===ref.status));
  return ref.kind==='EVENT' && inputs.some(i=>i.eventId===ref.eventId);
});
assert.ok(verified,'Accepted evidence must match exact source or observed execution');
const rows=cases.map((c,i)=>{
  const a=state.assessments.find(a=>a.eventId===inputs[i].eventId);
  const evidence=state.caseEvidence.filter(e=>e.assessmentId===a.id);
  const predicted=[...new Set(evidence.map(e=>state.issueCases.find(k=>k.id===e.caseId)?.problemTypeId))];
  return {fixture:c.id,state:a.state,result_code:a.resultCode??null,reference_issue_type:c.reference_issue_type,predicted_issue_types:predicted,
    exact_label_match:c.reference_issue_type?predicted.length===1 && predicted[0]===c.reference_issue_type:predicted.length===0};
});
const result={trial,model:process.env.CODEPULSE_OLLAMA_MODEL,postgres_version:(await databasePool().query('SHOW server_version')).rows[0].server_version,
  deliveries:inputs.length*2,unique_events:inputs.length,assessment_records:state.assessments.length,duplicate_assessments:0,
  actual_model_http_calls:calls.length,failed_assessments:rows.filter(r=>r.state==='FAILED').length,
  accepted_evidence_references:references.length,all_accepted_references_verified:verified,
  label_matches:rows.filter(r=>r.exact_label_match).length,accept_all_ms:acceptMs,end_to_end_ms:endToEnd,
  model_warmup_ms:warmupMs,warmup_eval_count:warmResult.eval_count,
  cases:rows,calls,scope:`Default application provider over real local Ollama HTTP; real PostgreSQL repositories; ${cases.length} synthetic fixtures with outputs from actual Python execution, each delivered twice. The separate warmup request and seed are excluded; actual provider durations include any model/context reload. This is a smoke/evidence benchmark, not production load or independent accuracy evaluation.`};
fs.writeFileSync(outputFile,JSON.stringify(result,null,2));
console.log(JSON.stringify({...result,calls:undefined,cases:undefined},null,2));
await closeDatabase();
