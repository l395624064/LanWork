"use strict";
// node check_lifecycle.cjs <merged source/resources> <fresh scratch path>
const assert=require("node:assert/strict"),path=require("node:path"),crypto=require("node:crypto");
const dir=path.resolve(process.argv[2],"bridge");
const {LanStore}=require(path.join(dir,"lan.cjs"));
const {bridgeService}=require(path.join(dir,"group.cjs"));
const {reportTemplate}=require(path.join(dir,"collab.cjs"));
const proof=()=>crypto.randomBytes(32).toString("hex");
async function group(kind,scenario){
 const store=new LanStore(path.join(process.argv[3],kind));
 try{
  const repo="lan/"+crypto.randomBytes(8).toString('hex');
  const admin=store.adminKey,service=bridgeService({repo,adminKey:admin,privateKey:store.privateKey,store});
  const send=(token,op,fields={})=>service({repo,op,...fields},token);
  const host=(op,fields)=>send(admin,op,fields);
  const initial=await host("init",{name:"本地测试",kind,info:["一"],rules:["二"],standardTasks:true,...kind==="work"?{reviewMode:"manual"}:{}});
  const claim=async role=>(await send("","claim",{role,invite:initial.groupSettings.invite,acceptedRules:true,rulesVersion:initial.rulesVersion})).token;
  const [a,b,c]=[await claim("r1"),await claim("r2"),await claim("r3")];
  await scenario({a,b,c,admin,send,host,claim,store});
  console.log("PASS lifecycle",kind);
 }finally{store.close()}
}
(async()=>{
 await group("work",async({a,b,c,admin,send,host,claim})=>{
  const create=async (actor,assignee)=>(await send(actor,"task",{title:"测试",body:"测试退出",workflow:"standard",assignees:[assignee]})).tasks.at(-1).id;
  await send(a,"message",{to:"public",text:"历史留言"});
  await send(a,"message",{to:"r2",text:"仅旧身份"});
  await send(b,"message",{to:"r1",text:"回复"});
  const id=await create(a,"r2"),sessionProof=proof();
  await send(b,"sessionClaim",{id,sessionProof});
  await host("groupSettings",{paused:true});
  assert.deepEqual((await send(b,"sessionRetire",{sessionProof})).returned,[id]);
  await host("groupSettings",{paused:false});
  await assert.rejects(send(b,"complete",{id,sessionProof,report:"迟到"}),/已解绑/);
  await assert.rejects(send(b,"sessionClaim",{id,sessionProof}),/已解绑/);
  const report=reportTemplate(id).replaceAll("\n\n## ","\n完成\n\n## ").replace(id+"\n完成",id)+"完成";
  await send(b,"complete",{id,report});
  const busy=await create(admin,"r1");
  await send(a,"sessionClaim",{id:busy,sessionProof:proof()});
  await send(a,"leaveGroup");
  const state=await host("state"),t=state.tasks.find(t=>t.id===id),other=state.tasks.find(t=>t.id===busy);
  assert.equal(t.from,"creator");assert(t.cardPeople[t.originalFrom].name.includes("已退出"));
  assert.equal(t.reports.r2,report.trim());assert(other.reassign&&!other.assignees.length&&!other.sessionOwners.r1);
  await host("verifyTask",{id,approved:true,version:1,comment:"通过"});
  const again=await claim("r1");
  const fresh=await send(again,"state"),peer=await send(b,"state");
  assert.equal(fresh.private.length,0);
  assert(fresh.public[0].from.includes("已退出"));
  assert.equal(peer.private[0].text,"仅旧身份");
  assert(peer.private[0].from.includes("已退出")&&peer.private[1].to.includes("已退出"));
  assert.deepEqual(await send(a,"leaveGroup"),{left:true});
  await assert.rejects(send(a,"state"),/已被收回/);
  await assert.rejects(send(again,"reassignTask",{id:busy,role:"r1"}),/发布者/);
  await assert.rejects(send(again,"accept",{id:busy,accept:true}),/指定/);
  const next=await host("reassignTask",{id:busy,role:"r2"});
  assert.deepEqual(next.tasks.find(t=>t.id===busy).assignees,["r2"]);
  const redo=await create(admin,"r2"),newKey=proof();
  await send(b,"sessionClaim",{id:redo,sessionProof:newKey});
  await send(b,"complete",{id:redo,sessionProof:newKey,report:report.replace(id,redo)});
  await send(b,"leaveGroup");
  const needsChange=await host("verifyTask",{id:redo,version:1,approved:false,comment:"补充"});
  const revision=needsChange.tasks.find(t=>t.id===redo);
  assert(revision.reassign&&revision.status==="open"&&Object.values(revision.reports).length===1);
  await host("reassignTask",{id:redo,role:"r1"});
  await host("memberAccess",{role:"r3",disabled:true});
  await host("groupSettings",{paused:true});
  assert.deepEqual(await send(c,"leaveGroup"),{left:true});
  assert.equal((await host("state")).roles[2].claimed,false);
 });
 await group("discussion",async({a,b,c,host,send,claim})=>{
  const id=(await host("state")).tasks[0].id;
  await send(a,"discuss",{id,text:"发言"});
  await send(b,"sessionClaim",{id,sessionProof:proof()});
  await send(a,"leaveGroup");
  const t=(await host("state")).tasks[0];
  assert(!t.assignees.includes("r1")&&t.sessionOwners.r2&&t.started.includes("r2"));
  assert.notEqual(t.posts[0].from,"r1");
  await claim("r1");assert((await host("state")).tasks[0].assignees.includes("r1"));
 });
 await group("game",async({a,b,c,admin,send,host})=>{
  const move=async(token,action,props={})=>{
   const {round,revision}=(await host("state")).board;
   return send(token,"game",{action,round,revision,operationId:crypto.randomUUID(),...props});
  };
  await move(admin,"prepare");await move(a,"seat",{color:"black"});await move(b,"seat",{color:"white"});
  await move(admin,"start");await move(c,"watch");await send(c,"leaveGroup");
  assert.equal((await host("state")).board.phase,"playing");
  await send(a,"leaveGroup");
  const {board}=await host("state");
  assert.equal(board.phase,"finished");assert.equal(board.black,null);
 });
})().catch(e=>{console.error(e);process.exitCode=1});

