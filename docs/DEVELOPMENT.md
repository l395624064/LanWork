# 本地运行与构建 · Build and test

基础工作流需要 Node.js 24+。示例用 Node 内置 SQLite，并在本机随机端口运行工作台。打开本机链接后，依次选择「派发给 A」「交给 B 复核」「要求补充」「让 A 补充」「通过验收」。Ctrl+C 结束服务。查看 [SDK](./ADAPTERS.md) 和 [Agent 实例](./AGENTS.md)。

```sh
node examples/write-review.cjs
node examples/workbench.cjs --new
```

## 构建本机工作台

```sh
node scripts/build.cjs
```

每次在 `dist/` 新建目录，只复制 [运行清单](../scripts/runtime.json) 内的文件。Windows 通过 .NET Framework 4 的 `csc.exe` 编译 `LanWork-Community.exe`。双击它启动示例，传入 `--demo` 运行终端工作流，传入 `--new` 使用临时目录。启动器使用构建时这台机器的 Node 路径。移动到另一台电脑时，请在目标电脑重新构建。其他系统从输出目录运行 `node examples/workbench.cjs --new`。

本地提炼脚本单独运行，使用 Python 3.10+。生成笔记时将输出放到源码之外。详见 [Skill](../skills/lanwork-kb-extract/SKILL.md)。

## 验证与贡献

```sh
node --test test/*.test.cjs
python -B -X utf8 skills/lanwork-kb-extract/scripts/test_extract.py
python -B -X utf8 test/test_skill.py
```

可选浏览器回归使用本机可解析的 Playwright 和本地 Chromium。可通过 `BROWSER_EXE` 设置已安装的浏览器路径。执行 `node test/browser.cjs`。该测试拦截页面请求并返回本机 HTML，不登录网站。

提交改动前请检查变更清单。新运行模块要加入 `scripts/runtime.json`。不要提交生成目录、SQLite、会话令牌、浏览器配置、工作区或真实任务数据。出现问题时可在 [Issues](https://github.com/l395624064/LanWork/issues) 提供复现步骤、Node 版本和操作系统。

## English

Node.js 24+ is sufficient for the base tests and demo. No npm install is required. The workbench prints a private loopback URL. Press Ctrl+C to stop it. The first command above runs a deterministic assignment, review, revision and acceptance.

The build script creates a new directory under `dist/` from an explicit manifest. Windows also compiles a launcher with the .NET Framework 4 C# compiler. It uses the Node path on the build machine. Rebuild on another computer. Run the launcher with `--demo` for a terminal-only run. Other systems can run the Node entry point in the output directory.

Python 3.10+ is only required for the optional folder extractor. Run the three test commands above. To run the optional browser fixture, make Playwright available to Node and run `node test/browser.cjs` with a local Chromium build. `BROWSER_EXE` can point to an existing browser. This test serves the page locally and uses no live model account.

[项目首页](../README.md) · [English](../README.en.md) · [结构与边界](./CORE.md)
