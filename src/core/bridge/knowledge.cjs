'use strict';
const {createHash} = require('node:crypto');
const {BridgeError} = require('./store.cjs');
const operations=new Set(['kbShare','kbReview','kbWithdraw']);
function fingerprint(item){
  const e=item.entry;
  return createHash('sha256').update(JSON.stringify([item.id,item.owner,e.library,e.id,e.title,e.scope,e.source,e.location,e.body])).digest('hex');
}
function visible(state,user){
  return (state.knowledge||[]).filter(k=>k.status==='approved'||user.admin||k.owner===user.me).map(k=>({...k,fingerprint:fingerprint(k)}));
}
function cited(state,report,expected,fromSession){
  const ids=[...new Set(Array.from(report.matchAll(/\[KB:([^\]\s]+)\]/g),m=>m[1]))];
  if(ids.length>25)throw new BridgeError(400,'每份报告最多引用 25 条知识记录');
  return ids.map(id=>{
    const item=(state.knowledge||[]).find(k=>k.id===id&&k.status==='approved');
    if(!item)throw new BridgeError(409,'报告引用的词条已经撤回或未经审核');
    const hash=fingerprint(item);
    if(fromSession&&expected?.[id]!==hash)throw new BridgeError(409,'报告引用的词条已改变，请重新查阅对应知识版本');
    const {library,title,source,location}=item.entry;
    return {id,owner:item.owner,fingerprint:hash,library,title,source,location};
  });
}
function apply(data,state,user){
  state.knowledge??=[];
  if(data.op==='kbShare'){
    if(!user.me||state.publicTest)throw new BridgeError(403,'仅私有工作群或局域网群的词条所有者可送审');
    const input=data.entry||{},entry={};
    for(const [key,max] of Object.entries({library:160,id:128,title:240,source:512,location:240,body:16000,scope:512})){
      if(typeof input[key]!=='string'||!input[key].trim()||input[key].length>max)throw new BridgeError(400,'无效词条字段 '+key);
      entry[key]=input[key].trim();
    }
    if(/^(?:[a-z]:|[/\\])/i.test(entry.source)||entry.source.split(/[/\\]/).includes('..'))
      throw new BridgeError(400,'出处须为资料库内的相对路径');
    const id=createHash('sha256').update(JSON.stringify([user.me,entry.library,entry.id])).digest('hex').slice(0,32);
    const old=state.knowledge.find(x=>x.id===id);
    if(old){
      if(JSON.stringify(old.entry)===JSON.stringify(entry))return;
      throw new BridgeError(409,'请先撤回旧快照再提交修订');
    }
    state.knowledge.push({id,owner:user.me,status:'pending',entry});
    return;
  }
  const item=state.knowledge.find(x=>x.id===data.id);
  if(!item)throw new BridgeError(404,'共享记录不存在');
  if(data.op==='kbReview'){
    if(!user.admin)throw new BridgeError(403,'仅创建者可审核');
    if(!['approved','returned'].includes(data.decision)||item.status!=='pending')throw new BridgeError(409,'审核操作无效');
    item.status=data.decision;
  }else{
    if(!user.me||user.me!==item.owner)throw new BridgeError(403,'仅所有者可撤回');
    state.knowledge=state.knowledge.filter(x=>x!==item);
  }
}
module.exports={operations,visible,apply,cited};
