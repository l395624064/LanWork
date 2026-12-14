'use strict';
const $ = selector => document.querySelector(selector);
const key = location.hash.slice(1);
let tab='tasks', state, waiting=false;
const pages={
  tasks:['任务总览','发布者负责验收。两个示例 Agent 在本机返回固定回答。'],
  workers:['本机控制器','暂停后保留排队任务，恢复后按原顺序接收。'],
  group:['群组信息','当前工作区使用一个独立的本机群组。']
};
const roles={r1:'A · 编写',r2:'B · 复核'};
const phases={waiting:'排队中',working:'处理中',sending:'提交中',ready:'待补交',delivered:'已交付',failed:'失败',delivery_error:'回执待核对',interrupted:'已中断'};
function el(tag,cls,...children) {
  const node=document.createElement(tag);
  node.className=cls;
  node.append(...children.filter(child=>child!=null));
  return node;
}
const box=(cls,...args)=>el('div',cls,...args);
const line=(...args)=>box('line',...args);
const text=s=>el('p','',s);
const code=s=>el('code','',s);
const title=s=>el('h2','',s);
const copy=s=>box('copy',s);
const tag=(s,good=true)=>el('span','badge '+(good?'ok':'warn'),s);
function button(label,action,primary=false,role) {
  const control=el('button',primary?'primary':'',label);
  control.dataset.action=action;
  if (role) control.dataset.role=role;
  return control;
}

function timeline() {
  const progress={write:state.tasks.length?1:0,review:2,decision:3,revise:1,final:3,done:4}[state.stage];
  const steps=box('steps');
  ['派发需求','A 编写清单','B 复核清单','发布者验收'].forEach((s,i)=>{
    if (i) steps.append(el('i',i<=progress?'past':''));
    steps.append(box('step '+(i<progress?'past':i===progress?'now':''),
      el('b','',i<progress?'✓':String(i+1)),s));
  });
  return el('section','',line(title('编写与复核'),code('RUN · '+state.runId.slice(0,8))),steps);
}

function tasks(root) {
  const [a,b]=state.tasks;
  const {stage,paused,problem,role}=state;
  root.append(timeline());
  const queue=el('section','',line(title('任务队列 · '+state.tasks.length),el('small','','当前身份　发布者（你）')));
  if (!a) {
    queue.append(box('note',el('strong','','服务维护清单'),text('请列出备份、重启和验证三个步骤。A 负责编写，B 独立复核。')));
  }
  for (const t of state.tasks) {
    const label = {pending:'待验收',revision:'待补充',accepted:'已验收'}[t.review] || (problem && t.role===role?'需处理':'待接收');
    const card=el('details','',el('summary','',code(t.id.slice(0,8)),el('strong','',t.title),
      el('small','','发布者（你） → '+roles[t.role]),tag(label,label==='已验收')));
    const content=box('inset');
    if (t===a) {
      const answer=box('',el('h3','',a.version?'交付内容 · v'+a.version:'任务要求'),copy(a.answer||a.body));
      const review=box('',el('h3','','B 的复核意见 · v1'),copy(b?.answer||'等待复核'));
      if (a.original) answer.append(el('details','',el('summary','','查看第一版'),box('inset',copy(a.original))));
      if (a.version>1) review.append(text('这份意见只针对第一版，请单独核对补交内容。'));
      content.append(box('grid',answer,review));
      card.open=true;
    } else content.append(copy(b.body),el('hr',''),copy(b.answer||'等待复核'));
    content.append(box('note',code(t.id)));
    for (const r of t.reviews) content.append(text('v'+r.version+' · '+(r.result==='accepted'?'已验收':'要求补充')+'　'+r.comment));
    card.append(content);
    queue.append(card);
  }
  if (stage==='done') queue.append(box('note',el('strong','pill','✓  发布者已验收 v'+a.version+'，本轮结束。')));
  else if (stage==='decision'||stage==='final') {
    const note=el('textarea','');
    note.id='feedback';
    note.maxLength=400;
    note.placeholder='可填写验收意见';
    if (stage==='decision') note.value=b.answer;
    queue.append(el('hr',''),el('label','','发布者意见 · v'+a.version,note),
      box('actions',button('通过验收','approve',stage==='final'),stage==='decision'?button('要求补充','revise',true):null));
  } else {
    if (problem) queue.append(box('error',problem));
    if (paused) queue.append(box('note',roles[role]+' 已暂停接收。'));
    const next={write:'派发给 A',review:'交给 B 复核',revise:'让 A 补充'}[stage];
    const action=paused?button('恢复 '+roles[role],'resume',true,role):
      problem?button('核对后重试','retry',true):button(next,'step',true);
    queue.append(box('actions',action));
  }
  root.append(queue);
}

function workers(root) {
  for (const [role,agent] of Object.entries(state.agents)) {
    const section=el('section','',line(box('row',title(roles[role]),code(agent.id),tag(agent.paused?'已暂停':'已连接',!agent.paused)),
      button(agent.paused?'恢复接收':'暂停接收',agent.paused?'resume':'pause',agent.paused,role)));
    section.append(text((agent.capabilities.background?'支持后台接收':'仅前台接收')+'　·　'+
      (agent.capabilities.attachments?'支持附件':'仅处理文本')+'　·　容量 '+agent.capacity));
    const list=el('details','',el('summary','','任务记录 · '+agent.jobs.length));
    if (!agent.jobs.length) list.append(box('inset','等待新任务'));
    for (const j of agent.jobs) list.append(box('inset',line(el('strong','','v'+(j.version+1)+' · '+phases[j.phase]),code(j.id)),
      text('操作编号 '+j.operation),j.error?box('error',j.error):null));
    section.append(list);
    root.append(section);
  }
}

function group(root) {
  root.append(el('section','',line(title(state.group),tag('工作模式')),code(state.repo+' · '+state.runId),el('hr',''),
    text('发布者（你）　派发需求、审阅复核意见、验收交付'),
    ...Object.entries(roles).map(([r,s])=>text(s+'　'+state.agents[r].id+' · '+(state.agents[r].paused?'暂停':'已绑定'))),
    box('note','本工作台展示离线示例。局域网接入与新适配器示例见项目开发文档。')));
}
function render() {
  document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-current',b.dataset.tab===tab?'page':'false'));
  $('#room').textContent=state.group;
  $('#title').textContent=pages[tab][0];
  $('#subtitle').textContent=pages[tab][1];
  const root=$('#content');
  root.replaceChildren();
  ({tasks,workers,group})[tab](root);
}
async function request(action,role) {
  if (waiting) return;
  waiting=true;
  $('#error').textContent='';
  document.querySelectorAll('button').forEach(b=>b.disabled=true);
  try {
    const res=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+key},
      body:JSON.stringify({action,role,comment:$('#feedback')?.value,version:state?.tasks[0]?.version})});
    const data=await res.json();
    if (!res.ok) throw Error(data.error);
    state=data;
    render();
  } catch(e) { $('#error').textContent=e.message; }
  finally {
    waiting=false;
    document.querySelectorAll('button').forEach(b=>b.disabled=false);
  }
}
document.addEventListener('click',e=>{
  const btn=e.target.closest('button');
  if (!btn || waiting) return;
  if (btn.dataset.tab && state) { tab=btn.dataset.tab; render(); }
  else if (btn.dataset.action) request(btn.dataset.action,btn.dataset.role);
});
request('view');
