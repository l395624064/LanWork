"""Run independently on Python 3.10+ with no client or external services."""
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
from zipfile import ZipFile

import extract


class Offline(unittest.TestCase):
    def test_resume(self):
        with TemporaryDirectory() as work:
            src,out=Path(work)/"example",Path(work)/"result"
            src.mkdir()
            (src/"1.md").write_bytes((extract.TEMPLATE.parent.parent/"examples"/"项目.md").read_bytes())
            (src/"2.txt").write_text("为测试项目建立一份素材清单，并标注格式与用途。",encoding="utf-8")
            with ZipFile(src/"3.docx","w") as z:
                z.writestr("word/document.xml",'<w:p xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:t>示例正文</w:t></w:p>')
            (src/"4.lw6").write_bytes(b"encrypted")
            (src/"5.txt").write_bytes(b'{"schema":"lanwork.delivery/1","payload":"encrypted"}')
            original={p:p.read_bytes() for p in src.iterdir()}
            with patch("socket.socket.connect",side_effect=AssertionError("offline")):
                self.assertFalse(extract.run(src,out,"示例",[],batch_size=1,batches=1)["complete"])
                with patch.object(extract,"read_source",wraps=extract.read_source) as read:
                    done=extract.run(src,out,"示例",[],resume=True)
                    self.assertEqual([c.args[1]["source"] for c in read.call_args_list],["2.txt","3.docx","5.txt"])
            self.assertTrue(done["complete"])
            self.assertEqual(done["entries"],3)
            pack=json.loads((out/"lanwork-kb.json").read_bytes())
            self.assertEqual(len(pack["entries"][0]["sources"]),2)
            self.assertIn("depends",{e["kind"] for e in pack["relations"]})
            self.assertEqual(original,{p:p.read_bytes() for p in src.iterdir()})
            self.assertNotIn("encrypted",json.dumps(pack))
            self.assertEqual(len(list((out/"entries").glob("*.md"))),3)


if __name__=="__main__":
    unittest.main()
