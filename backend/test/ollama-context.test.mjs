import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {createIssueDetectionService} from '../issue-detection.mjs';

test('Ollama context is explicit, configurable and bounded',async(t)=>{
  const directory=await mkdtemp(path.join(os.tmpdir(),'spm-ollama-context-'));
  t.after(()=>rm(directory,{recursive:true,force:true}));
  const keys=['CODEPULSE_AI_PROVIDER','CODEPULSE_AI_FALLBACK_PROVIDER','CODEPULSE_OLLAMA_ENDPOINT',
    'CODEPULSE_OLLAMA_MODEL','CODEPULSE_OLLAMA_CONTEXT_TOKENS'];
  const original=Object.fromEntries(keys.map(k=>[k,process.env[k]]));
  const fetch0=globalThis.fetch;
  try {
    process.env.CODEPULSE_AI_PROVIDER='ollama';
    delete process.env.CODEPULSE_AI_FALLBACK_PROVIDER;
    process.env.CODEPULSE_OLLAMA_ENDPOINT='http://127.0.0.1:11434/api/chat';
    process.env.CODEPULSE_OLLAMA_MODEL='unit-test-model';
    for(const [index,[configured,expected]] of [
      [undefined,8192],['4096',4096],['1',2048],['999999',32768],['invalid',8192],
    ].entries()) {
      if(configured===undefined) delete process.env.CODEPULSE_OLLAMA_CONTEXT_TOKENS;
      else process.env.CODEPULSE_OLLAMA_CONTEXT_TOKENS=configured;
      let calls=0;
      globalThis.fetch=async(_url,options)=>{
        calls++;
        const body=JSON.parse(options.body);
        assert.equal(body.options.num_ctx,expected);
        assert.equal(body.options.temperature,0);
        assert.equal(body.think,false);
        return new Response(JSON.stringify({message:{content:'{"findings":[]}'}}),{status:200});
      };
      const service=createIssueDetectionService({file:path.join(directory,`trial-${index}.json`),
        resolveSnapshot:async id=>({id,sourceCode:'print(1)',hash:'test',revision:1})});
      await service.trigger({workspace:{id:'workspace',classroomId:'class',assignmentId:'problem',ownerEmail:'test@example.test'},
        snapshot:{id:'snapshot',hash:'test',revision:1},assignmentVersion:{id:'version',assignmentId:'problem',version:1,title:'Test'},milestone:'SAVE',eventId:'event',eventSequence:1});
      let records=[];
      for(let attempt=0;attempt<100;attempt++) {
        records=await service.listAssessments('class');
        if(records[0]?.state==='INSUFFICIENT_EVIDENCE') break;
        await new Promise(resolve=>setTimeout(resolve,10));
      }
      assert.equal(records[0]?.state,'INSUFFICIENT_EVIDENCE');
      assert.equal(calls,1);
    }
  } finally {
    globalThis.fetch=fetch0;
    for(const k of keys) {
      if(original[k]===undefined) delete process.env[k];
      else process.env[k]=original[k];
    }
  }
});
