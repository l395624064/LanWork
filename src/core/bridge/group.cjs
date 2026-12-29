'use strict';
const crypto = require('node:crypto');
const {promisify} = require('node:util');
const {BridgeError, Conflict, repoName, ROOT} = require('./store.cjs');
const games = require('../game-rules.js');
const collab = require('./collab.cjs');
const topics = require('./discussion.cjs');
const knowledge = require('./knowledge.cjs');
const gomoku = require('./gomoku.cjs');
const scrypt=promisify(crypto.scrypt);
const fail=(status,message)=>{throw new BridgeError(status,message)};
const digest=value=>crypto.createHash('sha256').update(value).digest();
const equal=(a,b)=>crypto.timingSafeEqual(digest(a),digest(b));

function string(value,max,field,blank=false){
  if(typeof value!=='string'||value.length>max||(!blank&&!value.trim()))fail(400,field+'缺失或过长');
  return value.trim();
}
function notices(value){
  if(!Array.isArray(value)||value.length<1||value.length>30)fail(400,'两种公示均须填写 1–30 条');
  return value.map(v=>string(v,1200,'公示条目'));
}
function initialNotices(data){
  if(!['work','discussion','game'].includes(data.kind))fail(400,'必须选择有效的群组类型');
  if(data.kind!=='game'){
    if(Object.hasOwn(data,'gameId'))fail(400,'只有游戏群组可以选择游戏规则模块');
    return {info:notices(data.info),rules:notices(data.rules)};
  }
  const selected=Object.hasOwn(data,'gameId');
  const game=games.get(selected?data.gameId:'gomoku');
  if(!game)fail(400,'请选择已有的游戏规则模块');
  return {
    gameId:game.id,gameVersion:game.version,
    info:notices(selected&&data.info===undefined?game.info:data.info),
    rules:notices(selected&&data.rules===undefined?game.rules:data.rules)
  };
}
function password(value){
  if(value==null)return '';
  if(typeof value!=='string'||value.length>256)fail(400,'密码最多 256 个字符');
  return value;
}
async function pwHash(secret){
  if(!secret)return null;
  const salt=crypto.randomBytes(16).toString('hex');
  const hash=await scrypt(secret,salt,32);
  return {salt,hash:hash.toString('hex')};
}
async function checkPassword(secret,record){
  if(record){
    const hashed=await scrypt(password(secret),record.salt,32);
    if(!crypto.timingSafeEqual(hashed,Buffer.from(record.hash,'hex')))fail(403,'群组密码不正确');
  }
}

function seal(message,ctx,key){
  const iv=crypto.randomBytes(12);
  const cipher=crypto.createCipheriv('aes-256-gcm',key,iv);
  cipher.setAAD(Buffer.from(JSON.stringify(ctx)));
  const bytes=Buffer.concat([cipher.update(message,'utf8'),cipher.final()]);
  return {iv:iv.toString('base64'),tag:cipher.getAuthTag().toString('base64'),data:bytes.toString('base64')};
}
function open(record,repo,key){
  try{
    const {id,from,to,time,box}=record, decipher=crypto.createDecipheriv('aes-256-gcm',key,Buffer.from(box.iv,'base64'));
    decipher.setAAD(Buffer.from(JSON.stringify([repo,id,from,to,time])));
    decipher.setAuthTag(Buffer.from(box.tag,'base64'));
    const text=Buffer.concat([decipher.update(Buffer.from(box.data,'base64')),decipher.final()]).toString('utf8');
    return {id,from,to,time,text};
  }catch{fail(503,'私聊数据无法解密，请创建者核对原桥接密钥');}
}
function rulesVersion(state){
  // Existing groups recorded this digest in role cards before the separate rules version existed.
  return state.rulesVersion??digest(JSON.stringify([state.info,state.rules])).toString('hex');
}
function validateConfirmation(data,version){
  if(data.rulesVersion!==version)fail(409,'规则已更新，请重新读取并确认目前的规则公示');
  if(data.acceptedRules!==true)fail(400,'请先确认已阅读目前的规则公示');
}
function recordConfirmation(role,version,time,changes){
  if(!Object.hasOwn(role,'claimedAt'))role.claimedAt=role.acceptedAt??null;
  role.acceptedVersion=version;
  role.acceptedAt=time;
  changes[ROOT+'/角色/'+role.name+'.json']=collab.publicCard(role);
}
function publicRoles(state){
  return state.roles.map(({id,name,hash,profile,disabled})=>({id,name,claimed:!!hash,...(profile?{profile}:{}),...(disabled?{disabled:true}:{})}));
}
const forum=require('./forum.cjs');
const team=require('./team.cjs');
const governance=require('./governance.cjs');
function groupDetails(state){
  const {name,kind,info,rules}=state;
  const details={name,kind,info,rules,rulesVersion:rulesVersion(state),noticeVersion:state.noticeVersion??1};
  if(kind==='discussion')details.discussionVersion=state.forum?2:1;
  if(kind==='game'&&state.gameId){details.gameId=state.gameId;details.gameVersion=state.gameVersion;}
  return details;
}
function allowed(state,token,adminKey){
  const admin=!!token&&equal(token,adminKey);
  const hash=digest(token||'').toString('hex');
  const role=state.roles.find(r=>r.hash&&equal(r.hash,hash));
  if(!admin&&!role&&token&&state.repo.startsWith('lan/')&&state.roles.some(r=>r.retiredHashes?.includes(hash)))
    fail(401,'角色卡已被收回，请使用新邀请重新领取');
  if(!admin&&!role)fail(401,'需要有效的匿名角色凭据或创建者管理密钥');
  return {admin,me:role?.id||null};
}
function roomView(state,user,key){
  if(user.admin)user={admin:true,me:null};
  const {repo,tasks}=state;
  const details=groupDetails(state),role=state.roles.find(r=>r.id===user.me);
  // Filter and decrypt with the original authenticated fields first. A former
  // correspondent is a display label only, never a current seat or recipient.
  const priv=state.private.slice(role?.privateStart||0).filter(m=>m.from===user.me||m.to===user.me).map(m=>{
    const item=open(m,repo,key);
    if(m.formerFrom)item.from=m.formerFrom;
    if(m.formerTo)item.to=m.formerTo;
    return item;
  });
  const animalKeys=Object.values(globalThis.LanWorkAnimals).flatMap(Object.keys);
  const cards=tasks.map(task=>{
    const data=state.kind==='discussion'?{...topics.topicView(task)}:{...task};
    if(data.formerPeople){data.cardPeople=data.formerPeople;delete data.formerPeople}
    if(state.groupSettings?.showTaskPeople===false){
      data.cardPeople=Object.fromEntries([...new Set(['creator',task.from,...Object.keys(task.formerPeople||{}),...task.assignees,...(task.posts||[]).flatMap(p=>[p.from,p.replyTo]).filter(Boolean)])].map(id=>{
        const n=crypto.createHmac('sha256',key).update(JSON.stringify([state.repo,task.id,id])).digest().readUInt32BE();
        return [id,{name:'匿名',animal:animalKeys[n%animalKeys.length]}];
      }));
    }
    return data;
  });
  return {repo,...details,outputPolicy:collab.outputPolicy(user.admin?state.hostOutputPolicy:role?.outputPolicy),
    groupSettings:collab.settingsView(state,user.admin,key),publicTest:!!state.publicTest,needsRulesConfirmation:!!role&&role.acceptedVersion!==details.rulesVersion,
    ...(gomoku.available(state)?{board:gomoku.view(state.board),gameActor:user.admin?'creator':user.me}:{}),
    ...(state.controlVersion?{control:governance.effective(state),hardRules:user.admin?{host:state.ruleDocs.host,member:state.ruleDocs.member}:{member:state.ruleDocs.member}}:{}),
    tasks:cards,reportTemplate:collab.reportTemplate('{{任务编号}}'),...user,taskActor:user.admin?'creator':user.me,knowledge:knowledge.visible(state,user),roles:publicRoles(state),public:state.public,private:priv};
}
function gameView(state,user){
  if(!gomoku.available(state))fail(409,'此群未启用五子棋');
  const role=state.roles.find(r=>r.id===user.me),version=rulesVersion(state);
  return {repo:state.repo,name:state.name,kind:state.kind,gameId:state.gameId,gameVersion:state.gameVersion,
    board:gomoku.view(state.board),roles:publicRoles(state),rulesVersion:version,...user,gameActor:user.admin?'creator':user.me,
    needsRulesConfirmation:!!role&&role.acceptedVersion!==version,
    groupSettings:{hostCard:state.groupSettings?.hostCard,playersFirst:state.groupSettings?.playersFirst!==false,paused:!!state.groupSettings?.paused,dissolved:!!state.groupSettings?.dissolved}};
}
function changesForInit(state,id,time){
  const changes={
    [ROOT+'/信息公示/公示.json']:state.info,[ROOT+'/规则公示/规则.json']:state.rules,
    [ROOT+'/对话记录(公)/.gitkeep']:'',[ROOT+'/对话记录(私)/.gitkeep']:'',[ROOT+'/任务/.gitkeep']:''
  };
  team.init(state,changes,time);
  Object.assign(changes,governance.documents(state));
  for(const role of publicRoles(state))changes[ROOT+'/角色/'+role.name+'.json']=role;
  if(state.kind==='discussion'&&!state.forum){
    const task=collab.createTask(state,{admin:true},{title:'根据群组公示提出讨论建议',
      ...(state.standardTasks?{workflow:'standard'}:{}),
      body:'请阅读本群的信息公示和规则公示，提出你的观点、依据或需要澄清的问题。',audience:'all'},id,time);
    task.systemKind='opening';
    changes[topics.taskPath(task)]=task;
  }
  if(gomoku.available(state)){
    state.board=gomoku.newRound();
    changes[ROOT+'/对局/1.json']=state.board;
  }
  return changes;
}
const ROLE_WRITES=new Set(['forum','teamRemark','checkin','message','task','discuss','complete','start','accept','game','sessionClaim','sessionRelease',...collab.flowOps]);
const OPS=new Set(['sessionRetire','reassignTask','probe','init','governance','leaveGroup','pollTasks','cards','claim','state','presence','gameState','confirmRules','notices','readNotice','close','delete','downloadFile','outputPolicy',...collab.settingsOps,...ROLE_WRITES]);
function roleBusy(state,r){
  return state.tasks.some(t=>t.status==='done'?t.review==='revision'&&t.assignees.includes(r.id):
    t.status!=='closed'&&!t.done.includes(r.id)&&
      (t.started.includes(r.id)||t.accepted?.includes(r.id)||t.sessionOwners?.[r.id]))||
    (state.board?.phase==='playing'&&[state.board.black,state.board.white].includes(r.id));
}
function handBackRevision(t){
  if(t.review!=='revision'||!t.assignees.some(id=>t.formerPeople?.[id]))return;
  // A supplement cannot be filed from a retired identity. Retain that author's
  // report and files under their historical ID while opening a new assignment.
  for(const key of ['assignees','accepted','started','declined','done']){
    if(t[key])t[key]=t[key].filter(id=>!t.formerPeople?.[id]);
  }
  t.reassign=true;t.openClaim=false;t.status='open';
  delete t.review;delete t.waitingFor;
}
// A seat can be claimed again immediately. Keep historical signatures independent
// of the reusable seat ID, including previous posts and submitted files.
function transferParticipation(state,r,changes){
  const who=r.id,former=who+'@'+crypto.randomUUID();
  const member=team.roster(state).find(m=>m.id===who);
  const identity={name:(member.remark||member.roleName)+'（已退出）',animal:member.animal};
  for(const t of state.tasks){
    const finished=t.status==='closed'||(t.status==='done'&&!['pending','revision'].includes(t.review));
    const assigned=t.assignees.includes(who);
    const participated=[...(t.posts||[]),...(t.history||[]),...(t.reviews||[])];
    if(!assigned&&t.from!==who&&!t.sessionOwners?.[who]&&!t.reports?.[who]&&
       !participated.some(row=>[row.role,row.from,row.replyTo,row.author].includes(who)))continue;
    (t.formerPeople??={})[former]=identity;
    if(t.from===who){
      if(finished)t.from=former;
      else {t.originalFrom=former;t.from='creator'}
    }
    if(t.sessionOwners)delete t.sessionOwners[who];
    for(const row of participated)for(const key of ['role','from','author','replyTo'])if(row[key]===who)row[key]=former;
    for(const key of ['reports','reportLayout','reportReferences','outputFiles']){
      if(!Object.hasOwn(t[key]||{},who))continue;
      t[key][former]=t[key][who];delete t[key][who];
    }
    if(t.reports?.[former]){
      const path=id=>ROOT+'/任务/'+t.id+'/'+(t.reportLayout?.[former]===2?id+'/执行报告.md':id+'-任务报告.md');
      changes[path(former)]=t.reports[former];changes[path(who)]=null;
    }
    const submitted=t.done.includes(who);
    for(const key of ['assignees','accepted','started','declined','done']){
      if(t[key])t[key]=t[key].flatMap(id=>id!==who?[id]:submitted||finished?[former]:[]);
    }
    if(assigned&&state.kind==='work'&&!finished)handBackRevision(t);
    if(assigned&&!finished&&!submitted){
      if(state.kind==='work'&&!t.systemKind){
        t.reassign=true;t.openClaim=false;t.status='open';delete t.waitingFor;
        if(t.workflow==='reviewed'){
          t.phase=t.body?'review':'draft';t.progress=0;t.plan=[];
        }
      }else if(!t.assignees.length)t.status='closed';
      else if(t.assignees.every(id=>t.done.includes(id)))t.status='done';
    }
    changes[ROOT+'/任务/'+t.id+'.json']=t;
  }
  for(const m of state.public)if(m.from===who){
    m.from=identity.name;
    changes[ROOT+'/对话记录(公)/'+m.id+'.json']=m;
  }
  for(const m of state.private){
    if(m.from===who&&!m.formerFrom)m.formerFrom=identity.name;
    if(m.to===who&&!m.formerTo)m.formerTo=identity.name;
  }
  for(const event of state.board?.events||[])if(event.role===who)event.role=identity.name;
  for(const key of Object.keys(state.receipts||{}))if(key.split('/')[1]===who)delete state.receipts[key];
  if(state.board?.players)for(const side of ['black','white'])if(state.board.players[side]===who)state.board.players[side]=former;
  for(const item of state.knowledge||[])if(item.owner===who)item.owner=former;
}
function releaseSeat(state,r,time,reason,changes){
  forum.leave(state,r.id);
  transferParticipation(state,r,changes);
  (r.retiredHashes??=[]).push(r.hash);
  team.clear(state,r,changes);r.hash=null;r.privateStart=state.private.length;
  for(const field of ['claimedAt','acceptedVersion','acceptedAt','profile','outputPolicy','left'])delete r[field];
  for(const task of state.tasks){
    if(!task.sessionOwners?.[r.id])continue;
    delete task.sessionOwners[r.id];changes[ROOT+'/任务/'+task.id+'.json']=task;
  }
  if(state.board){
    if(state.board.spectators)delete state.board.spectators[r.id];
    if(state.board.presence)delete state.board.presence[r.id];
    for(const side of ['black','white'])if(state.board[side]===r.id){
      if(state.board.phase==='playing'){
        state.board.phase='finished';
        state.board.result=side==='black'?'white':'black';
        state.board.endReason='棋手退出群组';
      }
      state.board[side]=null;
      state.board.revision++;
    }
    state.board.socialRevision++;
    changes[ROOT+'/对局/'+state.board.round+'.json']=state.board;
  }
  changes[ROOT+'/角色/'+r.name+'.json']=collab.publicCard(r);
}
function bridgeService({repo,store,adminKey,privateKey}){
  repo=repoName(repo);
  if(store.transport!=='lan')fail(400,'需要局域网存储');
  const local=true;
  if(typeof adminKey!=='string'||adminKey.length<32)throw Error('LANWORK_ADMIN_KEY 需要至少 32 个字符');
  if(!Buffer.isBuffer(privateKey)||privateKey.length!==32)throw Error('LANWORK_PRIVATE_KEY 须为 32 随机字节的 base64 编码');
  const keyCheck=crypto.createHmac('sha256',privateKey).update('LanWork private archive:'+repo).digest('hex');
  const network=require('./presence.cjs').tracker();
  function eligibility(state,r){
    const offlineSeconds=network.offlineSeconds(r.id);
    const reclaimReason=!local?'此连接方式不支持回收':!r.hash?'角色未领取':
      r.disabled&&!r.left?'角色已被停用':network.isOnline(r.id)?'角色仍在线':
      roleBusy(state,r)?'角色有未完成的任务或对局':
      offlineSeconds<60?'离线满 1 分钟后可回收':'';
    return {offlineSeconds,canReclaim:!reclaimReason,reclaimReason};
  }
  function reclaim(state,roles,time,changes,reason){
    for(const r of roles){
      delete r.disabled;
      releaseSeat(state,r,time,reason,changes);
    }
      state.groupSettings.inviteNonce=crypto.randomBytes(16).toString('hex');
      delete state.groupSettings.invite;
    topics.syncAudience(state,changes);forum.changed(state);
  }
  async function settle(snap){
    if(!snap.state?.forum||snap.state.keyCheck!==keyCheck||!forum.expire(snap.state))return false;
    try{await store.write(snap,snap.state,{})}catch(e){if(!(e instanceof Conflict))throw e}
    return true;
  }
  // Keep the server-issued task numbers on a retry, even after a participant leaves.
  function taskResult(state,user,firstId){
    const ids=state.taskBatches?.[firstId]||[firstId];
    return {...view(state,user,privateKey),createdTaskId:firstId,createdTaskIds:ids};
  }
  async function sweep(snap){
    if(await settle(snap))return true;
    const state=snap.state,minutes=state?.groupSettings?.autoReclaimMinutes;
    const novice=state?.groupSettings?.novice===true&&state.kind==='work';
    if(!local||state?.keyCheck!==keyCheck||state.groupSettings?.dissolved||
       (!novice&&(!Number.isInteger(minutes)||minutes<=0)))return false;
    const due=state.roles.filter(r=>{
      if(novice)return !!r.hash&&!r.disabled&&!r.left&&!network.isOnline(r.id)&&network.offlineSeconds(r.id)>180;
      const info=eligibility(state,r);
      return info.canReclaim&&info.offlineSeconds>=minutes*60;
    });
    if(!due.length)return false;
    const changes={};
    for(const r of due){
      const audit=governance.audit('reclaimRole',null,r.id);
      Object.assign(changes,audit(1,0),audit(2,1));
    }
    if(novice&&due.some(r=>network.isOnline(r.id)))return false;
    reclaim(state,due,new Date().toISOString(),changes,novice?'novice-offline':'automatic');
    try{await store.write(snap,state,changes)}
    catch(error){if(error instanceof Conflict)return true;throw error}
    for(const r of due)network.forget(r.id);
    return true;
  }
  function view(state,user,key){
    const result=roomView(state,user,key);team.decorate(state,result);forum.view(state,result);
    if(local)result.groupSettings.autoReclaimMinutes=state.groupSettings?.autoReclaimMinutes??0;
    if(local&&user.admin)for(const [i,r] of state.roles.entries()){
      if(r.left)result.roles[i].left=true;
      if(r.claimedAt)result.roles[i].claimedAt=r.claimedAt;
    }
    return result;
  }
  if(local){
    let alarm;
    execute.schedule=async()=>{
      clearTimeout(alarm);
      const snap=await store.snapshot(),f=snap.state?.forum;
      if(!f?.deadline||f.end)return;
      if(await settle(snap))return execute.schedule();
      alarm=setTimeout(()=>execute.schedule().catch(()=>{}),Math.max(1,Math.min(2147483647,f.deadline-Date.now())));
      alarm.unref();
    };
    execute.stop=()=>clearTimeout(alarm);
    execute.sweep=async()=>sweep(await store.snapshot());
    execute.resetGrace=network.resetGrace;
  }
  return execute;
  async function execute(d,token=''){
    let finish,record;
    async function begin(user){
      if(record||!store.audit||!governance.codes[d.op]||d.op==='init')return;
      const pair=governance.audit(d.op,user.admin?null:user.me,d.id);
      await store.audit(pair(1,0));record=pair;return true;
    }
    try{return await handle(d,token,(user,transfer)=>{
      const id=user.me||'creator';
      if(transfer&&!finish)finish=network.begin(id);else network.active(id);
    },begin).then(async result=>{if(record)await store.audit(record(2,1));return result},
      async error=>{if(record)await store.audit(record(2,[401,403,409,410].includes(error.status)?3:2));throw error})}finally{if(finish)finish()}
  };
  async function handle(d,token,touch,begin){
    if(!d||(!OPS.has(d.op)&&!knowledge.operations.has(d.op)))fail(400,'未知操作');
    if(local){
      const requested=typeof d.repo==='string'?d.repo.trim().toLowerCase():'';
      if(requested!==repo)fail(403,'此局域网成员入口的群组代号与主机不一致，请重新复制群主的链接');
    }
    if(d.op==='gameState'&&!token)fail(401,'请先验证群主身份或领取角色卡');
    if(d.op==='init'&&!equal(token,adminKey))fail(403,local?'请使用本机服务窗口显示的创建者管理密钥建群':'仅创建者可初始化仓库');
    if(d.op==='init'&&d.operationId!==undefined&&
       !(typeof d.operationId==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(d.operationId)))fail(400,'创建请求编号无效');
    if(d.op==='init'&&d.seatCount!==undefined)fail(400,'请使用局域网角色卡');
    if(d.op==='init'&&d.playersFirst!==undefined&&(d.kind!=='game'||typeof d.playersFirst!=='boolean'))
      fail(400,'棋手优先仅适用于游戏群，请选择开启或关闭');
    if(d.op==='init'&&d.reviewMode!==undefined&&(d.kind!=='work'||!['auto','manual'].includes(d.reviewMode)))
      fail(400,'任务验收方式无效');
    const novice=d.op==='init'&&local&&d.kind==='work'&&d.novice===true;
    const initData=d.op==='init'?{
      schema:1,repo,keyCheck,controlVersion:1,control:governance.initial(),name:string(d.name,100,'群组名称'),kind:d.kind,
      ...(d.standardTasks===true?{standardTasks:true}:{}),
      ...initialNotices(d),...forum.init(d),password:await pwHash(password(d.password)),
      ...(d.operationId?{initOperationId:d.operationId}:{}),
      ...(store.transport==='lan'||d.kind==='game'||d.kind==='work'?{groupSettings:{
        ...(d.kind==='work'?{reviewMode:d.reviewMode??'auto',serial:'member',...(novice?{novice:true}:{})}:{}),
        ...(store.transport==='lan'?{inviteNonce:crypto.randomBytes(16).toString('hex')}:{}),
        ...(d.kind==='game'?{playersFirst:d.playersFirst!==false}:{})
      }}:{}),
      rulesVersion:crypto.randomBytes(32).toString('hex'),
      roles:Array.from({length:novice?5:3},(_,i)=>({id:'r'+(i+1),name:['雾雀','松鹿','海獭'][i]||'林客'+(i+1),hash:null})),
      public:[],private:[],tasks:[],receipts:{},publicTest:!!store.publicTestBranch
    }:null;
    const claimToken=d.op==='claim'?(d.claimToken===undefined?crypto.randomBytes(32).toString('hex'):d.claimToken):null;
    if(d.op==='claim'&&(typeof claimToken!=='string'||!/^[0-9a-f]{64}$/.test(claimToken)||equal(claimToken,adminKey)))
      fail(400,'角色领取凭据格式无效');
    const id=crypto.randomUUID(),time=new Date().toISOString();
    for(let attempt=0;attempt<5;attempt++){
      const snap=['gameState','presence'].includes(d.op)&&store.gameSnapshot?await store.gameSnapshot():await store.snapshot();
      const state=snap.state;
      if(state&&state.keyCheck!==keyCheck)fail(503,local?'请恢复建群时的主机私聊密钥':'此仓库需要初始化时使用的私聊密钥');
      if(state?.forum&&await settle(snap))continue;
      if(d.op==='probe')return {initialized:!!state,repo,private:true,empty:!snap.head};
      if(!snap.head){
        if(d.op!=='init')fail(409,local?'此主机尚未创建群组':'仓库尚未初始化');
        await store.bootstrap(snap);continue;
      }
      let next=state,changes={},user;
      if(d.op==='init'){
        if(state&&d.operationId&&state.initOperationId===d.operationId)
          return view(state,{admin:true,me:null},privateKey);
        if(state)fail(409,'群组已初始化，请使用管理密钥打开群组');
        next=structuredClone(initData);if(next.forum)next.info=forum.notice(next.forum,next.info);changes=changesForInit(next,id,time);user={admin:true,me:null};
        next.ruleDocs={host:changes[ROOT+'/host-rules.json'],member:changes[ROOT+'/member-rules.json']};
        const pair=governance.audit('init',null);Object.assign(changes,pair(1,0),pair(2,1));
      }else{
        if(!state)fail(409,local?'此主机尚未创建群组':'仓库尚未初始化');
        if(d.op==='cards'||d.op==='claim'){
          collab.checkJoin(state,d,privateKey);
          await checkPassword(d.password,state.password);
          if(d.op==='cards'){
            const cards={...groupDetails(state),roles:publicRoles(state)};
            return cards;
          }
          const role=state.roles.find(r=>r.id===d.role);
          if(!role)fail(400,'未找到该角色卡');
          const hash=digest(claimToken).toString('hex');
          user={admin:false,me:role.id};
          collab.checkAccess(state,user,d.op);
          if(role.hash){
            if(equal(role.hash,hash)){touch(user,false);return {token:claimToken,state:view(state,user,privateKey)}}
            fail(409,'这张匿名卡已被领取，请刷新角色列表');
          }
          if(state.roles.some(r=>r.retiredHashes?.includes(hash)))fail(403,'原角色凭据已失效，请重新领取');
          if(state.roles.some(r=>r.hash&&equal(r.hash,hash)))fail(409,'此凭据已用于另一张角色卡');
          const version=rulesVersion(state);
          validateConfirmation(d,version);
          if(await begin(user))continue;
          role.hash=hash;role.claimedAt=time;
          recordConfirmation(role,version,time,changes);
          topics.syncAudience(state,changes);
        }else{
          // A lost reply must not make the old credential act on a new occupant.
          if(d.op==='leaveGroup'&&token&&state.roles.some(r=>r.retiredHashes?.includes(digest(token).toString('hex'))))return {left:true};
          user=allowed(state,token,adminKey);
          if(user.admin&&['accept','start','complete','sessionClaim','sessionRelease'].includes(d.op))user.me='creator';
          if(!user.admin&&state.roles.find(r=>r.id===user.me)?.disabled&&!['leaveGroup','sessionRetire'].includes(d.op)&&!state.groupSettings?.dissolved)fail(403,'当前角色已被停用');
          if(!state.controlVersion&&user.admin&&['state','governance'].includes(d.op)&&!state.groupSettings?.dissolved){
            state.controlVersion=1;state.control=governance.initial();
            const docs=governance.documents(state);state.ruleDocs={host:docs[ROOT+'/host-rules.json'],member:docs[ROOT+'/member-rules.json']};
            try{await store.write(snap,state,docs)}catch(error){if(!(error instanceof Conflict))throw error}
            continue;
          }
          if(d.op==='leaveGroup'&&user.me&&(state.roles.find(r=>r.id===user.me)?.left||state.groupSettings?.dissolved))return {left:true};
          const storedReceipt=typeof d.operationId==='string'&&state.receipts?.[[d.op,d.op==='game'?(user.me||'admin'):user.me,d.operationId.toLowerCase()].join('/')];
          if(!storedReceipt&&await begin(user))continue;
          collab.checkAccess(state,user,['gameState','presence','pollTasks','governance'].includes(d.op)?'state':d.op);
          if(!['gameState','presence'].includes(d.op)&&governance.applyDue(state,changes)){
            try{await store.write(snap,state,changes)}catch(error){if(!(error instanceof Conflict))throw error}
            continue;
          }
          governance.check(state,user,d);
          touch(user,!['state','presence','gameState'].includes(d.op));
          if(local&&user.admin&&d.op==='state'&&d.noviceComplete===true&&state.groupSettings?.novice){
            delete state.groupSettings.novice;
            try{await store.write(snap,state,{})}catch(e){if(!(e instanceof Conflict))throw e}
            continue;
          }
          if(local&&user.admin&&['presence','state'].includes(d.op)&&await sweep(snap))continue;
          if(d.op==='presence'){
            const result=network.view(state);
            const people=team.roster(state);
            for(const node of [result.host,...result.members]){
              const p=people.find(x=>x.id===node.id);
              if(p){node.name=p.remark||p.roleName;node.animal=p.animal}
            }
            for(const member of result.members){
              const info=eligibility(state,state.roles.find(r=>r.id===member.id));
              Object.assign(member,info,{canReclaim:user.admin&&info.canReclaim});
            }
            return {...result,...user};
          }
          if(d.op==='gameState')return gameView(state,user);
          if(d.op==='state'||d.op==='pollTasks')return view(state,user,privateKey);
          if(d.op==='downloadFile'){
            collab.guardAction(state,user,d);
            if(d.allOutputs===true)return require('./delivery.cjs').download(state,d.id);
            const f=state.files?.[d.id];if(!f||!Object.hasOwn(f,'data'))fail(404,'未找到此附件');
            return f;
          }
          const role=state.roles.find(r=>r.id===user.me),version=rulesVersion(state);
          if((ROLE_WRITES.has(d.op)||d.op==='kbShare')&&role&&role.acceptedVersion!==version)
            fail(409,'群组规则已更新，请先阅读并确认新版规则');
          let receipt=null;
          if((['forum','message','task','discuss','notices','governance','accept','start','complete','outputPolicy'].includes(d.op)||collab.flowOps.has(d.op)||collab.settingsOps.has(d.op))&&d.operationId!==undefined){
            if(typeof d.operationId!=='string'||!/^([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/i.test(d.operationId))fail(400,'请求编号无效');
            receipt=[d.op,user.me,d.operationId.toLowerCase()].join('/');
            if(state.receipts[receipt])return d.op==='task'?taskResult(state,user,state.receipts[receipt]):view(state,user,privateKey);
          }
          collab.guardAction(state,user,d);
          const boundOps=['sessionClaim','sessionRelease','reviewTask','planTask','progressTask','start','complete','accept'];
          const target=boundOps.includes(d.op)?state.tasks.find(t=>t.id===d.id):null;
          if(target?.waitingFor&&d.op!=='sessionRelease')fail(409,'原任务正在等待关联任务，请先恢复原任务');
          if(target?.systemKind==='notice')fail(409,'公示更新只需阅读确认，请使用 readNotice');
          const sessionHash=typeof d.sessionProof==='string'&&/^[a-f0-9]{64}$/.test(d.sessionProof)?digest(d.sessionProof).toString('hex'):null;
          if(sessionHash&&d.op!=='sessionRetire'&&state.retiredSessions?.[user.me||'creator']?.includes(sessionHash))
            fail(409,'原对话已解绑，请使用当前绑定');
          if(target&&sessionHash&&d.op!=='sessionClaim'&&!target.sessionOwners?.[user.me])
            fail(409,'此对话已交回任务，不能继续提交');
          if(target?.sessionOwners?.[user.me] && target.sessionOwners[user.me]!==sessionHash)
            fail(409,'该任务已交由另一条对话，请从原对话继续或先交回人工');
          if(target && (d.op==='start'||d.op==='sessionClaim')){
            const shared=collab.settingsView(state).serial==='group';
            const occupied=state.tasks.some(t=>t.id!==target.id&&collab.occupies(t,shared?null:user.me));
            if(occupied)throw new BridgeError(409,'当前串行范围内已有任务由另一位执行者处理','LW-SERIAL-BUSY');
          }
          if(state.forum&&['task','discuss'].includes(d.op))fail(409,'本群只允许围绕固定主话题创建子话题');
          if(d.op==='forum'){
            forum.write(state,user,d,sessionHash);
          }else if(d.op==='teamRemark'||d.op==='checkin'){
            team.write(state,user,d,changes,time,sessionHash);
            const who=user.admin?'creator':user.me;
            if(d.op==='checkin'&&state.forum&&!state.forum.end&&sessionHash&&d.tool&&state.checkin.entries[who]?.tool)
              state.forum.proofs[who]=sessionHash;
          }else if(d.op==='outputPolicy'){
            if(d.role!==undefined||d.target!==undefined)fail(403,'只能修改本人名片的输出权限');
            const policy=collab.outputPolicy(d.policy??null);
            if(user.admin)state.hostOutputPolicy=policy;
            else role.outputPolicy=policy;
          }else if(d.op==='sessionClaim'||d.op==='sessionRelease'){
            if(!sessionHash||!user.me||!target?.assignees.includes(user.me))fail(403,'需要本角色和有效对话凭据');
            if(d.op==='sessionRelease'){
              if(target.sessionOwners?.[user.me]!==sessionHash)fail(409,'本对话没有这项任务');
              delete target.sessionOwners[user.me];
              if(d.park===true&&state.kind==='work'&&!['done','closed'].includes(target.status)&&!target.done.includes(user.me)){
                target.started=target.started.filter(who=>who!==user.me);
                if(!target.started.length){
                  target.status='open';
                  if(target.workflow==='reviewed'&&target.phase==='running')target.phase='ready';
                }
              }
            }else{
              if(['closed','done'].includes(target.status)||target.done.includes(user.me)||target.declined.length||['draft','revise'].includes(target.phase))fail(409,'任务尚不能接单');
              if(target.sessionOwners?.[user.me]===sessionHash)return view(state,user,privateKey);
              const takeOver=d.queue===true&&target.flow==='standard'&&state.kind==='work';
              const handover=takeOver&&d.handover===true&&!target.sessionOwners?.[user.me]&&target.started.includes(user.me);
              if((!takeOver&&target.accepted?.includes(user.me))||(!handover&&target.started.includes(user.me)))fail(409,'此任务已由人工或其他执行器接受');
              if(state.tasks.some(t=>t.id!==target.id && !['done','closed'].includes(t.status)&&!t.done.includes(user.me)&&t.sessionOwners?.[user.me]===sessionHash))fail(409,'这条对话已经持有其他任务');
              if(!target.workflow||target.phase==='ready'){
                collab.checkStart(state,target,user);
                if(target.flow==='standard'&&!target.accepted.includes(user.me))target.accepted.push(user.me);
                if(!handover)target.started.push(user.me);target.status='running';
              }
              target.sessionOwners??={};target.sessionOwners[user.me]=sessionHash;
            }
            changes[ROOT+'/任务/'+target.id+'.json']=target;
          }else if(d.op==='game'){
            if(typeof d.operationId!=='string'||!/^([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/i.test(d.operationId))fail(400,'需要有效的棋盘操作编号');
            const key=['game',user.me||'admin',d.operationId.toLowerCase()].join('/');
            const content=[d.action,d.round,d.revision,d.color,d.at];
            if(d.action==='restart'&&d.keepSeats===true)content.push(true);
            if([d.seat,d.say,d.status,d.emotion].some(value=>value!==undefined))content.push(d.seat,d.say,d.status,d.emotion);
            const fingerprint=digest(JSON.stringify(content)).toString('hex');
            state.receipts??={};
            if(state.receipts[key]){
              if(state.receipts[key]!==fingerprint)fail(409,'同一操作编号不能用于不同棋步');
              return view(state,user,privateKey);
            }
            const {previous,current}=gomoku.play(state,d,user,time);
            if(previous)changes[ROOT+'/对局/'+previous.round+'.json']=previous;
            changes[ROOT+'/对局/'+current.round+'.json']=current;
            state.receipts[key]=fingerprint;
          }else if(d.op==='reclaimRole'){
            if(!user.admin)fail(403,'仅群主可以回收角色');
            const r=state.roles.find(r=>r.id===d.role);
            if(!r)fail(400,'未找到该角色卡');
            if(d.claimedAt!==undefined&&d.claimedAt!==r.claimedAt)fail(409,'该角色已重新分配，请刷新后核对成员');
            const info=eligibility(state,r);
            if(!info.canReclaim)fail(409,info.reclaimReason);
            reclaim(state,[r],time,changes,'release');
          }else if(d.op==='sessionRetire'){
            const actor=user.me||'creator';
            if(!sessionHash)fail(400,'需要有效的对话凭据');
            user.returned=[];
            const retired=((state.retiredSessions??={})[actor]??=[]);
            if(!retired.includes(sessionHash))retired.push(sessionHash);
            for(const t of state.tasks)if(t.sessionOwners?.[actor]===sessionHash){
              user.returned.push(t.id);
              delete t.sessionOwners[actor];
              changes[ROOT+'/任务/'+t.id+'.json']=t;
            }
          }else if(d.op==='reassignTask'){
            const t=state.tasks.find(t=>t.id===d.id);
            if(!t?.reassign||t.status!=='open'||t.assignees.length)fail(409,'该任务无需重派');
            if(t.from!==(user.me||'creator'))fail(403,'只有当前发布者可重派任务');
            if(!(t.flow==='standard'&&d.role==='creator')&&!state.roles.some(r=>r.id===d.role&&r.hash&&!r.disabled))
              fail(409,'请选择当前可用成员');
            t.assignees=[d.role];delete t.reassign;
            changes[ROOT+'/任务/'+t.id+'.json']=t;
          }else if(d.op==='leaveGroup'){
            if(!user.me)fail(403,'群主请使用解散群组');
            delete role.disabled;
            releaseSeat(state,role,time,'leave',changes);
            topics.syncAudience(state,changes);
          }else if(d.op==='governance'){
            if(!user.admin)fail(403,'只有创建者可以调控群状态');
            governance.configure(state,d,changes);changes[ROOT+'/group-state.json']=state.control;
          }else if(knowledge.operations.has(d.op)){
            knowledge.apply(d,state,user);
          }else if(collab.settingsOps.has(d.op)){
            if(!local&&d.autoReclaimMinutes!==undefined)fail(400,'此连接方式不支持自动回收');
            collab.configure(state,user,d,changes);
            if(['addRole','memberAccess'].includes(d.op))topics.syncAudience(state,changes);
          }else if(collab.flowOps.has(d.op)){
            collab.flowWrite(state,user,d,time,changes,!!store.publicTestBranch);
            if(d.op==='verifyTask'&&!d.approved)handBackRevision(state.tasks.find(t=>t.id===d.id));
            if(d.op==='reviewTask'&&!d.approved&&target?.sessionOwners)delete target.sessionOwners[user.me];
          }else if(d.op==='confirmRules'){
            if(!role)fail(403,'请使用匿名角色身份确认规则');
            validateConfirmation(d,version);
            if(role.acceptedVersion===version)return view(state,user,privateKey);
            recordConfirmation(role,version,time,changes);
          }else if(d.op==='notices'){
            if(!user.admin)fail(403,'只有创建者可以修改信息公示和规则公示');
            const info=state.forum?forum.notice(state.forum,notices(d.info)):notices(d.info),rules=notices(d.rules);
            const rulesChanged=JSON.stringify(rules)!==JSON.stringify(state.rules);
            if(rulesChanged||JSON.stringify(info)!==JSON.stringify(state.info)){
              if(d.baseVersion!==undefined&&d.baseVersion!==(state.noticeVersion??1))fail(409,'公示已被更新，请刷新后重新编辑');
              state.rulesVersion=rulesChanged?crypto.randomBytes(32).toString('hex'):version;
              state.info=info;state.rules=rules;
              const task=topics.noticeTask(state,id,time);
              changes[topics.taskPath(task)]=task;
              changes[ROOT+'/信息公示/公示.json']=info;
              changes[ROOT+'/规则公示/规则.json']=rules;
            }else if(!receipt)return view(state,user,privateKey);
          }else if(d.op==='readNotice'){
            const {task,unread}=topics.readNotice(state,role,d.id);
            if(role.acceptedVersion!==version&&d.acceptedRules===true){
              if(task.notice.rulesVersion!==version)fail(409,'请打开最新一版规则公示并确认');
              validateConfirmation(d,version);
              recordConfirmation(role,version,time,changes);
            }else if(!unread)return view(state,user,privateKey);
            if(unread)changes[topics.taskPath(task)]=task;
          }else if(d.op==='discuss'){
            const task=topics.speak(state,user,d,id,time);
            changes[topics.taskPath(task)]=task;
          }else if(d.op==='close'||d.op==='delete'){
            if(d.op==='delete'&&!user.admin)fail(403,'只有群主可以删除任务');
            const task=state.tasks.find(t=>t.id===d.id);
            if(!task)fail(404,'任务不存在');
            if(task.systemKind==='notice')fail(409,'公示更新记录保留供成员查阅');
            const file=ROOT+'/任务/'+task.id+'.json';
            if(d.op==='close'){
              if((state.kind==='work'&&task.from!==(user.me||'creator'))||(state.kind!=='work'&&!user.admin))
                fail(403,'只有任务派发者可以关闭任务');
              if(task.status==='closed')return view(state,user,privateKey);
              task.status='closed';task.closedAt=time;delete task.sessionOwners;changes[file]=task;
            }else{
              if(task.status==='running')fail(409,'不能删除执行中的任务');
              state.tasks=state.tasks.filter(t=>t!==task);changes[file]=null;
              for(const f of [...(task.inputFiles||[]),...Object.values(task.outputFiles||{}).flat(),...(task.previousDeliveries||[]).flatMap(r=>r.files)])delete state.files[f.id];
              for(const role of Object.keys(task.reports)){
                const file=task.reportLayout?.[role]===2?role+'/执行报告.md':role+'-任务报告.md';
                changes[ROOT+'/任务/'+task.id+'/'+file]=null;
              }
            }
          }else{
            if(!user.me&&d.op!=='task')fail(403,'请先领取匿名角色卡再参与');
            if(d.op==='message'){
              const text=string(d.text,10000,'对话正文'),sender=state.roles.find(r=>r.id===user.me);
              const message={id,from:user.me,to:d.to,time};
              if(d.to==='public'){
                message.text=text;state.public.push(message);
                changes[ROOT+'/对话记录(公)/'+id+'.json']=message;
              }else{
                const dest=state.roles.find(r=>r.id===d.to&&r.hash&&!r.disabled);
                if(!dest||dest.id===sender.id)fail(400,'请选择已领卡的另一位角色');
                message.box=seal(text,[repo,id,user.me,d.to,time],privateKey);state.private.push(message);
                changes[ROOT+'/对话记录(私)/'+sender.name+'/'+id+'.json']=message;
              }
            }else if(d.op==='task'){
              if(d.everyone===true||d.recipients!==undefined){
                if(state.kind!=='work'||d.workflow!=='standard'||!receipt||d.parentId!==undefined||
                   d.assignees?.length||d.everyone===true&&d.recipients!==undefined)fail(400,'请在普通工作任务中选择有效的群发范围');
                const members=['creator',...state.roles.filter(r=>r.hash&&!r.disabled&&!r.left).map(r=>r.id)]
                  .filter(r=>r!==(user.me||'creator'));
                const who=d.everyone===true?members:d.recipients;
                if(!Array.isArray(who)||!who.length||who.length>members.length||new Set(who).size!==who.length||
                   who.some(r=>!members.includes(r)))fail(400,'请选择自己以外的有效群友');
                const ids=[];
                for(const role of who){
                  const child=ids.length?crypto.randomUUID():id;
                  const item=collab.createTask(state,user,{...d,assignees:[role]},child,time);
                  item.batchId=d.operationId.toLowerCase();
                  changes[ROOT+'/任务/'+child+'.json']=item;
                  ids.push(child);
                }
                (state.taskBatches??={})[id]=ids;
              }else{
                const task=collab.createTask(state,user,d,id,time);changes[ROOT+'/任务/'+id+'.json']=task;
                if(task.parentId&&d.waitForChild)changes[ROOT+'/任务/'+task.parentId+'.json']=state.tasks.find(t=>t.id===task.parentId);
              }
            }else{
              const task=state.tasks.find(t=>t.id===d.id);
              if(task?.openClaim&&d.op==='accept'&&d.accept===true&&task.status==='open'){
                if(task.assignees.length&&!task.assignees.includes(user.me))fail(409,'任务已被其他成员领取');
                if(!task.assignees.length)task.assignees.push(user.me);
              }
              if(!task||!task.assignees.includes(user.me))fail(403,'仅此卡指定的执行者可以操作');
              if(task.status==='closed')fail(409,'任务已关闭');
              if(d.op==='accept'){
                const standard=task.flow==='standard';
                if(typeof d.accept!=='boolean'||(task.status!=='open'&&!(standard&&state.kind==='discussion'&&task.status==='running'))||
                  task.started.includes(user.me)||task.done.includes(user.me))fail(409,'只能在执行前设置接单意愿');
                if(standard){
                  task.accepted=task.accepted.filter(r=>r!==user.me);
                  if(d.accept)task.accepted.push(user.me);
                  else if(task.openClaim)task.assignees=[];
                }
                task.declined=task.declined.filter(r=>r!==user.me);
                if(!d.accept){
                  if(!task.openClaim)task.declined.push(user.me);
                  if(task.sessionOwners)delete task.sessionOwners[user.me];
                }
              }else if(d.op==='start'){
                if(task.flow==='standard'&&!task.accepted.includes(user.me))fail(409,'请先接受任务');
                if(task.done.includes(user.me)||(task.flow==='standard'?task.declined.includes(user.me):task.declined.length))fail(409,'请先协调拒接状态或查看已提交的结论');
                if(task.started.includes(user.me))return view(state,user,privateKey);
                collab.checkStart(state,task,user);
                task.started.push(user.me);task.status='running';
              }else if(d.op==='complete'){
                const supplement=task.review==='revision'&&task.status==='done';
                if(supplement&&d.version!==task.deliveryVersion)fail(409,'请核对要求补充的报告版本');
                if(task.done.includes(user.me)&&!supplement)return view(state,user,privateKey);
                if(!task.started.includes(user.me))fail(409,'请先开始任务');
                if(task.workflow==='reviewed'&&task.phase!=='delivery')fail(409,'请先完成全部计划步骤');
                let report=string(d.report,32000,'任务报告或讨论结论');
                if(task.reportFormat==='lanwork.report/1')collab.validateReport(report,task.id);
                const incomplete=require('./delivery.cjs').missing(task.deliveryRequirement,d.files);
                if(incomplete){
                  if(!task.needFiles){
                    task.needFiles=true;
                    changes[ROOT+'/任务/'+task.id+'.json']=task;
                    try{await store.write(snap,next,changes);}
                    catch(e){if(e instanceof Conflict)continue;throw e;}
                  }
                  fail(400,incomplete);
                }
                delete task.needFiles;
                if(supplement){
                  (task.previousDeliveries??=[]).push({version:task.deliveryVersion,report:task.reports[user.me],files:task.outputFiles?.[user.me]||[]});
                  if(task.outputFiles)delete task.outputFiles[user.me];
                  if(task.reportReferences)delete task.reportReferences[user.me];
                }
                const sources=knowledge.cited(state,report,d.citations,!!target?.sessionOwners?.[user.me]);
                if(sources.length){
                  task.reportReferences??={};task.reportReferences[user.me]=sources;
                  const literal=value=>String(value).replace(/[\r\n]+/g,' ').replace(/[\\`*_{}\[\]<>]/g,'\\$&');
                  report+='\n\n## 知识来源\n'+sources.map(ref=>'- '+[ref.title,ref.library,ref.source,ref.location,ref.fingerprint].map(literal).join(' · ')).join('\n')+'\n';
                }
                if(d.files!==undefined){
                  const files=collab.saveFiles(state,d.files,!!store.publicTestBranch,
                    collab.outputPolicy(user.admin?state.hostOutputPolicy:role.outputPolicy));
                  if(files.length){task.outputFiles??={};task.outputFiles[user.me]=files;}
                }
                if(task.workflow==='reviewed')task.phase='done';
                task.reports[user.me]=report;
                task.reportLayout??={};task.reportLayout[user.me]=2;
                changes[ROOT+'/任务/'+task.id+'/'+user.me+'/执行报告.md']=report;
                if(!supplement)task.done.push(user.me);
                if(task.done.length===task.assignees.length)task.status='done';
                if(task.flow==='standard'&&state.kind==='work'){
                  task.deliveryVersion=(task.deliveryVersion||0)+1;
                  task.reviewMode=state.groupSettings?.reviewMode??'auto';
                  const automatic=task.status==='done'&&task.reviewMode==='auto';
                  task.review=automatic?'accepted':'pending';
                  if(automatic)(task.reviews??=[]).push({author:task.from,time,version:task.deliveryVersion,result:'accepted',automatic:true,comment:'按群组设置自动验收'});
                  if(task.sessionOwners)delete task.sessionOwners[user.me];
                }
              }
              changes[ROOT+'/任务/'+task.id+'.json']=task;
            }
          }
          if(receipt)state.receipts[receipt]=id;
        }
      }
      forum.changed(next);
      if(next.forum?.deadline&&!next.forum.end&&Date.now()>=next.forum.deadline)continue;
      try{await store.write(snap,next,changes);}
      catch(e){if(e instanceof Conflict)continue;throw e;}
      if(local&&d.op==='init'&&next.forum)await execute.schedule();
      touch(user,false);
      if(d.op==='leaveGroup')network.forget(user.me);
      if(d.op==='reclaimRole')network.forget(d.role);
      if(d.op==='leaveGroup')return {left:true};
      if(d.op==='sessionRetire')return {retired:true,returned:user.returned,admin:!!user.admin,taskActor:user.me||'creator'};
      if(d.op==='task')return taskResult(next,user,id);
      const snapshot=view(next,user,privateKey);
      return d.op==='claim'?{token:claimToken,state:snapshot}:snapshot;
    }
    fail(409,local?'群组正在被其他成员更新，请刷新后重试':'仓库正在被其他成员更新，请刷新后重试');
  };
}
module.exports={bridgeService};
