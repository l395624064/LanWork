'use strict';
// Build the Community workbench locally without pulling a vendor SDK or
// bundling a runtime. On Windows the launcher is bound to this Node executable.
const fs = require('node:fs');
const path = require('node:path');
const {spawnSync}=require('node:child_process');
const {Script}=require('node:vm');
const {wrap}=require('node:module');
const root = path.resolve(__dirname,'..');
const output=path.join(root,'dist');
const launcher='LanWork-Community.exe';
if (Number(process.versions.node.split('.')[0])<24) throw Error('Node.js 24+ required');
if (fs.existsSync(output) && fs.realpathSync(output)!==path.join(fs.realpathSync(root),'dist'))
  throw Error('Choose a local dist directory');
fs.mkdirSync(output,{recursive:true});
const build=fs.mkdtempSync(path.join(output,'community-'));

// Copy only the runtime manifest. Do not collect the user's workspace, IDE files,
// generated credentials or unrelated scripts from the developer's checkout.
const files = require('./runtime.json');
for (const name of files) {
  if (name.includes('..') || !/^[a-z0-9./_-]+$/i.test(name)) throw Error('Bad runtime path');
  const file=path.join(root,name);
  if (fs.realpathSync(file)!==path.join(fs.realpathSync(root),name)) throw Error('Linked file: '+name);
  const bytes=fs.readFileSync(file);
  if (/\.c?js$/.test(name)) new Script(wrap(bytes.toString('utf8')),{filename:name});
  if (name.endsWith('.json')) JSON.parse(bytes);
  const dest=path.join(build,name);
  fs.mkdirSync(path.dirname(dest),{recursive:true});
  fs.writeFileSync(dest,bytes,{flag:'wx'});
}

if (process.platform==='win32') {
  const compiler = ['Framework64','Framework']
    .map(f=>path.join(process.env.SystemRoot,'Microsoft.NET',f,'v4.0.30319','csc.exe'))
    .find(p=>fs.existsSync(p));
  if (!compiler) throw Error('Install the .NET Framework 4 C# compiler to build the Windows launcher');
  const input=path.join(build,'Launcher.cs');
  const source=fs.readFileSync(path.join(__dirname,'Launcher.cs'),'utf8');
  fs.writeFileSync(input,source.replace('"__NODE_EXE__"',()=>JSON.stringify(process.execPath)),{flag:'wx'});
  const result=spawnSync(compiler,['/nologo','/optimize+','/target:exe','/out:'+launcher,'Launcher.cs'],
    {encoding:'utf8',cwd:build,windowsHide:true});
  if (result.status!==0) throw Error(result.error?.message||result.stdout||result.stderr);
  fs.unlinkSync(input);
}
console.log(build);
