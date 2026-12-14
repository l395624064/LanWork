'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),crypto=require('node:crypto'),fs=require('node:fs');
const dir=path.resolve(process.argv[2],'bridge');
const {LanStore}=require(path.join(dir,'lan.cjs'));
const {bridgeService}=require(path.join(dir,'group.cjs'));
const {reportTemplate,saveFiles,outputPolicy}=require(path.join(dir,'collab.cjs'));
const png={name:'成稿.png',data:'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/a34AAAAASUVORK5CYII='};
const file={name:'说明.txt',data:Buffer.from('交付测试').toString('base64')};
(async()=>{
 const store=new LanStore(path.join(process.argv[3],'attachments'));
 try{
  const repo='lan/'+crypto.randomBytes(8).toString('hex'),admin=store.adminKey;
  const service=bridgeService({repo,adminKey:admin,privateKey:store.privateKey,store});
  const send=(token,op,fields={})=>service({repo,op,...fields},token);
  const initial=await send(admin,'init',{name:'文件交付',kind:'work',info:['一'],rules:['二'],standardTasks:true,reviewMode:'auto'});
  const {token}=await send('','claim',{role:'r1',invite:initial.groupSettings.invite,acceptedRules:true,rulesVersion:initial.rulesVersion});
  for(const files of [[png,file],[png]]){
   const id=(await send(admin,'task',{title:'图像',body:'附图',deliveryRequirement:'image',workflow:'standard',assignees:['r1']})).tasks.at(-1).id;
   const sessionProof=crypto.randomBytes(32).toString('hex');
   await send(token,'sessionClaim',{id,sessionProof});
   const report=reportTemplate(id).replaceAll('\n\n## ','\n完成\n\n## ').replace(id+'\n完成',id)+'完成';
   const submit=files=>send(token,'complete',{id,sessionProof,report,files});
   await assert.rejects(submit([]),/待补交/);
   await assert.rejects(submit([{...file,name:'伪装.png'}]),/待补交/);
   const state=(await send(admin,'state')).tasks.find(t=>t.id===id);
   assert(state.needFiles&&state.status==='running'&&!state.review);
   await assert.rejects(submit([png,png]),/重名/);
   const done=(await submit(files)).tasks.find(t=>t.id===id);
   assert(!done.needFiles&&done.review==='accepted'&&done.outputFiles.r1.length===1);
   const f=await send(admin,'downloadFile',{id,allOutputs:true});
   if(files.length===1)assert.equal(f.data,png.data);
   else{assert.equal(f.count,2);fs.writeFileSync(path.join(process.argv[3],'delivered.zip'),Buffer.from(f.data,'base64'))}
  }
  assert.throws(()=>saveFiles({},[png],false,{...outputPolicy(),image:false}),/图片/);
  assert.throws(()=>saveFiles({},[png,{name:'大.txt',data:Buffer.alloc(768*1024).toString('base64')}],false,outputPolicy()),/768/);
  console.log('PASS single/multi, image requirement, limits, revision, permissions');
 }finally{store.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

