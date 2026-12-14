'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {AgentQueue,checkAdapter} = require('..');
const {workspace} = require('./support.cjs');
const adapter=run=>({id:'test',capabilities:{background:true,attachments:false},run});

test('FIFO, capacity, duplicate reservation, pause and foreground mode', async t=>{
  const w=await workspace(t);
  const ids=[await w.task('first'),await w.task('second')];
  const order=[];
  const a=adapter(task=>{order.push(task.id);return 'ok'});
  a.capabilities.background=false;
  assert.throws(()=>checkAdapter({id:'bad',run(){}}));
  const q=new AgentQueue(w.group,w.one,a);
  assert.equal(q.status().capacity,2);
  assert.throws(()=>q.setCapacity(11));
  assert.throws(()=>q.setCapacity(0));
  assert.equal(q.enqueue(ids[0]),q.enqueue(ids[0]));
  q.enqueue(ids[1]);
  assert.throws(()=>q.enqueue('full'),/full/);
  assert.equal(await q.tick(),null);
  q.pause();
  assert.equal(await q.tick({foreground:true}),null);
  await w.reopen();
  const next=new AgentQueue(w.group,w.one,a);
  assert.equal(next.status().paused,true);
  next.pause(false);
  const tick=()=>next.tick({foreground:true});
  const first=await Promise.all([tick(),tick()]);
  assert.equal(first[0].phase,'delivered');
  assert.equal(first[1],null);
  await tick();
  assert.deepEqual(order,ids);
  assert.equal(await tick(),null);
});

test('bad adapter output and a timeout release the original claim; later jobs continue', async t=>{
  const w=await workspace(t);
  let aborted=false;
  const q=new AgentQueue(w.group,w.one,adapter((task,{signal})=>{
    if (task.title==='bad') return '';
    if (task.title==='slow') return new Promise(resolve=>signal.addEventListener('abort',()=>{aborted=true;resolve('too late')}));
    return 'ok';
  }),{capacity:3,timeout:30});
  for (const title of ['bad','slow','ok']) q.enqueue(await w.task(title));
  assert.equal((await q.tick()).phase,'failed');
  assert.equal((await q.tick()).phase,'failed');
  assert.ok(aborted);
  assert.equal((await q.tick()).phase,'delivered');
  assert.deepEqual((await w.state()).tasks.map(t=>t.status),['open','open','done']);
});

for (const committed of [false,true]) test('recover lost receipt · committed='+committed,async t=>{
  const w=await workspace(t);
  let runs=0;
  const a=adapter(()=>{runs++;return 'exactly once'});
  const q=new AgentQueue(w.group,w.one,a);
  const id=await w.task('recover');
  const op=q.enqueue(id);
  const send=q.call;
  q.call=async (action,data)=>{
    if (action!=='complete') return send(action,data);
    if (committed) await send(action,data);
    throw Error('connection lost');
  };
  assert.equal((await q.tick()).phase,'delivery_error');
  await w.reopen();
  const restored=new AgentQueue(w.group,w.one,a);
  assert.equal(restored.retry(id),op);
  assert.equal((await restored.tick()).phase,'delivered');
  const tasks=(await w.state()).tasks;
  assert.equal(tasks.length,1);
  assert.equal(tasks[0].deliveryVersion,1);
  assert.equal(runs,1);
});

test('interrupted adapter requires explicit retry and does not hold up the next job',async t=>{
  const w=await workspace(t);
  const a=adapter(()=>'ok');
  const q=new AgentQueue(w.group,w.one,a);
  const id=await w.task('interrupted');
  q.enqueue(id);
  await w.group.call(w.one,'sessionClaim',{id,sessionProof:q.proof,queue:true});
  w.group.db.prepare("UPDATE jobs SET phase='working' WHERE id=?").run(id);
  await w.reopen();
  const next=new AgentQueue(w.group,w.one,a);
  await next.recover();
  assert.equal(next.status().jobs[0].phase,'interrupted');
  assert.equal(await next.tick(),null);
  next.enqueue(await w.task('other'));
  assert.equal((await next.tick()).phase,'delivered');
  next.retry(id);
  assert.equal((await next.tick()).phase,'delivered');
});

test('capability opt-in and role isolation for attachments',async t=>{
  const w=await workspace(t);
  const data=Buffer.from('approved input').toString('base64');
  const id=await w.task('files',{files:[{name:'note.txt',data}]});
  let count=0;
  const a=adapter((input,context)=>{
    count++;
    assert.deepEqual(Object.keys(context).sort(),['operationId','signal']);
    assert.ok(!JSON.stringify(input).includes(w.one));
    assert.equal(input.files[0].data,data);
    return {text:'done',files:[{name:'output.txt',data}]};
  });
  const wrong=new AgentQueue(w.group,w.two,a);
  wrong.enqueue(id);
  assert.equal((await wrong.tick()).phase,'failed');
  const q=new AgentQueue(w.group,w.one,a);
  q.enqueue(id);
  assert.match((await q.tick()).error,/attachments/);
  assert.equal(count,0);
  a.capabilities.attachments=true;
  q.retry(id);
  const result=await q.tick();
  assert.equal(result.phase,'delivered',result.error);
  assert.equal(count,1);
  assert.equal((await w.state()).tasks[0].outputFiles.r1[0].name,'output.txt');
});
