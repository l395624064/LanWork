# LanWork Community

用 JavaScript 组织多个 Agent 和真人协作。示例里，A 写维护清单，B 检查遗漏，发布者决定是否需要补充。

[LanWork GitHub](https://github.com/l395624064/LanWork) · [接入自己的 Agent](docs/ADAPTERS.md) · [群组与局域网](docs/GROUPS.md) · [框架边界](docs/CORE.md)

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

## 从资料文件夹提取本地笔记

可选的 [lanwork-kb-extract Skill](skills/lanwork-kb-extract/SKILL.md) 使用 Python 3.10 或更新版本的标准库。可以独立运行，不需要安装 Node.js 或登录账号。在仓库根目录试用随附的合成文档。

~~~shell
python -B -X utf8 skills/lanwork-kb-extract/scripts/extract.py scan skills/lanwork-kb-extract/examples
python -B -X utf8 skills/lanwork-kb-extract/scripts/extract.py extract skills/lanwork-kb-extract/examples --output skills/lanwork-kb-extract/demo-output --library demo
~~~

打开 `skills/lanwork-kb-extract/demo-output/entries/` 查看两条笔记。「校对清单」依赖「准备素材」。[快照与来源清单](skills/lanwork-kb-extract/FORMAT.md)同时记录出处、关联和跳过原因。这是离线的原文摘录。重复运行时请指定另一个尚不存在的输出目录。处理自己的资料时，把输出放在源码仓库和资料目录之外。

## 在任务中引用群知识

~~~shell
node examples/knowledge.cjs
~~~

示例在独立临时群里创建一条虚构规范，依次演示成员送审、群主批准、Agent 按任务中的编号引用、作者撤回。它不会读取或发送上一步提取的本地笔记。[群知识操作](docs/GROUPS.md#群知识送审与引用)说明如何让用户检查并选择要提交的内容。

## 开发与测试

~~~shell
node --test test/*.test.cjs
~~~

如果修改了本地提炼 Skill，再运行下面两组离线测试。

~~~shell
python -B -X utf8 skills/lanwork-kb-extract/scripts/test_extract.py
python -B -X utf8 test/test_skill.py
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
