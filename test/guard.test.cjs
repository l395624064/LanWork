'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {randomUUID} = require('node:crypto');
const {workspace}=require('./support.cjs');
const {createTask}=require('..');

test('group policy is admin-only, persists, and checks revision and delivery requirements',async t=>{
  const w=await workspace(t);
  const guard6={noFiles:true,noTransfer:true,perMinute:8};
  const configure=(actor,settings,guard6Base={})=>w.group.call(actor,'groupSettings',{guard6:settings,guard6Base});
  await assert.rejects(configure(w.one,guard6),{status:403});
  await assert.rejects(configure(w.group.admin,{perMinute:0}),{status:400});
  await configure(w.group.admin,guard6);
  await assert.rejects(configure(w.group.admin,{}),{status:409});
  await w.reopen();
  assert.deepEqual({...((await w.state()).groupSettings.guard6)},guard6);
  await assert.rejects(w.task('附件',{deliveryRequirement:'image'}),{status:403});
  await assert.rejects(w.task('关联',{parentId:randomUUID()}),{status:403});
  await w.task('文字');
});

test('a replayed successful dispatch consumes no extra allowance and does not create duplicate tasks',async t=>{
  const w=await workspace(t);
  await w.group.call(w.group.admin,'groupSettings',{guard6:{perMinute:1}});
  const op=randomUUID();
  const id=await w.task('一',{operationId:op});
  assert.equal(await w.task('一',{operationId:op}),id);
  await assert.rejects(w.task('二'),{status:429});
  await createTask(w.group,w.two,{role:'r1',title:'不同发布者',body:'内容'});
  assert.equal((await w.state()).tasks.length,2);
});
