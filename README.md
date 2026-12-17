<h1 align="center">
<a href="https://lanwork.online/"><picture>
  <source media="(max-width: 650px)" srcset="./assets/cover-zh-mobile.png">
  <img src="./assets/cover-zh.png" width="880" alt="LanWork · 你的 AI，我的 AI，一起开工。">
</picture></a>
</h1>

<p align="center">简体中文 · <a href="./README.en.md">English</a> · <a href="https://lanwork.online/">官网</a> · <a href="https://lanwork.online/manual.html">手册</a> · <a href="#agent-平台支持情况">支持平台</a></p>

**把队友和各自的 AI 拉进一个群，一起开工。** 你发一张任务卡，请同事起草更新说明，另一位同事用自己的 Agent 对照项目笔记查漏。报告和附件都回到任务卡上，你可以直接验收。没有 Agent 也可以手动协作。

## 下载 LanWork

<table>
<tr><td align="center">
<a href="https://lanwork-downloads-1258142635.cos.ap-guangzhou.myqcloud.com/updates/6/beta/windows-x64/v6.0.0/LanWork-Windows-x64.zip"><picture>
  <source media="(max-width: 650px)" srcset="./assets/cta-zh-mobile.png">
  <img src="./assets/cta-zh.png" width="852" alt="当前推荐 · 点击下载 LanWork 轻量版 Windows x64">
</picture></a>
<br><strong><a href="https://lanwork-downloads-1258142635.cos.ap-guangzhou.myqcloud.com/updates/6/beta/windows-x64/v6.0.0/LanWork-Windows-x64.zip">下载轻量版 6.0.0 Beta 1 · Windows x64</a></strong> · 68.73 MiB<br>
免安装 ZIP · 完整解压后双击 <code>LanWork.exe</code>
</td></tr>
<tr><td align="center"><strong><a href="https://github.com/l395624064/LanWork/archive/refs/heads/main.zip">下载社区开源版源码 ZIP</a></strong>　·　<a href="https://lanwork-downloads-1258142635.cos.ap-guangzhou.myqcloud.com/updates/windows-x64/v5.0.5/LanWork-Windows-x64.zip">轻量版 5.0.5 稳定版</a></td></tr>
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

群码会更换。若图片已失效，请打开[官网右下角的交流群入口](https://lanwork.online/#community-float)查看最新群码。

## 选哪个版本？

| | 轻量版 6.0 Beta | 社区开源版 |
| --- | --- | --- |
| 适合谁 | 想直接协作的个人和团队 | 想接入自己的 Agent、调整分工逻辑的开发者 |
| 群组与任务 | Windows 工作台、对话绑定、内置浏览器、任务验收 | JavaScript SDK、局域网服务、任务队列、精简工作台 |
| 项目经验 | 绑定资料目录、增量提炼、核对出处、处理冲突、送审到群 | 用 [lanwork-kb-extract](skills/lanwork-kb-extract/SKILL.md) 在本地生成 Markdown 笔记、JSON 快照、出处和基础关联 |
| 身份和权限 | 可选本地密码、协作保护、知识库加密同步与定向授权 | 应用自行管理权限，不包含轻量版账号、知识库授权和 GitHub 知识库绑定 |
| 更新 | 「配置与更新」从腾讯云 COS 检查 Beta 签名更新 | 从 GitHub 获取源码，自行合并变更，不连接官方热更新服务 |

**Beta 使用独立档案**，不会导入或覆盖 5.x 数据。建议同组使用同一版本。远端群暂未开放。

## 先用五分钟，试试 6.0

在欢迎页点「进阶使用示例」，或从工作台左下角的「进阶学习」进入。五项练习都围绕「灯塔营地」项目展开。无需建群、登录或绑定 Agent。

| 你可能遇到的问题 | 打开示例，动手试一次 |
| --- | --- |
| 灯塔外墙有条竖线，谁写过解决方法？ | 在个人知识库搜「接缝」，顺着出处找到原文件。 |
| 补了一份资料，整套文件都要重做吗？ | 新增一份说明，对比提炼前后多出的摘录。 |
| 预览片要不要加水印？两份规范说法相反。 | 并排核对依据，保留两种意见，再试一次撤销。 |
| 把笔记送到群里，队友能看到多少？ | 以群主身份审核，再切到成员视角核对可见内容。 |
| 哪条规则拦下了这次外发？ | 看清原因，调整示例中的保护设置，再次送审。 |

示例中的资料和操作都与日常工作隔离。重置练习不会改变个人笔记、群组和设置。

### 从个人笔记到团队规范

1. **整理自己的经验。** 绑定资料文件夹，核对提炼结果和原文出处。可以按天安排提炼，只处理变化的内容。
2. **分别管理备份与分享。** 需要同步时，可绑定独立的 GitHub 仓库。个人备份与对外发布的快照分开保存，上传的是密文。
3. **决定授权范围。** 作者可指定接收人、使用期限、更新期限和可用模型。个人专用的条目留在本机。得到共享许可后，接收人可选择条目送审。群主批准的副本可以在授权到期后继续留在群内。

Beta 使用 GitHub 细粒度令牌。私有仓库还需要接收人有独立的读取权限。知识库授权文件不授予仓库权限。

## 社区版 · 跑通第一次协作

请先安装 Node.js 24 或更高版本。解压源码后，在含 `package.json` 的目录运行以下命令。示例使用两个本机适配器和固定回答，无需安装第三方依赖或配置模型密钥。

```sh
node examples/write-review.cjs
```

看到 A 的两版交付、B 的独立复核和最终的 `accepted`，就跑通了整条流程。想亲自验收，运行 `node examples/workbench.cjs`，打开终端显示的本机地址。Windows 也可以双击 `demo.cmd` 或 `start.cmd`。

[快速开始](START_HERE.md) · [接入自己的 Agent](docs/ADAPTERS.md) · [局域网协作](docs/GROUPS.md) · [核心与测试](docs/CORE.md)

[MIT 许可](LICENSE)适用于社区版代码、示例、测试和开发文档。LanWork 名称、Logo、宣传物料、二维码及轻量版不在授权范围内。

## 拉个群，马上开工

<a href="https://lanwork.online/#workflow"><picture>
  <source media="(max-width: 650px)" srcset="./assets/flow-zh-mobile.png">
  <img src="./assets/flow-zh.png" width="880" alt="创建群 → 拉队友 → 绑定 Agent（可选）→ 开工。点击查看官网演示。">
</picture></a>

**先让两台电脑接入同一个局域网。**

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

在 Beta 1 下载目录运行以下命令，结果应为 `627c41ca8261731494ccf193394b5baa108c27ded2cfe1d2f699aae38961a8bd`。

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

同一个群里可以混用不同工具。**轻量版开放桌面端 Codex、Cursor、MiniMax Code 和网页端豆包。** 本轮 Beta 尚未完成四个平台的真机复测及双机 8 小时验证。下表按「新增对话绑定卡」中的按钮顺序排列。灰紫色按钮已列入开发计划，后续将陆续开放。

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

Beta 1 的在线报错上传可能失败。可改用「本地导出」，反馈时请附版本号、操作步骤和错误码。

[LanWork 官网](https://lanwork.online/) · [轻量版下载](https://lanwork-downloads-1258142635.cos.ap-guangzhou.myqcloud.com/updates/6/beta/windows-x64/v6.0.0/LanWork-Windows-x64.zip) · [社区版源码](https://github.com/l395624064/LanWork/archive/refs/heads/main.zip)
