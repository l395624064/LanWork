'use strict';
module.exports = (function (p) {
  'use strict';
  // No host objects or bridge exposed to the remote page.
  if (window !== window.top || location.protocol !== 'https:' || location.origin !== p.origin ||
      location.href !== p.url) return 'site';
  const find = q => Array.from(document.querySelectorAll(q)).filter(e => {
    if (!e.getClientRects().length || e.closest('[hidden],[inert],[aria-hidden="true"]')) return false;
    if (typeof e.checkVisibility==='function')
      return e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true});
    return getComputedStyle(e).visibility==='visible' && getComputedStyle(e).display!=='none';
  });
  // Only a visible assistant message is evidence. A pasted prompt, quotation,
  // sidebar or an old page-wide marker must never finish the handshake.
  const denied='blockquote,[data-message-role="user"],[data-role="user"],[data-author="user"],[data-testid="user-message"],[data-testid="message-user"],[data-message-author-role="user"],[data-testid="send_message"],[data-testid="user_message"],[data-testid*="quote"],[data-testid*="reply_to"],[data-testid*="reference"],[contenteditable=true],textarea';
  const author='[data-message-role="assistant"],[data-role="assistant"],[data-testid="message-assistant"],[data-testid="assistant-message"],[data-message-author-role="assistant"]';
  const responseSelector=(p.selectors||{}).reply || author+','+(location.hostname === 'agent.minimax.cn' ?
    '[data-testid="agent-message"],.assistant-message .markdown-body' :
    '[data-testid="receive_message"],[data-testid="assistant_message"]'+(location.hostname==='chat.deepseek.com'?',.ds-markdown':''));
  const assistantMessages=()=>{
    const candidates=find(responseSelector).filter(e=>!e.closest(denied));
    return candidates.filter(e=>!e.parentElement?.closest(responseSelector));
  };
  const message=e=>!e||e.querySelector(denied)?'':e.innerText;
  const witnessed=()=>{
    if(!/^[a-f0-9]{32}$/.test(p.anchor||''))return false;
    const open=new RegExp('(?:^|\\s)LWBEGIN'+p.anchor+'(?=\\s)');
    const close=new RegExp('\\sLWEND'+p.anchor+'(?=\\s|$)');
    return assistantMessages().some(el=>{
      const text=message(el),a=text.search(open),b=text.search(close);
      return a>=0 && b>a;
    });
  };
  const wx = location.hostname === 'wenxin.baidu.com';
  const mini = location.hostname === 'agent.minimax.cn';
  const deep = location.hostname === 'chat.deepseek.com';
  const loggedOut = wx ? '.chat-aside-user-mask.unlogin,[class*="_login-btn_"]' :
    '[data-testid="login-button"],[data-testid="sidebar-signed-out-login"],[data-testid="login_button"]';
  if (find(loggedOut+',input[type=password],iframe[src*="captcha"],[role=dialog],[aria-modal=true]').length) return 'login';
  if (find('.ci-stop-button,[aria-label="停止生成"],[data-testid="chat_input_stop_button"],[data-testid="stop-button"],[aria-label="Stop streaming"]').length) return 'busy';
  const cfg = p.selectors || {};
  const inputs = find(cfg.input || (wx ? 'textarea#chat-textarea' : mini ?
    '[data-testid="message-input"] [data-testid="message-textarea"][contenteditable=true]' :
    'textarea[data-testid="chat_input_input"],textarea[placeholder], #prompt-textarea,[contenteditable="true"][role="textbox"],.ProseMirror[contenteditable="true"],[data-testid="chat_input_input"][contenteditable="true"]'));
  if (inputs.length !== 1) return 'input';
  const el = inputs[0];
  if ((!el.isContentEditable && el.tagName !== 'TEXTAREA') || el.disabled || el.readOnly) return 'input';
  const norm = t => (t||'').replace(/\s+/g,' ').trim();
  const draft = norm(el.value === undefined ? el.innerText : el.value);
  if (el.querySelector('img,[data-type=mention],video')) return 'draft';
  const replies=assistantMessages();
  let source=message(replies[replies.length-1]);
  if (p.action === 'first') {
    if (draft) return 'draft';
    if(!/^LWREADY-[a-f0-9]{12}$/.test(p.text||''))return 'first';
    const answer=source.trim().replace(/^(\*{1,2}|\x60{1,3})\s*(LWREADY-[a-f0-9]{12})\s*\1$/,'$2');
    return answer===p.text?'ready':'first';
  }
  if (p.action === 'read') {
    if (draft) return 'draft';
    if (!/^[a-f0-9]{32}$/.test(p.id)) return 'waiting';
    if (p.anchor && !witnessed()) return 'account';
    // Markdown renderers may collapse a single line break into a space.
    const open=new RegExp('(?:^|\\s)LWBEGIN'+p.id+'(?=\\s)','g');
    const close=new RegExp('\\sLWEND'+p.id+'(?=\\s|$)','g');
    // A parked, already-sent task may have a later reply after another job.
    // Only accept its unique response inside a verified assistant bubble.
    if(p.reconcile){
      if(!p.anchor)return 'account';
      const answers=replies.map(message).filter(text=>text.includes('LWBEGIN'+p.id)&&text.includes('LWEND'+p.id));
      if(answers.length!==1)return answers.length?'duplicate':'waiting';
      source=answers[0];
    }
    const a=Array.from(source.matchAll(open)),b=Array.from(source.matchAll(close));
    if(!a.length || !b.length || b[0].index<=a[0].index)return 'waiting';
    if(a.length!==1||b.length!==1)return 'duplicate';
    return 'reply:'+source.slice(a[0].index+a[0][0].length,b[0].index).trim().slice(0,48001);
  }
  // Pin a transcript witness as well as the exact URL. An account switch on
  // sites with the same /chat URL must not silently start sending elsewhere.
  if (p.anchor && !witnessed()) return 'account';
  if (p.action === 'send') {
    if(draft !== norm(p.text)) return 'draft';
    const buttons = find(cfg.send || (wx ? '.ci-submit-button > #ci-submit-button-ai.ci-submit-button-ai-active' : mini ?
      '[data-testid="message-input"] [data-testid="send-button"]' :
      '[data-testid="chat_input_send_button"],button[aria-label="发送"],button[data-testid="send_button"],button[data-testid="send-button"],button[aria-label="Send prompt"],button[aria-label="发送消息"],button[aria-label="Send message"]'));
    if (deep && !buttons.length && !cfg.send) {
      const paths=find('svg path[d^="M8.3125 0.981587"],svg path[d^="M8.3125 0.98158"]');
      for(const path of paths){const b=path.closest('button,[role=button]');if(b && !buttons.includes(b))buttons.push(b)}
    }
    if (buttons.length!==1 || getComputedStyle(buttons[0]).pointerEvents==='none' ||
        buttons[0].disabled || buttons[0].getAttribute('aria-disabled')==='true') return 'button';
    buttons[0].click();
    return 'sent';
  }
  if (draft) return 'draft';
  if (p.action==='prepare') {
    if (el.tagName==='TEXTAREA') {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(el,p.text);
      el.dispatchEvent(new Event('input',{bubbles:true}));
    } else {
      el.focus();
      if(!document.execCommand('insertText',false,p.text)) return 'input';
    }
    return 'filled';
  }
  return 'ready';
});
