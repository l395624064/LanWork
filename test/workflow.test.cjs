'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {openWorkflow}=require('../examples/workflow.cjs');
const {start}=require('../examples/workbench.cjs');
const {temp}=require('./support.cjs');

test('replace only A, approve by publisher, reject stale verdict, restore exact ids',async t=>{
  const dir=temp(t);
  const trace=[];
  const writer={id:'external',capabilities:{background:false,attachments:false},
    connect(){trace.push('connected')},run(task){
      trace.push(task.version);
      if (task.version) assert.equal(task.feedback,'请补充验证');
      return task.version?'备份、重启、验证。':'备份、重启。';
    },disconnect(){trace.push('disconnected')}};
  let app=await openWorkflow(dir,{writer});
  try {
    const first=await app.action('step');
    await app.action('pause',{role:'r2'});
    const second=await app.action('step');
    assert.equal(second.paused,true);
    assert.equal(second.agents.r2.jobs[0].phase,'waiting');
    await app.close();
    app=await openWorkflow(dir,{writer});
    await app.action('resume',{role:'r2'});
    const review=await app.action('step');
    assert.equal(review.stage,'decision');
    assert.equal(review.tasks[1].id,second.tasks[1].id);
    assert.match(review.tasks[1].answer,/缺少验证/);
    await app.action('revise',{version:1,comment:'请补充验证'});
    const secondDraft=await app.action('step');
    assert.equal(secondDraft.stage,'final');
    assert.equal(secondDraft.tasks[0].id,first.tasks[0].id);
    await assert.rejects(app.action('approve',{version:1}));
    const final=await app.action('approve',{version:2});
    assert.equal(final.stage,'done');
    assert.equal(final.tasks.length,2);
    assert.equal(final.tasks[0].reviews.length,2);
    await assert.rejects(app.action('step'));
  } finally { await app.close(); }
  assert.deepEqual(trace,['connected',0,'disconnected','connected',1,'disconnected']);
});

test('local dashboard session and response allowlist',async t=>{
  const app=await start(temp(t));
  try {
    const url=new URL(app.url),headers={'Content-Type':'application/json'};
    const send=action=>fetch(url.origin+'/api',{method:'POST',headers,body:JSON.stringify({action})});
    assert.equal((await send('view')).status,401);
    headers.Authorization='Bearer '+url.hash.slice(1);
    assert.equal((await send('bogus')).status,409);
    const result=await (await send('step')).json();
    assert.equal(result.stage,'review');
    assert.doesNotMatch(JSON.stringify(result),/sessionProof|adminKey|claimToken|privateKey|inviteNonce/);
    assert.equal((await fetch(url.origin+'/group.sqlite')).status,404);
  } finally {await app.close();}
});
test('one active workflow per directory, second open cannot recover a live worker',async t=>{
  const dir=temp(t);
  const app=await openWorkflow(dir);
  try {
    await assert.rejects(openWorkflow(dir),/工作区正在使用/);
    assert.equal((await app.action('step')).stage,'review');
  } finally { await app.close(); }
});
