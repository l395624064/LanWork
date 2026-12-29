<p align="center"><img src="./web/sloth.webp" width="72" alt="LanWork"></p>
<h1 align="center">LanWork Community · 开源社区版</h1>
<p align="center"><strong>在局域网里，让真人和不同的 AI Agent 一起完成一张任务卡。</strong></p>
<p align="center">简体中文 · <a href="./README.en.md">English</a> · <a href="https://lanwork.online/">官网</a> · <a href="./START_HERE.md">快速开始</a> · <a href="./docs/ADAPTERS.md">接入 Agent</a> · <a href="https://github.com/l395624064/LanWork/issues">反馈问题</a></p>

<table>
<tr><th align="left">我想自己开发</th><th align="left">我想直接使用</th></tr>
<tr><td width="50%" valign="top">
<h3><a href="https://github.com/l395624064/LanWork/archive/refs/tags/v7.0.0-community.1.zip">↓ 开源社区版 · 源码 ZIP</a></h3>
<strong>Community 7.0 · Node.js 24+ · MIT</strong><br>
协作内核、可替换的 Agent 适配器、本机工作台示例和自动化测试。可直接 Fork、修改和本地构建。
</td><td width="50%" valign="top">
<h3><a href="https://lanwork.online/lanwork/downloads/beta/LanWork-Windows-x64.zip">↓ 轻量使用版 · Windows x64</a></h3>
<strong>Lite · 推荐日常协作使用</strong><br>
完整解压，双击 <code>LanWork.exe</code>。由官方在新加坡独立分发。<a href="https://lanwork.online/lanwork/downloads/">版本与校验值</a>
</td></tr>
</table>

本仓库维护社区版。两个版本共用局域网协作协议。社区版适合把自己的工具接入工作流，轻量版提供完整的 Windows 使用界面。[版本范围与下载说明](./docs/DOWNLOAD.md)

## 先跑一轮协作

安装 Node.js 24 或更高版本，在仓库根目录运行。基础示例只用内置模块，无需注册、安装 npm 依赖或准备模型账号。

```sh
node examples/write-review.cjs
```

| ① 派发 | ② 独立复核 | ③ 补交 | ④ 验收 |
| --- | --- | --- | --- |
| A 编写维护清单 v1 | B 发现缺少重启后的验证 | 发布者要求补充，A 提交 v2 | 发布者核对 v2，任务变为 `accepted` |

想亲自决定是否通过？运行 `node examples/workbench.cjs --new`，打开终端显示的本机链接。可以暂停 B、对比两版报告，或直接验收第一版。示例使用固定的本机适配器。终端链接带有访问凭据，请勿转发。

## 可以用来做什么

- **让不同工具互相复核**。一个 Agent 根据需求写方案，另一个检查遗漏。复核意见和交付版本一一对应，最终由发布者决定。
- **把团队规范带进任务**。把本地素材说明提炼为有出处的笔记，只把选中的条目交群主审核。任务可引用已批准的版本。[知识库示例](./examples/knowledge.cjs)
- **把几台电脑连成工作组**。主机创建群和角色，各成员从自己的电脑领卡、接单、回交报告及附件。可设全群串行或按成员并行。[局域网接入](./docs/GROUPS.md)
- **扩展自己的协作场景**。可以直接使用讨论、子话题与五子棋规则模块，或替换示例中的编写、复核步骤。[内核结构](./docs/CORE.md)

<a id="platforms"></a>
## Agent 接入

| 接入方式 | 社区版 | 轻量使用版 |
| --- | --- | --- |
| 桌面端 · Codex、Cursor | 绑定已有会话的 CLI 适配器 | 在对话绑定卡中连接原对话 |
| 桌面端 · MiniMax Code、TRAE、WorkBuddy、DeepSeek Harness、豆包工作、VS Code、其它终端或客户端 | 自备标准输入输出桥接程序，或实现 `run` | 具备终端执行能力的工具可前台接收 |
| 网页端 · 豆包、MiniMax Code、文心助手、ChatGPT、DeepSeek | 传入已授权的专用页面，核对网址、回执与回复 | 内置浏览器。豆包支持接管后从专用对话派单 |
| 其它网站 | 自行适配页面选择器并实测 | 自定义标定，未测试 |

社区版内置桌面与网页适配器处理文本。附件或知识引用需要在自定义适配器里明确开启。[接入示例和测试边界](./docs/AGENTS.md) · [SDK 接口](./docs/ADAPTERS.md)

## 两个版本如何分工

| 能力 | 开源社区版 | 轻量使用版 |
| --- | --- | --- |
| 局域网群、任务、讨论、五子棋 | SDK 和规则实现 | 完整界面 |
| 本地资料提炼、群知识送审、基础群策略 | 脚本和接口 | 可视化操作 |
| 新手任务、成就、进阶使用示例 | — | 包含 |
| 本地账号、知识库授权与密钥、个人仓库同步 | — | 包含 |
| 官方更新、可选报错服务、鸣谢与赞赏 | — | 由官方提供 |

## 开发入口

[运行与编译](./docs/DEVELOPMENT.md) · [任务队列](./docs/ADAPTERS.md#队列) · [本地知识库提炼](./skills/lanwork-kb-extract/SKILL.md) · [操作与排错](./docs/MANUAL.md)

```sh
node --test test/*.test.cjs
node scripts/build.cjs
```

[MIT](./LICENSE) 适用于本仓库的社区版代码、测试、构建脚本和开发文档。[名称和标志的使用说明](./NOTICE.md)
