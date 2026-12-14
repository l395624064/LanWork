'use strict';
// Deterministic local adapters. Replace either instance without changing the workflow.
const writer = {
  id:'checklist', capabilities:{background:true,attachments:false},
  async run({version,feedback}) {
    const first = '1. 备份配置和数据，确认备份可读。\n2. 重启服务，等待启动完成。';
    if (!version) return first;
    return first+'\n3. 验证服务健康状态，执行一次读写检查并核对日志。';
  }
};
const reviewer = {
  id:'coverage', capabilities:{background:true,attachments:false},
  async run({body}) {
    const answer = body.split('\n--- 交付内容 ---\n').at(-1);
    const missing = ['备份','重启','验证'].filter(term=>!answer.includes(term));
    return missing.length ? '缺少'+missing.join('、')+'步骤，请补充具体操作。' : '备份、重启和验证三项均有说明。';
  }
};
module.exports = {writer, reviewer};
