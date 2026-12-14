'use strict';
const path = require('node:path');
const {openGroup,listen} = require('..');
async function start() {
  const dir = process.argv[2];
  if (!dir) throw Error('node examples/host.cjs <private data directory> [private IPv4] [port]');
  const group = openGroup(path.resolve(dir));
  try {
    const initial = await group.init({name:'LanWork Community'});
    const api = await listen(group,{host:process.argv[3],port:Number(process.argv[4] || 0)});
    console.log('成员接口',api.url+'/api/group');
    console.log('群组',group.repo);
    console.log('邀请码',initial.groupSettings.invite);
    console.log('仅将以上信息发送给获准加入的成员。Ctrl+C 停止服务。');
    process.once('SIGINT',async()=>{await api.close(); group.close();});
  } catch(e) { group.close(); throw e; }
}
start().catch(e=>{console.error(e.message);process.exitCode=1});
