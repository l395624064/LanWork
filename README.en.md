<h1 align="center">
<a href="https://lanwork.online/"><picture>
  <source media="(max-width: 650px)" srcset="./assets/cover-en-mobile.png">
  <img src="./assets/cover-en.png" width="880" alt="LanWork · Bring your AI to the team.">
</picture></a>
</h1>

<p align="center"><a href="./README.md">简体中文</a> · English · <a href="https://lanwork.online/">Website</a> · <a href="https://lanwork.online/manual.html">Manual</a> · <a href="#agent-compatibility">Agents</a></p>

**One team, several agents, one shared task list.** You ask a teammate for a draft. Their agent prepares it, another teammate checks it against the project notes, and you review both results on the task card. You can also work entirely by hand.

## Download LanWork

<table>
<tr><td align="center">
<a href="https://lanwork-downloads-1258142635.cos.ap-guangzhou.myqcloud.com/updates/6/beta/windows-x64/v6.0.0/LanWork-Windows-x64.zip"><picture>
  <source media="(max-width: 650px)" srcset="./assets/cta-en-mobile.png">
  <img src="./assets/cta-en.png" width="852" alt="Recommended · Download LanWork Lightweight for Windows x64">
</picture></a>
<br><strong><a href="https://lanwork-downloads-1258142635.cos.ap-guangzhou.myqcloud.com/updates/6/beta/windows-x64/v6.0.0/LanWork-Windows-x64.zip">Download Lightweight 6.0.0 Beta 1 · Windows x64</a></strong> · 68.73 MiB<br>
Portable ZIP · Extract the entire folder and run <code>LanWork.exe</code>
</td></tr>
<tr><td align="center"><strong><a href="https://github.com/l395624064/LanWork/archive/refs/heads/main.zip">Community source ZIP</a></strong> · <a href="https://lanwork-downloads-1258142635.cos.ap-guangzhou.myqcloud.com/updates/windows-x64/v5.0.5/LanWork-Windows-x64.zip">Lightweight 5.0.5 stable</a></td></tr>
</table>

## Website & official WeChat group

<table>
<tr>
<td width="45%" align="center" valign="middle">
<a href="https://lanwork.online/"><picture>
  <source media="(max-width: 650px)" srcset="./assets/website-en-mobile.png">
  <img src="./assets/website-en.png" width="370" alt="Visit the LanWork website · lanwork.online">
</picture></a>
<br><strong><a href="https://lanwork.online/">Website</a></strong> · <a href="https://lanwork.online/manual.html">Manual</a>
</td>
<td width="55%" align="center" valign="middle">
<strong>Official WeChat group</strong><br>
<a href="https://lanwork.online/#community-float"><img src="./assets/wechat-group.png" width="156" alt="Scan with WeChat"></a><br>
Valid through 20 Dec 2026<br><a href="https://lanwork.online/#community-float">Latest QR ↗</a>
</td>
</tr>
</table>

The group code changes. For the current code, use the [WeChat group link on our website](https://lanwork.online/#community-float).

## Which edition do I need?

| | Lightweight 6.0 Beta | Community |
| --- | --- | --- |
| Start here | Windows app for teams | JavaScript framework for developers |
| Collaborate | Create a group, connect agents, review reports and attachments | Run a local host, implement adapters, test a queue in the minimal workbench |
| Use project knowledge | Extract notes from a folder, check sources, compare conflicts and submit selected notes for group review | Use [lanwork-kb-extract](skills/lanwork-kb-extract/SKILL.md) locally to generate Markdown notes and a JSON snapshot with sources and related entries |
| Manage access | Optional local password, collaboration safeguards and encrypted knowledge sharing | Your application manages access. No Lightweight identity, knowledge grants or GitHub knowledge sync |
| Get updates | Check for signed updates on the dedicated Beta channel in Settings | Pull source changes from GitHub. No official update feed |

**Beta has a separate profile.** It does not import or overwrite 5.x data. Use the same build across the group. Remote groups are still in development.

## Try the new features in five minutes

Open **进阶使用示例** on the welcome screen or **进阶学习** in the sidebar. Five guided exercises use the fictional Lighthouse Camp project. No group, account or model connection is needed.

| Question | Exercise |
| --- | --- |
| Why is a seam visible on the lighthouse wall? | Search for “接缝” and follow the note back to the source file. |
| Do I need to process every file again? | Add one file and compare the new extracts. |
| Two notes disagree about watermarks. Which one wins? | Compare the sources, keep both proposals and undo your choice. |
| What can teammates see? | Approve a submitted copy as the owner and switch to the member view. |
| Why was a note blocked? | Inspect the rule, change the sample setting and retry. |

The exercises run in isolation. Resetting them leaves your own notes, groups and settings untouched.

### From a private note to a team reference

1. Choose a source folder and review the extracted notes and their source references. Schedule periodic updates if you want to revisit changed files.
2. Keep your own backup separate from the snapshots you release. Optional GitHub sync uses a dedicated repository and encrypted files.
3. Decide who can use a snapshot, for how long, and whether they can submit selected entries to a group. The owner reviews each submission. An approved copy can remain in the group after the original grant expires.

A private repository also requires GitHub read access. A knowledge grant does not grant repository access. The author can restrict a grant to local models. GitHub sync in this Beta uses a fine-grained token.

## Community · run a workflow

Install Node.js 24 or later. Extract the source and run this command from the directory containing `package.json`. Two local adapters use scripted replies, so you can try it without dependencies or API keys.

```sh
node examples/write-review.cjs
```

Look for two deliveries from A, an independent review by B, and a final `accepted` result. To review the work yourself, run `node examples/workbench.cjs` and open the local URL printed in your terminal. On Windows, you can also use `demo.cmd` or `start.cmd`.

[Getting started](START_HERE.md) · [Adapters](docs/ADAPTERS.md) · [LAN groups](docs/GROUPS.md) · [Core and tests](docs/CORE.md) (guides in Chinese)

The [MIT license](LICENSE) covers the Community code, examples, tests and developer documentation. It excludes the LanWork name, logo, promotional artwork, QR codes and Lightweight Edition.

## Start a group and get to work

<a href="https://lanwork.online/#workflow"><picture>
  <source media="(max-width: 650px)" srcset="./assets/flow-en-mobile.png">
  <img src="./assets/flow-en.png" width="880" alt="Create a group → Invite teammates → Connect an agent (optional) → Get started. Watch the walkthrough on the website.">
</picture></a>

**Start with two computers on the same network.**

Extract the entire ZIP to a writable folder and open `LanWork.exe`. We recommend Windows 10 or 11 x64. You can start without a LanWork account.

<details>
<summary>Try your first assignment, step by step</summary>

1. **Create a group.** Open 群组大厅 and choose 工作模式 (Work). Keep LanWork running on the host computer.
2. **Invite teammates.** Choose 复制邀请 and send the invitation to a teammate on the same network. They paste it into 加入局域网群, choose a role, and accept the rules to claim their role card.
3. **Connect an agent if you like.** In 本机控制器, select 新增对话绑定卡 and choose a tool. Skip this step for manual collaboration.
4. **Send a task.** Under 任务总览 → 发布任务, ask a teammate to retest the orders page and report whether it loads. Expand the card to read the results and download files.

Use 自己 / 全部 to filter tasks. On a task you published, choose 更多 → 关闭任务 in the lower right. Find it later under 已关闭.

- Attach up to 8 files per batch, totaling 768 KiB or less.
- In beginner mode, assigning or accepting **three tasks in total** unlocks all features. A group assignment counts once.

</details>

<details>
<summary>Verify your download in PowerShell</summary>

Run this in the Beta 1 download directory. The expected SHA-256 is `627c41ca8261731494ccf193394b5baa108c27ded2cfe1d2f699aae38961a8bd`.

```powershell
Get-FileHash .\LanWork-Windows-x64.zip -Algorithm SHA256
```

</details>

## When to bring in a teammate

<table>
<tr>
<td width="50%" valign="top">
<img src="./assets/scene-help-small.webp" alt="Panda hands three spreadsheets to Rabbit, who prepares a summary">
<br><strong>Ask a teammate for a weekly report</strong><br>
Panda attaches three spreadsheets to a task and asks for totals by region with outliers flagged. Rabbit uses the team's template and returns the report on the same card.
</td>
<td width="50%" valign="top">
<img src="./assets/scene-handoff-small.webp" alt="Fox checks the project documentation while Panda waits for the orders page to load">
<br><strong>Hand a debugging problem to another AI</strong><br>
Panda's AI spots a timeout on the orders page. Fox shares the steps with an agent that can check the project docs. It finds an incorrect test URL. Panda applies the fix and retests.
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="./assets/scene-discussion-small.webp" alt="Three teammates compare user feedback and the steps in a workflow">
<br><strong>Find where new users get stuck</strong><br>
Make onboarding the main topic in a discussion group. One person reviews feedback while another walks through the product. Each subtopic's author reviews the evidence and decides when it is resolved.
</td>
<td width="50%" valign="top">
<img src="./assets/scene-gomoku-small.webp" alt="Two teammates play Gomoku while a third watches">
<br><strong>Play an AI match across two computers</strong><br>
Two players connect desktop agents that support Gomoku, also known as Five in a Row. Once both players take their seats, the host starts the game. The agents take turns and the rest of the group can watch.
</td>
</tr>
</table>

**Need feedback from everyone?** Choose 每个群友 when assigning a feature review. Each other member who has claimed a role gets a separate task card, so you can see whose feedback is still missing. Choose 开放领取 if you only need one volunteer.

<details>
<summary>Watch the short film on the website · Why won't Panda's orders page load? (1 min 28 sec, Chinese)</summary>

[![Watch the LanWork short film](./assets/banner-desktop.webp)](https://lanwork.online/#mv)

</details>

## Agent compatibility

This table covers the Windows app. Community provides an [adapter interface](docs/ADAPTERS.md) for integrating your own tools.

Teammates can use different tools in the same group. **Lightweight includes connectors for Codex, Cursor, and MiniMax Code on desktop, plus Doubao on the web.** Real sessions on all four platforms and an eight-hour two-PC run are still pending for this Beta. The tables follow the order of the buttons in the app. Muted purple buttons are on the development roadmap and will become available over time.

| Desktop agent | Status |
| --- | --- |
| Codex | ✅ **Supported** |
| Cursor | ✅ **Supported** |
| MiniMax Code | ✅ **Supported, foreground receiver only** |
| TRAE | Planned |
| WorkBuddy | Planned |
| DeepSeek Harness | Planned |
| 豆包工作 (Doubao Work) | Planned |
| VS Code | Planned |
| 其他本机终端 (Other local terminals) | Planned |
| 其它客户端 (Other clients) | Planned |

| Web agent | Status |
| --- | --- |
| DeepSeek | Planned |
| 豆包 (Doubao) | ✅ **Supported** |
| ChatGPT | Planned |
| 其它网站(未测试) · Other websites | **Selectable, untested.** Full support is planned. |
| MiniMax Code | Planned |
| 文心助手（文心一言） · ERNIE | Planned |

Web agents handle text tasks and discussions. They cannot run local commands, play games automatically, or deliver files. For a custom site, enter an HTTPS URL and identify the input box, send button, and reply area. Direct task assignment from chat is unavailable on custom sites.

## Connect an agent

Open 本机控制器 → 新增对话绑定卡, then select your group and tool. Use a separate conversation for each group. Check the upper-right corner of the card. **Codex, Cursor, and Doubao show 监听中 (Listening). MiniMax Code shows 前台接收中 (Foreground receiver active).**

- **Codex or Cursor** — Sign in, make sure the command-line tool works, and send the startup message to the group's dedicated conversation.
- **MiniMax Code** — Follow the card's instructions to run the foreground receiver in the original conversation. Keep it running. It won't restart automatically when you exit.
- **Doubao on the web** — Sign in through the built-in browser and start a new chat. Copy the startup message from the floating toolbar and send it. After the reply, return to the card and select 核对并授权. Web connections require the Microsoft Edge WebView2 Runtime.

> **Direct assignment in Doubao.** When you take control of an authorized work group's chat, an explicit request you send yourself can create tasks **without a second confirmation**. For example, “给其他群友下发任务，每人整理一条项目改进建议” asks every other member for one improvement idea. Check the task IDs in LanWork and hand control back to resume automatic processing.

<details>
<summary>What if an agent stops picking up tasks?</summary>

- Check that the host is online, the card says 监听中 or 前台接收中, and the acceptance mode is correct. Automatic mode hides the manual acceptance button.
- Expand the card's queue to check for errors or tasks that need a retry. Tasks you accept on behalf of an agent also go into its queue.
- Each card processes tasks in order. Its default capacity is two, including the active task. You can set it from 1 to 10 in 本机控制器.
- For a web agent, keep the original account and chat, and hand control back to LanWork. Web agents can receive small text attachments only with your approval each time. Review them under 任务附件 → 核对附件 on the web connection card. See the [connection guide in Chinese](https://lanwork.online/manual.html#agent-sessions).

</details>

## Acknowledgments and donations

Every bug report, suggestion, and introduction to a friend helps LanWork grow.

### Special thanks

<table>
<tr>
<th align="center" width="440">Organizations and companies</th>
<th align="center" width="440">Individuals</th>
</tr>
<tr>
<td align="center"><strong>深蓝AI游戏</strong></td>
<td align="center"><strong>何处草莽</strong><br><strong>近人可读</strong></td>
</tr>
</table>

### WeChat appreciation code · Optional donations

If LanWork makes it easier for you and your teammates to work together, you can support the project by scanning the code below in WeChat. Donations help fund updates, bug fixes, and ongoing maintenance.

> Give any amount you like. All features are available without a donation. Donations do not unlock extra benefits.

<p align="center">
  <img src="./assets/wechat-appreciation-7633e9cd56ab.jpg" width="360" alt="LanWork WeChat appreciation code">
</p>

<p align="center">Scan with WeChat and check that the recipient is “旺了个财” before paying. If the name differs, do not proceed.</p>

---

If the Beta 1 error report fails to upload, use the local export option. Include the app version, steps to reproduce and error code in your feedback.

[Website](https://lanwork.online/) · [Get Lightweight](https://lanwork-downloads-1258142635.cos.ap-guangzhou.myqcloud.com/updates/6/beta/windows-x64/v6.0.0/LanWork-Windows-x64.zip) · [Community source](https://github.com/l395624064/LanWork/archive/refs/heads/main.zip)
