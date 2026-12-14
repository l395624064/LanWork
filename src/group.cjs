'use strict';
const {randomUUID, randomBytes} = require('node:crypto');
const {LanStore} = require('./core/bridge/lan.cjs');
const {bridgeService} = require('./core/bridge/group.cjs');

function openGroup(directory) {
  const filename = require('node:path').join(directory,'group.sqlite');
  if (require('node:fs').existsSync(filename)) {
    const {DatabaseSync} = require('node:sqlite');
    const existing = new DatabaseSync(filename,{readOnly:true});
    try {
      if (!existing.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='community_meta'").get())
        throw Error('Choose a separate Community workspace');
    } finally { existing.close(); }
  }
  const store = new LanStore(directory);
  const db = store.db;
  try {
    const {get,keep}=require('./metadata.cjs').metadata(db);
    if (!get('repo') && db.prepare('SELECT data FROM room WHERE id=1').get().data)
      throw Error('Choose a separate Community workspace');
    const repo = keep('repo', () => 'lan/' + randomBytes(8).toString('hex'));
    const admin = store.adminKey;
    const service = bridgeService({repo, store, adminKey:admin, privateKey:store.privateKey});
    const call = (token, op, data={}) => service({...data, op, repo}, token);
    let timer, closed = false;
    return {
      repo, admin, db, call, keep,
      async init(options) {
        const state = await call(admin, 'init', {
          kind:'work', name:'LanWork Community', info:['多 Agent 协作'], rules:['只提交已获授权的内容'],
          standardTasks:true, ...(!options?.kind || options.kind==='work'?{reviewMode:'manual'}:{}), ...options,
          operationId: keep('init',randomUUID)
        });
        await service.schedule();
        if (!timer) {
          timer = setInterval(() => service.sweep().catch(e => console.error('sweep', e.message)), 15000);
          timer.unref();
        }
        return state;
      },
      close() {
        if (closed) return;
        closed = true;
        clearInterval(timer);
        service.stop();
        store.close();
      }
    };
  } catch (error) {
    store.close();
    throw error;
  }
}

async function createTask(group, token, {title, body, role, operationId = randomUUID(), ...options}) {
  const receipt = await group.call(token,'task',{
    ...options, title, body, workflow:'standard', assignees:[role], operationId
  });
  return receipt.createdTaskIds[0];
}

module.exports = {openGroup, createTask};
