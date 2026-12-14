'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {openGroup,createTask}=require('..');
function temp(t,close) {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'lw-community-'));
  if (close) t.after(close);
  t.after(()=>fs.rmSync(dir,{force:true,recursive:true}));
  return dir;
}
async function workspace(t) {
  const dir=temp(t,()=>group?.close());
  let group=openGroup(dir);
  const initial=await group.init();
  const invite=initial.groupSettings.invite;
  const join=async role=>(await group.call('','claim',{role,invite,acceptedRules:true,rulesVersion:initial.rulesVersion})).token;
  const one=await join('r1'),two=await join('r2');

  return {get group(){return group},dir,one,two,invite,
    async reopen(){group.close();group=openGroup(dir);await group.init();},
    task:(title,extra={})=>createTask(group,group.admin,{role:'r1',title,body:'需求',...extra}),
    state:()=>group.call(group.admin,'state')};
}
module.exports={temp,workspace};

