'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {join}=require('node:path');
const {AgentQueue,listen,openMember}=require('..');
const {workspace}=require('./support.cjs');

for (const scope of ['group','member']) {
  test('serial='+scope+' · an occupied slot never strands an unstarted job',async t=>{
    const w=await workspace(t);
    await w.group.call(w.group.admin,'groupSettings',{serial:scope});
    const aId=await w.task('A');
    const bId=await w.task('B',{role:'r2'});
    const api=await listen(w.group);
    const peer=openMember(join(w.dir,'peer'),{repo:w.group.repo,url:api.url});
    const started=Promise.withResolvers(), finish=Promise.withResolvers();
    let calls=0;
    const capabilities={background:true,attachments:false};
    const a=new AgentQueue(w.group,w.one,{id:'one',capabilities,async run(){
      started.resolve();
      return finish.promise;
    }});
    const b=new AgentQueue(peer,w.two,{id:'two',capabilities,async run(){
      calls++;
      return 'done';
    }});
    const running=a.poll();
    try {
      await Promise.race([started.promise,running.then(()=>{throw Error('A never started')})]);
      const first=await b.poll();
      const job=b.status().jobs[0];
      if (scope==='group') {
        assert.equal(job.phase,'waiting');
        assert.equal(calls,0);
        assert.equal(job.error,null);
        assert.equal((await w.state()).tasks.find(t=>t.id===bId).status,'open');
      } else {
        assert.equal(first.phase,'delivered');
        assert.equal(calls,1);
      }
      finish.resolve('first');
      const done=await running;
      assert.equal(done.id,aId);
      assert.equal(done.phase,'delivered');
      if (scope==='group') {
        const later=await b.poll();
        assert.equal(later.id,bId);
        assert.equal(later.phase,'delivered');
        assert.equal(later.operation,job.operation);
      }
      assert.equal(await b.poll(),null);
      assert.equal(calls,1);
    } finally {
      finish.resolve('first');
      await running;
      await b.disconnect();
      await a.disconnect();
      peer.close();
      await api.close();
    }
  });
}

test('non-occupancy 409 and adapter exceptions remain explicit failures',async t=>{
  const w=await workspace(t);
  await w.task('first');
  const real=w.group.call;
  const forged=Object.assign(Error('当前串行范围内已有任务由另一位执行者处理'),{status:409});
  const adapter={id:'other',capabilities:{background:true,attachments:false},async run(){throw forged}};
  const queue=new AgentQueue(w.group,w.one,adapter);
  assert.equal((await queue.poll()).phase,'failed');
  assert.equal(await queue.poll(),null);
  const peer={...w.group,call(token,op,input){
    if(op==='sessionClaim') throw Object.assign(Error('Session retired'),{status:409});
    return real(token,op,input);
  }};
  await w.task('second',{role:'r2'});
  const other=new AgentQueue(peer,w.two,adapter);
  assert.equal((await other.poll()).phase,'failed');
  assert.equal(await other.poll(),null);
});
