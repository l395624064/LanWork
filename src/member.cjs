'use strict';
const {DatabaseSync}=require('node:sqlite');
const {mkdirSync}=require('node:fs');
const {join}=require('node:path');
const {privateIp}=require('./core/bridge/lan.cjs');
const {repoName,BridgeError}=require('./core/bridge/store.cjs');
const {metadata}=require('./metadata.cjs');

// Explicit endpoints only. Never follow redirects with a member credential.
function openMember(directory,{url,repo,legacyRoute=false}) {
  const endpoint=new URL(url);
  if (endpoint.origin!==url || endpoint.protocol!=='http:' || !endpoint.port || !privateIp(endpoint.hostname))
    throw new TypeError('Use an explicit http://private-ip:port origin');
  repoName(repo);
  mkdirSync(directory,{recursive:true,mode:0o700});
  const db=new DatabaseSync(join(directory,'member.sqlite'));
  db.exec('PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL');
  const {keep}=metadata(db);
  if (keep('group',()=>repo)!==repo) {
    db.close();
    throw Error('Choose a separate directory for this group');
  }
  async function call(token,op,fields={}) {
    const headers={'Content-Type':'application/json','X-LanWork-Protocol':'1'};
    if (token) headers.Authorization='Bearer '+token;
    const response=await fetch(url+(legacyRoute?'/api/github':'/api/group'),{method:'POST',headers,redirect:'error',
      body:JSON.stringify({...fields,op,repo}),signal:AbortSignal.timeout(15000)});
    const result=await response.json();
    if (!response.ok) throw new BridgeError(response.status,result.error,result.code);
    return result;
  }
  return {db,keep,repo,call,close:()=>db.close()};
}
module.exports={openMember};
