'use strict';
// Regression probe against existing LanWork 5.0.5 operations. No UI, model, network or publishing.
const assert = require('node:assert/strict');
const { randomBytes, randomUUID } = require('node:crypto');
const path = require('node:path');
const fs = require('node:fs');
const bridge = path.resolve(process.argv[2], 'bridge');
const { LanStore } = require(path.join(bridge, 'lan.cjs'));
const { bridgeService } = require(path.join(bridge, 'group.cjs'));
const { reportTemplate } = require(path.join(bridge, 'collab.cjs'));

async function run() {
  const repo = 'lan/' + randomBytes(8).toString('hex');
  const data = fs.mkdtempSync(path.join(path.resolve(process.argv[3]), 'review-'));
  let store, service;
  function open() {
    store = new LanStore(data);
    service = bridgeService({repo, store, adminKey:store.adminKey, privateKey:store.privateKey});
  }
  function close() {
    service.stop();
    store.close();
  }
  open();
  const admin = store.adminKey;
  const send = (token, op, fields={}) => service({repo, op, ...fields}, token);
  const find = (state, id) => state.tasks.find(t=>t.id===id);
  const report = (id, answer) => reportTemplate(id).replaceAll('\n\n## ', '\n完成\n\n## ').replace(id+'\n完成',id)+answer;
  try {
    const group = await send(admin, 'init', {name:'离线诊断',kind:'work',standardTasks:true,reviewMode:'manual',info:['测试'],rules:['只使用测试数据']});
    const join = role => send('', 'claim', {role,invite:group.groupSettings.invite,acceptedRules:true,rulesVersion:group.rulesVersion});
    const {token:a} = await join('r1');
    const {token:b} = await join('r2');
    const spec = {title:'编写清单',body:'列出备份、重启、验证三项。',workflow:'standard',assignees:['r1'],operationId:randomUUID()};
    const [id] = (await send(admin,'task',spec)).createdTaskIds;
    const owner = randomBytes(32).toString('hex');
    await send(a,'sessionClaim',{id,sessionProof:owner});
    const submit = {id,sessionProof:owner,report:report(id,'备份、重启。'),operationId:randomUUID()};
    await send(a,'complete',submit);
    const source = find(await send(admin,'state'),id);
    assert.equal(source.review,'pending');
    assert.equal(source.deliveryVersion,1);
    assert.match(source.reports.r1,/备份、重启/);
    const followup = {title:'核查清单',body:'原任务 '+id+' · 第 1 版\n'+spec.body+'\n'+source.reports.r1,assignees:['r2'],workflow:'standard',operationId:randomUUID()};
    await assert.rejects(send(a,'task',{...followup,parentId:id,waitForChild:false}),/正在执行/);
    console.log('PASS finished work cannot create a child task');
    const [checkId] = (await send(admin,'task',followup)).createdTaskIds;
    const checker = randomBytes(32).toString('hex');
    await send(b,'sessionClaim',{id:checkId,sessionProof:checker});
    close();
    open();
    assert.deepEqual((await send(admin,'task',followup)).createdTaskIds,[checkId]);
    const audit = {id:checkId,sessionProof:checker,report:report(checkId,'缺少验证。'),operationId:randomUUID()};
    await send(b,'complete',audit);
    await send(b,'complete',audit);
    const round = await send(admin,'state');
    assert.equal(round.tasks.filter(t=>t.id===checkId).length,1);
    assert.equal(find(round,checkId).deliveryVersion,1);
    assert.match(find(round,checkId).reports.r2,/缺少验证/);
    assert.equal(find(round,id).review,'pending');
    console.log('PASS independent review task, SQLite reopen, replay without duplicate dispatch or delivery');
    const verdict = {id,version:1,approved:false,comment:'请补充验证步骤'};
    await assert.rejects(send(b,'verifyTask',verdict),/发布者|权限/);
    await send(admin,'verifyTask',{id:checkId,version:1,approved:true,comment:'已核对'});
    await send(admin,'verifyTask',verdict);
    assert.equal(find(await send(admin,'state'),id).review,'revision');
    const fix = {id,report:report(id,'备份、重启、验证。'),operationId:randomUUID()};
    await assert.rejects(send(a,'complete',fix),/版本/);
    await send(a,'complete',{...fix,version:1});
    await assert.rejects(send(admin,'verifyTask',{id,version:1,approved:true}),/版本|状态/);
    await send(admin,'verifyTask',{id,version:2,approved:true,comment:'三项齐全'});
    const final = find(await send(admin,'state'),id);
    assert.equal(final.review,'accepted');
    assert.equal(final.deliveryVersion,2);
    assert.equal(final.reviews.length,2);
    assert.equal(final.reviews[1].author,'creator');
    console.log('PASS publisher-only acceptance, revision, stale verdict rejection and version 2 receipt');
  } finally {close();}
}
run().catch(err=>{console.error(err);process.exitCode=1});


