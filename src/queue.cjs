'use strict';
const {randomBytes, randomUUID, createHash} = require('node:crypto');
const {checkAdapter, normalize, report} = require('./adapter.cjs');
const {cited} = require('./core/bridge/knowledge.cjs');

const active = "('waiting','working','sending','ready')";
function capacity(n) {
  if (!Number.isInteger(n) || n < 1 || n > 10) throw new RangeError('capacity must be 1–10');
  return n;
}

class AgentQueue {
  constructor(group, token, adapter, options={}) {
    this.adapter = checkAdapter(adapter);
    this.db = group.db;
    this.call = (op, data) => group.call(token,op,data);
    this.key = createHash('sha256').update(group.repo+'\0'+token).digest('hex');
    this.timeout = options.timeout ?? 60000;
    if (!Number.isInteger(this.timeout) || this.timeout < 1 || this.timeout > 2147483647) throw new RangeError('timeout');
    this.proof = group.keep('session.'+this.key,()=>randomBytes(32).toString('hex'));
    this.db.exec(
      'CREATE TABLE IF NOT EXISTS agents(binding TEXT PRIMARY KEY,paused INTEGER,capacity INTEGER);'+
      'CREATE TABLE IF NOT EXISTS jobs(seq INTEGER PRIMARY KEY,binding TEXT,id TEXT,version INTEGER,'+
      'operation TEXT UNIQUE,phase TEXT,answer TEXT,error TEXT,UNIQUE(binding,id,version))'
    );
    this.db.prepare('INSERT OR IGNORE INTO agents VALUES(?,0,?)').run(this.key,capacity(options.capacity??2));
  }

  status() {
    const {paused,capacity} = this.db.prepare('SELECT * FROM agents WHERE binding=?').get(this.key);
    const jobs = this.db.prepare('SELECT seq,id,version,operation,phase,error FROM jobs WHERE binding=? ORDER BY seq').all(this.key);
    return {id:this.adapter.id, capabilities:this.adapter.capabilities, paused:!!paused, capacity, jobs};
  }

  pause(value=true) {
    this.db.prepare('UPDATE agents SET paused=? WHERE binding=?').run(value?1:0,this.key);
  }

  setCapacity(n) {
    this.db.prepare('UPDATE agents SET capacity=? WHERE binding=?').run(capacity(n),this.key);
  }

  _reserve(id, version, retry) {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const op = this._insert(id,version,retry);
      this.db.exec('COMMIT');
      return op;
    } catch(e) {
      this.db.exec('ROLLBACK');
      throw e;
    }
  }

  _insert(id, version, retry) {
    const existing = this.db.prepare('SELECT * FROM jobs WHERE binding=? AND id=? AND version=?').get(this.key,id,version);
    if (existing && !retry) return existing.operation;
    if (retry && (!existing || !['failed','delivery_error','interrupted'].includes(existing.phase)))
      throw new Error('Not retryable');
    const {n} = this.db.prepare('SELECT count(*) AS n FROM jobs WHERE binding=? AND phase IN '+active).get(this.key);
    const {capacity} = this.db.prepare('SELECT capacity FROM agents WHERE binding=?').get(this.key);
    if (n >= capacity) throw new Error('Queue full');
    const op = existing?.operation ?? randomUUID();
    if (retry) this._mark(op,existing.answer?'ready':'waiting',null,existing.answer);
    else this.db.prepare('INSERT INTO jobs(binding,id,version,operation,phase) VALUES(?,?,?,?,?)')
      .run(this.key,id,version,op,'waiting');
    return op;
  }

  enqueue(id, version=0) {
    if (typeof id!=='string'||!id||!Number.isSafeInteger(version)||version<0) throw new TypeError('task id/version');
    return this._reserve(id,version,false);
  }

  retry(id, version=0) { return this._reserve(id,version,true); }

  _mark(op, phase, error=null, answer=null) {
    this.db.prepare('UPDATE jobs SET phase=?,error=?,answer=? WHERE operation=? AND binding=?')
      .run(phase,error,answer,op,this.key);
  }

  // Call only after the previous worker has stopped. Never repeat unknown external side effects.
  async recover() {
    if (this.busy) throw new Error('Worker active');
    for (const job of this.status().jobs) {
      if (job.phase==='sending') {
        this.db.prepare("UPDATE jobs SET phase='ready' WHERE operation=?").run(job.operation);
      } else if (job.phase==='working') {
        await this._park(job);
        this._mark(job.operation,'interrupted','上次运行中断，请核对外部执行结果后重试');
      }
    }
  }

  async _park(job) {
    if (job.version) return;
    try { await this.call('sessionRelease',{id:job.id, sessionProof:this.proof, park:true}); }
    catch (err) { if (![403,409].includes(err.status)) throw err; }
  }

  async _run(task, job, state) {
    const adapter = this.adapter;
    const files=[];
    if (adapter.capabilities.attachments) {
      for (const {id} of task.inputFiles??[]) files.push(await this.call('downloadFile',{id}));
    } else if (task.inputFiles?.length || task.deliveryRequirement==='image') throw Error('Unsupported attachments');
    // Only the explicit group references in the task can be exposed to this adapter.
    const refs = adapter.capabilities.knowledge ? cited(state,task.body) : [];
    const citations = Object.fromEntries(refs.map(ref=>[ref.id,ref.fingerprint]));
    const controller = new AbortController();
    let timer;
    const timeout = new Promise((_,reject)=>{
      timer=setTimeout(()=>{
        const err = Error('Adapter timeout');
        controller.abort(err);
        reject(err);
      },this.timeout);
    });
    const {id, title, body, from, deliveryRequirement} = task;
    const input = {id,title,body,from,deliveryRequirement,version:job.version,
      feedback:job.version ? task.reviews?.at(-1)?.comment : undefined};
    if (adapter.capabilities.attachments) input.files = files;
    if (adapter.capabilities.knowledge) {
      input.knowledge = refs.map(ref=>{
        const {title,scope,body,source,location} = state.knowledge.find(item=>item.id===ref.id).entry;
        return {id:ref.id,title,scope,body,source,location};
      });
    }
    try {
      const context = {operationId:job.operation, signal:controller.signal};
      const run = async()=>{
        if (!this.connected) {
          await adapter.connect?.({signal:controller.signal});
          controller.signal.throwIfAborted();
          this.connected = true;
        }
        return adapter.run(input,context);
      };
      const result = normalize(await Promise.race([run(),timeout]),adapter.capabilities);
      // Save the exact fingerprints alongside the answer, even across a lost receipt.
      const used = cited(state, report(task.id,result), citations, true);
      if (used.length) result.citations = Object.fromEntries(used.map(ref=>[ref.id,ref.fingerprint]));
      return result;
    } finally { clearTimeout(timer); }
  }

  // Opt-in automatic intake. Leave open calls for volunteers and declined tasks alone.
  async poll(options={}) {
    if (this.busy || this.db.prepare('SELECT paused FROM agents WHERE binding=?').get(this.key).paused || (!options.foreground && !this.adapter.capabilities.background)) return null;
    const state = await this.call('pollTasks');
    const me=state.me || 'creator';
    if (state.needsRulesConfirmation) throw Error('Please accept the latest group rules first');
    for (const task of state.tasks) {
      if (task.flow!=='standard' || !task.assignees.includes(me) || task.declined.includes(me)) continue;
      const revision=task.review==='revision';
      if (!revision && task.status!=='open') continue;
      try { this.enqueue(task.id,revision?task.deliveryVersion:0); }
      catch(e) { if(e.message==='Queue full') break; throw e; }
    }
    return this.tick(options);
  }

  async tick({foreground=false}={}) {
    if (this.busy || (!foreground && !this.adapter.capabilities.background)) return null;
    this.busy = true;
    try {
      const job = this.db.prepare(
        "UPDATE jobs SET phase=CASE WHEN answer IS NULL THEN 'working' ELSE 'sending' END "+
        "WHERE seq=(SELECT seq FROM jobs WHERE binding=? AND phase IN ('waiting','ready') ORDER BY seq LIMIT 1) "+
        'AND (SELECT paused FROM agents WHERE binding=?)=0 '+
        "AND NOT EXISTS(SELECT 1 FROM jobs WHERE binding=? AND phase IN ('working','sending')) RETURNING *"
      ).get(this.key,this.key,this.key);
      if (!job) return null;
      return await this._process(job);
    } finally { this.busy=false; }
  }

  async _process(job) {
    const {id,version,operation} = job;
    let answer = job.answer;
    try {
      if (!answer) {
        const state = await this.call('state');
        const task = state.tasks.find(t=>t.id===id);
        if (!task || !task.assignees.includes(state.me || 'creator') || task.flow!=='standard')
          throw Error('Task unavailable for this role');
        if (version) {
          if (task.review!=='revision' || task.deliveryVersion!==version) throw Error('Stale revision');
        } else {
          try {
            await this.call('sessionClaim',{id,queue:true,sessionProof:this.proof});
          } catch (error) {
            // A serial slot was held by another worker. No claim was made and
            // no adapter ran. Keep this operation and its original FIFO order.
            // Older protocol-1 hosts return the exact message without a code.
            if (error.status!==409 || (error.code!=='LW-SERIAL-BUSY' &&
                error.message!=='当前串行范围内已有任务由另一位执行者处理')) throw error;
            this._mark(operation,'waiting');
            return null;
          }
        }
        answer = JSON.stringify(await this._run(task,job,state));
        this._mark(operation,'sending',null,answer);
      }
      // A transport failure can happen before or after commit. Reclaim only undelivered work.
      if (job.answer && !version) {
        const state = await this.call('state');
        const current = state.tasks.find(t=>t.id===id);
        if (current && !['closed','done'].includes(current.status)) {
          await this.call('sessionClaim',{id,queue:true,sessionProof:this.proof});
        }
      }
      const result = JSON.parse(answer);
      const state = await this.call('complete',{id,operationId:operation,
        ...(version ? {version} : {sessionProof:this.proof}), report:report(id,result), files:result.files, citations:result.citations});
      const receipt = state.tasks.find(t=>t.id===id);
      if (!receipt?.done?.includes(state.me || 'creator')) throw Error('Delivery not confirmed');
      this._mark(operation,'delivered',null,answer);
      return {id,version:receipt.deliveryVersion,operation,phase:'delivered'};
    } catch (error) {
      // Bad output is repairable with a new run. An uncertain receipt must reuse the exact answer.
      const uncertain = answer && ![400,413].includes(error.status);
      let phase = uncertain ? 'delivery_error' : 'failed';
      let message = String(error.message ?? error).slice(0,240);
      if (!version) {
        try { await this._park(job); }
        catch { phase=uncertain?'delivery_error':'interrupted'; message+=' · 请检查任务占用'; }
      }
      this._mark(operation,phase,message,uncertain?answer:null);
      return {id,operation,phase,error:message};
    }
  }

  async disconnect() {
    if (this.busy) throw new Error('Worker active');
    if (this.connected) await this.adapter.disconnect?.();
    this.connected = false;
  }
}
module.exports = {AgentQueue};
