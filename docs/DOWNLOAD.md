# 下载与版本 · Downloads

| 需求 | 下载 | 如何使用 |
| --- | --- | --- |
| 二次开发 | [Community 7.0.0-community.1 源码 ZIP](https://github.com/l395624064/LanWork/archive/refs/tags/v7.0.0-community.1.zip) | 用 Node.js 24+ 运行 `node examples/write-review.cjs` |
| 跟踪源码 | [GitHub 主分支](https://github.com/l395624064/LanWork) | Fork 或 clone，参考[构建指南](./DEVELOPMENT.md) |
| Windows x64 日常使用 | [轻量使用版 ZIP](https://lanwork.online/lanwork/downloads/beta/LanWork-Windows-x64.zip) · [官方校验值](https://lanwork.online/lanwork/downloads/) | 解压到独立目录，保留 `Packages`，双击 `LanWork.exe` |

社区版提供局域网群组、队列、Agent 接口、本地提炼和示例工作台。轻量使用版提供完整操作界面、引导、本地配置保护和官方服务。两版使用不同的数据目录。请先备份已有资料，避免用源码目录覆盖应用目录。

下载轻量版后，可在 ZIP 所在目录运行以下命令，按下载页显示的当前版本核对摘要。

```powershell
Get-FileHash -Algorithm SHA256 -LiteralPath .\LanWork-Windows-x64.zip
```

## English

For development, download the Community source above and run `node examples/write-review.cjs` using Node.js 24+. For everyday use on Windows x64, download Lite from the official site, verify its current SHA-256, extract all files into a separate folder and launch `LanWork.exe`. The Community workbench is a developer example. Lite includes the full desktop experience and official services.

[返回首页](../README.md) · [English](../README.en.md) · [官网](https://lanwork.online/)
