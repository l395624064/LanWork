'use strict';
const path=require('node:path'), fs=require('node:fs'), os=require('node:os');
const {randomBytes}=require('node:crypto');
const {serve,send,read}=require('../src/http.cjs');
const {openWorkflow}=require('./workflow.cjs');
const staticFiles = new Map([
  ['/', ['index.html','text/html; charset=utf-8']],
  ['/ui.js',['ui.js','text/javascript; charset=utf-8']],
  ['/ui.css',['ui.css','text/css; charset=utf-8']],
  ['/sloth.webp',['sloth.webp','image/webp']]
]);

async function start(directory) {
  const key=randomBytes(32).toString('hex');
  const workflow=await openWorkflow(directory);
  try {
    const web=await serve('127.0.0.1',0,async(req,res)=>{
      const asset=staticFiles.get(req.url);
      if (asset && req.method==='GET') {
        const body=fs.readFileSync(path.join(__dirname,'../web',asset[0]));
        res.writeHead(200,{'Content-Type':asset[1]});
        return res.end(body);
      }
      if (req.url!=='/api') return send(res,404,{error:'Unknown route'});
      if (req.headers.authorization!=='Bearer '+key) return send(res,401,{error:'请从当前终端重新打开工作台'});
      const data=await read(req,8192);
      try {
        const state=data.action==='view'?await workflow.view():await workflow.action(data.action,data);
        send(res,200,state);
      } catch (e) { send(res,409,{error:e.message}); }
    });
    return {url:web.url+'/#'+key, async close(){await web.close();await workflow.close();}};
  } catch (e) { await workflow.close(); throw e; }
}

async function main() {
  const root=path.join(os.homedir(),'.lanwork-community','example');
  const input=process.argv.slice(2).filter(x=>!['--open','--new'].includes(x));
  const directory=process.argv.includes('--new')?fs.mkdtempSync(path.join(os.tmpdir(),'lw-workbench-')):
    input[0]?path.resolve(input[0]):root;
  const app=await start(directory);
  console.log('LanWork Community · 本机工作台\n'+app.url+'\n工作区 '+directory+'\nCtrl+C 停止服务');
  if (process.platform==='win32' && process.argv.includes('--open')) {
    require('node:child_process').execFile('rundll32.exe',['url.dll,FileProtocolHandler',app.url],err=>{
      if (err) console.log('请在浏览器打开终端中的地址');
    });
  }
  process.once('SIGINT',()=>app.close());
}
if (require.main===module) main().catch(e=>{console.error(e.message);process.exitCode=1});
module.exports={start};
