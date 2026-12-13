"""Generate deterministic pending histories for the fixed queue-init protocol."""
import argparse
import json
from pathlib import Path

parser=argparse.ArgumentParser()
parser.add_argument('output',type=Path)
parser.add_argument('--events',type=int,default=5000)
parser.add_argument('--workspaces',type=int,default=1)
parser.add_argument('--gapped',action='store_true')
args=parser.parse_args()
items=[]
for i in range(args.events):
    seq=i//args.workspaces+1+(1 if args.gapped else 0)
    items.append({'id':f'assessment-{i}','eventId':f'event-{i}',
      'eventSequence':seq,'workspaceId':f'workspace-{i%args.workspaces}',
      'classroomId':'classroom-audit','studentEmail':'audit@example.test',
      'assignmentId':'problem-audit','assignmentVersionId':'problem-audit-v1',
      'snapshotId':f'snapshot-{i}','milestone':'SAVE',
      'state':'EVALUATING' if i%10==0 else 'PENDING',
      'createdAt':f'2026-12-13T00:00:{i%60:02d}.000Z',
      'updatedAt':'2026-12-13T00:00:00.000Z',
      'analysisInput':{'eventId':f'event-{i}','eventSequence':seq,
        'snapshot':{'id':f'snapshot-{i}','hash':f'hash-{i}','revision':1},
        'problem':{'id':'problem-audit','versionId':'problem-audit-v1','title':'Controlled queue-restart input'},
        'problemTypes':[]}})
state={'assessments':items,'issueCases':[],'caseEvidence':[],
       'problemTypes':[{'id':'BOUNDARY_FAILURE','approved':True}],
       'caseTests':[],'notificationReads':[],'issueGroups':[],'groupMembers':[],'acceptedSubmissions':[]}
args.output.write_text(json.dumps(state,separators=(',',':')),encoding='utf-8')
print(f'Seeded {len(items)} events across {args.workspaces} workspaces; gapped={args.gapped}')
