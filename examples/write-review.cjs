'use strict';
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const {openWorkflow} = require('./workflow.cjs');

async function main() {
  const dir = process.argv[2] ? path.resolve(process.argv[2]) : fs.mkdtempSync(path.join(os.tmpdir(),'lw-example-'));
  const app = await openWorkflow(dir);
  console.log('示例工作区',dir);
  try {
    let state=await app.view();
    for (let i=0;i<6 && state.stage!=='done';i++) {
      if (state.problem || (state.paused && !['final','decision'].includes(state.stage)))
        throw Error(state.problem || '队列已暂停，请在工作台恢复');
      if (state.stage==='decision') {
        const feedback=state.tasks[1].answer;
        state=await app.action('revise',{version:1,comment:feedback});
      } else if (state.stage==='final') {
        if (!['备份','重启','验证'].every(s=>state.tasks[0].answer.includes(s))) throw Error('需人工复核');
        state=await app.action('approve',{version:2,comment:'示例发布者规则已核对三项'});
      } else state=await app.action('step');
      for (const task of state.tasks) console.log(task.id,task.role,task.title,'v'+task.version,task.review||task.status);
    }
    if (state.stage!=='done') throw Error('示例未结束');
    console.log(state.tasks[0].answer);
  } finally { await app.close(); }
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
