'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),crypto=require('node:crypto');
const dir=path.resolve(process.argv[2],'bridge');
const {LanStore}=require(path.join(dir,'lan.cjs')), {bridgeService}=require(path.join(dir,'group.cjs'));
const real=Date.now;
async function exercise(novice){
 let clock=real();
 Date.now=()=>clock;
 const store=new LanStore(path.resolve(process.argv[3],novice?'novice':'normal'));
 const repo='lan/'+crypto.randomBytes(8).toString('hex'),admin=store.adminKey;
 const execute=bridgeService({repo,store,adminKey:admin,privateKey:store.privateKey});
 const op=(token,op,fields={})=>execute({op,repo,...fields},token);
 try{
 const initial=await op(admin,'init',{name:'协作',kind:'work',standardTasks:true,novice,info:['甲'],rules:['乙']});
 assert.equal(initial.roles.length,novice?5:3);
 assert.equal(initial.groupSettings.serial,'member');
 const post={title:'分发',body:'测试',workflow:'standard',assignees:[],everyone:true,operationId:crypto.randomUUID()};
 await assert.rejects(op(admin,'task',post),/群友/);
 const join=async role=>(await op('','claim',{role,invite:initial.groupSettings.invite,acceptedRules:true,rulesVersion:initial.rulesVersion})).token;
 const a=await join('r1'),b=await join('r2');
 const batch=await op(a,'task',post);
 assert.equal(batch.createdTaskIds.length,2);
 assert.deepEqual(batch.tasks.map(t=>t.assignees[0]).sort(),['creator','r2']);
 assert(batch.tasks.every(t=>t.batchId===post.operationId));
 const retry=await op(a,'task',post);assert.deepEqual(retry.createdTaskIds,batch.createdTaskIds);
 const id=batch.tasks.find(t=>t.assignees[0]==='r2').id;
 await assert.rejects(op(b,'close',{id}),/派发者/);
 await assert.rejects(op(admin,'close',{id}),/派发者/);
 const own=batch.tasks[0].id;
 const claim=async(token,id)=>op(token,'sessionClaim',{id,queue:true,sessionProof:'f'.repeat(64)});
 await op(b,'accept',{id,accept:true});await claim(b,id);await claim(admin,own);
 await assert.rejects(op(b,'sessionRelease',{id,park:true,sessionProof:'1'.repeat(64)}));
 const parked=(await op(b,'sessionRelease',{id,park:true,sessionProof:'f'.repeat(64)})).tasks.find(t=>t.id===id);
 assert.equal(parked.status,'open');assert.deepEqual(parked.accepted,['r2']);assert.deepEqual(parked.started,[]);
 await op(b,'start',{id});await assert.rejects(claim(b,id));
 const active=await op(b,'sessionClaim',{id,queue:true,handover:true,sessionProof:'f'.repeat(64)});
 assert.deepEqual(active.tasks.find(t=>t.id===id).started,['r2']);
 const closed=await op(a,'close',{id:own});
 assert.equal(closed.tasks.find(t=>t.id===own).status,'closed');
 await assert.rejects(op(a,'task',{...post,everyone:false,recipients:['creator','r1'],operationId:crypto.randomUUID()}));
 clock+=270000;await execute.sweep();assert.equal((await op(admin,'state')).roles.filter(r=>r.claimed).length,2);
 await op(a,'state');clock+=2000;await execute.sweep();
 const state=await op(admin,'state');
 assert(state.roles.find(r=>r.id==='r1').claimed);assert.equal(state.roles.find(r=>r.id==='r2').claimed,!novice);
 if(novice){
  assert(state.tasks.find(t=>t.id===id).reassign);
  await assert.rejects(op(b,'state'));await op(admin,'state',{noviceComplete:true});
  clock+=400000;await execute.sweep();await op(a,'state')
 }
 }finally{Date.now=real;execute.stop();store.db.close()}
}
(async()=>{await exercise(true);await exercise(false);console.log('PASS batch, replay, role permissions, park/handover, novice offline threshold and recovery')})().catch(e=>{console.error(e);process.exitCode=1})
