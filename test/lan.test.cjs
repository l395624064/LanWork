'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {join}=require('node:path');
const {openMember, AgentQueue, listen, openGroup}=require('..');
const {temp,workspace}=require('./support.cjs');

test('protocol v1 over HTTP, member claim, FIFO intake, response, restart and no cross-workspace reuse',async t=>{
  const w=await workspace(t),api=await listen(w.group);
  const local=join(w.dir,'member'), repo=w.group.repo;
  let member;
  try {
    const info=await (await fetch(api.url+'/api/workbench')).json();
    assert.deepEqual(info,{protocol:1,transport:'lan',repo});
    member=openMember(local,{url:api.url,repo});
    await assert.rejects(member.call('','cards',{invite:'unknown'}));
    const cards=await member.call('','cards',{invite:w.invite});
    const {token}=await member.call('','claim',{invite:w.invite,role:'r3',acceptedRules:true,rulesVersion:cards.rulesVersion});
    const ids=[await w.task('one',{role:'r3'}),await w.task('two',{role:'r3'})];
    const seen=[];
    const adapter={id:'echo',capabilities:{background:true,attachments:false},run:task=>{seen.push(task.title);return task.title}};
    const queue=new AgentQueue(member,token,adapter);
    assert.equal((await queue.poll()).id,ids[0]);
    member.close();member=null;
    assert.throws(()=>openMember(local,{url:api.url,repo:'lan/wrong'}));
    member=openMember(local,{url:api.url,repo});
    const restored=new AgentQueue(member,token,adapter);
    await restored.recover();
    assert.equal((await restored.poll()).id,ids[1]);
    assert.equal(await restored.poll(),null);
    assert.deepEqual(seen,['one','two']);
    assert.ok((await w.state()).tasks.every(t=>t.review==='pending'));
    assert.ok(!(await member.call(token,'state')).groupSettings.invite);
    await assert.rejects(member.call(w.group.admin,'state'),/local only/);
    await assert.rejects(member.call(token,'init'),/local only/);
  } finally { member?.close(); await api.close(); }
});

test('host rejects missing authority, mismatched group, unsupported versions and cross-origin requests',async t=>{
  const w=await workspace(t);
  await assert.rejects(listen(w.group,{host:'0.0.0.0'}));
  assert.throws(()=>openMember(w.dir,{url:'https://localhost:8000',repo:w.group.repo}));
  const api=await listen(w.group);
  try {
    const post=(body,headers={})=>fetch(api.url+'/api/github',{method:'POST',headers:{'Content-Type':'application/json',...headers},body});
    const valid=JSON.stringify({op:'state',repo:w.group.repo});
    assert.equal((await post(valid,{'Authorization':'Bearer '+w.one})).status,200);
    assert.ok([401,403].includes((await post(valid)).status));
    assert.equal((await post(valid,{'X-LanWork-Protocol':'2'})).status,409);
    assert.equal((await post('{}')).status,403);
    assert.equal((await post('oops')).status,400);
    assert.equal((await post(valid,{Origin:'http://example.invalid'})).status,403);
    assert.equal((await post(valid,{'Content-Type':'text/plain'})).status,415);
  } finally { await api.close(); }
});

test('knowledge approval, scope, invalid paths and withdrawal',async t=>{
  const w=await workspace(t);
  const call=w.group.call;
  const entry={library:'notes',id:'doc1',title:'A',source:'notes/a.md',location:'line 1',scope:'group',body:'content'};
  await assert.rejects(call(w.one,'kbShare',{entry:{...entry,source:'../other.md'}}));
  await call(w.one,'kbShare',{entry});
  const item=(await w.state()).knowledge[0];
  assert.equal((await call(w.two,'state')).knowledge.length,0);
  const vote={id:item.id,decision:'approved'};
  await assert.rejects(call(w.two,'kbReview',vote));
  await call(w.group.admin,'kbReview',vote);
  assert.equal((await call(w.two,'state')).knowledge[0].entry.body,'content');
  await call(w.one,'kbWithdraw',{id:item.id});
  assert.equal((await call(w.two,'state')).knowledge.length,0);
});

test('game and discussion groups can be opened without work-only options',async t=>{
  for (const kind of ['discussion','game']) {
    const g=openGroup(temp(t));
    try {assert.equal((await g.init({kind})).kind,kind)} finally {g.close()}
  }
});
