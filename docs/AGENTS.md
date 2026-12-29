# 桌面端和网页端 Agent

适配器接收已派给当前角色的文本任务。工具路径、网页、对话标识和接收权限由本机开发者设置。示例默认前台运行，调用 `queue.poll({foreground:true})` 处理一项。需要处理附件时请换用[自定义适配器](./ADAPTERS.md)。下例中的 `group` 和 `token` 来自[本机群或局域网成员](./GROUPS.md)。

## 1. 在本机试用标准输入输出

将以下代码保存到仓库根目录的试验文件中，使用 Node 运行。该示例调用本机 Node 进程，统计输入文字的行数，全程可离线运行。

```js
const {desktopAgent} = require('./');
const {randomUUID} = require('node:crypto');
const worker = desktopAgent({
  tool:'stdio', executable:process.execPath, cwd:process.cwd(),
  args:[require.resolve('./examples/text-worker.cjs')]
});
worker.run({id:randomUUID(), title:'读入', body:'准备素材\n检查尺寸'},
  {operationId:randomUUID(), signal:AbortSignal.timeout(10000)}).then(console.log);
```

输入为一行 JSON，包含 `schema`、`operationId`、`task`。固定程序从标准输入读取并在标准输出返回一份 JSON，包含相同的 `operationId`、`taskId` 和非空 `text`。任务文本不会拼入命令行。参考[本地进程示例](../examples/text-worker.cjs)。

## 2. 连接已存在的专用桌面对话

```js
const {desktopAgent, AgentQueue} = require('./');
async function receive(group, token, executable, cwd, session) {
  const agent = desktopAgent({tool:'codex', executable, cwd, session});
  const queue = new AgentQueue(group, token, agent, {timeout:180000});
  try { return await queue.poll({foreground:true}); }
  finally { await queue.disconnect(); }
}
```

`executable` 是真实可执行文件的绝对路径，Windows 使用 `.exe`。`cwd` 指向专用工作目录，`session` 为本人已授权的现有会话 UUID。Cursor 使用 `tool:'cursor'`。适配器沿用工具本身的访问权限，文字提示无法强制隔离文件和网络。请在受限工作区中测试，避免交给有敏感文件访问权限的会话。不要把任务正文、标题或邀请粘进执行路径和启动参数。

Codex 的结果必须有对应的会话与完成事件。对话中不能确认结果时保留失败状态，请先核对外部执行结果。前台接收和后台接收取决于适配器声明和队列调用方式。开启后台收取需显式设置 `background:true`。

## 3. 连接已授权的网页

1. 在自己的浏览器集成里准备专用、已登录的 HTTPS 对话页面。运行 `const ticket = webHandshake()`，把 `ticket.message` 发送到该对话一次，等待助手返回三行文本。
2. 固定回复后的完整 URL，亲自核对账号、对话和内容。把同一份 `ticket.anchor`、固定地址和页面传给适配器。后续运行不能用当前任意页面自动覆盖已绑定地址。
3. 页面对象需要提供 `page.url()` 和 `page.evaluate(fn,data)`，例如调用方管理的 Playwright 页面。该接口只读写这个页面，SDK 不负责登录或调度浏览器。

```js
const {webAgent, webHandshake, AgentQueue} = require('./');
async function receiveWeb(group, token, page, approvedUrl, ticket) {
  const agent = webAgent({page, url:approvedUrl, anchor:ticket.anchor});
  const queue = new AgentQueue(group, token, agent, {timeout:180000});
  try { return await queue.poll({foreground:true}); }
  finally { await queue.disconnect(); }
}
```

默认探针识别常见对话节点。需要适配时由本机传入 `selectors:{input,send,reply}`，三个字段都是 CSS 选择器。仅把明确的助手回复节点用于 `reply`。页面变化、已有草稿、登录提示、重复标记、缺失回执等情况会暂停本次发送或交付。网页回执只能证明本次页面交互，不能证明真人身份。该接口不向网页开放宿主命令。

## 验证范围 / Test scope

本版本以本机子进程、合成 CLI 回执和无头浏览器夹具测试。真实工具版本、账号状态、网页结构和回复格式可能不同。请使用自己的专用对话逐项核实。超时后，请先查看原对话，避免重复发送。

The desktop adapter accepts a fixed local program or an existing Codex/Cursor session. The web adapter accepts an authorized page, a pinned HTTPS URL and a verified marker. Both handle text, default to foreground operation and require a positive response. The tests use a local process, synthetic CLI events and a local browser fixture. They do not certify a live third-party service.
