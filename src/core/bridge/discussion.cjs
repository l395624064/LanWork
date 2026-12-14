'use strict';
const {BridgeError,ROOT}=require('./store.cjs');

function taskPath(task){return ROOT+'/任务/'+task.id+'.json'}
function members(state,standard=false){
  const ids=state.roles.filter(role=>!role.disabled&&(!standard||role.hash)).map(role=>role.id);
  return standard?['creator',...ids]:ids;
}

function noticeTask(state,id,time){
  const version=(state.noticeVersion??1)+1;
  state.noticeVersion=version;
  const task={id,time,from:'creator',systemKind:'notice',type:'公示更新',audience:'all',
    title:'公示更新 · 第 '+version+' 版',body:'请阅读本次变更后的信息公示和规则公示。',
    notice:{version,info:[...state.info],rules:[...state.rules],rulesVersion:state.rulesVersion},
    assignees:members(state),status:'open',started:[],declined:[],done:[],reports:{}};
  state.tasks.push(task);
  return task;
}

function publicSummary(report){
  if(!report)return '';
  const match=report.match(/^## 执行结论\s*\r?\n([\s\S]*?)(?=^## |(?![\s\S]))/m);
  return (match?match[1]:report).trim().replace(/\s+/g,' ').slice(0,240);
}

function topicView(task){
  if(task.systemKind==='notice')return task;
  const posts=task.posts||[], rows=new Map();
  function row(role){
    if(!rows.has(role))rows.set(role,{role,summary:'',speeches:0,dialogues:0});
    return rows.get(role);
  }
  for(const role of task.assignees)row(role);
  for(const post of posts){
    const author=row(post.from);
    author.speeches++;author.summary=post.text.slice(0,240);
    if(post.replyTo){author.dialogues++;row(post.replyTo).dialogues++}
  }
  for(const [role,report] of Object.entries(task.reports||{})){
    const author=row(role);author.speeches++;author.summary=publicSummary(report);
  }
  return {...task,posts,participants:[...rows.values()]};
}

function speak(state,user,d,id,time){
  const t=state.tasks.find(t=>t.id===d.id);
  if(state.kind!=='discussion'||!t||t.systemKind==='notice')throw new BridgeError(400,'请选择讨论群内的议题');
  if(t.status==='closed'||t.status==='done')throw new BridgeError(409,'议题已结束');
  const from=user.me||'creator';
  if(!user.admin&&t.from!==from&&!t.assignees.includes(from))throw new BridgeError(403,'仅议题发布者与受邀角色可参与发言');
  if(typeof d.text!=='string'||!d.text.trim()||d.text.length>10000)throw new BridgeError(400,'发言需填写 1 至 10000 个字符');
  const replyTo=d.replyTo;
  if(replyTo!=null&&replyTo!==''){
    if(replyTo===from||(replyTo!=='creator'&&
       ((!t.assignees.includes(replyTo)&&t.from!==replyTo)||!state.roles.some(r=>r.id===replyTo&&r.hash&&!r.disabled))))
      throw new BridgeError(400,'请选择本议题中另一位可参与的角色');
  }
  (t.posts??=[]).push({id,from,time,text:d.text.trim(),...(replyTo?{replyTo}:{})});
  return t;
}

function readNotice(state,role,id){
  const t=state.tasks.find(t=>t.id===id&&t.systemKind==='notice');
  if(!t)throw new BridgeError(404,'公示更新记录不存在');
  if(!role||!t.assignees.includes(role.id))throw new BridgeError(403,'请用本通知的群内角色确认阅读');
  const unread=!t.done.includes(role.id);
  if(unread)t.done.push(role.id);
  if(t.done.length===t.assignees.length)t.status='done';
  return {task:t,unread};
}

function syncAudience(state,changes){
  const eligible=members(state);
  for(const t of state.tasks){
    if(t.audience!=='all'||t.status==='closed')continue;
    if(t.status==='done'&&t.systemKind!=='opening'&&!(t.systemKind==='notice'&&t.notice.version===state.noticeVersion))continue;
    const ids=[...new Set([...(t.flow==='standard'?members(state,true):eligible),...t.done])];
    if(ids.length===t.assignees.length&&ids.every(id=>t.assignees.includes(id)))continue;
    t.assignees=ids;
    if(ids.length&&ids.every(id=>t.done.includes(id)))t.status='done';
    else if(t.status==='done')t.status='open';
    changes[taskPath(t)]=t;
  }
}
module.exports={taskPath,members,noticeTask,readNotice,topicView,speak,syncAudience};
