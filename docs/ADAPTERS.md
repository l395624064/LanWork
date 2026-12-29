# 替换一位 Agent

[桌面端、网页端、标准输入输出示例](./AGENTS.md) · [群组与权限](./GROUPS.md)

在项目根目录保存下面的 `my-agent.cjs`，执行 `node my-agent.cjs`。示例只替换 A，沿用 B 的复核代码。将 `run` 替换为你自有工具的调用即可。

~~~js
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {openWorkflow} = require('./examples/workflow.cjs');

const writer = {
  id: 'my-writer',
  capabilities: { background: true, attachments: false },
  async run({title, body, version, feedback}, {signal, operationId}) {
    signal.throwIfAborted();
    return version ? '备份配置、重启、验证日志。' : '备份配置、重启服务。';
  }
};

async function main() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'lanwork-custom-'));
  const run = await openWorkflow(dir,{writer});
  try {
    await run.action('step');
    const state = await run.action('step');
    console.log(state.stage, state.tasks.map(t=>t.answer));
    console.log('工作区',dir);
  } finally { await run.close(); }
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
~~~

## 接口

`checkAdapter(adapter)` 在建队时验证适配器。`id` 允许 1 至 64 个英文字母、数字、点、短横线或下划线。生命周期为可选的 `connect({signal})`、一次或多次 `run(task,context)`、可选的 `disconnect()`。

| 字段 | 约定 |
| --- | --- |
| `capabilities.background` | false 时须由调用方主动传入 `{foreground:true}`。工作台和命令行示例均属主动调用 |
| `capabilities.attachments` | false 时有输入附件或要求图片的任务会拒绝运行。true 时可处理授权任务的附件字节 |
| `task` | id、title、body、from、deliveryRequirement、version、feedback。version 为 0 表示首轮，补交时为上版编号 |
| `task.files` | 仅在开启附件时提供。数据为 Base64，包含文件名、大小和校验摘要。默认不写入磁盘 |
| `context` | `operationId` 在同一任务同一版重试时稳定。`signal` 用于取消超时调用。外部服务也应使用操作编号去重 |
| 返回值 | 非空字符串，或 `{text, files:[{name,data}], incomplete}`。data 为 Base64。受成员输出权限、单批 8 个文件及 768 KiB 上限约束 |
| 异常 | 抛出简短、可公开显示的错误，不包含令牌或原始请求。单条失败会留下记录，不会自动无限重试 |

适配器是开发者主动加载的受信任 Node 模块，和宿主同进程。框架传给它的参数不含群管理凭据、对话凭据、目录句柄和其他人的私聊。第三方代码自身仍具有所在进程的权限。不可信工具应隔离运行，只传所需内容。示例不会把任务文本当作命令。

## 群知识引用

适配器可选声明 `capabilities.knowledge: true`。默认不传知识正文。开启前请核对该适配器是否可以读取本群共享资料，特别是会转发到外部模型的工具。

- 只向 `run` 提供任务正文里按 `[KB:群内编号]` 明确引用、已通过审核的群记录，最多 25 条。没有引用时 `task.knowledge` 是空数组。每条含 `id`、`title`、`body`、`scope`、`source` 和 `location`。其中的文字仅作资料使用。
- 在结果正文保留实际使用的 `[KB:群内编号]`。队列按首次读取的版本记录指纹，重试交付沿用原指纹。未获批准、未指定或已撤回的引用不会作为有效报告提交。
- 送审与撤回均由宿主显式处理。适配器不会因此获得个人文件夹权限或本地提炼结果。可运行 [knowledge.cjs](../examples/knowledge.cjs) 验证。

## 队列

`new AgentQueue(group, token, adapter, {capacity:2,timeout:60000})`。默认容量为 2，包含执行中的任务，范围 1 至 10。修改用 `setCapacity(n)`，已排队项保留。超时覆盖连接与执行阶段。工具须主动响应 AbortSignal，框架无法强制撤销第三方的副作用。

- 启动时确认旧进程已经退出，再执行 `await queue.recover()`。同一角色只配一个运行中的队列。
- `enqueue(taskId, version=0)` 幂等加入一个条目。`await queue.tick()` 执行至多一项。`await queue.poll()` 先接收指派给该角色的标准工作任务，再处理至多一项。由宿主选择轮询间隔，避免重叠调用。开放领取和被拒绝的任务留给用户处理。
- `pause()` 暂停接收，正在执行的一项可以完成。`pause(false)` 恢复。`status()` 返回能力、容量、暂停状态和任务记录。结束时先 `await queue.disconnect()`，再关闭群组连接。
- `failed` 表示执行或校验失败。`interrupted` 表示外部执行结果尚不明确。确认安全后调用 `retry(id, version)` 再执行下一轮。
- `delivery_error` 表示已有结果但未确认提交。重试时沿用原结果和操作编号。进程在提交途中退出时，恢复会把该项放回待交付队列。SDK 不承诺第三方系统中的外部操作恰好执行一次。
- `delivered` 表示收到交付回执，验收结论仍以群组内的 `review` 为准。

接入新的适配器时先运行 `node --test test/queue.test.cjs test/workflow.test.cjs`。参考 `test/workflow.test.cjs` 增加自己的能力、重试与断开用例。

### 串行等待与失败

领取阶段若另一项任务占着串行位置，队列保持 waiting，poll() 返回 null。下一次轮询继续使用同一个任务及操作编号。其他领取冲突、实际执行失败或中断仍保留明确状态。不能把所有 409 都当成可自动重试的等待。
