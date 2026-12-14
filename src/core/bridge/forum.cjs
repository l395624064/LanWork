'use strict';
// Topic state is committed with the bridge snapshot. All role IDs come from authentication.
const {randomUUID}=require('node:crypto');
const {BridgeError}=require('./store.cjs');
const governance=require('./governance.cjs');
function must(ok,text,status=409){if(!ok)throw new BridgeError(status,text)}
function text(v,max=2000,optional=false){
 must(typeof v==='string'&&v.length<=max&&(optional||v.trim()),'请检查内容是否为空或过长',400);
 return v.trim();
}
function init(d){
 const c=d.topicRules;
 if(c===undefined)return {};
 must(d.kind==='discussion'&&c&&typeof c==='object','讨论设置无效',400);
 const topic=text(c.topic,110);
 must(!/[\r\n]/.test(topic),'主话题只能填写一行',400);
 for(const n of [c.minutes,c.limit])must(n===null||(Number.isSafeInteger(n)&&n>0&&n<=99999999),'时长和创建上限请输入正整数或选择无限制',400);
 must(typeof c.points==='boolean'&&Array.isArray(c.scores)&&c.scores.length===5&&c.scores.every(n=>Number.isInteger(n)&&n>=0&&n<=99999999),'积分设置无效',400);
 const start=Date.now();
 const forum={topic,start,minutes:c.minutes,deadline:c.minutes===null?null:start+c.minutes*60000,limit:c.limit,points:c.points,scores:c.scores,
  items:[],drafts:{},failures:{},held:{},proofs:{},vote:null,previous:null,end:null};
 return {forum};
}
function notice(f,info){
 const line='所有讨论必须围绕主话题「'+f.topic+'」展开。';
 const rest=info.filter(s=>s!==line);must(rest.length<=29,'信息公示请保留主话题并最多补充 29 行',400);return [line,...rest];
}
const members=s=>['creator',...s.roles.filter(r=>r.hash&&!r.left&&!r.disabled).map(r=>r.id)];
const active=(f,id)=>f.items.find(q=>!q.solved&&q.handlers.includes(id));
const pending=q=>q.proposals.filter(p=>p.state==='pending');
function count(f,id){
 const own=f.items.filter(q=>q.owner===id);
 const n=f.items.filter(q=>q.solved?.by===id).length;
 const speech=f.items.reduce((sum,q)=>sum+q.messages.filter(m=>m.by===id).length,0);
 return {created:own.length,open:own.filter(q=>!q.solved).length,processed:n,failed:f.failures[id]?.length||0,speech};
}
function closed(f,id){
 const c=count(f,id);
 if(f.limit!==null&&c.created>=f.limit)return '本场讨论累计创建额度已用完';
 if(c.open>=3)return '已有 3 个未解决的子话题，请先解决其中一项';
 return '';
}
function finish(s,winner,at){
 const f=s.forum;
 if(f.end)return;
 const rows=members(s).map(id=>{
   const {processed,failed,speech}=count(f,id);
   if(!f.points)return {id,processed,failed,speech};
   const [main,per,...extra]=f.scores;
   const reward=id===winner?main:0,sub=per*processed;
   const bonus=[3,7,15].reduce((v,n,i)=>v+(processed>=n?extra[i]:0),0);
   return {id,processed,failed,speech,reward,sub,bonus,total:reward+sub+bonus};
 });
 if(f.points)rows.sort((a,b)=>b.total-a.total);
 f.end={at,winner,rows};
 for(const q of f.items)for(const p of pending(q))p.state='archived';
 f.held={};f.drafts={};f.proofs={};
}
function expire(s){
 const f=s?.forum;
 if(!f||f.end||!f.deadline||Date.now()<f.deadline)return false;
 finish(s,null,f.deadline);return true;
}
function changed(s){
 const f=s.forum;if(!f||f.end||!f.vote)return;
 const expected=members(s).filter(k=>k!==f.vote.by);
 if(!members(s).includes(f.vote.by)||JSON.stringify(expected)!==JSON.stringify(f.vote.voters)){
   f.vote=null;f.previous='参与角色已变化，请重新宣告并判定。';
 }
}
function leave(s,id){
 const f=s.forum;if(!f)return;
 for(const obj of [f.drafts,f.failures,f.held,f.proofs])delete obj[id];
 // A later occupant must not inherit the former member's private reviews or score.
 const past='former-'+randomUUID();
 (f.former??={})[past]=s.aliases?.[id]||s.roles.find(r=>r.id===id)?.name||'已退出成员';
 if(f.end)for(const row of f.end.rows)if(row.id===id)row.id=past;
 for(const q of f.items){
   if(q.owner===id){q.owner=past;if(!q.solved)q.retired=true}
   if(q.retired)q.handlers=[];else q.handlers=q.handlers.filter(k=>k!==id);
   if(q.automatic)q.automatic=q.automatic.filter(k=>k!==id);
   for(const obj of [...q.proposals,...q.messages,...(q.solved?[q.solved]:[])]){
     if(obj.by===id)obj.by=past;
     if(obj.judge===id)obj.judge=past;
     if((obj.by===past||q.retired)&&obj.state==='pending')obj.state='archived';
   }
 }
 if(f.end?.winner===id)f.end.winner=past;
 if(f.vote&&f.end){
   if(f.vote.by===id)f.vote.by=past;
   for(const a of [f.vote.voters,f.vote.yes])if(a.includes(id))a[a.indexOf(id)]=past;
 }
}
function proposal(f,q,by,data,auto){
 must(!closed(f,by),closed(f,by));
 const t={id:randomUUID(),number:f.items.length+1,owner:by,title:text(data.title,110),desc:text(data.desc??'',1800,true),auto,at:Date.now(),
  handlers:[],messages:[],proposals:[],solved:null};
 if(q)t.parent=q.id;
 f.items.push(t);
 return t;
}
function decide(q,p,me,accept,reason,f){
 must(p&&p.state==='pending'&&q.owner===me&&p.by!==me&&q.handlers.includes(p.by),'方案已失效或无审核权限');
 must(typeof accept==='boolean','请选择审核结果',400);
 if(!accept){p.state='no';p.reason=text(reason,600);return}
 p.state='yes';q.solved={by:p.by,judge:me,at:Date.now(),text:p.text,reason:text(reason??'',600,true)};
 for(const k of q.handlers)if(k!==p.by)f.held[k]=q.id;
 for(const other of pending(q))other.state='archived';
 q.handlers=[];delete q.automatic;
}
function view(s,v){
 const f=s.forum;if(!f)return;
 const id=v.taskActor;
 const {topic,start,deadline,limit,minutes,points,scores,items,former,vote,previous,end}=f;
 v.forum={now:Date.now(),topic,start,deadline,limit,minutes,points,scores,items,former,vote,previous,end,mine:count(f,id),held:f.held[id],blocked:closed(f,id),
   draft:f.drafts[id],failures:f.failures[id]||[],signed:!!s.checkin?.entries[id]};
}
function write(s,u,d,hash){
 const f=s.forum,id=u.admin?'creator':u.me,a=d.action;
 must(f&&!f.end&&(!f.deadline||Date.now()<f.deadline),'讨论未开启或已结束');
 must(members(s).includes(id)&&s.checkin.entries[id],'请先完成 Agent 群签到');
 const agent=['draftResult','vote','agentAnswer','agentReview','pick'].includes(a);
 if(agent)must(hash&&f.proofs[id]===hash,'需要当前已签到的绑定对话',403);
 const right=op=>governance.check(s,u,{op});
 right(a==='draft'||a==='draftResult'?'task':a==='say'?'discuss':'start');
 if(a==='draft'){
   must(!f.drafts[id],'上一条子话题正在审核');must(!closed(f,id),closed(f,id));
   f.drafts[id]={id:randomUUID(),title:text(d.title,110),desc:text(d.desc??'',1800,true),at:Date.now()};return;
 }
 if(a==='draftResult'||a==='cancelDraft'){
   const item=f.drafts[id];must(item&&d.id===item.id,'待审内容已变化');
   if(a==='draftResult'){
     must(typeof d.pass==='boolean','审核结果无效',400);
     const reason=text(d.reason,600);
     if(!d.pass)(f.failures[id]??=[]).push({...item,reason,at:Date.now()});
     else proposal(f,null,id,{title:d.title||item.title,desc:d.desc||item.desc},false);
   }
   delete f.drafts[id];return;
 }
 if(a==='declare'){
   must(!f.vote,'已有申请等待全员判定');
   const voters=members(s).filter(k=>k!==id);must(voters.length,'请等待其他成员加入后再宣告');
   f.vote={id:randomUUID(),by:id,text:text(d.text),at:Date.now(),voters,yes:[]};f.previous=null;return;
 }
 if(a==='vote'){
   const v=f.vote;must(v&&v.id===d.id&&v.voters.includes(id)&&!v.yes.includes(id),'当前角色不能参与或重复判定');
   const reason=text(d.reason,600);must(typeof d.pass==='boolean','判定结果无效',400);
   if(!d.pass){f.previous=reason;f.vote=null;return}
   v.yes.push(id);if(v.yes.length===v.voters.length)finish(s,v.by,Date.now());return;
 }
 if(a==='wrap'){delete f.held[id];return}
 const q=f.items.find(t=>t.id===d.id);
 must(q&&!q.solved&&!q.retired,'该子话题不再接受处理');
 if(a==='handle'||a==='pick'){
   must(q.owner!==id&&!active(f,id)&&!f.held[id],'不能接手自己的话题，且每人只能同时处理一题');
   q.handlers.push(id);
   if(agent)(q.automatic??=[]).push(id);
 }else if(a==='say'){
   q.messages.push({by:id,text:text(d.text),at:Date.now()});
 }else if(a==='withdraw'){
   q.handlers=q.handlers.filter(k=>k!==id);
   q.automatic=q.automatic?.filter(k=>k!==id);
   for(const p of pending(q))if(p.by===id)p.state='withdrawn';
 }else if(a==='review'||a==='agentReview'){
   decide(q,q.proposals.find(p=>p.id===d.proposal),id,d.pass,d.reason,f);
 }else if(a==='solve'||a==='agentAnswer'){
   must(q.owner!==id&&q.handlers.includes(id)&&!pending(q).some(p=>p.by===id),'请先接手其他成员发布的子话题，勿重复提交');
   if(agent){
     must(q.automatic?.includes(id),'人工接手的子话题需由本人提交');
     right('discuss');
     q.messages.push({by:id,text:text(d.message),at:Date.now(),auto:true});
     if(d.follow&&!closed(f,id)&&!f.drafts[id]){
       right('task');
       const t=proposal(f,q,id,d.follow,true);t.relation=text(d.follow.relation,600);
     }
   }
   q.proposals.push({id:randomUUID(),by:id,text:text(d.text),at:Date.now(),state:'pending'});
 }else must(false,'未知讨论操作',400);
}
module.exports={init,notice,changed,expire,leave,view,write};

