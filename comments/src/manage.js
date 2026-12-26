// The owner's page: newest comments first, with a delete button on each and one switch for the whole feature.
const page = (nonce) => `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Dance Nissim comments</title>
<style nonce="${nonce}">body{font:20px/1.4 system-ui,sans-serif;max-width:680px;margin:0 auto;padding:24px 16px 60px;color:#14263b}h1{font-size:30px;margin:0 0 16px}button,input{font:inherit;min-height:48px;padding:8px 16px;border:2px solid #6d8297;border-radius:12px;background:#fff;color:inherit}button{font-weight:600}input{width:100%;box-sizing:border-box;margin:8px 0}[hidden]{display:none}li{padding:16px 0;border-top:1px solid #cdd6df;overflow-wrap:anywhere}ul{list-style:none;padding:0}p{margin:6px 0;white-space:pre-wrap}small{color:#33495f}.row{display:flex;gap:12px;align-items:center;margin-top:8px}.delete{border-color:#b3261e;color:#b3261e}a{color:#0b57a4}</style>
<h1>Dance Nissim comments</h1><form id="enter"><label for="key">Owner key</label><input id="key" type="password" autocomplete="current-password" required><button>Open</button></form>
<p id="note" role="status"></p><section id="all" hidden><button id="switch"></button><ul></ul></section>
<script nonce="${nonce}">
const $=(s)=>document.querySelector(s);let key=localStorage.getItem('comments-key')||'',open=true;
const call=async(method='GET',query='')=>{const r=await fetch('/manage/api'+query,{method,headers:{authorization:'Bearer '+key}});if(r.status===401){localStorage.removeItem('comments-key');$('#all').hidden=true;$('#enter').hidden=false;throw new Error('That key is not right.')}if(!r.ok)throw new Error('Something went wrong. Try again.');return r.json()};
const run=(work)=>async(e)=>{e?.preventDefault?.();$('#note').textContent='';try{await work()}catch(error){$('#note').textContent=error.message}};
const sw=()=>{$('#switch').textContent=open?'Turn comments off':'Turn comments on'};
async function show(){const data=await call();localStorage.setItem('comments-key',key);open=data.open;sw();$('#enter').hidden=true;$('#all').hidden=false;$('#note').textContent=data.comments.length?'':'No comments yet.';$('ul').replaceChildren(...data.comments.map((c)=>{const li=document.createElement('li'),who=document.createElement('strong'),when=document.createElement('small'),body=document.createElement('p'),row=document.createElement('div'),del=document.createElement('button'),link=document.createElement('a');who.dir=body.dir='auto';who.textContent=c.name||'No name';when.textContent=' '+new Date(c.created).toLocaleString();body.textContent=c.body;row.className='row';del.className='delete';del.textContent='Delete';del.onclick=run(async()=>{if(del.dataset.sure!=='1'){del.dataset.sure='1';del.textContent='Tap again to delete';return}await call('DELETE','?id='+c.id);li.remove()});link.href='https://unim3dia.github.io/dance-nissim/#feed/'+c.video;link.target='_blank';link.textContent='See the dance';row.append(del,link);li.append(who,when,body,row);return li}))}
$('#enter').onsubmit=run(()=>{key=$('#key').value.trim();return show()});$('#switch').onclick=run(async()=>{open=(await call('PUT','?open='+(open?0:1))).open;sw()});if(key)run(show)();
</script></html>`;

export function managePage() {
  const nonce = crypto.randomUUID();
  return new Response(page(nonce), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff',
    'content-security-policy': `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; connect-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'` } });
}
