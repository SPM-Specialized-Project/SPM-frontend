"""Serial paired PostgreSQL recovery benchmark on an owned synthetic database."""
from pathlib import Path
import argparse
import hashlib
import json
import os
import statistics
import subprocess
import sys

ROOT=Path(__file__).resolve().parent
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--baseline-repo',type=Path,required=True)
parser.add_argument('--output',type=Path,default=ROOT/'runs/postgres')
args=parser.parse_args()
BEFORE=args.baseline_repo.resolve()
AFTER=ROOT.parents[1]
OUT=args.output.resolve()
OUT.mkdir(parents=True,exist_ok=True)
assert subprocess.check_output(['git','rev-parse','HEAD'],cwd=BEFORE,text=True).strip()=='0cbe3904f2191207c1e726e7f3d46d499407dd24'
ENV=os.environ.copy()
ENV.pop('NODE_TEST_CONTEXT',None)
seed=OUT/'pg-5000-seed.json'
subprocess.run([sys.executable,str(ROOT/'seed.py'),str(seed),'--events','5000'],check=True,capture_output=True)

def measure(mode,name):
    repo=BEFORE if mode=='baseline' else AFTER
    output=OUT/f'pg-recovery-{name}-{mode}.json'
    for op in ['recover','snapshot']:
        subprocess.run(['node',str(ROOT/'pg_recovery_worker.mjs'),str(repo),op,str(seed),str(output)],env=ENV,check=True,capture_output=True,text=True)
    return json.loads(output.read_text())

def compare(pair):
    b,a=pair['baseline'],pair['optimized']
    assert b['final_state_sha256']==a['final_state_sha256']
    assert b['pending']==a['pending']==5000 and b['sequence_gaps']==a['sequence_gaps']==0

result={'protocol':'One excluded warmup pair then five serial fresh-process pairs with alternating order. Product PostgreSQL repositories, same dedicated database and deterministic seed. Timing includes service initialization and committed transactions; seed/import/startup/state-hash verification are excluded.',
    'baseline_commit':'0cbe3904f2191207c1e726e7f3d46d499407dd24',
    'optimized_commit':subprocess.check_output(['git','rev-parse','HEAD'],cwd=AFTER,text=True).strip(),
    'input_sha256':hashlib.sha256(seed.read_bytes()).hexdigest(),
    'scope':'5,000-event / one-workspace recovery on PostgreSQL. Injected blocked evaluator is not measured; live-model trials are reported separately.'}
result['warmup']={m:measure(m,'warmup') for m in ['baseline','optimized']}
compare(result['warmup'])
pairs=[]
for i in range(5):
    order=['baseline','optimized'] if i%2==0 else ['optimized','baseline']
    pair={m:measure(m,f'trial-{i+1}') for m in order}
    compare(pair)
    pairs.append(pair)
    print(f'PostgreSQL pair {i+1}: {pair["baseline"]["elapsed_ms"]:.2f} -> {pair["optimized"]["elapsed_ms"]:.2f} ms; complete committed states match',flush=True)
    result['pairs']=pairs
    (OUT/'postgres-recovery.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
b=statistics.median(p['baseline']['elapsed_ms'] for p in pairs)
a=statistics.median(p['optimized']['elapsed_ms'] for p in pairs)
result['summary']={'baseline_median_ms':b,'optimized_median_ms':a,'time_reduction_percent':(1-a/b)*100,
    'baseline_range_ms':[min(p['baseline']['elapsed_ms'] for p in pairs),max(p['baseline']['elapsed_ms'] for p in pairs)],
    'optimized_range_ms':[min(p['optimized']['elapsed_ms'] for p in pairs),max(p['optimized']['elapsed_ms'] for p in pairs)],
    'baseline_cpu_median_ms':statistics.median(p['baseline']['cpu_ms'] for p in pairs),
    'optimized_cpu_median_ms':statistics.median(p['optimized']['cpu_ms'] for p in pairs)}
(OUT/'postgres-recovery.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
print(json.dumps(result['summary'],indent=2))
