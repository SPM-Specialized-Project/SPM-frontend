from pathlib import Path
import argparse
import hashlib
import json
import os
import statistics
import subprocess
import sys
import urllib.request

root=Path(__file__).resolve().parent
parser=argparse.ArgumentParser()
parser.add_argument('--ollama-url',required=True)
parser.add_argument('--output',type=Path,default=root/'runs/live')
args=parser.parse_args()
repo=root.parents[1]
out=args.output.resolve()
out.mkdir(parents=True,exist_ok=True)
subprocess.run([sys.executable,str(root/'prepare_live_cases.py'),'--output',str(out/'live-cases.json')],check=True)
env=os.environ.copy()
env.update({'CODEPULSE_AI_PROVIDER':'ollama','CODEPULSE_AI_FALLBACK_PROVIDER':'',
    'CODEPULSE_OLLAMA_ENDPOINT':args.ollama_url.rstrip('/')+'/api/chat','CODEPULSE_OLLAMA_MODEL':'qwen3:4b',
    'CODEPULSE_AI_TIMEOUT_MS':'180000','CODEPULSE_OLLAMA_CONTEXT_TOKENS':'4096','CODEPULSE_OLLAMA_KEEP_ALIVE':'15m'})
with urllib.request.urlopen(args.ollama_url.rstrip('/')+'/api/tags',timeout=10) as response:
    tags=json.load(response)
model=next(m for m in tags['models'] if m['name']=='qwen3:4b')
report={'optimized_commit':subprocess.check_output(['git','rev-parse','HEAD'],cwd=repo,text=True).strip(),
    'model_id':'qwen3:4b','model_digest':model['digest'],'context_tokens':4096,'temperature':0,'max_output_tokens':512,
    'source_sha256_lf':hashlib.sha256((repo/'backend/issue-detection.mjs').read_bytes().replace(b'\r\n',b'\n')).hexdigest(),
    'protocol':'Three trials of the same four synthetic fixtures, each delivered twice concurrently. Actual Python execution supplies runner results. Default application provider calls actual Qwen3 via local Ollama HTTP and persists assessments/evidence through PostgreSQL. Seed, imports and explicit model warmup excluded from service timing.',
    'limits':['Four fixture identities repeated across three trials; not 12 independent accuracy examples.',
        'Recorded label matches describe only these fixtures, not model quality on the independent D-06 evaluation set.',
        'This is a local service-level integration benchmark, not an HTTP application load test or production latency SLA.'],
    'trials':[]}
for i in range(1,4):
    output=out/f'live-model-trial-{i}.json'
    run=subprocess.run(['node',str(root/'live_pg_model.mjs'),str(repo),str(out/'live-cases.json'),str(output),str(i)],
        env=env,capture_output=True,text=True,encoding='utf-8')
    (out/f'live-model-trial-{i}.log').write_text(run.stdout+'\n'+run.stderr,encoding='utf-8')
    run.check_returncode()
    trial=json.loads(output.read_text(encoding='utf-8'))
    assert trial['failed_assessments']==0 and trial['actual_model_http_calls']==4
    assert trial['assessment_records']==4 and trial['duplicate_assessments']==0
    assert trial['accepted_evidence_references']>0 and trial['all_accepted_references_verified']
    report['trials'].append(trial)
    (out/'postgres-live-model.json').write_text(json.dumps(report,indent=2,ensure_ascii=False),encoding='utf-8')
    print(f'Live trial {i}: 8 deliveries -> 4 persisted assessments / 4 actual model calls; no failures or duplicates; label matches {trial["label_matches"]}/4',flush=True)
calls=[c for t in report['trials'] for c in t['calls']]
report['summary']={'trials':3,'fixture_identities':4,'deliveries':24,'assessment_records':12,'actual_model_http_calls':12,
    'duplicate_assessments':0,'failed_assessments':0,
    'accepted_evidence_references':sum(t['accepted_evidence_references'] for t in report['trials']),
    'all_accepted_references_verified':True,'label_matches_by_trial':[t['label_matches'] for t in report['trials']],
    'median_accept_all_ms':statistics.median(t['accept_all_ms'] for t in report['trials']),
    'median_end_to_end_ms':statistics.median(t['end_to_end_ms'] for t in report['trials']),
    'median_model_http_call_ms':statistics.median(c['elapsed_ms'] for c in calls),
    'total_generated_tokens':sum(c['eval_count'] for c in calls)}
(out/'postgres-live-model.json').write_text(json.dumps(report,indent=2,ensure_ascii=False),encoding='utf-8')
print(json.dumps(report['summary'],indent=2))
