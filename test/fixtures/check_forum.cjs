"use strict";
const assert=require("node:assert/strict"),path=require("node:path"),crypto=require("node:crypto");
const dir=path.resolve(process.argv[2],"bridge");
const {LanStore}=require(path.join(dir,"lan.cjs"));
const {bridgeService}=require(path.join(dir,"group.cjs"));
const proof=()=>crypto.randomBytes(32).toString("hex");
async function scenario(topicRules,fn){
 const store=new LanStore(path.join(process.argv[3],crypto.randomUUID()));
 const repo="lan/"+crypto.randomBytes(8).toString('hex');
 const admin=store.adminKey,service=bridgeService({repo,adminKey:admin,privateKey:store.privateKey,store});
 const send=(token,op,fields={})=>service({repo,op,...fields},token);
 try{
  const setup=topicRules=>send(admin,'init',{name:'本地测试',kind:'discussion',info:['补充'],rules:['规则'],standardTasks:true,topicRules});
  await assert.rejects(setup({...topicRules,topic:' '}));
  const initial=await setup(topicRules);
  assert.equal(initial.forum.topic,topicRules.topic);
  assert(initial.info[0].includes(topicRules.topic)&&!initial.tasks.length);
  const claim=async role=>(await send("","claim",{role,invite:initial.groupSettings.invite,acceptedRules:true,rulesVersion:initial.rulesVersion})).token;
  const users=[admin,await claim('r1'),await claim('r2')],keys=users.map(proof);
  const op=(who,action,fields={})=>send(users[who],'forum',{action,operationId:crypto.randomUUID(),sessionProof:keys[who],...fields});
  const read=async i=>(await send(users[i],"state")).forum;
  await assert.rejects(op(1,'draft',{title:'未签到'}));
  for(let i=0;i<3;i++)await send(users[i],"checkin",{id:initial.checkin.id,sessionProof:keys[i],tool:"codex"});
  const publish=async(i,title)=>{
   const r=await op(i,'draft',{title});
   const id=r.forum.draft.id;
   await assert.rejects(op(i,'draftResult',{id,pass:true,reason:"非法",sessionProof:proof()}));
   const v=await op(i,'draftResult',{id,pass:true,reason:"有关",title:title+"（优化）"});
   return v.forum.items.at(-1).id;
  };
  await fn({op,read,publish,store,service,send,users,claim});
 }finally{service.stop();store.close()}
}
(async()=>{
 const config={topic:'确定研发周期',minutes:15,limit:6,points:true,scores:[50,10,10,20,40]};
 await scenario(config,async({op,read,publish,users,send})=>{
  assert.equal((await read(0)).signed,true);
  await assert.rejects(send(users[0],"task",{title:"重开",body:"x",assignees:["r1"]}));
  let id=(await op(1,"draft",{title:"私密失败草稿"})).forum.draft.id;
  assert(!(await read(0)).draft);
  await op(1,"draftResult",{id,pass:false,reason:"私密失败原因"});
  assert(!(JSON.stringify(await read(0)).includes("私密失败")));
  assert.equal((await read(1)).mine.failed,1);
  id=await publish(1,'第一题');
  const more=[await publish(1,'第二题'),await publish(1,'第三题')];
  await assert.rejects(op(1,'draft',{title:'第4题'}));
  await assert.rejects(op(1,'handle',{id}));
  await op(0,'handle',{id});
  await assert.rejects(op(0,'handle',{id:more[0]}));
  await op(2,'pick',{id});
  await op(0,'say',{id,text:"发言"});
  const v=await op(2,'agentAnswer',{id,text:'建议',message:'说明',follow:{title:'核对时间',desc:'排期',relation:'验证周期'}});
  assert.equal(v.forum.items.at(-1).parent,id);
  const proposal=v.forum.items[0].proposals[0].id;
  await assert.rejects(op(0,'review',{id,proposal,pass:true}));
  await op(1,'agentReview',{id,proposal,pass:true,reason:'有效'});
  await assert.rejects(op(0,'say',{id,text:'锁定'}));
  assert.equal((await read(0)).held,id);
  await assert.rejects(op(0,'handle',{id:more[0]}));await op(0,'wrap');
  for(const q of more){
   await op(2,'handle',{id:q});
   const res=await op(2,'solve',{id:q,text:'提案'});
   const p=res.forum.items.find(x=>x.id===q).proposals[0].id;
   await op(1,'review',{id:q,proposal:p,pass:false,reason:'修改'});
   const revised=await op(2,'solve',{id:q,text:'新提案'});
   await op(1,'review',{id:q,proposal:revised.forum.items.find(x=>x.id===q).proposals[1].id,pass:true});
  }
  for(let i=4;i<=6;i++)await publish(1,'第'+i+'题');
  assert.equal((await read(1)).mine.created,6);
  await assert.rejects(op(1,'draft',{title:'超额'}));
  let vote=(await op(2,'declare',{text:'结论'})).forum.vote.id;
  await assert.rejects(op(2,'vote',{id:vote,pass:true,reason:'自审'}));
  await op(0,'vote',{id:vote,pass:false,reason:'缺少依据'});
  assert(!(await read(0)).vote);
  vote=(await op(2,'declare',{text:'新结论'})).forum.vote.id;
  await op(0,'vote',{id:vote,pass:true,reason:'同意'});
  assert(!(await read(0)).end);
  await assert.rejects(op(0,'vote',{id:vote,pass:true,reason:'重复'}));
  const result=(await op(1,'vote',{id:vote,pass:true,reason:'通过'})).forum.end;
  assert.equal(result.rows[0].total,90);
  assert.equal(result.rows.find(r=>r.id==='r1').failed,1);
  assert.equal((await read(0)).failures.length,0);
  await assert.rejects(op(2,'declare',{text:'不可继续'}));
 });
 await scenario({...config,points:false,limit:null},async({op,read,publish,store,service})=>{
  const id=await publish(0,'尚未审核');
  await op(1,'handle',{id});await op(1,'solve',{id,text:'方案'});
  const snap=await store.snapshot();snap.state.forum.deadline=Date.now()+100;
  await store.write(snap,snap.state,{});await service.schedule();
  await new Promise(resolve=>setTimeout(resolve,270));
  const f=(await store.snapshot()).state.forum;
  assert(f.end&&!f.end.winner&&f.end.at===f.deadline);
  assert.equal(f.items[0].proposals[0].state,'archived');
  assert(!('total' in f.end.rows[0]));
  await assert.rejects(op(1,'say',{id,text:'迟到'}));
 });
 await scenario({...config,minutes:null,limit:null},async({op,read,publish,send,users,claim})=>{
  assert.equal((await read(1)).deadline,null);
  for(let i=0;i<15;i++){
   const id=await publish(0,'方案'+i);
   await op(1,'handle',{id});
   const res=await op(1,'solve',{id,text:'提交'});
   await op(0,'review',{id,pass:true,proposal:res.forum.items.at(-1).proposals[0].id});
  }
  await op(2,'declare',{text:'结论'});
  await send(users[2],'leaveGroup');assert(!(await read(0)).vote);
  const id=(await op(0,'declare',{text:'结论'})).forum.vote.id;
  const end=(await op(1,'vote',{id,pass:true,reason:'通过'})).forum.end;
  assert.equal(end.rows[0].total,220);
 });
 console.log('PASS forum: checklist, privacy, quotas, multi-handler review, vote, deadline, unlimited and tiers');
})().catch(e=>{console.error(e);process.exitCode=1});


