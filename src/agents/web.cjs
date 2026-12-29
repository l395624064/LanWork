'use strict';
const {randomBytes} = require('node:crypto');
const {setTimeout:delay} = require('node:timers/promises');
const {request, framed, answer} = require('./protocol.cjs');
const probe = require('./probe.cjs');

function webHandshake() {
  const anchor = randomBytes(16).toString('hex');
  return {anchor, message:'请只回复以下三行，保持编号不变。\nLWBEGIN'+anchor+'\nOK\nLWEND'+anchor};
}

// A browser and an already authorised dedicated conversation are supplied by
// the developer. Never navigate, open a new chat or expose a Node bridge.
const busyPages = new WeakSet();
function webAgent({page, url, anchor, selectors={}, background=false, pollMs=600}) {
  const location = new URL(url);
  if (location.protocol!=='https:' || location.username || location.password || location.href!==url ||
      typeof page?.evaluate!=='function' || typeof page.url!=='function' ||
      typeof anchor!=='string' || !/^[a-f0-9]{32}$/.test(anchor))
    throw TypeError('Pin an HTTPS conversation URL, page and handshake marker');
  if (!Number.isInteger(pollMs) || pollMs<100 || pollMs>10000) throw RangeError('pollMs must be 100–10000');
  const config = {};
  for (const [key,value] of Object.entries(selectors)) {
    if (!['input','reply','send'].includes(key) || typeof value!=='string' || !value.trim() || value.length>512)
      throw TypeError('Invalid local selector');
    config[key]=value;
  }
  const sent = new Set();

  async function inspect(signal, action, data={}) {
    signal.throwIfAborted();
    if (page.url()!==url) throw Error('Web conversation changed');
    const status = await page.evaluate(probe,{action,url,origin:location.origin,anchor,selectors:config,...data});
    signal.throwIfAborted();
    if (page.url()!==url || typeof status!=='string') throw Error('Web conversation changed');
    return status;
  }

  function requireStatus(status, expected) {
    if (status!==expected) {
      const known=['draft','input','login','site','account','busy','button','waiting','duplicate'];
      throw Error('Web agent paused: '+(known.includes(status)?status:'unverified reply'));
    }
  }

  async function connect({signal}) {
    const status=await inspect(signal,'read',{id:anchor,reconcile:true});
    requireStatus(status,'reply:OK');
  }

  return {
    id:'web.chat', capabilities:{background,attachments:false}, connect,
    async run(task,{operationId,signal}) {
      if (busyPages.has(page)) throw Error('This page is already processing a task');
      busyPages.add(page);
      try {
        const {id,text} = framed(request(task,operationId));
        // Check for an existing answer before any send. A lost receipt never
        // triggers another click in the same adapter instance.
        const prior = await inspect(signal,'read',{id,reconcile:true});
        if (prior.startsWith('reply:')) return answer(prior.slice(6));
        requireStatus(prior,'waiting');
        if (!sent.has(id)) {
          await connect({signal});
          requireStatus(await inspect(signal,'prepare',{text}),'filled');
          // Give controlled inputs time to apply the new value and render the button.
          await delay(100,undefined,{signal});
          sent.add(id);
          requireStatus(await inspect(signal,'send',{text}),'sent');
        }
        for (;;) {
          await delay(pollMs,undefined,{signal});
          const status=await inspect(signal,'read',{id,reconcile:true});
          if (status.startsWith('reply:')) return answer(status.slice(6));
          if (status!=='busy') requireStatus(status,'waiting');
        }
      } finally { busyPages.delete(page); }
    }
  };
}
module.exports = {webAgent,webHandshake};
