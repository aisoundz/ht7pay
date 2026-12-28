/* The card people see inside Claude and ChatGPT. Its buttons are the only place a yes can come from. */
module.exports = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>HT7 Pay</title><style>
@font-face{font-family:Jost;font-weight:400;font-display:swap;src:url(https://ht7pay.com/jost-400.woff2) format("woff2")}
@font-face{font-family:Jost;font-weight:600;font-display:swap;src:url(https://ht7pay.com/jost-600.woff2) format("woff2")}
:root{color-scheme:dark;--red:#D30C19;--grey:#c6c7c9;--line:#4a4c50}*{box-sizing:border-box;min-width:0}[hidden]{display:none!important}
html{min-height:100%;background:#000 linear-gradient(118deg,#000 58%,#3a060a) no-repeat}body{margin:0;font:17px/1.4 Jost,"Century Gothic",system-ui,sans-serif;color:#fff;overflow-wrap:anywhere}
main{padding:20px 18px;display:grid;gap:14px;max-width:820px;margin:auto}
header{display:flex;gap:10px;align-items:baseline;flex-wrap:wrap}header b{font-size:20px;font-weight:600}header span,.small{color:var(--grey);font-size:15px}header .live{background:var(--red);color:#fff;font-weight:600;border-radius:4px;padding:1px 8px}
h1{font-size:30px;line-height:1.08;font-weight:600;letter-spacing:-.015em;margin:0}p{margin:0}.no{color:#ff8a90}
.rail{display:grid;grid-template-columns:repeat(5,1fr);position:relative;padding-top:34px;text-align:center;font-size:15px;line-height:1.25;color:var(--grey)}
.rail::before,.rail i{content:"";position:absolute;left:10%;top:12px;height:4px;width:80%;background:var(--line)}.rail i{background:var(--red);width:0;transition:width .5s}
.rail div{position:relative;white-space:nowrap}.rail div::before{content:"";box-sizing:border-box;position:absolute;left:50%;top:-32px;width:24px;height:24px;margin-left:-12px;border-radius:50%;background:#000;border:4px solid var(--line)}
.rail .on{color:#fff;font-weight:600}.rail .on::before{background:var(--red);border-color:var(--red)}.rail .bad::before{background:#fff;border-color:#fff}.rail small{display:block;font-size:14px;font-weight:400;color:#fff;min-height:1.25em;font-variant-numeric:tabular-nums}
.rail em{position:absolute;left:60%;top:14px;width:26px;height:26px;margin:-13px;border-radius:50%;background:#fff;z-index:1;display:grid;place-items:center}.rail em svg{width:18px;height:18px;fill:#000;stroke:#000;stroke-width:2.4;overflow:visible}.rail em path{fill:none;transform-origin:16px 11px;transition:transform .3s}.rail .open{background:var(--red)}.rail .open svg{fill:#fff;stroke:#fff}.rail .open path{transform:translateY(-1px) rotate(32deg)}
.pick{display:flex;flex-wrap:wrap;gap:10px}button{flex:1 1 130px;font:600 19px/1.2 Jost,system-ui,sans-serif;min-height:52px;padding:12px 18px;border-radius:6px;border:1px solid var(--red);background:var(--red);color:#fff;cursor:pointer}button+button{background:#000;border-color:#a9abad}button:disabled{opacity:.5;cursor:default}:focus-visible{outline:3px solid #fff;outline-offset:3px}
.quiet{flex:none;justify-self:start;background:none!important;border:0;min-height:44px;padding:0;font-size:17px;font-weight:400;text-decoration:underline;text-underline-offset:4px}
.gap{background:#fff;color:#000;border-radius:6px;padding:12px 14px}.gap b{display:block;font-weight:600;font-size:19px}.gap.over b{color:#a80a14}.sum{display:grid;font-variant-numeric:tabular-nums}.sum div{display:flex;justify-content:space-between;gap:14px;border-top:1px solid var(--line);padding:7px 0}.sum div span:last-child,.paper div span:last-child{text-align:right;flex:none;max-width:62%}.look{display:grid;grid-template-columns:112px 1fr;gap:14px;align-items:center}.look img{width:112px;height:112px;object-fit:contain;background:#fff;border-radius:6px;display:block}details summary{cursor:pointer;padding:10px 0;text-decoration:underline;text-underline-offset:4px}.sum .all{font-weight:600;font-size:20px;border-top:2px solid #fff}.shop{display:grid;gap:2px}.shop b{font-weight:600;font-size:19px}.go{color:inherit;text-underline-offset:4px;display:inline-block;padding:10px 0;justify-self:start}.paper .go{padding:8px 0}
.opt{display:grid;gap:8px;border-top:1px solid var(--line);padding:14px 0}.opt.one{border:2px solid var(--red);border-radius:8px;padding:14px}.opt.one+.opt{border-top:0}.opt .t{display:grid;grid-template-columns:30px 1fr auto;gap:10px;font-size:20px;font-weight:600;line-height:1.25}.opt .t i{font-style:normal;color:var(--grey)}.one .t i{color:#fff}.opt .warn{color:#fff;border-left:3px solid #fff;padding-left:10px}.opt details summary{padding:6px 0}.opt button{flex:none;width:100%}.opt:not(.one) button{background:#000;border-color:#a9abad}
.paper{background:#fff;color:#000;padding:16px;font-variant-numeric:tabular-nums;display:grid;gap:4px}.paper div{display:flex;justify-content:space-between;gap:14px;border-bottom:1px solid #d5d6d8;padding:6px 0}.paper .tot{font-size:21px;font-weight:600;border:0;border-top:3px solid #000}.paper .small{color:#45474a}
@media (prefers-reduced-motion:reduce){*{transition:none!important}}
</style></head><body><main><header><b>HT7 Pay</b><span>Practice mode. No real money.</span></header>
<div class="rail" id="rail"><i id="line"></i><em id="lock" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 11V8a4 4 0 0 1 8 0v3"/><rect x="5.5" y="11" width="13" height="9" rx="1.5"/></svg></em><div>You ask<small></small></div><div>It looks<small></small></div><div>Your yes<small></small></div><div>It pays<small></small></div><div>Receipt<small></small></div></div>
<section id="body" aria-live="polite" style="display:grid;gap:12px"><p>Checking it against your limit...</p></section></main><script>
(function(){
var $=function(i){return document.getElementById(i)},host=window.parent,id=0,wait={},yes='',picks=[],pic='',code={},stops=[].slice.call($('rail').querySelectorAll('div'));
var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return '&#'+c.charCodeAt(0)+';'})};
var usd=function(c){return '$'+(c/100).toLocaleString('en-US',{minimumFractionDigits:c%100?2:0,maximumFractionDigits:2})};
var post=function(m){m.jsonrpc='2.0';host.postMessage(m,'*')};
var ask=function(method,params){return new Promise(function(ok,no){var n=++id;wait[n]=[ok,no];post({id:n,method:method,params:params})})};
var size=function(){var h=Math.ceil(document.querySelector('main').getBoundingClientRect().height);post({method:'ui/notifications/size-changed',params:{height:h}})};
var rail=function(k,facts,bad,open){stops.forEach(function(s,i){s.className=i<k||(i===k&&!bad)?'on':i===k?'bad':'';s.lastChild.textContent=facts[i]||''});$('line').style.width=k*20+'%';$('lock').className=open?'open':''};
/* The store's true address, in plain text. A link shows only when the server says the address fits the name. */
var see=function(s){return s.url&&/^https:/.test(s.url)?'<a class="go" target="_blank" rel="noopener noreferrer" href="'+esc(s.url)+'">See it at the store</a>':''};
var shop=function(s){return !s?'':s.ok?'<div class="shop"><span class="small">Store address</span><b>'+esc(s.site)+'</b><span class="small">'+esc(s.text)+'</span>'+see(s)+'</div>':'<div class="gap'+(s.bad?' over':'')+'"><b>'+esc(s.title)+'</b>'+esc(s.text)+'</div>'};
$('body').addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a.go');if(!a)return;e.preventDefault();if(window.openai&&window.openai.openExternal)window.openai.openExternal({href:a.href});else ask('ui/open-link',{url:a.href}).catch(function(){a.textContent='Your app can\\'t open links. Type the address in yourself.'})});
/* Item, tax and shipping, so the total never hides anything. */
var cash=function(c){return '$'+(c/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})};
var amt=function(v,free){return v==null?'Not in yet':v==='in'?'Included':v?cash(v):free?'Free':'$0.00'};
var rows=function(d,all){var p=d.parts;if(!p)return all?'<div><span>'+esc(d.product||d.item)+'</span><span>'+usd(d.total)+'</span></div>':'';return '<div><span>'+esc(d.product||d.item)+'</span><span>'+(p.item==null?'':cash(p.item))+'</span></div><div><span>Tax</span><span>'+amt(p.tax)+'</span></div><div><span>Shipping</span><span>'+amt(p.ship,1)+'</span></div>'};
var sum=function(d,name){return d.parts?'<div class="sum">'+rows(d)+'<div class="all"><span>'+name+'</span><span>'+cash(d.total)+'</span></div></div>':''};
/* Who sells it and where it ships from, in the store's words. */
var pair=function(r){return '<div><span>'+esc(r[0])+'</span><span>'+esc(r[1])+'</span></div>'};
var from=function(d){var a=d.about;if(!a)return '';return a.notes.map(function(n){return '<div class="gap"><b>'+esc(n.title)+'</b>'+esc(n.text)+'</div>'}).join('')+'<div><span class="small">'+esc(a.says)+'</span><div class="sum">'+a.rows.map(pair).join('')+'</div><details><summary>More details</summary><div class="sum">'+a.more.map(pair).join('')+'</div></details></div>'};
/* The store's own photo. A photo proves nothing, and the card says so. */
var look=function(d){return pic.indexOf('https://ht7pay.vercel.app/api/photo?c=')===0?'<div class="look" id="look"><img id="pic" alt="Photo of '+esc(d.product||d.item)+'" src="'+esc(pic)+'"><span class="small">Photo from the store\\'s page. A photo isn\\'t proof. Make sure it matches what you want.</span></div>':''};
var watch=function(){var p=$('pic');if(!p)return;var bad=function(){$('look').className='small';$('look').textContent='We couldn\\'t get a photo from the store\\'s page.';size()};if(p.complete&&!p.naturalWidth)bad();else p.onerror=bad};
var out=function(d){return d.left&&d.left.length?'<details><summary>Left out: '+d.left.length+'</summary><div class="sum">'+d.left.map(function(x){return pair([x.store+', '+cash(x.total),x.why])}).join('')+'</div></details>':''};
function draw(d){
  if(!d||!d.state)return;var max=d.limit>=100000?usd(d.limit):usd(d.limit)+' max',b=$('body');
  if(d.state==='ask'){rail(2,[max,usd(d.total),'Waiting']);
    b.innerHTML='<h1>Found it for '+usd(d.total)+'.</h1><p>'+esc(d.item)+' from '+esc(d.store)+'. Your limit is '+usd(d.limit)+'. OK to buy?</p>'+look(d)+sum(d,'Total')+from(d)+shop(d.shop)+'<div class="pick"><button id="y">Yes, buy it</button><button id="n">No, don\\'t</button></div><p class="small">'+(d.real?'Your agent looked this price up. Check it yourself before you ever pay for real.':'This is a practice price.')+'</p>';
    $('y').onclick=function(){tap('yes',d)};$('n').onclick=function(){tap('no',d)}}
  /* Ranked by HT7 Pay, not by the agent. One tap picks one, and that closes the others. */
  else if(d.state==='choices'){rail(2,[max,d.options.length>1?d.options.length+' ranked':usd(d.options[0].total),'Pick one']);
    b.innerHTML='<h1>'+(d.options.length>1?d.options.length+' choices, ranked for you.':'One choice passed.')+'</h1><p>'+esc(d.item)+'. Your limit is '+usd(d.limit)+'.</p><div>'+d.options.map(function(o,i){var one=i===0&&d.options.length>1;
      return '<div class="opt'+(i===0?' one':'')+'"><div class="t"><i>'+o.rank+'</i><span>'+esc(o.store)+'</span><span>'+cash(o.total)+'</span></div><p>'+(one?'<b style="font-weight:600">Top pick.</b> ':'')+esc(o.why)+'</p>'+(o.about?o.about.notes.map(function(n){return '<p class="warn">'+esc(n.title)+' '+esc(n.text)+'</p>'}).join(''):'')+'<details><summary>Details</summary>'+sum({parts:o.parts,total:o.total,product:o.product,item:d.item},'Total')+(o.about?'<p class="small">'+esc(o.about.says)+'</p><div class="sum">'+o.about.rows.concat(o.about.more).map(pair).join('')+'</div>':'')+shop(o.shop)+'</details><button data-i="'+i+'">'+(i===0?'Yes, get this one':'Get this one instead')+'</button></div>'}).join('')+'</div><button class="quiet" id="n">None of these</button>'+out(d)+'<p class="small">Ranked by the full total first, then returns, seller, condition and delivery. Nobody can pay to move up. '+(d.real?'Your agent looked these up, so check them yourself before you ever pay for real.':'These are practice prices.')+'</p>';
    [].slice.call(b.querySelectorAll('[data-i]')).forEach(function(q){q.onclick=function(){choose('yes',+q.getAttribute('data-i'))}});$('n').onclick=function(){choose('no',0)}}
  else if(d.state==='none'){rail(1,[max,'None fit'],true);b.innerHTML='<h1>None of them passed.</h1><p>Nothing gets paid. Your agent can look again.</p>'+out(d)}
  else if(d.state==='part'){rail(1,[max,usd(d.total)]);
    b.innerHTML='<h1>'+usd(d.total)+' so far.</h1><p>'+esc(d.item)+' from '+esc(d.store)+'. Your limit is '+usd(d.limit)+', for everything.</p>'+look(d)+sum(d,'So far')+from(d)+shop(d.shop)+'<div class="gap'+(d.gap.over?' over':'')+'"><b>'+esc(d.gap.title)+'</b>'+esc(d.gap.text)+'</div>'}
  else if(d.state==='blocked'){rail(d.limit?1:0,d.limit?[max,usd(d.total)]:['No'],true);b.innerHTML='<h1 class="no">Blocked</h1><p>'+esc(d.why)+' The lock stays shut and nothing gets paid.</p>'+(d.limit?sum(d,'Total'):'')}
  /* Regular. One approval, in the person's own wallet. */
  else if(d.state==='real'){rail(2,[max,usd(d.total),'In Link']);
    b.innerHTML='<h1>Found it for '+usd(d.total)+'.</h1><p>'+esc(d.item)+' from '+esc(d.store)+'. Your limit is '+usd(d.limit)+'.</p>'+look(d)+sum(d,'Total')+from(d)+shop(d.shop)+'<div class="pick"><button id="w">'+(d.approve?'Approve '+cash(d.total)+' in Link':'Open HT7 Pay to approve')+'</button></div><p class="small">Real money. Nothing is paid until you approve it in Link. To say no, just leave it, or say no there.</p>';
    $('w').onclick=function(){var u=d.approve||d.home;if(window.openai&&window.openai.openExternal)window.openai.openExternal({href:u});else ask('ui/open-link',{url:u}).catch(function(){$('w').textContent='Open your HT7 Pay dashboard to approve'})}}
  else if(d.state==='wallet'){rail(3,[max,usd(d.total),'Yes','In Link'],false,true);b.innerHTML='<h1>One more yes, in Link.</h1><p>Your wallet asks you too. This is a test, so nothing gets charged.</p>'+(d.approve?'<div class="pick"><button id="w">Open Link</button></div>':'')+'<p class="small">Order '+esc(d.id)+'</p>';if(d.approve)$('w').onclick=function(){if(window.openai&&window.openai.openExternal)window.openai.openExternal({href:d.approve});else ask('ui/open-link',{url:d.approve}).catch(function(){$('w').textContent='Open the Link app to approve'})}}
  else if(d.state==='no'){rail(2,[max,usd(d.total),'No'],true);b.innerHTML=d.again?'<h1>HT7 Pay is back on.</h1><p>You already said no to '+esc(d.item)+', so nothing was paid. Changed your mind? Tell your agent to show it again.</p>':'<h1>OK. Nothing was paid.</h1><p>Your agent only spends when you say yes.</p>'}
  else if(d.state==='paid'){rail(4,[max,usd(d.total),'Yes','Paid','Saved'],false,true);var u=d.limit-d.total;
    b.innerHTML=(d.again?'<h1>HT7 Pay is back on.</h1><p>You already said yes to this one. Here is your receipt.</p>':'')+'<div class="paper"><b style="font-size:21px">Receipt '+esc(d.id)+'</b>'+rows(d,1)+'<div><span>From</span><span>'+esc(d.store)+'</span></div>'+(d.about?d.about.rows.concat(d.about.more).filter(function(r){return r[1]!=='Not listed'}).map(pair).join(''):'')+(d.shop&&d.shop.site?'<div><span>Address</span><span>'+esc(d.shop.site)+'</span></div>':'')+'<div><span>Your limit</span><span>'+usd(d.limit)+'</span></div><div><span>Your yes</span><span>You tapped it</span></div><div class="tot"><span>Paid</span><span>'+cash(d.total)+'</span></div>'+(u?'<span>'+usd(u)+' under your limit.</span>':'')+(d.shop?see(d.shop):'')+'<span class="small">Practice only. Nothing was really bought.</span></div>'}
  else if(d.state!=='off'&&d.state!=='on')b.innerHTML='<h1 class="no">Not approved</h1><p>'+esc(d.why||'Nothing was paid.')+'</p>';
  if(d.state==='off'){rail(0,['Off'],true);b.innerHTML='<h1>HT7 Pay is off.</h1><p>Nothing can be paid until you turn it back on. Your agent can\\'t do that.</p>'+(code.on?'<div class="pick"><button id="sw">Turn it back on</button></div>':'<p class="small">Turn it back on from your HT7 Pay dashboard.</p>');if(code.on)$('sw').onclick=function(){flip(code.on)}}
  else if(d.state==='on'){rail(1,['On']);b.innerHTML='<h1>HT7 Pay is back on.</h1><p>'+(d.was?'You already said '+(d.was==='yes'?'yes to one of these. Your receipt is on your dashboard. ':'no to these. '):'')+'Your agent still can\\'t pay for anything without your yes. Still want to buy something? Tell your agent to show it again.</p>'}
  if(code.off&&/^(ask|part|paid|no|on|choices|none)$/.test(d.state)){var q=document.createElement('button');q.className='quiet';q.id='sw';q.textContent='Stop everything';q.onclick=function(){flip(code.off)};b.appendChild(q)}
  watch();size();
}
function keep(m){m=m||{};pic=m['ht7pay/photo']||'';if(m['ht7pay/on']||m['ht7pay/off'])code={on:m['ht7pay/on'],off:m['ht7pay/off']}}
function flip(c){
  var all=[].slice.call(document.querySelectorAll('button'));all.forEach(function(x){x.disabled=true});
  ask('tools/call',{name:'answer_purchase',arguments:{yes_code:c,answer:'yes'}}).then(function(r){yes=(r._meta||{})['ht7pay/yes']||'';picks=(r._meta||{})['ht7pay/picks']||[];keep(r._meta);draw(r.structuredContent||{state:'error'});var t=((r.content||[])[0]||{}).text;if(t)ask('ui/update-model-context',{content:[{type:'text',text:t}]}).catch(function(){})})
  .catch(function(){all.forEach(function(x){x.disabled=false});var p=document.createElement('p');p.className='no';p.textContent='That didn\\'t go through. Nothing changed. Try again.';$('body').appendChild(p);size()});
}
function choose(a,i){
  var all=[].slice.call(document.querySelectorAll('button'));all.forEach(function(x){x.disabled=true});
  ask('tools/call',{name:'answer_purchase',arguments:{yes_code:picks[i]||'',answer:a}}).then(function(r){draw(r.structuredContent||{state:'error'});var t=((r.content||[])[0]||{}).text;if(t)ask('ui/update-model-context',{content:[{type:'text',text:t}]}).catch(function(){})})
  .catch(function(){all.forEach(function(x){x.disabled=false});var p=document.createElement('p');p.className='no';p.textContent='That didn\\'t go through, so nothing was paid. Try again.';$('body').appendChild(p);size()});
}
function tap(a,d){
  $('y').disabled=$('n').disabled=true;
  ask('tools/call',{name:'answer_purchase',arguments:{yes_code:yes,answer:a}}).then(function(r){draw(r.structuredContent||{state:'error'});var t=((r.content||[])[0]||{}).text;if(t)ask('ui/update-model-context',{content:[{type:'text',text:t}]}).catch(function(){})})
  .catch(function(){$('y').disabled=$('n').disabled=false;var p=document.createElement('p');p.className='no';p.textContent='That didn\\'t go through, so nothing was paid. Try again.';$('body').appendChild(p);size()});
}
window.addEventListener('message',function(e){
  if(e.source!==host)return;var m=e.data;if(!m||m.jsonrpc!=='2.0')return;
  if(m.id!==undefined&&!m.method){var w=wait[m.id];if(!w)return;delete wait[m.id];return m.error?w[1](m.error):w[0](m.result||{})}
  if(m.method==='ui/notifications/tool-result'){var p=m.params||{};yes=(p._meta||{})['ht7pay/yes']||'';picks=(p._meta||{})['ht7pay/picks']||[];keep(p._meta);return draw(p.structuredContent)}
  if(m.method==='ui/notifications/tool-cancelled'){$('body').innerHTML='<p>Stopped. Nothing was paid.</p>';return size()}
  if(m.id!==undefined&&m.method)post({id:m.id,result:{}});
});
ask('ui/initialize',{appInfo:{name:'HT7 Pay',version:'0.1.0'},appCapabilities:{},protocolVersion:'2026-01-26'}).then(function(){post({method:'ui/notifications/initialized'});size()}).catch(function(){});
if(window.ResizeObserver)new ResizeObserver(size).observe(document.querySelector('main'));
})();
</script></body></html>`;
