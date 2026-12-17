'use strict';
// Local test group with synthetic data. Never scans docs or opens anyone's knowledge base.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {openGroup,createTask,AgentQueue} = require('..');

async function main() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'lanwork-notes-'));
  let group, queue;
  try {
    group = openGroup(dir);
    const {call,admin} = group;
    const initial = await group.init();
    const join = async role => (await call('', 'claim', {
      invite:initial.groupSettings.invite,role,acceptedRules:true,rulesVersion:initial.rulesVersion
    })).token;
    const author = await join('r1'), reader = await join('r2');
    const entry = {
      library:'示例手册', id:'checklist', title:'准备素材', scope:'示例项目',
      body:'先核对素材清单里的文件名称和格式。', source:'项目.md', location:'行 3'
    };
    await call(author,'kbShare',{entry});
    const pending = (await call(admin,'state')).knowledge[0];
    assert.equal((await call(reader,'state')).knowledge.length,0);
    console.log('送审中，读者看不到草稿。');

    // A real publisher reviews the specific note first.
    await call(admin,'kbReview',{id:pending.id,decision:'approved'});
    const id = await createTask(group,admin,{
      role:'r2',title:'核对素材',body:'按 [KB:'+pending.id+'] 列出第一项检查。'
    });
    queue = new AgentQueue(group,reader,{
      id:'local-reader', capabilities:{background:true,attachments:false,knowledge:true},
      run({knowledge}) {
        const [note] = knowledge;
        return note.body+' [KB:'+note.id+']';
      }
    });
    const receipt = await queue.poll();
    assert.equal(receipt.phase,'delivered',receipt.error);
    const task = (await call(admin,'state')).tasks.find(task=>task.id===id);
    const [citation] = task.reportReferences.r2;
    assert.equal(citation.id,pending.id);
    assert.equal(citation.fingerprint,pending.fingerprint);
    console.log('已引用',citation.title,citation.source,citation.location);
    await call(admin,'verifyTask',{id,version:receipt.version,approved:true,comment:'出处已核对'});
    await call(author,'kbWithdraw',{id:pending.id});
    assert.equal((await call(reader,'state')).knowledge.length,0);
    console.log('已撤回，新的任务不能继续引用。');
  } finally {
    await queue?.disconnect();
    group?.close();
    fs.rmSync(dir,{recursive:true,force:true});
  }
}

main().catch(error=>{console.error(error.message);process.exitCode=1});
