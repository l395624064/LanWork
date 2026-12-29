'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {randomUUID} = require('node:crypto');
const {desktopAgent,webAgent,webHandshake,AgentQueue} = require('..');
const {argsFor,codexReply} = require('../src/agents/desktop.cjs');
const {workspace} = require('./support.cjs');

test('desktop sends text over stdin, preserves special characters and returns a real task receipt',async t=>{
  const w = await workspace(t);
  const id = await w.task('测试',{body:'内容 & | > ( ) "$"\n第二行'});
  const adapter = desktopAgent({tool:'stdio',executable:process.execPath,cwd:w.dir,
    args:[path.resolve(__dirname,'../examples/text-worker.cjs')]});
  const queue = new AgentQueue(w.group,w.one,adapter);
  assert.equal(await queue.poll(),null);
  const result=await queue.poll({foreground:true});
  assert.equal(result.id,id);
  assert.equal(result.phase,'delivered');
  const task=(await w.state()).tasks.find(t=>t.id===id);
  assert.ok(task.reports.r1.includes('共 2 行。首行 内容 & | > ( ) "$"'));
  await queue.disconnect();
});

test('IDE resume uses only a validated existing session, and verifies the Codex event stream',()=>{
  const session = randomUUID();
  assert.deepEqual(argsFor('cursor',session,[]),['--print','--resume',session]);
  assert.deepEqual(argsFor('codex',session,[]),['exec','resume','--skip-git-repo-check','--json',session,'-']);
  assert.throws(()=>argsFor('codex','--new',[]));
  assert.throws(()=>argsFor('cursor',session,['--anything']));
  const events = [{type:'thread.started',thread_id:session},
    {type:'item.completed',item:{type:'agent_message',text:'answer'}},{type:'turn.completed'}];
  const raw=events.map(x=>JSON.stringify(x)).join('\n');
  assert.equal(codexReply(raw,session),'answer');
  assert.throws(()=>codexReply(raw,randomUUID()));
  assert.throws(()=>codexReply(raw.split('\n').slice(0,-1).join('\n'),session));
});

function pageFixture() {
  const {anchor,message}=webHandshake();
  const url='https://example.invalid/conversation/one';
  const state={url,sends:0,anchor,message};
  const page={url:()=>state.url,async evaluate(probe,p){
    assert.equal(typeof probe,'function');
    assert.equal(p.url,url);
    assert.equal(p.anchor,anchor);
    if (state.guard) return state.guard;
    if (p.action==='read') {
      if (p.id===anchor) return 'reply:OK';
      return state.sent===p.id?'reply:已完成':'waiting';
    }
    if (p.action==='prepare') {state.text=p.text;return 'filled';}
    assert.equal(p.action,'send');
    assert.equal(p.text,state.text);
    state.sends++;
    state.sent=p.text.match(/LWBEGIN([\da-f]{32})/)[1];
    return 'sent';
  }};
  return {page,url,anchor,state};
}

test('web sends only after handshake, reuses the response for a repeated operation and detects a tab switch',async()=>{
  const fixture=pageFixture();
  assert.ok(fixture.state.message.includes('LWEND'+fixture.anchor));
  const adapter=webAgent({...fixture,pollMs:100});
  const task={id:randomUUID(),title:'标题',body:'任务内容'};
  const ctx={signal:AbortSignal.timeout(5000),operationId:randomUUID()};
  await adapter.connect(ctx);
  assert.equal(await adapter.run(task,ctx),'已完成');
  assert.equal(await adapter.run(task,ctx),'已完成');
  fixture.state.url+='/other';
  await assert.rejects(adapter.run(task,ctx),/changed/);
  assert.equal(fixture.state.sends,1);
});

test('web leaves drafts and blocked accounts alone, and respects cancellation',async()=>{
  const fixture=pageFixture();
  const adapter=webAgent(fixture);
  assert.throws(()=>webAgent({...fixture,url:'http://localhost/'}));
  for (const guard of ['draft','account','login','duplicate','input']) {
    fixture.state.guard=guard;
    await assert.rejects(adapter.connect({signal:AbortSignal.timeout(1500)}),new RegExp(guard));
  }
  await assert.rejects(adapter.connect({signal:AbortSignal.abort()}),{name:'AbortError'});
  assert.equal(fixture.state.sends,0);
});
