"""Inventory and normalize a local documentation folder using only the standard library."""
import argparse
from collections import Counter
import hashlib
import io
import itertools
import json
import os
from pathlib import Path
import re
import stat
from string import Template
import tempfile
from xml.etree import ElementTree
from zipfile import ZipFile, BadZipFile
import zlib

MIB = 1024 * 1024
FILE_LIMIT, READ_LIMIT, XML_LIMIT = 2 * MIB, 16 * MIB, 4 * MIB
ENTRY_LIMIT, PACKAGE_LIMIT, VISIT_LIMIT = 250, MIB, 100000
SUPPORTED = {".md", ".markdown", ".txt", ".docx"}
IGNORE = {"node_modules", "__pycache__", "dist", "build", "vendor"}
SCHEMA = "lanwork.kb/1"
TEMPLATE = Path(__file__).resolve().parents[1] / "assets" / "entry.md"


def encode(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":")).encode("utf-8")


def linked(st):
    return stat.S_ISLNK(st.st_mode) or bool(getattr(st, "st_file_attributes", 0) & 0x400)


def inventory(root):
    rows, warnings = [], []
    visited = 0

    def walk(folder, depth):
        nonlocal visited
        if depth > 32:
            warnings.append(f"深度上限，未展开 {folder.relative_to(root)}")
            return
        with os.scandir(folder) as directory:
            entries = list(itertools.islice(directory, VISIT_LIMIT - visited + 1))
        if len(entries) > VISIT_LIMIT - visited:
            raise ValueError("目录项超过 100000，请选择更小的子目录")
        visited += len(entries)
        for entry in sorted(entries, key=lambda e: e.name):
            path = Path(entry.path)
            rel = path.relative_to(root).as_posix()
            try:
                st = path.lstat()
                reason = ""
                if linked(st):
                    reason = "链接或重解析点"
                elif stat.S_ISDIR(st.st_mode):
                    if path.name.startswith(".") or path.name.lower() in IGNORE:
                        warnings.append(f"忽略目录 {rel}")
                    else:
                        walk(path, depth + 1)
                    continue
                elif not stat.S_ISREG(st.st_mode):
                    reason = "非普通文件"
                elif path.name.startswith((".", "~$")):
                    reason = "隐藏或临时文件"
                elif path.name.lower().endswith((".lwkey", ".lwpkg", ".lwkb", ".lanwork", ".sealed",
                                                  ".lwlicense", ".lwgrant", ".lwpack", ".lwbackup")):
                    reason = "授权文件或加密资料"
                elif path.suffix.lower() not in SUPPORTED:
                    reason = "未支持的类型"
                elif st.st_size > FILE_LIMIT:
                    reason = "单文件超过 2 MiB"
                rows.append(dict(source=rel, type=path.suffix.lower() or "(无扩展名)",
                                 bytes=st.st_size, modified=st.st_mtime_ns, status=reason or "候选"))
            except OSError as error:
                rows.append(dict(source=rel, type="未知", bytes=0, status=f"无法访问 ({error.errno})"))
    walk(root, 0)
    return rows, warnings


def text_lines(raw, suffix):
    if suffix == ".docx":
        with ZipFile(io.BytesIO(raw)) as archive:
            info = archive.getinfo("word/document.xml")
            if info.file_size > XML_LIMIT:
                raise ValueError("Word 正文解压超过 4 MiB")
            with archive.open(info) as f:
                xml = f.read(XML_LIMIT + 1)
        if len(xml) > XML_LIMIT or b"<!DOCTYPE" in xml.replace(b"\0", b"").upper():
            raise ValueError("Word 正文超过限制或含文档类型声明")
        ns = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
        doc = ElementTree.fromstring(xml)
        return ["".join(n.text or "" if n.tag == ns+"t" else " "
                        for n in p.iter() if n.tag in {ns+"t", ns+"tab", ns+"br"})
                for p in doc.iter(ns+"p")], "段落"
    if raw.startswith((b"\xff\xfe", b"\xfe\xff")):
        value = raw.decode("utf-16")
    else:
        try:
            value = raw.decode("utf-8-sig")
        except UnicodeDecodeError:
            value = raw.decode("gb18030")
    if re.search(r"[\x00-\x08\x0e-\x1f]", value):
        raise ValueError("正文包含二进制控制字符")
    return value.splitlines(), "行"


def excerpts(lines, markdown, default):
    """Keep original line numbers and split at headings and bounded excerpt lengths."""
    start = 0
    if markdown and lines and lines[0].strip() == "---":
        close = next((i for i in range(1, len(lines)) if lines[i].strip() in {"---", "..."}), None)
        if close is not None:
            start = close + 1
    heading, fence, parts, length = default, "", [], 0
    first = last = 0
    for i in range(start, len(lines)):
        line = lines[i].rstrip()
        marker = re.match(r"^ {0,3}(\x60{3,}|~{3,})(.*)$", line) if markdown else None
        title = re.match(r"^ {0,3}#{1,6}\s+(.+)$", line) if markdown and not fence else None
        if title:
            if parts and any(parts):
                yield heading, first, last, "\n".join(parts).strip("\n")
            heading, parts, length = title[1].strip()[:180], [], 0
            continue
        if marker:
            delimiter, tail = marker.groups()
            if not fence:
                fence = delimiter
            elif delimiter[0] == fence[0] and len(delimiter) >= len(fence) and not tail.strip():
                fence = ""
        if not line and (not parts or not parts[-1]):
            continue
        for offset in range(0, max(1, len(line)), 3000):
            piece = line[offset:offset+3000]
            if parts and length + len(piece) + 1 > 3000:
                yield heading, first, last, "\n".join(parts).strip("\n")
                parts, length = [], 0
            if not parts:
                first = i + 1
            last = i + 1
            parts.append(piece)
            length += len(piece) + 1
    if parts and any(parts):
        yield heading, first, last, "\n".join(parts).strip("\n")


def sha(raw):
    return hashlib.sha256(raw).hexdigest()


def read_source(root, row):
    path = root / row["source"]
    st = path.lstat()
    if (path.resolve() != path or not path.is_relative_to(root) or linked(st)
            or not stat.S_ISREG(st.st_mode) or st.st_nlink > 1):
        raise ValueError("路径已变化或存在硬链接")
    with path.open("rb") as f:
        if not os.path.samestat(st, os.fstat(f.fileno())):
            raise ValueError("扫描后文件已替换")
        raw = f.read(FILE_LIMIT + 1)
    if len(raw) != row["bytes"] or len(raw) > FILE_LIMIT or path.stat().st_mtime_ns != row["modified"]:
        raise ValueError("扫描后文件已变化")
    row["digest"] = sha(raw)
    return raw


PARSE_ERRORS = (OSError, ValueError, LookupError, RuntimeError, NotImplementedError, BadZipFile,
                ElementTree.ParseError, zlib.error, EOFError)


def parse(row, raw, library, topics=()):
    """Read document data only. Model prompts and private app state are outside this module."""
    lines, unit = text_lines(raw, row["type"])
    if re.search(r'(?i)\blanwork[.-](?:kb[.-])?(?:key|grant|license|sealed|package|encrypted|backup|bundle|delivery)\b',
                 "\n".join(lines)):
        raise ValueError("授权文件或加密资料")
    counts, dup, result = Counter(), Counter(), []
    default = Path(row["source"]).stem[:180]
    for title, first, last, body in excerpts(lines, row["type"] in {".md", ".markdown"}, default):
        if not body.strip():
            continue
        matches = [t for t in topics if t.casefold() in (row["source"]+" "+title+" "+body).casefold()]
        if topics and not matches:
            counts["主题不匹配"] += 1
            continue
        location = f"{unit} {first}–{last}"
        dup[location] += 1
        if dup[location] > 1:
            location += f" / {dup[location]}"
        source = dict(source=row["source"], location=location, digest=row["digest"])
        result.append(dict(id=sha(encode([library, body]))[:24], title=title, body=body,
                           scope="、".join(matches) or "未指定", source=row["source"], location=location,
                           sources=[source], stage="excerpt", digest=sha(body.encode())))
        counts["已摘录"] += 1
    row.update(counts=dict(counts), status="、".join(counts) or "无有效正文")
    return result


def relations(entries):
    """Only infer explicit references and neighbours within the same source."""
    titles = {}
    for e in entries:
        titles.setdefault(e["title"], []).append(e["id"])
    edges, previous = set(), {}
    for e in entries:
        for s in e["sources"]:
            other = previous.get(s["source"])
            if other and other != e["id"]:
                edges.add((other, "next", e["id"]))
            previous[s["source"]] = e["id"]
        for kind, label in re.findall(r"(依赖|前置|关联)?[：: ]*\[\[([^\]\n]{1,180})\]\]", e["body"]):
            ids = titles.get(label.strip(), [])
            if len(ids) == 1 and ids[0] != e["id"]:
                edges.add((e["id"], {"依赖":"depends", "前置":"requires"}.get(kind, "related"), ids[0]))
    return [{"from":a, "kind":b, "to":c} for a,b,c in sorted(edges)]


def write(path, raw):
    if path.resolve() != path or (path.exists() and linked(path.lstat())):
        raise ValueError("输出目录包含链接")
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as f:
        f.write(raw)
        f.flush()
        os.fsync(f.fileno())
    try:
        os.replace(f.name, path)
    finally:
        Path(f.name).unlink(missing_ok=True)


def save_notes(dest, entries, graph):
    template = Template(TEMPLATE.read_text(encoding="utf-8"))
    linked_ids = {}
    for edge in graph:
        linked_ids.setdefault(edge["from"], []).append(edge["kind"]+" → "+edge["to"])
    for item in entries:
        fields = {k: json.dumps(v, ensure_ascii=False) for k, v in item.items()}
        fields.update(heading=item["title"], applicability=item["scope"], body=item["body"],
                      provenance="\n".join("- "+s["source"]+" · "+s["location"] for s in item["sources"]),
                      links="\n".join(linked_ids.get(item["id"], [])) or "未发现明确关联")
        note = dest/"entries"/(item["id"]+".md")
        write(note, template.substitute(fields).encode("utf-8"))


def save_parts(dest, library, entries):
    # Backward-compatible small import packages for clients with the 1 MiB/250-item limit.
    parts = dest/"parts"
    parts.mkdir(exist_ok=True)
    if parts.resolve() != parts:
        raise ValueError("输出目录包含链接")
    part, count, size = [], 0, 0
    for entry in entries:
        item = {key:entry[key] for key in ("id","title","body","scope","source","location")}
        length = len(encode(item)) + 1
        if len(part) == ENTRY_LIMIT or size + length > PACKAGE_LIMIT - 1024:
            count += 1
            write(parts/f"{count:05}.json", encode(dict(schema=SCHEMA, library=library, entries=part)))
            part, size = [], 0
        part.append(item)
        size += length
    if part:
        count += 1
        write(parts/f"{count:05}.json", encode(dict(schema=SCHEMA, library=library, entries=part)))
    return count


def run(source, output, library, topics, *, batch_size=64, batches=None, resume=False):
    root = Path(source).expanduser().resolve(strict=True)
    if not root.is_dir():
        raise ValueError("输入必须是目录")
    if not library or len(library) > 100 or any(len(t) > 100 for t in topics):
        raise ValueError("库名和单个主题需在 100 个字符以内")
    if sum(len(t) + 1 for t in topics) > 1000:
        raise ValueError("主题关键词合计过长，请缩小范围")
    if not 1 <= batch_size <= 1000 or (batches is not None and batches < 1):
        raise ValueError("每批 1–1000 个文件，批次数必须为正数")
    rows, warnings = inventory(root)
    types = {}
    for r in rows:
        group = types.setdefault(r["type"], {"files": 0, "bytes": 0})
        group["files"] += 1
        group["bytes"] += r["bytes"]
    summary = {"files": len(rows), "bytes": sum(r["bytes"] for r in rows), "types": types,
               "candidates": sum(r["status"] == "候选" for r in rows), "warnings": warnings}
    if not output:
        return summary
    dest = Path(output).expanduser().resolve()
    if dest.is_relative_to(root) or root.is_relative_to(dest) or not dest.parent.is_dir():
        raise ValueError("请使用与源目录相互独立的输出目录，其父目录须存在")
    manifest, snapshot = dest/"inventory.json", dest/"lanwork-kb.json"
    fingerprint = sha(encode([str(root), library, topics, rows]))
    by_id = {}
    if resume:
        if any(p.resolve() != p for p in (manifest, snapshot, dest/"entries")):
            raise ValueError("输出目录包含链接")
        old = json.loads(manifest.read_bytes())
        if old.get("fingerprint") != fingerprint:
            raise ValueError("源目录、文件或选项已改变，请另选新输出目录")
        previous = json.loads(snapshot.read_bytes())
        if sha(encode(previous)) != old.get("snapshot"):
            # Interrupted between snapshot commit and manifest commit. Resume the last complete batch.
            backup = dest/".checkpoint"
            if backup.resolve() != backup or not backup.is_file() or sha(backup.read_bytes()) != old.get("snapshot"):
                raise ValueError("快照与清单不一致，请核对输出目录")
            previous = json.loads(backup.read_bytes())
            write(snapshot, encode(previous))
        by_id = {e["id"]:e for e in previous["entries"]}
        if any(not re.fullmatch("[a-f0-9]{24}", k) for k in by_id):
            raise ValueError("无效的条目编号")
        for row, saved in zip(rows, old["files"], strict=True):
            if row["source"] != saved["source"]:
                raise ValueError("文件清单已变动")
            row.update(saved)
    else:
        dest.mkdir()
        (dest/"entries").mkdir()
        initial = encode(dict(schema=SCHEMA, library=library, entries=[], stage="excerpt", complete=False))
        write(snapshot, initial)
        write(manifest, encode(dict(summary=summary, files=rows, fingerprint=fingerprint, snapshot=sha(initial))))
    pending = [row for row in rows if row["status"] == "候选"]
    total = 0
    while True:
        budget = READ_LIMIT
        count = 0
        for row in pending:
            if row["bytes"] > budget or count >= batch_size:
                break
            count += 1
            budget -= row["bytes"]
            try:
                found = parse(row, read_source(root, row), library, topics)
                for item in found:
                    if item["id"] in by_id:
                        by_id[item["id"]]["sources"].extend(item["sources"])
                        row.setdefault("duplicates", {})[item["location"]] = item["id"]
                    else:
                        by_id[item["id"]] = item
            except PARSE_ERRORS as error:
                row["status"] = "无法解析：" + (str(error) if type(error) is ValueError else type(error).__name__)
        pending = pending[count:]
        total += 1
        entries = list(by_id.values())
        graph = relations(entries)
        data = encode(dict(schema=SCHEMA, library=library, entries=entries, relations=graph,
                           stage="excerpt", complete=not pending))
        summary.update(entries=len(entries), remaining=len(pending), complete=not pending, stage="excerpt")
        stop = not pending or total == batches
        if stop:
            save_notes(dest, entries, graph)
            if len(entries) > ENTRY_LIMIT or len(data) > PACKAGE_LIMIT:
                summary["parts"] = save_parts(dest, library, entries)
        write(dest/".checkpoint", snapshot.read_bytes())
        write(snapshot, data)
        write(manifest, encode(dict(summary=summary, files=rows, fingerprint=fingerprint, snapshot=sha(data))))
        if stop:
            (dest/".checkpoint").unlink(missing_ok=True)
            return summary


def main():
    parser = argparse.ArgumentParser(description="盘点目录，或生成 LanWork 私有知识候选包")
    parser.add_argument("mode", choices=("scan", "extract"))
    parser.add_argument("source")
    parser.add_argument("--output")
    parser.add_argument("--library", help="同一库重提时保持名称一致")
    parser.add_argument("--topic", action="append", default=[], help="可重复，按任一关键词筛选")
    parser.add_argument("--batch-size", type=int, default=64, help="每批文件数，默认 64")
    parser.add_argument("--batches", type=int, help="本次最多处理几批，默认全部")
    parser.add_argument("--resume", action="store_true", help="继续相同目录和选项上次未完成的批次")
    args = parser.parse_args()
    if (args.mode == "extract") != bool(args.output):
        parser.error("extract 需要 --output，scan 仅输出盘点摘要")
    try:
        print(json.dumps(run(args.source, args.output, args.library or Path(args.source).resolve().name,
                             [t.strip() for t in args.topic if t.strip()], batch_size=args.batch_size,
                             batches=args.batches, resume=args.resume), ensure_ascii=False, indent=2))
    except (OSError, ValueError) as e:
        parser.exit(2, str(e)+"\n")


if __name__ == "__main__":
    main()
