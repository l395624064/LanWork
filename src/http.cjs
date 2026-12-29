'use strict';
const http = require('node:http');
const {once} = require('node:events');
const {privateIp} = require('./core/bridge/lan.cjs');
const {BridgeError} = require('./core/bridge/store.cjs');

function send(res,status,value) {
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});
  res.end(JSON.stringify(value));
}

async function read(req,limit) {
  if (req.method!=='POST') throw new BridgeError(405,'POST required');
  if (req.headers['content-type']?.split(';')[0].trim().toLowerCase()!=='application/json')
    throw new BridgeError(415,'JSON required');
  const chunks=[];
  let size=0;
  for await (const chunk of req) {
    if ((size+=chunk.length)>limit) throw new BridgeError(413,'Request too large');
    chunks.push(chunk);
  }
  let input;
  try { input=JSON.parse(Buffer.concat(chunks)); } catch {}
  if (!input || typeof input!=='object'||Array.isArray(input)) throw new BridgeError(400,'Invalid payload');
  return input;
}

async function serve(host,port,route) {
  if (!privateIp(host)) throw new TypeError('Explicit loopback or private IPv4 address required');
  const server=http.createServer({requestTimeout:15000,headersTimeout:10000}, async (req,res)=>{
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; form-action 'none'; base-uri 'none'");
    try {
      const authority=host+':'+req.socket.localPort;
      if (!privateIp(req.socket.remoteAddress) || req.headers.host!==authority ||
          (req.headers.origin && req.headers.origin!=='http://'+authority))
        throw new BridgeError(403,'Origin rejected');
      await route(req,res);
    } catch (error) {
      const status=Number.isInteger(error.status)?error.status:500;
      if (!res.headersSent) send(res,status,{
        error:status>=500?'Service unavailable':error.message,
        ...(error instanceof BridgeError && error.code==='LW-SERIAL-BUSY' ? {code:error.code} : {})
      });
      else res.destroy();
    }
  });
  server.listen(port,host);
  await once(server,'listening');
  return {url:'http://'+host+':'+server.address().port,close:()=>new Promise(resolve=>server.close(resolve))};
}

async function listen(group,{host='127.0.0.1',port=0}={}) {
  return serve(host,port,async(req,res)=>{
    if (req.url==='/api/workbench'&&req.method==='GET')
      return send(res,200,{protocol:1,transport:'lan',repo:group.repo});
    // Desktop clients use the historical local route name. Both routes stay on this host.
    if (!['/api/group','/api/github'].includes(req.url)) throw new BridgeError(404,'Unknown route');
    if ((req.headers['x-lanwork-protocol']??'1')!=='1')
      return send(res,409,{code:'LW-PROTOCOL-001',error:'Unsupported protocol'});
    const auth=req.headers.authorization;
    if (auth!==undefined && !/^Bearer [0-9a-f]{64}$/.test(auth)) throw new BridgeError(401,'Invalid authorization');
    const input=await read(req,1280*1024);
    if (input.repo!==group.repo) throw new BridgeError(403,'Group mismatch');
    if (input.op==='init'||auth==='Bearer '+group.admin) throw new BridgeError(403,'Host operation is local only');
    send(res,200,await group.call(auth?.slice(7)||'',input.op,input));
  });
}
module.exports={serve,read,send,listen};
