'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {isIPv4} = require('node:net');
const {DatabaseSync} = require('node:sqlite');
const {Conflict, BridgeError} = require('./store.cjs');

class LanStore {
  constructor(directory) {
    this.transport='lan';this.directory=directory;
    fs.mkdirSync(directory,{recursive:true,mode:0o700});
    this.db=new DatabaseSync(path.join(directory,'group.sqlite'));
    this.db.exec(`PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL;
      CREATE TABLE IF NOT EXISTS room(id INTEGER PRIMARY KEY CHECK(id=1),revision INTEGER NOT NULL,data TEXT);
      INSERT OR IGNORE INTO room VALUES(1,1,NULL);
      CREATE TABLE IF NOT EXISTS files(name TEXT PRIMARY KEY,body TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS secrets(id INTEGER PRIMARY KEY,key TEXT NOT NULL);`);
    for(const id of [1,2])this.db.prepare('INSERT OR IGNORE INTO secrets VALUES(?,?)').run(id,crypto.randomBytes(32).toString('hex'));
    this.adminKey=this.secret(1);
    this.privateKey=Buffer.from(this.secret(2),'hex');
  }
  secret(id){return this.db.prepare('SELECT key FROM secrets WHERE id=?').get(id).key}
  async snapshot(){
    const {revision,data}=this.db.prepare('SELECT revision,data FROM room WHERE id=1').get();
    const state=data?JSON.parse(data):null;
    if(state?.controlVersion){
      const g=require('./governance.cjs');
      const read=name=>JSON.parse(fs.readFileSync(path.join(this.directory,name),'utf8'));
      try{state.control=g.validate(read(g.files[0]));state.ruleDocs={host:read(g.files[1]),member:read(g.files[2])};
        if(state.ruleDocs.host?.role!=='host'||state.ruleDocs.member?.role!=='member')throw Error();
      }catch{throw new BridgeError(503,'群组状态或硬规则文件不可用，请恢复主机文件后重试')}
    }
    return {head:revision,state,branch:'local'};
  }
  audit(files){
    const dir=path.join(this.directory,'logs');fs.mkdirSync(dir,{recursive:true});
    for(const [name,row] of Object.entries(files)){
      const dest=path.join(dir,path.basename(name));fs.writeFileSync(dest,JSON.stringify(row),{flag:'wx',mode:0o600});
    }
  }
  async write(snap,state,files){
    const json=JSON.stringify(state);
    if(Buffer.byteLength(json)>32*1024*1024)throw new BridgeError(413,'群组数据已达本地容量上限');
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const result=this.db.prepare('UPDATE room SET revision=revision+1,data=? WHERE id=1 AND revision=?').run(json,snap.head);
      if(!result.changes)throw new Conflict();
      const put=this.db.prepare('INSERT OR REPLACE INTO files VALUES (?,?)'),del=this.db.prepare('DELETE FROM files WHERE name=?');
      for(const [name,body] of Object.entries(files)){
        if(body===null)del.run(name);else put.run(name,typeof body==='string'?body:JSON.stringify(body));
      }
      for(const name of require('./governance.cjs').files){
        const value=files['LanWork/'+name];if(!value)continue;
        const dest=path.join(this.directory,name),temp=dest+'.'+crypto.randomUUID()+'.tmp';
        fs.writeFileSync(temp,JSON.stringify(value),{mode:0o600});fs.renameSync(temp,dest);
      }
      const logs=Object.fromEntries(Object.entries(files).filter(([key])=>key.startsWith('LanWork/logs/')));
      if(Object.keys(logs).length)this.audit(logs);
      this.db.exec('COMMIT');
    }catch(e){this.db.exec('ROLLBACK');throw e}
  }
  close(){this.db.close()}
}
function privateIp(ip){
  if(!isIPv4(ip))return false;
  const [a,b]=ip.split('.').map(Number);
  return a===10||a===127||a===192&&b===168||a===172&&b>=16&&b<=31||a===169&&b===254;
}
module.exports={LanStore,privateIp};
