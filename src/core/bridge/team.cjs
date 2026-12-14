'use strict';
const {BridgeError,ROOT}=require('./store.cjs');
const path=ROOT+'/任务/agent-checkin.json';
function init(s,changes,time){
 if(!['work','discussion'].includes(s.kind))return;
 s.checkin={id:require('node:crypto').randomUUID(),systemKind:'checkin',title:'Agent 群签到',from:'creator',audience:'all',time,entries:{}};
 changes[path]=s.checkin;
}
function clear(s,r,changes){
 if(s.checkin){delete s.checkin.entries[r.id];changes[path]=s.checkin}
 if(s.aliases){delete s.aliases[r.id];changes[ROOT+'/角色备注.json']=s.aliases}
}
function roster(s){
 const catalog=Object.assign({},...Object.values(globalThis.LanWorkAnimals));
 function entry(id,name,p={},available=true){
  const animal=p.animal||({creator:'owl',r1:'sparrow',r2:'deer',r3:'otter'}[id]||'fox');
  return {id,remark:s.aliases?.[id]||'',roleName:p.name||name,cardName:name,job:p.job||(id==='creator'?'群主':'成员'),animal,animalName:catalog[animal]||animal,available};
 }
 return [entry('creator','营地主',s.groupSettings?.hostCard),...s.roles.map(r=>entry(r.id,r.name,r.profile,!!r.hash&&!r.left&&!r.disabled))];
}
function decorate(s,v){
 v.roster=roster(s);
 const names=v.aliases={...s.aliases};
 function card(id,p,fallback){return names[id]?{...p,originalName:p?.name||fallback,name:names[id]}:p}
 if(names.creator)v.groupSettings.hostCard=card('creator',v.groupSettings.hostCard,'营地主');
 for(const r of v.roles)if(names[r.id])r.profile=card(r.id,r.profile,r.name);
 if(!s.checkin)return;
 const assignees=['creator',...s.roles.filter(r=>r.hash&&!r.disabled&&!r.left).map(r=>r.id)];
 const done=assignees.filter(id=>s.checkin.entries[id]);
 v.checkin={...s.checkin,assignees,done,entries:Object.fromEntries(done.map(id=>[id,s.checkin.entries[id]])),status:done.length===assignees.length?'done':'open'};
}
function write(s,u,d,changes,time,proof){
 const me=u.admin?'creator':u.me;
 if(d.op==='teamRemark'){
  if(!u.admin&&d.role!==me)throw new BridgeError(403,'只能修改自己的群备注');
  if(d.role!=='creator'&&!s.roles.some(r=>r.id===d.role))throw new BridgeError(400,'未知群角色');
  if(typeof d.remark!=='string'||[...d.remark].length>24||/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u.test(d.remark))throw new BridgeError(400,'请输入 24 字以内的单行群备注');
  s.aliases??={};
  if(d.remark.trim())s.aliases[d.role]=d.remark.trim();else delete s.aliases[d.role];
  changes[ROOT+'/角色备注.json']=s.aliases;
  return;
 }
 if(!s.checkin||d.id!==s.checkin.id)throw new BridgeError(409,'签到任务已失效，请刷新');
 const entries=s.checkin.entries,agent=!!proof&&['codex','cursor','minimax','trae','workbuddy','deepseek-harness','doubao-work','vscode','other','webchat'].includes(d.tool);
 if(!entries[me]||(agent&&!entries[me].tool)){
  const entry={time};
  if(agent){
   entry.tool=d.tool;
   if(typeof d.model==='string'&&/^(gpt|claude|gemini|grok|deepseek|qwen|o[134]|composer)[a-z0-9._+ -]{0,45}$/i.test(d.model))entry.model=d.model;
  }
  changes[path]=s.checkin;entries[me]=entry;
 }
}
module.exports={roster,init,clear,decorate,write};
