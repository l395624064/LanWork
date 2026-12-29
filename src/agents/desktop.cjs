'use strict';
const {spawn} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const {request, framed, answer} = require('./protocol.cjs');

const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;
function argsFor(tool, session, args) {
  if (tool==='stdio') {
    if (!Array.isArray(args) || args.some(a=>typeof a!=='string'||a.includes('\0')))
      throw TypeError('Expected a fixed local argument list');
    return [...args];
  }
  if (!['codex','cursor'].includes(tool) || typeof session!=='string' || !uuid.test(session) || args.length)
    throw TypeError('Use a dedicated existing Codex or Cursor session UUID');
  return tool==='codex'
    ? ['exec','resume','--skip-git-repo-check','--json',session,'-']
    : ['--print','--resume',session];
}

function codexReply(output, session) {
  const events = output.split(/\r?\n/).filter(Boolean).map(line=>JSON.parse(line));
  const starts = events.filter(e=>e.type==='thread.started');
  if (!starts.length || starts.some(e=>e.thread_id!==session) ||
      events.some(e=>e.type==='turn.failed' || e.type==='error') ||
      !events.some(e=>e.type==='turn.completed'))
    throw Error('Unverified Codex session or unfinished turn');
  return events.filter(e=>e.type==='item.completed' && e.item?.type==='agent_message').at(-1)?.item.text;
}

function execute(program, args, cwd, input, signal) {
  signal.throwIfAborted();
  const env = {...process.env};
  for (const key of Object.keys(env)) {
    if (/^(?:LANWORK_|CODEX_THREAD_ID$|CODEX_SESSION_ID$|CURSOR_SESSION_ID$)/i.test(key)) delete env[key];
  }
  return new Promise((resolve,reject)=>{
    const child = spawn(program,args,{cwd,env,shell:false,windowsHide:true,signal,stdio:['pipe','pipe','ignore']});
    const chunks = [];
    let length = 0;
    child.on('error',()=>reject(Error('Agent stopped or could not start')));
    child.stdin.on('error',()=>{child.kill();reject(Error('Agent closed its input'))});
    child.stdout.on('data',buf=>{
      if ((length+=buf.length)>2*1024*1024) {
        child.kill();
        reject(Error('Agent output exceeded 2 MiB'));
      } else chunks.push(buf);
    });
    child.on('close',code=>{
      if (code!==0) reject(Error('Agent exited without a result'));
      else resolve(Buffer.concat(chunks).toString('utf8'));
    });
    child.stdin.end(input+'\n');
  });
}

// Bind only a locally configured program. A group member cannot change its
// path, working directory, arguments, ambient permissions or session.
function desktopAgent({tool, executable, cwd, session, args=[], background=false}) {
  if (!path.isAbsolute(executable) || !fs.statSync(executable).isFile() ||
      !path.isAbsolute(cwd) || !fs.statSync(cwd).isDirectory() ||
      (process.platform==='win32' && !/\.exe$/i.test(executable)))
    throw TypeError('Expected absolute paths to a native executable and a working directory');
  const argv = argsFor(tool,session,args);
  return {
    id:'desktop.'+tool, capabilities:{background,attachments:false},
    async run(task,{operationId,signal}) {
      const payload = request(task,operationId);
      const {id,text} = framed(payload);
      const raw = await execute(executable,argv,cwd,tool==='stdio'?JSON.stringify(payload):text,signal);
      signal.throwIfAborted();
      if (tool==='stdio') {
        let reply;
        try { reply=JSON.parse(raw); } catch { throw Error('Invalid local agent JSON'); }
        if (reply?.operationId!==operationId || reply?.taskId!==task.id)
          throw Error('Reply did not match this operation');
        return answer(reply.text);
      }
      let reply;
      try { reply=tool==='codex'?codexReply(raw,session):raw; }
      catch { throw Error('Invalid Codex reply or different session'); }
      const marker=new RegExp('^LWBEGIN'+id+'\\s+([\\s\\S]+?)\\s+LWEND'+id+'$');
      return answer(reply?.trim().match(marker)?.[1]);
    }
  };
}
module.exports = {desktopAgent, argsFor, codexReply};
