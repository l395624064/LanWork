'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {AgentQueue,checkAdapter}=require('..');
const {workspace}=require('./support.cjs');

const entry={library:'Demo',id:'texture',title:'Texture',scope:'UE5',body:'Check the seam first',
  source:'guides/texture.md',location:'line 2'};
const adapter=run=>({id:'reader',capabilities:{knowledge:true,background:true,attachments:false},run});

async function share(w, note=entry) {
  const {call,admin}=w.group;
  await call(w.two,'kbShare',{entry:note});
  const {id}=(await w.state()).knowledge.find(item=>item.entry.id===note.id);
  assert.equal((await call(w.one,'state')).knowledge.some(item=>item.id===id),false);
  await call(admin,'kbReview',{id,decision:'approved'});
  return (await w.state()).knowledge.find(item=>item.id===id);
}

test('adapter reads only requested and approved group notes, fingerprints survive lost receipts',async t=>{
  const w=await workspace(t);
  const ref=await share(w);
  await share(w,{...entry,id:'other',title:'Other',body:'Not requested'});
  const marker='[KB:'+ref.id+']';
  const id=await w.task('test',{body:'Check '+marker+' and cite '+marker});
  let runs=0;
  const q=new AgentQueue(w.group,w.one,adapter(input=>{
    runs++;
    assert.equal(input.knowledge.length,1);
    assert.equal(input.knowledge[0].body,entry.body);
    assert.equal(input.knowledge[0].id,ref.id);
    return 'Reviewed '+marker;
  }));
  const send=q.call;
  q.call=async (op,data)=>{
    if(op!=='complete')return send(op,data);
    assert.deepEqual(data.citations,{[ref.id]:ref.fingerprint});
    throw Error('lost transport');
  };
  const first=await q.poll();
  assert.equal(first.phase,'delivery_error',first.error);
  assert.match(first.error,/lost transport/);
  await w.reopen();
  const resumed=new AgentQueue(w.group,w.one,adapter(()=>{throw Error('must not replay the model')}));
  resumed.retry(id);
  const delivered=await resumed.tick();
  assert.equal(delivered.phase,'delivered',delivered.error);
  assert.equal(runs,1);
  const task=(await w.state()).tasks.find(task=>task.id===id);
  assert.match(task.reports.r1,/guides\/texture\.md/);
  assert.equal(task.reportReferences.r1[0].fingerprint,ref.fingerprint);
  await w.group.call(w.two,'kbWithdraw',{id:ref.id});
  assert.deepEqual((await w.state()).knowledge.map(k=>k.entry.id),['other']);
  await w.task('stale',{body:marker});
  const stale=await resumed.poll();
  assert.equal(stale.phase,'failed');
  assert.match(stale.error,/撤回/);
});

test('no implicit group access or invented references and no blockage of unrelated jobs',async t=>{
  const w=await workspace(t);
  const ref=await share(w);
  const marker='[KB:'+ref.id+']';
  const a=adapter(task=>{
    assert.equal(task.knowledge,undefined);
    return task.title==='unrelated'?'done':marker;
  });
  a.capabilities.knowledge='enabled';
  assert.throws(()=>checkAdapter(a),/knowledge/);
  delete a.capabilities.knowledge;
  const q=new AgentQueue(w.group,w.one,a);
  await w.task('unavailable',{body:marker});
  await w.task('unrelated');
  const blocked=await q.poll();
  assert.equal(blocked.phase,'failed');
  assert.match(blocked.error,/重新查阅/);
  assert.equal((await q.poll()).phase,'delivered');
});

test('a former contributor can leave and a replacement cannot withdraw their old note',async t=>{
  const w=await workspace(t);
  const ref=await share(w);
  await w.group.call(w.two,'leaveGroup');
  const current=await w.state();
  assert.match(current.knowledge[0].owner,/^r2@/);
  const newcomer=await w.group.call('','claim',{invite:w.invite,role:'r2',rulesVersion:current.rulesVersion,acceptedRules:true});
  await assert.rejects(w.group.call(newcomer.token,'kbWithdraw',{id:ref.id}),/所有者/);
  assert.equal((await w.state()).knowledge.length,1);
});
