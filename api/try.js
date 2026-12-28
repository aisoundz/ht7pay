/* Draft page: type anything, see real products on the HT7 Pay card. It only exists on draft copies of the site, never on the live one.
   There's no agent here to say which results are the right thing, so it takes the first few the stores send. Nothing can be bought. */
const { find } = require('../lib/find.js'), { sift } = require('./mcp.js'), { rank } = require('../lib/rank.js'), SHOP = require('../lib/shop.js'), CARD = require('../lib/card.js'), { esc } = require('../lib/page.js');
module.exports = async (req, res) => {
  const end = (c, b) => { res.statusCode = c; res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.setHeader('Cache-Control', 'no-store'); res.setHeader('X-Robots-Tag', 'noindex'); res.end(b); };
  if (process.env.VERCEL_ENV !== 'preview') return end(404, 'Not found');
  const v = (k, d) => (typeof (req.query || {})[k] === 'string' ? req.query[k].trim().slice(0, 100) : d), q = v('q', 'bluetooth speaker'), max = Math.min(1e6, Math.max(100, Math.round(Number(v('max', '60').replace(/[$,]/g, '')) * 100) || 6000)), zip = /^\d{5}$/.test(v('zip', '92805')) ? v('zip', '92805') : '';
  const r = await find({ q, max, zip }), { left, fit } = sift(r.found.slice(0, 8), max, null), top = fit.length ? rank(fit) : [];
  const d = { state: top.length ? 'choices' : 'none', item: q, limit: max, real: true, left, options: top.map((o) => ({ rank: o.rank, store: o.store, total: o.total, parts: o.parts, score: o.score, why: o.why, src: o.src, product: o.info.product, shop: SHOP.of({ real: true, ...o }), about: SHOP.about(o.info, o.store, true) })) };
  const safe = (x) => JSON.stringify(x).replace(/</g, '\\u003c'), f = (n, l, val, w) => `<label>${l}<input name="${n}" value="${esc(val)}" style="width:${w}"></label>`;
  end(200, `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>HT7 Pay store search (draft)</title><style>body{margin:0;background:#000;color:#fff;font:17px/1.4 "semplicita-pro","Semplicita Pro",Jost,system-ui,sans-serif}form{display:flex;flex-wrap:wrap;gap:12px;align-items:end;padding:18px;max-width:820px;margin:auto;box-sizing:border-box}label{display:grid;gap:4px;font-size:15px}input,button{font:inherit;font-size:18px;min-height:46px;box-sizing:border-box;border-radius:6px;border:1px solid #707173;background:#000;color:#fff;padding:8px 12px;max-width:100%}button{background:#fff;color:#000;font-weight:600}iframe{border:0;width:100%;height:900px;display:block}p{padding:0 18px;max-width:784px;margin:0 auto;color:#E2E3E3}</style></head><body>
<form>${f('q', 'What to look for', q, '230px')}${f('max', 'Most you\'ll pay', '$' + max / 100, '110px')}${f('zip', 'ZIP code', zip, '100px')}<button>Search the stores</button></form><p>Draft. Real products and prices, nothing to buy. Searched: ${esc(r.asked.join(', '))}. ${r.found.length} listings came back.${r.down.length ? ` Didn't answer: ${esc(r.down.join(', '))}.` : ''}</p>
<iframe id="f" title="HT7 Pay card"></iframe><script>var d=${safe(d)},pics=${safe(top.map((o) => o.img || ''))},f=document.getElementById('f');
addEventListener('message',function(e){if(e.source!==f.contentWindow)return;var m=e.data||{},say=function(x){x.jsonrpc='2.0';f.contentWindow.postMessage(x,'*')};
if(m.method==='ui/initialize'){say({id:m.id,result:{}});say({method:'ui/notifications/tool-result',params:{structuredContent:d,_meta:{'ht7pay/pics':pics,'ht7pay/picks':pics.map(String)}}})}
else if(m.method==='ui/notifications/size-changed')f.style.height=m.params.height+20+'px';
else if(m.method==='ui/open-link'){window.open(m.params.url,'_blank','noopener');say({id:m.id,result:{}})}
else if(m.method==='tools/call')say({id:m.id,result:{structuredContent:{state:'error',why:'This is a draft page, so the button stops here. Nothing was bought.'}}});
else if(m.id!==undefined)say({id:m.id,result:{}})});f.srcdoc=${safe(CARD)};</script></body></html>`);
};
