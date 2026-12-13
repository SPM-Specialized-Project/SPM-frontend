"""Paired queue benchmark against the pinned pre-optimization source."""

from pathlib import Path
import argparse
import hashlib
import json
import os
import platform
import random
import statistics
import subprocess
import sys

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--baseline-repo', type=Path, required=True)
parser.add_argument('--output', type=Path, default=HERE/'runs')
parser.add_argument('--trials', type=int, default=5)

args = parser.parse_args()
if args.trials < 1:
    parser.error('--trials must be positive')
baseline = args.baseline_repo.resolve()
output = args.output.resolve()
output.mkdir(parents=True, exist_ok=True)
env = os.environ.copy()
env['PYTHONHASHSEED'] = '0'
env.pop('DATABASE_URL', None)
env.pop('NODE_TEST_CONTEXT', None)

def run(command, *, fixture=False):
    child_env = env.copy()
    if fixture:
        child_env['NODE_TEST_CONTEXT'] = 'performance_benchmark'
    return subprocess.check_output([str(x) for x in command], cwd=REPO,
        env=child_env, text=True, encoding='utf-8').strip()

baseline_sha = run(['git', '-C', baseline, 'rev-parse', 'HEAD'])
if baseline_sha != '0cbe3904f2191207c1e726e7f3d46d499407dd24':
    parser.error('Baseline HEAD must be 0cbe3904f2191207c1e726e7f3d46d499407dd24')

def load(path):
    return json.loads(path.read_text(encoding='utf-8'))

def summarize(pairs):
    before = [p['baseline']['elapsed_ms'] for p in pairs]
    after = [p['optimized']['elapsed_ms'] for p in pairs]
    b, a = statistics.median(before), statistics.median(after)
    return {'trials': len(pairs), 'baseline_median_ms': b, 'optimized_median_ms': a,
        'baseline_range_ms': [min(before), max(before)], 'optimized_range_ms': [min(after), max(after)],
        'median_time_reduction_percent': (1-a/b)*100, 'median_speedup': b/a,
        'paired_speedup_range': [min(x/y for x,y in zip(before,after)), max(x/y for x,y in zip(before,after))],
        'baseline_cpu_median_ms': statistics.median(p['baseline']['cpu_ms'] for p in pairs),
        'optimized_cpu_median_ms': statistics.median(p['optimized']['cpu_ms'] for p in pairs)}

report = {'baseline_commit': baseline_sha,
    'optimized_commit': run(['git', 'rev-parse', 'HEAD']),
    'optimized_worktree_dirty': bool(run(['git', 'status', '--porcelain', '--untracked-files=no'])),
    'environment': {'platform': platform.platform(), 'python': sys.version},
    'protocol': 'Serial fresh child processes; one excluded warmup pair per workload; alternating baseline/optimized order; profiler disabled; stage timing excludes imports and process startup.',
    'source_sha256_lf': {p: hashlib.sha256((REPO/p).read_bytes().replace(b'\r\n', b'\n')).hexdigest() for p in ['backend/issue-detection.mjs']}}

def save():
    (output/'result.json').write_text(json.dumps(report, indent=2)+'\n', encoding='utf-8')

def measure(mode, seed_text, name):
    state = output/f'{name}-{mode}-input.json'
    path = output/f'{name}-{mode}.json'
    state.write_text(seed_text, encoding='utf-8')
    run(['node', HERE/'worker.mjs', baseline if mode=='baseline' else REPO, state, path], fixture=True)
    state.unlink()
    return load(path)

def compare(pair):
    before, after = pair['baseline'], pair['optimized']
    assert before['final_state_sha256'] == after['final_state_sha256'], 'Persisted queue states changed'
    for key in ['assessments','pending','sequence_gaps']:
        assert before[key] == after[key]

report['environment']['node'] = run(['node', '--version'])
report['scope'] = 'Service initialization only; local file-backed fixture repository and blocked injected evaluator. Includes fixture reads/writes. No PostgreSQL, network, real LLM or production throughput claim.'
report['workloads'] = {}
for events,workspaces,gapped in [(1000,1,False),(5000,1,False),(5000,20,False),(5000,20,True)]:
    name = f'{events}-w{workspaces}-'+('gapped' if gapped else 'dense')
    seed = output/f'seed-{name}.json'
    cmd = [sys.executable,HERE/'seed.py',seed,'--events',events,'--workspaces',workspaces]
    if gapped:
        cmd.append('--gapped')
    run(cmd)
    seed_text = seed.read_text(encoding='utf-8')
    warmup = {m:measure(m,seed_text,name+'-warmup') for m in ['baseline','optimized']}
    compare(warmup)
    pairs = []
    for i in range(args.trials):
        order = ['baseline','optimized'] if i%2==0 else ['optimized','baseline']
        pair = {m:measure(m,seed_text,name+f'-trial-{i+1}') for m in order}
        compare(pair)
        pairs.append(pair)
    report['workloads'][name] = {'summary':summarize(pairs),'pairs':pairs,'warmup':warmup,
        'input_sha256':hashlib.sha256(seed_text.encode()).hexdigest(),
        'full_state_equivalence_excluding_updatedAt':True}
    save()
    print(name+': '+json.dumps(summarize(pairs)), flush=True)

rng = random.Random(20261213)
seed = load(output/'seed-1000-w1-dense.json')
checks = []
for trial in range(12):
    state = json.loads(json.dumps(seed))
    state['assessments'] = state['assessments'][:80]
    for item in state['assessments']:
        item['workspaceId'] = f'workspace-{rng.randrange(5)}'
        item['eventSequence'] = rng.choice([None,0,-2,1.5,'3',rng.randrange(1,35)])
        item['state'] = rng.choice(['PENDING','EVALUATING','EVALUATED','FAILED'])
        if rng.random()<.3:
            item['resultCode'] = 'EVENT_SEQUENCE_GAP'
            item['missingEventSequence'] = rng.randrange(1,15)
    rng.shuffle(state['assessments'])
    pair = {m:measure(m,json.dumps(state),f'edge-{trial}') for m in ['baseline','optimized']}
    compare(pair)
    checks.append({'trial':trial,'sha256':pair['baseline']['final_state_sha256']})
report['differential_checks'] = checks
save()
print('All workload states and 12 differential fixtures matched the baseline.')
