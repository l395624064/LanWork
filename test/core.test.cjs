'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {spawnSync} = require('node:child_process');
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
for (const file of fs.readdirSync(path.join(__dirname,'fixtures')).filter(f=>f.endsWith('.cjs'))) {
  test('5.0.5 · '+file, t => {
    const work = fs.mkdtempSync(path.join(os.tmpdir(),'lw-regression-'));
    t.after(()=>fs.rmSync(work,{recursive:true,force:true}));
    const p = spawnSync(process.execPath,[path.join(__dirname,'fixtures',file),
      path.resolve(__dirname,'../src/core'),work], {encoding:'utf8', timeout:60000, windowsHide:true});
    assert.equal(p.status,0,p.stderr || p.error?.message || p.stdout);
    t.diagnostic(p.stdout.trim());
  });
}
