'use strict';
const crypto=require('node:crypto');
const reportSections=['任务编号','执行结论','完成事项','逐条验收结果','成果文件清单','未完成项及原因'];
function reportTemplate(id){
  return '# 执行报告\n\n'+reportSections.map((heading,i)=>'## '+heading+'\n'+(i===0?id:'')).join('\n\n')+'\n';
}
function validateReport(report,id){
  const sections=new Map();
  for(const part of report.replace(/\r\n/g,'\n').split(/^## /m).slice(1)){
    const i=part.indexOf('\n');
    if(i<0)continue;
    const heading=part.slice(0,i).trimEnd();
    if(!reportSections.includes(heading))continue;
    if(sections.has(heading))fail(400,'报告含重复栏目：'+heading);
    sections.set(heading,part.slice(i+1).trim());
  }
  for(const heading of reportSections){
    if(!sections.get(heading))fail(400,'报告缺少内容：'+heading);
  }
  if(sections.get('任务编号')!==id)fail(400,'报告任务编号不符');
}
const {BridgeError,ROOT}=require('./store.cjs');
const topics=require('./discussion.cjs');
require('../assets/animals/catalog.js');
const animals=new Set(Object.values(globalThis.LanWorkAnimals).flatMap(group=>Object.keys(group)));
const settingsOps=new Set(['groupSettings','rotateInvite','memberAccess','dissolveGroup','addRole','reclaimRole']);
const flowOps=new Set(['materials','reviewTask','planTask','progressTask','roleProfile','resumeTask','verifyTask']);
function templates(state){
  const settings=state.groupSettings||{};
  return settings.taskTemplates||(settings.taskTypes||['通用任务']).map((name,i)=>({
    id:name==='通用任务'?'general':'legacy_'+(i+1),name,kv:{},aliases:[],disabled:false
  }));
}
function setTemplates(state,input){
  if(!Array.isArray(input)||!input.length||input.length>40)fail(400,'请保留 1 至 40 类任务');
  const old=templates(state),ids=new Set(),names=new Set();
  const next=input.map(t=>{
    const id=field(t?.id,64,'枚举标识'),name=field(t.name,80,'任务类型');
    if(!/^[a-z][a-z0-9_-]*$/.test(id)||ids.has(id))fail(400,'枚举标识重复或格式不正确');
    ids.add(id);
    const previous=old.find(item=>item.id===id);
    const aliases=previous?[...new Set([...(previous.aliases||[]),previous.name])].filter(n=>n!==name):[];
    for(const n of [name,...aliases]){
      if(n in Object.prototype||names.has(n)||old.some(v=>v.id!==id&&(v.name===n||v.aliases?.includes(n))))fail(400,'类型名称或历史名称已被使用');
      names.add(n);
    }
    const kv=t.kv===undefined?{}:t.kv;
    if(!kv||typeof kv!=='object'||Array.isArray(kv)||Object.keys(kv).length>40)fail(400,'附加键值需要是对象，最多 40 项');
    const pairs=Object.entries(kv).map(([key,value])=>{
      if(field(key,80,'附加键')!==key||typeof value!=='string'||value.length>1200)fail(400,'附加键值格式不正确');
      return [key,value];
    });
    if(t.disabled!==undefined&&typeof t.disabled!=='boolean')fail(400,'停用状态无效');
    return {id,name,kv:Object.fromEntries(pairs),aliases,disabled:!!t.disabled};
  });
  if(!next.some(t=>!t.disabled))fail(409,'至少保留一种可用任务类型');
  for(const item of old){
    if(!ids.has(item.id)&&state.tasks.some(t=>t.typeTemplate?t.typeTemplate.id===item.id:t.type===item.name))fail(409,'已有任务使用此类型，请改为停用');
  }
  state.groupSettings.taskTemplates=next;
  delete state.groupSettings.taskTypes;
}
const jobs=['程序员','策划','美术','制作人'];
function fail(status,message){throw new BridgeError(status,message)}
function field(value,max,label,blank=false){
  if(typeof value!=='string'||value.length>max||(!blank&&!value.trim()))fail(400,label+'缺失或超长');
  return value.trim();
}
function invitation(state,key){
  const s=state.groupSettings;
  if(!s?.inviteNonce)return s?.invite||'';
  return crypto.createHmac('sha256',key).update(JSON.stringify(['invite',state.repo,s.inviteNonce])).digest('hex').slice(0,24);
}
function settingsView(state,admin=false,key){
  const s=state.groupSettings||{};
  const taskTemplates=templates(state);
  return {hostCard:s.hostCard,announcement:s.announcement||'',paused:!!s.paused,dissolved:!!s.dissolved,
    ...(s.guard6?{guard6:s.guard6}:{}),
    ...(state.kind==='game'?{playersFirst:s.playersFirst!==false}:{}),
    ...(state.kind==='work'?{reviewMode:s.reviewMode??'auto'}:{}),
    showTaskPeople:s.showTaskPeople!==false,joinOpen:s.joinOpen!==false,serial:s.serial||'group',taskTemplates,taskTypes:taskTemplates.filter(t=>!t.disabled).map(t=>t.name),
    inviteRequired:!!(s.inviteNonce||s.invite),...(admin&&(s.inviteNonce||s.invite)?{invite:invitation(state,key)}:{})};
}
function checkJoin(state,input,key){
  const s=state.groupSettings;
  if(s?.dissolved)fail(410,'群组已解散');
  if(s?.paused||s?.joinOpen===false)fail(403,'当前群组暂停加入');
  if((s?.inviteNonce||s?.invite)&&invitation(state,key)!==input.invite)fail(403,'请输入群主提供的当前邀请码');
}
function checkAccess(state,user,op){
  if(state.groupSettings?.dissolved&&(!user.admin||op!=='state'))fail(410,'群组已解散');
  if(state.groupSettings?.paused&&!['state','downloadFile','confirmRules','readNotice','notices','leaveGroup','sessionRetire'].includes(op)&&!settingsOps.has(op))fail(409,'群组已暂停，请等待群主恢复');
  if(!user.admin&&!['leaveGroup','sessionRetire'].includes(op)&&state.roles.find(r=>r.id===user.me)?.disabled)fail(403,'当前角色已被停用');
}
function guardSettings(value){
  if(!value||typeof value!=='object'||Array.isArray(value))fail(400,'群限制应为对象');
  const settings={};
  for(const [key,v] of Object.entries(value)){
    if(['noFiles','noTransfer'].includes(key)&&typeof v==='boolean'){if(v)settings[key]=true}
    else if(key==='perMinute'&&Number.isSafeInteger(v)&&v>0)settings[key]=v;
    else if(key==='types'&&Array.isArray(v)&&v.length<=64&&v.every(x=>typeof x==='string'&&x.trim()&&x.length<=160&&!/[\u0000-\u001f]/.test(x)))settings[key]=[...new Set(v)];
    else fail(400,'群限制字段或格式无效');
  }
  return settings;
}
function guardAction(state,user,d){
  const settings=state.groupSettings?.guard6;
  if(!settings)return;
  const s=guardSettings(settings);
  const t=state.tasks.find(task=>task.id===d.id);
  const dispatch=d.op==='task'||d.op==='reassignTask';
  const accepting=d.op==='sessionClaim'||d.op==='start'||(d.op==='accept'&&d.accept===true);
  if(s.noTransfer&&(d.op==='reassignTask'||d.op==='task'&&d.parentId!==undefined||accepting&&t?.parentId))
    fail(403,'L3 · 群主已限制关联派单和转派');
  if(s.noFiles&&(d.op==='downloadFile'||['materials','task','complete'].includes(d.op)&&d.files?.length||
      d.op==='task'&&(d.needFiles||['image','file'].includes(d.deliveryRequirement))||
      accepting&&(t?.inputFiles?.length||t?.needFiles||['image','file'].includes(t?.deliveryRequirement))))
    fail(403,'L3 · 群主已限制附件');
  if(accepting&&s.types?.includes(t?.type))fail(403,'L3 · 群主已限制此类任务');
  if(dispatch&&s.perMinute){
    // Receipts are checked before this point. Count each new batch in the same group transaction.
    const now=Date.now(),actor=user.me||'creator';
    const log=(state.guardDispatches||[]).filter(r=>now-r.at<60000);
    if(log.filter(r=>r.actor===actor).length>=s.perMinute)fail(429,'L3 · 已达群主设置的每分钟派单上限，请稍后再试');
    state.guardDispatches=[...log,{at:now,actor}];
  }
}
function configure(state,user,d,changes){
  if(!user.admin)fail(403,'只有创建者可以管理群组');
  const s=state.groupSettings??={};
  if(d.op==='rotateInvite'){
    s.inviteNonce=crypto.randomBytes(16).toString('hex');delete s.invite;
  }
  if(d.op==='groupSettings'){
    if(d.guard6!==undefined){
      if(d.guard6Base!==undefined&&JSON.stringify(s.guard6||{})!==JSON.stringify(d.guard6Base))
        fail(409,'群限制已变化，请刷新后重新预览');
      s.guard6=guardSettings(d.guard6);
    }
    if(d.autoReclaimMinutes!==undefined){
      if(!Number.isInteger(d.autoReclaimMinutes)||d.autoReclaimMinutes<0||d.autoReclaimMinutes>43200)
        fail(400,'自动回收时间须为 0–43200 整数分钟，0 表示关闭');
      s.autoReclaimMinutes=d.autoReclaimMinutes;
    }
    if(d.hostCard!==undefined){
      const p=d.hostCard;
      if(state.publicTest||!p||!animals.has(p.animal)||!jobs.includes(p.job))fail(400,'请选择有效的主机群内名片');
      s.hostCard={...s.hostCard,name:field(p.name,40,'主机群内称呼'),animal:p.animal,job:p.job};
      for(const k of ['duty','bio'])if(p[k]!==undefined)s.hostCard[k]=field(p[k],500,'名片内容',true);
    }
    if(d.name!==undefined)state.name=field(d.name,100,'群组名称');
    if(d.announcement!==undefined)s.announcement=field(d.announcement,3000,'群公告',true);
    if(d.playersFirst!==undefined&&state.kind!=='game')fail(400,'棋手优先仅适用于游戏群');
    for(const key of ['paused','joinOpen','showTaskPeople','playersFirst'])if(d[key]!==undefined){
      if(typeof d[key]!=='boolean')fail(400,'开关值无效');
      s[key]=d[key];
    }
    if(d.reviewMode!==undefined){
      if(state.kind!=='work'||!['auto','manual'].includes(d.reviewMode))fail(400,'任务验收方式无效');
      s.reviewMode=d.reviewMode;
    }
    if(d.serial!==undefined){
      if(!['group','member'].includes(d.serial))fail(400,'串行范围无效');
      if(d.serial==='group'&&state.tasks.filter(t=>occupies(t)).length>1)fail(409,'请等待执行中的其他任务结束后再切换为全群串行');
      s.serial=d.serial;
    }
    if(d.taskTemplates!==undefined)setTemplates(state,d.taskTemplates);
    else if(d.taskTypes!==undefined){
      if(!Array.isArray(d.taskTypes)||!d.taskTypes.length||d.taskTypes.length>40)fail(400,'请保留 1 至 40 类任务');
      const names=[...new Set(d.taskTypes.map(v=>field(v,80,'任务类型')))],old=templates(state);
      setTemplates(state,[...names.map(name=>old.find(t=>t.name===name)||{id:'type_'+crypto.randomUUID(),name}),...old.filter(t=>t.disabled&&!names.includes(t.name))]);
    }
  }
  if(d.op==='memberAccess'){
    const r=state.roles.find(r=>r.id===d.role);
    if(!r?.hash||r.left||typeof d.disabled!=='boolean')fail(400,'请选择已领取的角色');
    if(d.disabled&&(state.tasks.some(t=>t.systemKind!=='notice'&&!['closed','done'].includes(t.status)&&t.assignees.includes(r.id)&&!t.done.includes(r.id))
       ||(state.board&&!state.board.result&&[state.board.black,state.board.white].includes(r.id))))fail(409,'请先结束该角色参与的活动');
    if(d.disabled&&state.board?.spectators?.[r.id]){
      delete state.board.spectators[r.id];
      changes[ROOT+'/对局/'+state.board.round+'.json']=state.board;
    }
    r.disabled=d.disabled;
    changes[ROOT+'/角色/'+r.name+'.json']=publicCard(r);
  }
  if(d.op==='addRole'){
    if(state.roles.length>=64)fail(409,'此群已达 64 个角色上限');
    const n=state.roles.length+1,r={id:'r'+n,name:'林客'+n,hash:null};state.roles.push(r);
    changes[ROOT+'/角色/'+r.name+'.json']=publicCard(r);
  }
  if(d.op==='dissolveGroup'){
    if(d.confirmName!==state.name)fail(400,'请输入完整群名确认解散');
    s.dissolved=true;s.joinOpen=false;
  }
}
function publicCard(r){
  return {id:r.id,name:r.name,claimed:!!r.hash,...(r.profile?{profile:r.profile}:{}),
    ...(r.disabled?{disabled:true}:{}),...(r.claimedAt?{claimedAt:r.claimedAt}:{}),
    ...(r.acceptedVersion?{acceptedVersion:r.acceptedVersion,acceptedAt:r.acceptedAt}:{})};
}
const outputTypes=require('./output-types.json');
const defaults={text:true,image:true,video:true,other:true,limit:false,maxKiB:256};
function outputPolicy(value=defaults){
  if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==6||
    !['text','image','video','other','limit'].every(k=>typeof value[k]==='boolean')||
    !Number.isInteger(value.maxKiB)||value.maxKiB<1||value.maxKiB>768)
    fail(400,'请核对输出权限，单文件上限为 1–768 KiB');
  return {...value};
}
function checkOutput(policy,name,bytes){
  const ext=name.includes('.')?name.split('.').pop().toLowerCase():'';
  const type=Object.keys(outputTypes).find(k=>outputTypes[k].split(' ').includes(ext))||'other';
  const labels={text:'文本',image:'图片',video:'视频',other:'其他'};
  const check=k=>{if(!policy[k])fail(403,'本群名片已关闭'+labels[k]+'附件输出，请移除该文件或在本人名片「权限」中调整')};
  check(type);
  const head=bytes.subarray(0,12).toString('hex'),tag=bytes.toString('latin1',8,12);
  if(/^(89504e470d0a1a0a|ffd8ff|474946383761|474946383961)/.test(head)||tag==='WEBP')check('image');
  if(head.startsWith('1a45dfa3')||tag==='AVI ')check('video');
  if(bytes.toString('latin1',4,8)==='ftyp')check(/^(avif|avis|heic|heix|mif1|msf1)$/.test(tag)?'image':'video');
  if(policy.limit&&bytes.length>policy.maxKiB*1024)fail(413,'超出本群名片的单文件上限 '+policy.maxKiB+' KiB');
}
function saveFiles(state,input,publicTest,policy){
  if(input===undefined)return [];
  if(!Array.isArray(input)||input.length>8)fail(400,'每批最多上传 8 个文件');
  if(publicTest&&input.length)fail(403,'公开测试仓库不接收附件');
  let size=0;const prepared=[];
  for(const item of input){
    const name=field(item?.name,120,'文件名');
    if(/[<>:"/\\|?*\x00-\x1f]/.test(name)||/^\.+$/.test(name))fail(400,'文件名无效');
    const body=item.data;
    if(typeof body!=='string'||body.length>1048576||body.length%4||!/^[A-Za-z0-9+/]*={0,2}$/.test(body))fail(400,'附件编码或大小无效');
    const bytes=Buffer.from(body,'base64');size+=bytes.length;
    if(bytes.toString('base64')!==body)fail(400,'附件编码无效');
    if(policy)checkOutput(policy,name,bytes);
    if(size>768*1024)fail(413,'每批附件上限为 768 KiB');
    const id=crypto.randomUUID(),meta={id,name,size:bytes.length,sha256:crypto.createHash('sha256').update(bytes).digest('hex')};
    prepared.push({...meta,data:body});
  }
  if(policy&&prepared.length){
    const delivery=require('./delivery.cjs');
    delivery.checkNames(prepared);
    if(prepared.length>1){
      const zip=delivery.bundle(prepared);
      prepared.splice(0,prepared.length,zip);
      size=zip.size;
    }
  }
  const files=state.files??={};
  if(Object.values(files).reduce((n,f)=>n+f.size,0)+size>3*1024*1024)fail(413,'群组附件容量已满（3 MiB）');
  for(const f of prepared)files[f.id]=f;
  return prepared.map(({data,...meta})=>meta);
}
function createTask(state,user,d,id,time){
  if(state.kind==='game')fail(409,'游戏群组不接收工作任务');
  const discussion=state.kind==='discussion';
  const standard=d.workflow==='standard';
  if(!user.me&&!(user.admin&&(discussion||standard||d.workflow==='reviewed')))fail(403,'请先领取匿名角色卡再参与');
  if(d.audience!==undefined&&(!discussion||d.audience!=='all'))fail(400,'仅讨论议题支持全员指派');
  const all=d.audience==='all',who=all?topics.members(state,standard):d.assignees;
  const open=standard&&!discussion&&Array.isArray(who)&&who.length===0;
  if(!Array.isArray(who)||(!open&&!who.length)||who.length>65||new Set(who).size!==who.length||
    who.some(w=>!(standard&&w==='creator')&&!state.roles.some(r=>r.id===w&&(discussion||r.hash)&&!r.disabled))||state.kind==='work'&&who.length>1)
    fail(400,'请选择有效角色，工作任务需指定一位已领卡的执行者');
  const types=templates(state).filter(t=>!t.disabled);
  const template=d.typeId!==undefined?types.find(t=>t.id===d.typeId):d.type===undefined?types[0]:types.find(t=>t.name===d.type);
  if(!template||(d.type!==undefined&&template.name!==d.type))fail(400,'请选取群主已发布的任务类型');
  if(state.groupSettings?.guard6?.types?.includes(template.name))fail(403,'L3 · 群主已限制此类任务');
  const typeTemplate={id:template.id,name:template.name,kv:{...template.kv}};
  const reviewed=!standard&&state.kind==='work'&&(d.workflow==='reviewed'||d.body===undefined||!d.body);
  const task={id,from:user.me||'creator',title:field(d.title,160,'任务名称'),type:template.name,typeTemplate,
    body:field(d.body??'',12000,'任务资料',reviewed),assignees:who,...(all?{audience:'all'}:{}),started:[],declined:[],done:[],reports:{},status:'open',time};
  if(d.deliveryRequirement!==undefined){
    if(!standard||discussion||!['report','file','image'].includes(d.deliveryRequirement))fail(400,'交付要求无效');
    task.deliveryRequirement=d.deliveryRequirement;
  }
  if(standard)Object.assign(task,{flow:'standard',accepted:[],openClaim:open,inputFiles:saveFiles(state,d.files,state.publicTest),...(!discussion?{reportFormat:'lanwork.report/1'}:{})});
  if(reviewed)Object.assign(task,{workflow:'reviewed',reportFormat:'lanwork.report/1',phase:task.body?'review':'draft',revision:task.body?1:0,
    history:[],progress:0,plan:[],inputFiles:[]});
  if(d.parentId!==undefined){
    const parent=state.tasks.find(t=>t.id===d.parentId),actor=user.me||'creator';
    if(!standard||discussion||parent?.flow!=='standard'||parent.status!=='running'||parent.waitingFor||
       !parent.started.includes(actor)||parent.done.includes(actor)||parent.sessionOwners?.[actor])
      fail(409,'只能从自己正在执行的工作任务创建关联任务');
    if(typeof d.waitForChild!=='boolean')fail(400,'请确认原任务是否等待关联任务');
    task.parentId=parent.id;
    if(d.waitForChild)parent.waitingFor=id;
  }
  state.tasks.push(task);return task;
}
function flowWrite(state,user,d,time,changes,publicTest){
  if(d.op==='roleProfile'){
    const role=state.roles.find(r=>r.id===user.me);
    if(!role)fail(403,'只可编辑自己的名片');
    if(publicTest)fail(403,'公开测试仓库不接收个人名片');
    if(!animals.has(d.animal)||!jobs.includes(d.job))fail(400,'请选择有效的动物头像和角色');
    role.profile={name:field(d.name,40,'群内称呼'),animal:d.animal,job:d.job,duty:field(d.duty,240,'职责'),bio:field(d.bio,240,'简介',true)};
    changes[ROOT+'/角色/'+role.name+'.json']=publicCard(role);return;
  }
  const t=state.tasks.find(t=>t.id===d.id);
  if(d.op==='resumeTask'||d.op==='verifyTask'){
    const actor=user.me||'creator';
    if(state.kind!=='work'||t?.flow!=='standard')fail(404,'未找到工作任务');
    if(d.op==='resumeTask'){
      if(t.status!=='running'||!t.started.includes(actor)||!t.waitingFor||t.waitingFor!==d.childId)
        fail(409,'当前任务不能恢复，请刷新任务状态');
      const child=state.tasks.find(v=>v.id===t.waitingFor);
      if(child&&!['closed','done'].includes(child.status))fail(409,'请等待关联任务汇报或关闭');
      checkStart(state,t,{me:actor});
      delete t.waitingFor;
    }else{
      if(t.from!==actor)fail(403,'只有发布者可以验收');
      if(t.status!=='done'||t.review!=='pending'||d.version!==t.deliveryVersion)fail(409,'验收版本或状态已改变，请刷新任务');
      if(typeof d.approved!=='boolean')fail(400,'请指定验收结果');
      const comment=field(d.comment??'',2000,'验收意见',d.approved);
      t.review=d.approved?'accepted':'revision';
      (t.reviews??=[]).push({author:actor,time,version:d.version,result:t.review,comment});
    }
    changes[topics.taskPath(t)]=t;return;
  }
  if(!t||t.workflow!=='reviewed')fail(404,'未找到分阶段任务');
  if(['done','closed'].includes(t.status))fail(409,'任务已结束');
  if(d.op==='materials'){
    if(!user.admin&&user.me!==t.from)fail(403,'只有发布者或创建者可提交资料');
    if(!['draft','revise'].includes(t.phase))fail(409,'当前阶段不能提交资料');
    t.body=field(d.body,12000,'任务资料');
    t.acceptance=field(d.acceptance??'',2000,'验收要求',true);
    t.inputFiles.push(...saveFiles(state,d.files,publicTest));
    t.phase='review';t.revision++;
  }else{
    if(!user.me||!t.assignees.includes(user.me)||t.declined.includes(user.me))fail(403,'请由已接受指派的执行者操作');
    if(d.op==='reviewTask'){
      if(t.phase!=='review'||d.revision!==t.revision)fail(409,'任务资料已变化，请刷新后审核');
      if(typeof d.approved!=='boolean')fail(400,'请选择审核结论');
      t.issue=d.approved?'':field(d.issue,3000,'任务问题表');t.phase=d.approved?'plan':'revise';
    }else if(d.op==='planTask'){
      if(t.phase!=='plan')fail(409,'请先完成资料审核');
      if(!Array.isArray(d.steps)||!d.steps.length||d.steps.length>40)fail(400,'执行计划需包含 1 至 40 步');
      t.plan=d.steps.map(s=>field(s,400,'步骤'));t.phase='ready';t.progress=0;
    }else if(d.op==='progressTask'){
      if(t.phase!=='running'||d.index!==t.progress||d.index>=t.plan.length)fail(409,'步骤已更新，请刷新查看当前进度');
      t.progress++;if(t.progress===t.plan.length)t.phase='delivery';
    }
  }
  t.history.push({op:d.op,role:user.me||'creator',time,revision:t.revision,...(d.op==='reviewTask'&&t.issue?{issue:t.issue}:{})});
  changes[ROOT+'/任务/'+t.id+'.json']=t;
}
function occupies(t,role){
  if(t.waitingFor||t.systemKind==='notice'||['done','closed'].includes(t.status))return false;
  return [...t.started,...Object.keys(t.sessionOwners||{})].some(r=>(!role||role===r)&&!t.done.includes(r));
}
function checkStart(state,t,user){
  if(t.workflow==='reviewed'&&t.phase!=='ready')fail(409,'需先审核资料和制定计划');
  const group=settingsView(state).serial==='group';
  const competing=state.tasks.some(x=>x.id!==t.id&&occupies(x,group?null:user.me));
  if(competing)fail(409,'串行范围内已有另一张任务卡正在执行');
  if(t.workflow==='reviewed'){
    const earlier=state.tasks.slice(0,state.tasks.indexOf(t)).some(x=>x.phase==='ready'&&x.status==='open'&&!x.declined.length&&(group||x.assignees.includes(user.me)));
    if(earlier)fail(409,'请先执行队列中先就绪的任务');
    t.phase='running';
  }
}
module.exports={guardAction,settingsOps,flowOps,settingsView,checkJoin,checkAccess,configure,createTask,reportTemplate,validateReport,occupies,
  flowWrite,checkStart,saveFiles,publicCard,outputPolicy};
