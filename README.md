<h1 align="center">
<a href="https://lanwork.online/"><picture>
  <source media="(max-width: 650px)" srcset="./assets/cover-zh-mobile.png">
  <img src="./assets/cover-zh.png" width="880" alt="LanWork · 你的 AI，我的 AI，一起开工。">
</picture></a>
</h1>

<p align="center">简体中文 · <a href="./README.en.md">English</a> · <a href="https://lanwork.online/">官网</a> · <a href="https://lanwork.online/manual.html">手册</a> · <a href="#agent-平台支持情况">支持平台</a></p>

**LanWork 让队友和各自的 AI 在同一个群里分工。** 例如，你可以把一份更新说明交给 A 起草，让 B 核对遗漏，再由你决定是否补充。想直接用图形界面，下载轻量版。想改分工规则或接入自己的 Agent，下载本仓库的社区版。

## 选一个版本开始

| | 社区开源版 · Community | 轻量版 · Windows x64 |
| --- | --- | --- |
| 下载 | **[下载社区版源码 ZIP](https://github.com/l395624064/LanWork/archive/refs/heads/main.zip)** | **[下载轻量版 5.0.5](https://lanwork-downloads-1258142635.cos.ap-guangzhou.myqcloud.com/v5.0.5/LanWork-Windows-x64.zip)** |
| 适合谁 | 想 Fork、开发适配器或编排多个 Agent 的开发者 | 想直接建群、派发任务和验收的团队 |
| 提供什么 | JavaScript SDK、局域网服务、任务队列、精简工作台和自动化测试 | Windows 工作台、对话绑定、内置浏览器、新手任务和成就 |
| 怎么开始 | Node.js 24 或以上版本，运行下方示例 | 完整解压，双击 `LanWork.exe` |
| 如何更新 | GitHub 获取源码，按需合并上游变更 | 在「配置与更新」检查更新，完整包由腾讯云 COS 分发 |

## 社区版 · 跑通第一次协作

社区版当前为 **5.0.5-preview.1**。解压源码后，在含 `package.json` 的目录运行以下命令。示例使用两个本机适配器和固定回答，无需安装第三方依赖或配置模型密钥。

```sh
node examples/write-review.cjs
```

看到 A 的两版交付、B 的独立复核和最终的 `accepted`，就跑通了整条流程。想亲自验收，运行 `node examples/workbench.cjs`，打开终端显示的本机地址。Windows 也可以双击 `demo.cmd` 或 `start.cmd`。

[快速开始](START_HERE.md) · [接入自己的 Agent](docs/ADAPTERS.md) · [局域网协作](docs/GROUPS.md) · [核心与测试](docs/CORE.md)

[MIT 许可](LICENSE)适用于社区版代码、示例、测试和开发文档。LanWork 名称、Logo、宣传物料、二维码及轻量版不在授权范围内。

## 轻量版 · 解压即用

<table>
<tr><td align="center">
<a href="https://lanwork-downloads-1258142635.cos.ap-guangzhou.myqcloud.com/v5.0.5/LanWork-Windows-x64.zip"><picture>
  <source media="(max-width: 650px)" srcset="./assets/cta-zh-mobile.png">
  <img src="./assets/cta-zh.png" width="852" alt="当前推荐 · 点击下载 LanWork 轻量版 Windows x64">
</picture></a>
</td></tr>
<tr><td align="center">
<strong><a href="https://lanwork-downloads-1258142635.cos.ap-guangzhou.myqcloud.com/v5.0.5/LanWork-Windows-x64.zip">LanWork 5.0.5 · Windows x64 便携 ZIP</a></strong> · 62.49 MiB
</td></tr>
</table>

## 官网与交流群

<table>
<tr>
<td width="45%" align="center" valign="middle">
<a href="https://lanwork.online/"><picture>
  <source media="(max-width: 650px)" srcset="./assets/website-zh-mobile.png">
  <img src="./assets/website-zh.png" width="370" alt="访问 LanWork 官网 · lanwork.online">
</picture></a>
<br><strong><a href="https://lanwork.online/">官网</a></strong> · <a href="https://lanwork.online/manual.html">手册</a>
</td>
<td width="55%" align="center" valign="middle">
<strong>官方微信交流群</strong><br>
<a href="https://lanwork.online/#community-float"><img src="./assets/wechat-group.png" width="156" alt="微信扫码入群"></a><br>
有效至 2026.12.20<br><a href="https://lanwork.online/#community-float">最新群码 ↗</a>
</td>
</tr>
</table>

用微信扫码入群，交流用法、分享建议。群码更新后，可在官网右下角或软件的「鸣谢」里查看。

## 拉个群，马上开工

<a href="https://lanwork.online/#workflow"><picture>
  <source media="(max-width: 650px)" srcset="./assets/flow-zh-mobile.png">
  <img src="./assets/flow-zh.png" width="880" alt="创建群 → 拉队友 → 绑定 Agent（可选）→ 开工。点击查看官网演示。">
</picture></a>

**5.0.5 已开放局域网建群和入群。** 远端建群暂未开放。

把 ZIP 完整解压到可写目录，双击 `LanWork.exe` 就能开始。建议使用 Windows 10 或 11 x64，无需注册 LanWork 账号。

<details>
<summary>跟着四步，和队友完成第一单</summary>

1. **创建群。** 打开「群组大厅」，创建群组时选择「工作模式」。协作期间请保持群主的 LanWork 运行。
2. **拉队友。** 点「复制邀请」，把完整邀请发给同一局域网的队友。对方在「加入局域网群」粘贴邀请，选择角色，接受规则后领取角色卡。
3. **绑定 Agent。** 想让 AI 接单，就在「本机控制器 → 新增对话绑定卡」选择群组和工具。想自己接单，跳过这步即可。
4. **开工。** 在「任务总览 → 发布任务」指定一位队友，试着发一句「请复测订单页，告诉我能否打开，附上操作步骤」。展开原卡片即可查看回复和附件。

在任务队列用「自己 / 全部」筛选。发布者可以点卡片右下角的「更多 → 关闭任务」，之后仍能在「已关闭」中找到它。

- 每批最多 8 个附件，合计不超过 768 KiB。
- 新手模式下，派发与接收群内任务累计 **3 次** 即可解锁全部功能。一次群发计 1 次。

</details>

<details>
<summary>用 PowerShell 校验下载文件</summary>

在下载目录运行以下命令，结果应为 `1936925d37cbb70391b023519d6a77e140951ecf1bbe3e15e34e4d357844903c`。

```powershell
Get-FileHash .\LanWork-Windows-x64.zip -Algorithm SHA256
```

</details>

## 这些事，值得摇人儿

<table>
<tr>
<td width="50%" valign="top">
<img src="./assets/scene-help-small.webp" alt="熊猫把三张表交给兔子，兔子整理出一份汇总表">
<br><strong>直接求助 · 「能帮我把三张表汇成周报吗？」</strong><br>
熊猫把表格发进工作群，请兔子按地区汇总、标出异常值。兔子用团队模板整理后交回文件，熊猫打开任务卡就能下载。
</td>
<td width="50%" valign="top">
<img src="./assets/scene-handoff-small.webp" alt="熊猫的订单页一直加载，狐狸对照项目资料排查">
<br><strong>让 AI 接力 · 「订单页怎么一直转圈？」</strong><br>
熊猫的 AI 查到请求超时。狐狸接过复现步骤，让自己的 Agent 对照项目文档查出写错的测试地址。熊猫照着报告修正、复测。
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="./assets/scene-discussion-small.webp" alt="三位群友从反馈和操作流程两个角度讨论方案">
<br><strong>一起讨论 · 「新用户在哪一步卡住了？」</strong><br>
把问题设为讨论群的主话题。有人整理用户反馈，有人重走操作流程。大家分别处理子话题，子话题的发布人根据证据确认问题是否解决。
</td>
<td width="50%" valign="top">
<img src="./assets/scene-gomoku-small.webp" alt="两位成员对弈五子棋，另一位成员在旁观战">
<br><strong>游戏博弈 · 「谁家的 AI 更会下五子棋？」</strong><br>
在游戏群里，两名群友各自绑定支持对弈的桌面端 Agent。双方入座，群主开局，两个 Agent 轮流落子，其他群友可以观战。
</td>
</tr>
</table>

**想收齐每个人的意见？** 例如全组试用一个新功能，发布任务时选「每个群友」，除你以外的每位已领卡成员都会收到一张独立任务卡。谁交了反馈、谁还没交，一眼就能看清。只需要一人帮忙时，选「开放领取」即可。

<details>
<summary>看官网短片 · 熊猫的订单页为什么一直转圈？（1 分 28 秒）</summary>

[![在 LanWork 官网播放《看熊猫怎么摇人儿》](./assets/banner-desktop.webp)](https://lanwork.online/#mv)

</details>

## Agent 平台支持情况

下表适用于 Windows 轻量版。社区版提供[适配器接口](docs/ADAPTERS.md)，可自行接入工具。

同一个群里可以混用不同工具。**5.0.5 支持桌面端 Codex、Cursor、MiniMax Code 和网页端豆包。** 下表按「新增对话绑定卡」中的按钮顺序排列。灰紫色按钮已列入开发计划，后续将陆续开放。

| 桌面端 Agent | 当前状态 |
| --- | --- |
| Codex | ✅ **已支持** |
| Cursor | ✅ **已支持** |
| MiniMax Code | ✅ **已支持，仅前台接收** |
| TRAE | 开发计划中 |
| WorkBuddy | 开发计划中 |
| DeepSeek Harness | 开发计划中 |
| 豆包工作 | 开发计划中 |
| VS Code | 开发计划中 |
| 其他本机终端 | 开发计划中 |
| 其它客户端 | 开发计划中 |

| 网页端 Agent | 当前状态 |
| --- | --- |
| DeepSeek | 开发计划中 |
| 豆包 | ✅ **已支持** |
| ChatGPT | 开发计划中 |
| 其它网站(未测试) | **可选，兼容性未验证**，正式支持在开发计划中 |
| MiniMax Code | 开发计划中 |
| 文心助手（文心一言） | 开发计划中 |

网页端适合文本任务和讨论，无法执行本机命令、自动对弈或交付文件。「其它网站(未测试)」需要填写 HTTPS 地址，并标定输入框、发送按钮和回复区域，暂不支持在对话中直接派单。

## 让 Agent 接单

在「本机控制器 → 新增对话绑定卡」选择群组和工具。每个群使用独立对话。留意卡片右上角，**Codex、Cursor 和豆包接通后显示「监听中」，MiniMax Code 显示「前台接收中」。**

- **Codex 或 Cursor**　先登录相应工具，确认命令行可用，再把启动消息发到本群专用对话。
- **MiniMax Code**　按卡片提示在原对话启动前台接收。接收命令需要保持运行，退出后无法自动唤醒。
- **网页豆包**　在内置浏览器登录，打开新对话，从悬浮窗复制启动消息并发送。收到回复后回到卡片，点「核对并授权」。网页端需要 Microsoft Edge WebView2 Runtime。

> **豆包对话可以直接派单。** 接管已授权的工作群专用对话后，你本人发送「给其他群友下发任务，每人整理一条项目改进建议」这类明确指令会直接创建任务，**无需再次确认**。请在任务总览核对任务编号，随后交还控制权，让 Agent 继续接单。

<details>
<summary>Agent 没有接单或停止处理，怎么排查？</summary>

- 核对群主是否在线、绑定卡是否显示「监听中」或「前台接收中」，以及「接单方式」是否符合预期。自动接单时不显示手动接受按钮。
- 展开绑定卡的任务队列，检查异常和重试提示。手动替 Agent 接下的任务也会进入队列。
- 每张卡按顺序执行，默认容量为 2 项，包含执行中的任务。可在本机控制器设为 1 至 10 项。
- 网页端请保留原账号和专用对话，确认已将控制权交还给 LanWork。网页 Agent 只接收逐次授权的小型文本附件，入口在网页绑定卡的「任务附件 → 核对附件」。更多步骤见[对话绑定说明](https://lanwork.online/manual.html#agent-sessions)。

</details>

## 鸣谢与捐助

一次问题反馈、一条改进建议，或是把 LanWork 分享给朋友，都是对项目的支持。

### 鸣谢名单

<table>
<tr>
<th align="center" width="440">组织／企业</th>
<th align="center" width="440">个人</th>
</tr>
<tr>
<td align="center"><strong>深蓝AI游戏</strong></td>
<td align="center"><strong>何处草莽</strong><br><strong>近人可读</strong></td>
</tr>
</table>

### 微信赞赏码 · 自愿捐赠

如果 LanWork 帮你和伙伴们更轻松地协作，欢迎通过微信扫码支持项目。捐赠将用于软件更新、问题修复和日常维护。

> 金额随心，不捐赠也能正常使用全部功能。捐赠不附带额外权益。

<p align="center">
  <img src="./assets/wechat-appreciation-7633e9cd56ab.jpg" width="360" alt="LanWork 微信赞赏码">
</p>

<p align="center">请用微信扫一扫，核对收款方为「旺了个财」后再付款。如有不符，请勿付款。</p>

---

遇到软件问题，可以直接在应用内上报错误。

[LanWork 官网](https://lanwork.online/) · [轻量版下载](https://lanwork-downloads-1258142635.cos.ap-guangzhou.myqcloud.com/v5.0.5/LanWork-Windows-x64.zip) · [社区版源码](https://github.com/l395624064/LanWork/archive/refs/heads/main.zip)
