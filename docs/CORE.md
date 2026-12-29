# 框架边界与验证

社区版 7.0 与轻量版通过局域网协议 1 传递任务。SDK 入口版本为 `lanwork.community/1`。

## 分层

| 模块 | 负责 | 修改后优先运行 |
| --- | --- | --- |
| `src/core/bridge` | SQLite、成员和权限、任务状态、回执、附件、群组知识、讨论、游戏规则 | `node --test test/core.test.cjs` |
| `src/group.cjs`、`src/member.cjs`、`src/http.cjs` | 主机和成员连接、协议检查、身份隔离 | `node --test test/lan.test.cjs` |
| `src/queue.cjs`、`src/adapter.cjs` | 队列、适配器能力、交付报告、失败恢复 | `node --test test/queue.test.cjs` |
| [src/agents](../src/agents/) | 桌面与网页端文字收发 | node --test test/agents.test.cjs |
| 组内串行与策略 | 串行占用、管理权限、派发限制 | node --test test/serial.test.cjs test/guard.test.cjs |
| `skills/lanwork-kb-extract` | 一次性本地扫描，生成 Markdown、JSON、来源清单与基础关联 | 按[快速开始](../START_HERE.md)运行两组 Python 测试 |
| `examples/knowledge.cjs` | 群内送审、引用、撤回的完整示例 | `node --test test/knowledge.test.cjs` |
| `examples/workflow.cjs` | 角色分工、版本关联、发布者决策与终止条件 | `node --test test/workflow.test.cjs` |
| `examples/workbench.cjs`、`web` | 本机工作台、展示示例状态和发布者操作 | 运行工作台并验证暂停、恢复、补交和验收 |

保留局域网协作内核和成员权限。独立提炼脚本只向指定位置写本地文件。社区版不维护个人档案、授权密钥和仓库同步，不请求官方热更新。群组层保留旧协议中可选的角色回收规则。开发者可以通过[桌面和网页适配器](./AGENTS.md)连接自己的进程或已授权的页面。随附工作台只使用基础标志和 GitHub 项目链接。

## 复核流程

每轮有一个运行编号。A 的第一版交付后发布独立的 B 任务，保存两项任务的关联、复核版本和操作编号。B 只收到示例需求、原任务编号和第一版的结论。已交付的 A 任务不能追加子任务。发布者验收 B 后，通过 A 或要求修改。第二版必须单独验收。示例不会把复核意见当成第二版的通过证明。

## 数据和排障

- 每个工作区包含 SQLite、规则文件和本机记录。关闭进程后按目录整体备份。数据库里有凭据，不要公开。新建测试使用独立空目录。
- 工作台打不开时检查 Node 版本，在终端重启后用当次打印的完整地址。相同工作区只允许一个示例运行。关闭网页标签不终止服务，Ctrl+C 终止终端服务。
- 长时间无任务时检查成员身份、群组权限、队列暂停状态和前后台接收能力。手动领取、需要重新确认规则或其他会话持有的任务需要先处理对应状态。
- 需要执行本机操作的适配器自行设置明确授权。SDK 不提供任意本地文件读写接口。组内附件是显式上传的文件，成员自己的输出权限仍会校验。
- 修改内核前运行全部回归。回归只使用各自的临时目录及本机 HTTP，不需要真实模型或公共服务。实际模型消耗、平台登录和跨设备网络需另行验证。
