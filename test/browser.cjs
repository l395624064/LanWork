'use strict';
// Optional integration check. Route every request to the fixture, including
// browser subresources. No external account or model is involved.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const {randomUUID} = require('node:crypto');
const {webAgent,webHandshake,AgentQueue} = require('..');
const {workspace} = require('./support.cjs');

const fixture = '<!doctype html><body><article data-message-author-role="assistant"></article>'+
  '<textarea placeholder="Write"></textarea><button aria-label="发送">Send</button>';
const url='https://example.invalid/chat/abc';
async function main() {
  const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXE});
  const cleanup=[];
  try {
    const page=await browser.newPage({serviceWorkers:'block'});
    await page.route('**/*',route=>route.fulfill({status:200,contentType:'text/html;charset=utf-8',body:fixture}));
    await page.goto(url);
    const {anchor}=webHandshake();
    await page.evaluate(anchor=>{
      const el=document.querySelector('article');
      el.textContent='LWBEGIN'+anchor+' OK LWEND'+anchor;
      document.querySelector('button').onclick=()=>{
        const box=document.querySelector('textarea');
        const [_,id]=box.value.match(/LWBEGIN([0-9a-f]{32})/);
        const reply=document.createElement('article');
        reply.dataset.messageAuthorRole='assistant';
        reply.textContent='LWBEGIN'+id+' 结果已核对 LWEND'+id;
        document.body.append(reply);
        box.value='';
      };
    },anchor);
    const agent=webAgent({page,url,anchor,pollMs:100});
    const w=await workspace({after:fn=>cleanup.push(fn)});
    const id=await w.task('文本交付');
    const q=new AgentQueue(w.group,w.one,agent,{timeout:8000});
    const result=await q.poll({foreground:true});
    assert.equal(result.phase,'delivered',result.error);
    assert.match((await w.state()).tasks.find(t=>t.id===id).reports.r1,/结果已核对/);
    const signal=AbortSignal.timeout(8000);
    const task={id,body:'文本交付'};
    assert.equal(await agent.run(task,{signal,operationId:result.operation}),'结果已核对');
    assert.equal(await page.locator('article').count(),2);
    await page.fill('textarea','未发出的草稿');
    await assert.rejects(agent.run(task,{signal,operationId:randomUUID()}),/draft/);
    assert.equal(await page.inputValue('textarea'),'未发出的草稿');
    await page.fill('textarea','');
    await page.locator('article').first().evaluate(e=>e.dataset.messageAuthorRole='user');
    await assert.rejects(agent.connect({signal}),/account/);
    await page.goto(url+'4');
    await assert.rejects(agent.connect({signal}),/changed/);
    await q.disconnect();
    console.log('Offline browser: receipt, replay, draft, account marker, URL switch OK');
  } finally {
    for (const fn of cleanup) await fn();
    await browser.close();
  }
}
main().catch(e=>{console.error(e);process.exitCode=1});
