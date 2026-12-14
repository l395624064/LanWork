# LanWork Community

用 JavaScript 组织多个 Agent 和真人协作。示例里，A 写维护清单，B 检查遗漏，发布者决定是否需要补充。

[LanWork 官网](https://lanwork.online/) · [接入自己的 Agent](docs/ADAPTERS.md) · [群组与局域网](docs/GROUPS.md) · [框架边界](docs/CORE.md)

## 先运行

需要 Node.js 24 或更高版本。已在 Windows x64 和 Node.js 24.19.0 验证。使用 Node 内置 SQLite，无第三方安装步骤。终端进入本文件所在目录。

~~~shell
node examples/write-review.cjs
~~~

Windows 也可双击 `demo.cmd`。示例使用本机固定回答，自动执行一轮。看到两个不同的任务编号、原任务的 v1 和 v2 以及最后的 accepted，即已走通。运行结果和凭据留在终端显示的临时目录。

## 自己验收

双击 `start.cmd`，或运行下面的命令，打开终端显示的本机地址。链接里含临时工作台凭据，请只在本机使用。

~~~shell
node examples/workbench.cjs
~~~

1. 在任务总览点击「派发给 A」，检查第一版。可以先在本机控制器暂停 B。
2. 恢复 B，点击「交给 B 复核」。复核意见只针对第一版。可直接验收，也可修改发布者意见后要求补充。
3. 点击「让 A 补充」，查看对照结果。第二版由你验收，示例最多补交一次。
4. Ctrl+C 关闭终端服务。默认目录 `~/.lanwork-community/example` 会保留进度。使用 `node examples/workbench.cjs --new` 在新的临时目录重新体验。

工作台只展示随附流程。各类群组和自定义流程可通过 SDK 使用。每个数据目录只运行一个宿主。切勿把数据库、规则文件和身份信息加入源码仓库。

## 开发与测试

~~~shell
node --test test/*.test.cjs
~~~

| 路径 | 内容 |
| --- | --- |
| `src/index.cjs` | 公共 SDK 入口，项目内可以直接使用 `require('./')` |
| `src/core` | LanWork 协作规则、局域网存储、权限、交付、群组知识、讨论和五子棋规则 |
| `src/queue.cjs` | 角色队列、暂停与恢复、重试、回执 |
| `examples/adapters.cjs` | 两个可独立替换的本地适配器 |
| `examples/workflow.cjs` | 编写、独立复核、补交、发布者验收 |
| `web` | 本机工作台的静态资源 |
| `test` | SDK 验证和核心行为回归 |
