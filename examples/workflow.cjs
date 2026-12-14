'use strict';
const {randomBytes, randomUUID} = require('node:crypto');
const {openGroup, createTask, AgentQueue} = require('..');
const defaults = require('./adapters.cjs');

const spec = '为一次服务维护写一份清单，包含备份、重启和验证三个步骤。';
const secret = () => randomBytes(32).toString('hex');
function conclusion(task) {
  const report = task?.reports[task.assignees[0]] || '';
  return report.split('## 执行结论\n')[1]?.split('\n\n## 完成事项')[0] || '';
}

async function openWorkflow(directory, adapters={}) {
  const group = openGroup(directory);
  const {admin,call,keep} = group;
  const runId=keep('workflow.run',randomUUID);
  // A second process must never recover an adapter that is still running.
  const {DatabaseSync}=require('node:sqlite');
  const lock=new DatabaseSync(require('node:path').join(directory,'workflow.sqlite'));
  const owner = (op,data) => call(admin,op,data);
  const agents = {};
  try {
    try { lock.exec('BEGIN IMMEDIATE'); } catch { throw Error('工作区正在使用，请切回原窗口或另选目录'); }
    const init = await group.init({name:'维护清单 · 双 Agent 复核'});
    for (const [role,name] of [['r1','writer'],['r2','reviewer']]) {
      const token = keep('demo.'+role,secret);
      const {state} = await call('','claim',{role,invite:init.groupSettings.invite,claimToken:token,
        acceptedRules:true,rulesVersion:init.rulesVersion});
      const queue = new AgentQueue(group,token,adapters[name] || defaults[name]);
      if (!state.checkin.entries[role]) await call(token,'checkin',{id:state.checkin.id,tool:'other',sessionProof:queue.proof});
      await queue.recover();
      agents[role] = queue;
    }
  } catch (e) { lock.close(); group.close(); throw e; }

  const idFor = name => group.db.prepare('SELECT value FROM community_meta WHERE name=?').get('task.'+name)?.value;
  async function publish(key,role,title,body) {
    const operationId = keep('dispatch.'+key,randomUUID);
    const id = await createTask(group,admin,{role,title,body,operationId});
    keep('task.'+key,()=>id);
    if (key==='review') keep('link.review',()=>JSON.stringify({runId,source:idFor('write'),version:1,review:id,operationId}));
    return id;
  }

  async function view() {
    const state = await owner('state');
    const find = key => state.tasks.find(t=>t.id===idFor(key));
    const a = find('write'), b = find('review');
    const agentsView = Object.fromEntries(Object.entries(agents).map(([key,agent])=>[key,agent.status()]));
    let stage = 'write', role='r1';
    if (a?.review==='accepted') stage='done';
    else if (a?.review==='revision') stage='revise';
    else if (a?.review==='pending' && a.deliveryVersion===2) stage='final';
    else if (a?.review==='pending') {
      stage=b?.review ? 'decision':'review';
      role='r2';
    }
    const next = agentsView[role];
    const job = next.jobs.find(j=>j.id===(role==='r1'?a:b)?.id && j.version===(stage==='revise'?1:0));
    const problem = job?.error || null;
    return {
      runId, group:state.name, repo:state.repo, stage, role, problem, paused:next.paused,
      agents:agentsView, tasks:[a,b].filter(Boolean).map(t=>({
        id:t.id,title:t.title,role:t.assignees[0],body:t.body,status:t.status,
        version:t.deliveryVersion || 0,review:t.review,answer:conclusion(t),reviews:t.reviews||[],
        original:t.previousDeliveries?.[0]?.report?.split('## 执行结论\n')[1]?.split('\n\n## 完成事项')[0]
      }))
    };
  }

  let busy=false;
  async function action(type, options={}) {
    if (busy) throw Error('已有操作正在处理');
    busy=true;
    try {
      const {stage,tasks,role,problem} = await view();
      const [a,b]=tasks;
      const queue = agents[role];
      const version=stage==='revise'?1:0;
      if (type==='pause'||type==='resume') {
        if (!Object.hasOwn(agents, options.role)) throw Error('未知角色');
        agents[options.role].pause(type==='pause');
      } else if (type==='approve'||type==='revise') {
        if (!['decision','final'].includes(stage) || options.version!==a.version ||
            (stage==='final' && type==='revise')) throw Error('请核对当前验收版本');
        const approved=type==='approve';
        const comment=String(options.comment||'').trim();
        if (!approved && !comment) throw Error('请填写补充要求');
        if (b.review==='pending') await owner('verifyTask',{id:b.id,version:b.version,approved:true,comment:'已阅读复核意见'});
        await owner('verifyTask',{id:a.id,version:a.version,approved,comment:comment||'已核对本版清单'});
      } else if (type==='step'||type==='retry') {
        if (!['write','review','revise'].includes(stage)) throw Error('需要由发布者验收');
        if (problem && type!=='retry') throw Error('请核对后选择重试');
        const id=stage==='write' ? await publish('write','r1','编写维护清单',spec)
          : stage==='review' ? await publish('review','r2','复核清单 · v1',
              '原任务 '+a.id+' · v1\n'+spec+'\n--- 交付内容 ---\n'+a.answer)
          : a.id;
        if (type==='retry') queue.retry(id,version);
        else queue.enqueue(id,version);
        await queue.tick({foreground:true});
      } else throw Error('未知操作');
      return await view();
    } finally { busy=false; }
  }

  return {view,action,async close(){
    if (busy) throw Error('请等待当前操作结束');
    try { await Promise.all(Object.values(agents).map(a=>a.disconnect())); }
    finally { lock.close(); group.close(); }
  }};
}
module.exports = {openWorkflow};
