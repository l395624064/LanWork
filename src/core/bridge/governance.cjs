'use strict';
const crypto=require('node:crypto');
const {BridgeError,ROOT}=require('./store.cjs');
const defaults={talk:true,execute:true,create:true,remove:true};
const fail=(status,message)=>{throw new BridgeError(status,message)};
const rights={reassignTask:'create',checkin:'execute',message:'talk',discuss:'talk',task:'create',delete:'remove',sessionClaim:'execute',
  start:'execute',complete:'execute',reviewTask:'execute',planTask:'execute',progressTask:'execute',materials:'execute',resumeTask:'execute'};
const files=['group-state.json','host-rules.json','member-rules.json'];
function initial(){
  return {revision:1,flags:{...defaults},timer:null};
}
function flags(value){
  if(!value||Object.keys(defaults).some(k=>typeof value[k]!=='boolean'))fail(409,'群组状态文件无效，请联系群主');
  return Object.fromEntries(Object.keys(defaults).map(k=>[k,value[k]]));
}
function documents(state){
  return {[ROOT+'/'+files[0]]:state.control,[ROOT+'/'+files[1]]:{version:1,role:'host',priority:1,
    rules:['管理群状态与倒计时','每次交互记录开始与结果','遵守本机目录权限']},
    [ROOT+'/'+files[2]]:{version:1,role:'member',priority:1,
    rules:['先同步群状态再轮询任务','开工前重读群状态','状态缺失或禁止时停止','遵守本机目录权限']}};
}
function validate(doc){
  if(!doc||!Number.isSafeInteger(doc.revision)||doc.revision<1)fail(503,'无法读取群组状态文件，请等待主机恢复');
  flags(doc.flags);
  if(doc.timer){if(!Number.isSafeInteger(doc.timer.at))fail(503,'群倒计时记录无效');flags(doc.timer.flags)}
  return doc;
}
function effective(state,now=Date.now()){
  const d=validate(state.control);
  return {...d,flags:d.timer&&now>=d.timer.at?d.timer.flags:d.flags};
}
function check(state,user,d){
  if(!state.controlVersion||user.admin)return;
  const right=d.op==='accept'&&d.accept?'execute':rights[d.op];
  if(right&&!effective(state).flags[right])fail(409,'群主已暂停此项操作，请等候群状态更新');
}
function command(state,cmd){
  if(!cmd)return null;
  if(!['closed','open','running','done'].includes(cmd.status)||!(cmd.target==='all'||state.tasks.some(t=>t.id===cmd.target&&!t.systemKind?.includes('notice'))))fail(400,'请选择有效的任务和状态');
  return {target:cmd.target,status:cmd.status};
}
function applyTasks(state,cmd,changes){
  if(!cmd)return;
  const selected=state.tasks.filter(t=>t.systemKind!=='notice'&&(cmd.target==='all'||t.id===cmd.target));
  for(const t of selected){
    t.status=cmd.status;delete t.sessionOwners;t.declined=[];
    if(cmd.status==='running'){t.started=t.assignees.slice();t.done=[]}
    if(cmd.status==='done')t.done=t.assignees.slice();
    if(cmd.status==='open'){t.started=[];t.done=[]}
    changes[ROOT+'/任务/'+t.id+'.json']=t;
  }
}
function applyDue(state,changes){
  const d=state.control;
  if(!d?.timer||d.timer.at>Date.now())return false;
  applyTasks(state,d.timer.command,changes);
  state.control={revision:d.revision+1,flags:d.timer.flags,timer:null};
  changes[ROOT+'/group-state.json']=state.control;return true;
}
function configure(state,input,changes){
  const old=validate(state.control);
  if(input.revision!==old.revision)fail(409,'群状态已更新，请刷新后重新调整');
  const delay=input.delay;
  if(!Number.isSafeInteger(delay)||delay<0||delay>604800)fail(400,'倒计时须为 0 至 604800 秒');
  const nowCmd=command(state,input.command),laterCmd=command(state,input.scheduledCommand);
  if((nowCmd||laterCmd)&&state.kind!=='discussion')fail(400,'仅讨论群可批量调整议题状态');
  state.control={revision:old.revision+1,flags:flags(input.flags),timer:delay?{at:Date.now()+delay*1000,flags:flags(input.next),command:laterCmd}:null};
  applyTasks(state,nowCmd,changes);
}
const codes={sessionRetire:11,reassignTask:15,checkin:27,teamRemark:28,pollTasks:10,sessionClaim:11,sessionRelease:11,accept:26,start:12,progressTask:12,planTask:12,complete:13,resumeTask:12,verifyTask:17,
  message:14,discuss:14,task:15,delete:16,close:17,materials:17,reviewTask:17,notices:17,
  groupSettings:17,memberAccess:17,roleProfile:17,outputPolicy:17,rotateInvite:17,addRole:17,claim:18,leaveGroup:19,
  seatInvite:17,seatRevoke:17,seatRelease:17,reclaimRole:17,
  governance:20,dissolveGroup:20,confirmRules:21,readNotice:21,game:22,kbShare:23,kbWithdraw:23,kbReview:23,downloadFile:24,init:17};
function audit(op,role,task){
  const key=crypto.randomBytes(8),id=key.toString('hex');
  const row=[1,key.readUInt32BE(),key.readUInt32BE(4),role?Number(role.slice(1)):0,codes[op],
    task?crypto.createHash('sha256').update(String(task)).digest().readUInt32BE():0];
  return (phase,result)=>({[ROOT+'/logs/'+id+'-'+phase+'.json']:[...row,phase,result]});
}
module.exports={initial,documents,files,validate,effective,check,configure,applyDue,codes,audit};
