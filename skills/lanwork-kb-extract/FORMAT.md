# 本地摘录格式 lanwork.kb/1

所有文件使用 UTF-8。输出目录含原文摘录，使用者应按源资料的限制保管。源文件不会被改写。

- `entries/<id>.md` 按固定模板显示标题、范围、摘录、全部出处与关联。
- `lanwork-kb.json` 保存 `schema`、`library`、`stage`、`complete`、`entries` 和 `relations`。只有 `complete=true` 才代表全部批次已处理。`stage=excerpt` 表示仅摘录。
- 每个条目含 `id`、`title`、`scope`、`body`、`digest` 及首个出处 `source`、`location`。同库相同正文使用相同的 24 位十六进制编号，所有相对出处和文件摘要列入 `sources`。文本和 Markdown 按行号定位，DOCX 按段落定位，均从 1 开始。
- `relations` 每项用 `from`、`kind`、`to` 连接两个条目编号。同文顺序为 `next`。唯一标题的双括号引用生成 `related`，带“依赖”或“前置”字样的引用分别生成 `depends` 和 `requires`。
- `inventory.json` 记录文件状态、跳过原因、重复条目指向、剩余批次工作量和快照摘要。续跑会验证清单与快照。中途退出后保留整个目录供恢复。
- `parts/*.json` 为兼容旧版保留首个出处的分包，完整关联及所有出处仍在主快照中。

## 离线示例

在本 Skill 目录运行下列命令，输出到尚不存在的 `demo-output` 目录。预期得到两个条目，第二条依赖第一条。

```powershell
python -B scripts/extract.py extract examples --output demo-output --library 示例
python -B scripts/test_extract.py
```
