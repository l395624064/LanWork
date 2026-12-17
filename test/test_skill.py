"""Offline contract for the optional local extraction Skill, using only the standard library."""
import json
from pathlib import Path
import socket
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1] / 'skills' / 'lanwork-kb-extract'
sys.path.insert(0, str(ROOT / 'scripts'))
import extract


class SkillContract(unittest.TestCase):
    def setUp(self):
        self.work = TemporaryDirectory()
        self.addCleanup(self.work.cleanup)
        self.base = Path(self.work.name)
        self.src = self.base / 'source'
        self.out = self.base / 'result'
        self.src.mkdir()
        network = patch.object(socket.socket, 'connect', side_effect=AssertionError('offline only'))
        network.start()
        self.addCleanup(network.stop)

    def run_extract(self, **options):
        return extract.run(self.src, self.out, 'Local', [], **options)

    def test_formats_and_scope(self):
        md = (ROOT / 'examples' / '项目.md').read_bytes()
        (self.src / 'sample.md').write_bytes(md)
        (self.src / 'other.txt').write_bytes('模拟资料'.encode('utf-16'))
        (self.src / 'legacy.txt').write_bytes('测试资料'.encode('gb18030'))
        (self.src / 'ignore.lwgrant').write_text('private synthetic packet')
        (self.src / 'disguised.md').write_text('{"schema":"lanwork.encrypted/1","blob":"mock payload"}')
        (self.src / 'nested').mkdir()
        (self.src / 'nested' / 'sensitive.lwkey').write_bytes(b'fake key')
        (self.src / 'bad.docx').write_bytes(b'bad document')
        old = {p: p.read_bytes() for p in self.src.rglob('*') if p.is_file()}
        with patch.object(extract, 'read_source', wraps=extract.read_source) as read:
            summary = self.run_extract()
            self.assertTrue(all(call.args[1]['type'] in extract.SUPPORTED for call in read.call_args_list))
        self.assertTrue(summary['complete'])
        self.assertEqual(summary['entries'], 4)
        self.assertEqual(summary['stage'], 'excerpt')
        snapshot = json.loads((self.out / 'lanwork-kb.json').read_bytes())
        inventory = json.loads((self.out / 'inventory.json').read_bytes())
        self.assertEqual(snapshot['schema'], 'lanwork.kb/1')
        self.assertEqual({item['kind'] for item in snapshot['relations']}, {'depends', 'next'})
        self.assertEqual(extract.sha((self.out / 'lanwork-kb.json').read_bytes()), inventory['snapshot'])
        statuses = {row['source']: row['status'] for row in inventory['files']}
        for item in ['ignore.lwgrant', 'disguised.md', 'nested/sensitive.lwkey']:
            self.assertIn('授权文件', statuses[item])
        self.assertIn('无法解析', statuses['bad.docx'])
        self.assertEqual(old, {p: p.read_bytes() for p in self.src.rglob('*') if p.is_file()})
        self.assertEqual({p.name for p in self.base.iterdir()}, {'source', 'result'})
        for file in self.out.rglob('*'):
            if file.is_file():
                text = file.read_text('utf8')
                for secret in ['mock payload', 'private synthetic packet', 'fake key']:
                    self.assertNotIn(secret, text)
                self.assertNotIn(str(self.base), text)
        for item in snapshot['entries']:
            note = (self.out / 'entries' / (item['id'] + '.md')).read_text('utf8')
            self.assertIn(item['body'], note)
            self.assertIn(item['source'], note)
            self.assertIn(item['location'], note)

    def test_scan_and_resume_validation(self):
        (self.src / 'a.txt').write_text('one')
        (self.src / 'b.txt').write_text('two')
        self.assertEqual(extract.run(self.src, None, 'Local', [])['candidates'], 2)
        with self.assertRaises(ValueError):
            extract.run(self.src, self.src / 'inside', 'Local', [])
        self.assertFalse((self.src / 'inside').exists())
        self.assertEqual(self.run_extract(batch_size=1, batches=1)['remaining'], 1)
        before = (self.out / 'lanwork-kb.json').read_bytes()
        (self.src / 'a.txt').write_text('changed content')
        with self.assertRaises(ValueError):
            self.run_extract(resume=True)
        self.assertEqual((self.out / 'lanwork-kb.json').read_bytes(), before)

    def test_chunked_output(self):
        (self.src / 'large.md').write_text(''.join('# Item\nLine %s\n\n' % i for i in range(251)))
        self.assertEqual(self.run_extract()['parts'], 2)
        pieces = sorted((self.out / 'parts').glob('*.json'))
        self.assertEqual([len(json.loads(p.read_bytes())['entries']) for p in pieces], [250, 1])


if __name__ == '__main__':
    unittest.main()
