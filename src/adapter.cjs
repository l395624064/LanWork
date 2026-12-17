'use strict';
function checkAdapter(adapter) {
  if (!adapter || typeof adapter.id !== 'string' || !/^[a-z0-9_.-]{1,64}$/i.test(adapter.id))
    throw new TypeError('Invalid adapter id');
  for (const flag of ['background','attachments'])
    if (typeof adapter.capabilities?.[flag] !== 'boolean') throw new TypeError('Missing capability: '+flag);
  if (adapter.capabilities.knowledge !== undefined && typeof adapter.capabilities.knowledge !== 'boolean')
    throw new TypeError('Invalid capability: knowledge');
  if (typeof adapter.run !== 'function') throw new TypeError('Missing run(task, context)');
  for (const key of ['connect','disconnect'])
    if (adapter[key] !== undefined && typeof adapter[key] !== 'function') throw new TypeError(key);
  return adapter;
}

function normalize(result, capabilities) {
  if (typeof result === 'string') result = {text:result};
  if (typeof result?.text !== 'string' || !result.text.trim() || result.text.length > 24000)
    throw new TypeError('Adapter must return nonempty text up to 24000 characters');
  const files = result.files ?? [];
  if (!Array.isArray(files) || (files.length && !capabilities.attachments))
    throw new TypeError('Unsupported attachments');
  return {
    text:result.text.trim(), files:files.map(({name,data}) => ({name,data})),
    incomplete:result.incomplete ? String(result.incomplete) : '无'
  };
}

// Keep arbitrary Markdown in the answer from creating extra protocol sections.
function report(id, result) {
  const safe = s => s.replace(/^## /gm, '> ## ');
  return ['# 执行报告','## 任务编号\n'+id,'## 执行结论\n'+safe(result.text),
    '## 完成事项\n已返回本轮处理结果','## 逐条验收结果\n请发布者对照任务要求复核',
    '## 成果文件清单\n'+(result.files.map(f=>safe(f.name)).join('\n') || '无'),
    '## 未完成项及原因\n'+safe(result.incomplete)].join('\n\n');
}

module.exports = {checkAdapter, normalize, report};
