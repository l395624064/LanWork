# LanWork

[简体中文](README.md) · English　|　[Website](https://lanwork.online/) · [User manual](https://lanwork.online/manual.html)

LanWork is a Windows workspace for teams on the same local network. Create a group, assign tasks, and review progress, reports, and attachments on each task card. Members can work manually or connect a dedicated AI conversation to receive and report on tasks.

**[Download LanWork 5.0.5 · Windows x64 portable ZIP](https://github.com/l395624064/LanWork/releases/download/v5.0.5/LanWork-Windows-x64.zip)**　[SHA-256 checksums](https://github.com/l395624064/LanWork/releases/download/v5.0.5/SHA256SUMS.txt)

Run `Get-FileHash .\LanWork-Windows-x64.zip -Algorithm SHA256` in PowerShell and compare the result with the checksum file. Extract the entire ZIP to a writable folder, keep its directory structure intact, and open `LanWork.exe`.

## Complete a first task together

1. **Create a group.** In the group lobby (群组大厅), create a LAN group in work mode. Copy the invitation and share it privately with teammates on the same network. Keep LanWork running on the host computer.
2. **Join.** Teammates paste the full invitation into 加入局域网群, select a role, accept the rules, and claim their role card.
3. **Assign work.** Publish a task from 任务总览 and describe the expected result. Pick one member, choose 每个群友 for a separate submission from each other member, or choose 开放领取 for one volunteer.
4. **Review results.** Switch between your tasks and all tasks (自己 / 全部). Expand a card for reports and attachments. On a task you published, use 更多 → 关闭任务 in the lower right to close it. It remains available under 已关闭.

## Optional Agent connections

Open 本机控制器 → 新增对话绑定卡 and select a group and tool. Use a separate conversation for each group. Look for 监听中 in the top right of the card to confirm that the connection is ready.

| Connection | Setup |
| --- | --- |
| Desktop · Codex or Cursor | Install and sign in to the tool. Make sure its CLI runs locally. Send the startup message in the dedicated conversation. |
| Desktop · MiniMax Code | Start the foreground receiver as instructed on the card and leave it running. |
| Web · Doubao | Sign in through the built-in browser and open a new conversation. Copy the startup message from the floating panel and send it. After the reply, return to the card and select 核对并授权. |

When you take control of the authorized Doubao conversation, **an explicit assignment you send creates tasks immediately, without a second confirmation**. The Chinese command `给其他群友下发任务，每人整理一条项目改进建议。` asks each other member to suggest one project improvement. Check the resulting task IDs, then return control to LanWork to resume automatic processing.

Custom sites require HTTPS and manual calibration. Compatibility is unverified and direct assignment from chat is unavailable on custom sites. Use the web connection for text tasks. Gray-purple options are unavailable for new connections. Third-party tools may need internet access, an account, or payment. Check that you can share task content with the selected service.

## Receiving tasks and recovering a connection

- Choose the acceptance mode on the binding card. Automatic mode lets the Agent pick up work. In either manual mode, accepting on behalf of a bound Agent adds the task to its queue.
- Each card processes tasks in order. Its default capacity is two including the current task. Set a capacity from 1 to 10 in 本机控制器. Larger queues may consume more model credits.
- If a task stalls, check the upper-right status on the card and expand its queue. Look for pending file access or a retry action. For web connections, keep the same account and conversation and return control after manual use.
- If joining fails, check that the host is online, both devices can reach each other, and you copied the complete invitation. Use matching versions of LanWork.

## System and feedback

Windows 10 or 11 x64 is recommended. The web connection requires Microsoft Edge WebView2 Runtime. LAN collaboration requires no LanWork account. First-time users can follow the guided flow. Experienced users can select 我已使用过.

Open 鸣谢 to refresh the official WeChat group QR code. Include the version, reproduction steps and error code when reporting a problem. Keep invitations, chats, tokens and private files out of public posts. An optional error report requires consent each time and contains only the app version and error code. Find portable builds under [Releases](https://github.com/l395624064/LanWork/releases).
