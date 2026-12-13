from pathlib import Path
import argparse
import hashlib
import json
import subprocess
import sys

root=Path(__file__).resolve().parent
parser=argparse.ArgumentParser()
parser.add_argument('--output',type=Path,default=root/'runs/live-cases.json')
args=parser.parse_args()
args.output.parent.mkdir(parents=True,exist_ok=True)
fixtures=[
    ('empty-first','Return the first integer, or 0 when the input is empty.',
     'values = list(map(int, input().split()))\nprint(values[0])\n','\n','0\n','BOUNDARY_FAILURE'),
    ('singleton','Return the only integer when the input has one value.',
     'values = list(map(int, input().split()))\nprint(values[1])\n','7\n','7\n','BOUNDARY_FAILURE'),
    ('recursive','Return the integer 1.',
     'def f(n):\n    return f(n)\nprint(f(1))\n','\n','1\n','INFINITE_RECURSION'),
    ('correct','Print the sum of the supplied integers.',
     'print(sum(map(int, input().split())))\n','2 3\n','5\n',None),
]
rows=[]
for name,description,source,stdin,expected,label in fixtures:
    run=subprocess.run([sys.executable,'-c',source],input=stdin,capture_output=True,text=True,timeout=10)
    passed=run.returncode==0 and run.stdout==expected
    status='ACCEPTED' if passed else 'RUNTIME_ERROR' if run.returncode else 'WRONG_ANSWER'
    rows.append({'id':name,'description':description,'source':source,'stdin':stdin,'expected':expected,
        'observed_stdout':run.stdout,'observed_stderr':run.stderr[-4000:],'returncode':run.returncode,
        'status':status,'passed':passed,'reference_issue_type':label,
        'source_sha256':hashlib.sha256(source.encode()).hexdigest()})
args.output.write_text(json.dumps(rows,indent=2),encoding='utf-8')
print(json.dumps([{'id':r['id'],'runner_status':r['status']} for r in rows]))
