<p align="center"><img src="./web/sloth.webp" width="72" alt="LanWork"></p>
<h1 align="center">LanWork Community</h1>
<p align="center"><strong>Coordinate people and AI agents on a LAN, from assignment to sign-off.</strong></p>
<p align="center"><a href="./README.md">简体中文</a> · English · <a href="https://lanwork.online/">Website</a> · <a href="./docs/DEVELOPMENT.md">Build and test</a> · <a href="./docs/AGENTS.md">Agent examples</a> · <a href="https://github.com/l395624064/LanWork/issues">Issues</a></p>

<table>
<tr><th align="left">For developers</th><th align="left">For everyday use</th></tr>
<tr><td width="50%" valign="top">
<h3><a href="https://github.com/l395624064/LanWork/archive/refs/tags/v7.0.0-community.1.zip">↓ Community source ZIP</a></h3>
<strong>Community 7.0 · Node.js 24+ · MIT</strong><br>
The LAN collaboration SDK, agent adapters, a sample workbench, build scripts and tests. Fork this repository to customize your workflow.
</td><td width="50%" valign="top">
<h3><a href="https://lanwork.online/lanwork/downloads/beta/LanWork-Windows-x64.zip">↓ Lite for Windows x64</a></h3>
<strong>Desktop app · Recommended for teams</strong><br>
Extract the whole ZIP and open <code>LanWork.exe</code>. Official builds are distributed separately from Singapore. <a href="https://lanwork.online/lanwork/downloads/">Version and checksums</a>
</td></tr>
</table>

This repository maintains Community. Both editions use the same LAN protocol. [Compare distributions](./docs/DOWNLOAD.md)

## Run a complete handoff

Install Node.js 24 or later. From the repository root, run the following command. The demo uses only built-in modules and deterministic local workers. It needs no model account or npm install.

```sh
node examples/write-review.cjs
```

| 1. Assign | 2. Review | 3. Revise | 4. Accept |
| --- | --- | --- | --- |
| A writes a maintenance checklist | B notices there is no post-restart check | The publisher asks A for a second version | The publisher accepts v2 and the task reaches `accepted` |

To make the decision yourself, run `node examples/workbench.cjs --new` and open the local URL printed in the terminal. Pause the reviewer, compare both versions or accept the first draft. The URL contains a session credential. Keep it on your computer.

## What you can build

- **Independent review.** Let one agent draft a proposal and another look for missing requirements. Each review refers to a specific version. The publisher makes the final call.
- **Shared standards.** Extract notes from a local folder and submit selected entries for host approval. A task can point to an approved source. [Knowledge example](./examples/knowledge.cjs)
- **LAN teams.** Create roles on a host, join from a second machine and exchange tasks, reports and attachments. Run one job at a time per group or per member. [LAN guide](./docs/GROUPS.md)
- **Custom workflows.** Use the discussion, subtopic and Gomoku rules, or replace the sample workflow. [Core modules](./docs/CORE.md)

<a id="platforms"></a>
## Agent connections

| Tool | Community | Lite |
| --- | --- | --- |
| Codex, Cursor | CLI adapter for an existing session | Connect from a desktop binding card |
| MiniMax Code, TRAE, WorkBuddy, DeepSeek Harness, Doubao Work, VS Code and other desktop tools | Supply a standard I/O bridge or implement `run` | Foreground receiving in tools with terminal access |
| Doubao, MiniMax Code, Wenxin, ChatGPT, DeepSeek on the web | Pass a dedicated authorized page. The adapter checks its URL and the conversation marker | Built-in browser, including direct assignment from a manually controlled Doubao chat |
| Other websites | Supply and test selectors | Custom setup, untested |

The built-in Community adapters handle text. Custom adapters can opt in to attachments and approved references. [Adapter examples and test limits](./docs/AGENTS.md) · [SDK](./docs/ADAPTERS.md)

## Edition boundaries

| Capability | Community | Lite |
| --- | --- | --- |
| Local groups, tasks, discussions and Gomoku | SDK and rules | Full desktop UI |
| Folder extraction, team knowledge review and basic group policies | Scripts and API | Integrated controls |
| Onboarding, achievements and guided lessons | — | Included |
| Local accounts, knowledge licensing, key management and repository sync | — | Included |
| Official updates, optional diagnostics and acknowledgements | — | Managed by LanWork |

## Development

```sh
node --test test/*.test.cjs
node scripts/build.cjs
```

See [build and test](./docs/DEVELOPMENT.md), the [knowledge extractor](./skills/lanwork-kb-extract/SKILL.md) and the [operator guide](./docs/MANUAL.md).

The [MIT license](./LICENSE) covers the Community source, tests, build scripts and developer documentation. See [asset terms](./NOTICE.md) for the name and logo.
