'use strict';
// Transient channel telemetry stays on the running group host.
function tracker(now=Date.now){
  const peers=new Map();
  let started=now();
  const heartbeat=90000;
  function active(id){
    let row=peers.get(id);
    if(!row){row={seen:0,busy:0,ended:null};peers.set(id,row)}
    row.seen=now();
    return row;
  }
  function begin(id){
    const row=active(id);row.busy++;
    return ()=>{row.busy--;row.ended=row.seen=now()};
  }
  function isOnline(id){
    const row=peers.get(id);
    return !!row&&(row.busy>0||now()-row.seen<heartbeat);
  }
  function offlineSeconds(id){
    const row=peers.get(id);
    return row?.busy?0:Math.max(0,Math.floor((now()-Math.max(started,row?.seen??started)-heartbeat)/1000));
  }
  function node(id,name,profile={},disabled=false){
    const row=peers.get(id),online=!disabled&&isOnline(id);
    return {id,name:profile.name||name,animal:profile.animal,job:profile.job,
      status:disabled?'disabled':online?'online':'offline',
      activity:!online?'offline':row.busy?'transfer':row.ended!==null&&now()-row.ended<6500?'recent':'idle'};
  }
  function view(state){
    return {host:node('creator','营地主',state.groupSettings?.hostCard),
      members:state.roles.filter(r=>r.hash).map(r=>node(r.id,r.name,r.profile,!!r.disabled))};
  }
  return {active,begin,view,isOnline,offlineSeconds,resetGrace:()=>{started=now()},forget:id=>peers.delete(id)};
}
module.exports={tracker};
