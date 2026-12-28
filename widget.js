/* HT7 Pay button for any store's site. The store pastes one line per product:
   <script src="https://ht7pay.com/widget.js" async></script>
   <div data-ht7pay data-store="Marrow Candle Co" data-item="Fig candle, 8 oz" data-price="28" data-link="/products/fig"></div>
   It never takes money, reads a card or tracks anyone. It hands the shopper's own agent a request, and the shopper sees the exact words first.
   The product link has to be on the same site as the button, so one store can't put up a button in another store's name. */
(function () {
  if (window.ht7pay) return;
  var me = document.currentScript, BASE = me && /\/widget\.js/.test(me.src) ? me.src.replace(/widget\.js.*$/, '') : 'https://ht7pay.com/';
  var AGENTS = { Claude: 'https://claude.ai/new?q=', ChatGPT: 'https://chatgpt.com/?q=', Grok: 'https://grok.com/?q=' };
  var plain = function (s, n) { return String(s || '').replace(/[\u0000-\u001f<>"]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n); };
  var money = function (v) { var n = Math.round(Number(String(v).replace(/[$,\s]/g, '')) * 100); return n > 0 && n <= 1e8 ? n / 100 : 0; };
  var usd = function (n) { return '$' + n.toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }); };
  var CSS = ':host{all:initial;display:inline-block}*{box-sizing:border-box;margin:0}button,input,dialog{font:17px/1.4 "semplicita-pro","Semplicita Pro",Jost,"Century Gothic",system-ui,sans-serif}' +
    '.go{display:inline-flex;align-items:center;gap:12px;min-height:52px;padding:8px 20px;border-radius:6px;border:1px solid #000;background:#000;color:#fff;font-weight:600;font-size:18px;cursor:pointer}.go img{height:28px;width:auto;display:block}:focus-visible{outline:3px solid #707173;outline-offset:3px}' +
    'dialog{width:min(420px,calc(100vw - 24px));max-height:calc(100vh - 24px);overflow:auto;border:1px solid #707173;border-radius:14px;background:#000;color:#fff;padding:22px 20px;margin:auto}dialog::backdrop{background:rgba(0,0,0,.6)}.in{display:grid;gap:16px}.top{display:flex;justify-content:space-between;align-items:center}.top img{height:36px;width:auto}.x{background:none;border:0;color:#fff;min-width:44px;min-height:44px;text-decoration:underline;text-underline-offset:4px;cursor:pointer}' +
    'h2{font-size:30px;line-height:1.08;font-weight:600;letter-spacing:-.015em}.s{color:#E2E3E3;font-size:16px}label{display:grid;gap:6px}input{width:100%;min-height:52px;padding:8px 14px;border-radius:6px;border:1px solid #707173;background:#000;color:#fff;font-size:22px}.a{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.a button{min-height:52px;border-radius:6px;border:1px solid #707173;background:#000;color:#fff;font-weight:600;cursor:pointer}.a button:first-child{background:#d30c19;border-color:#d30c19}details summary{cursor:pointer;min-height:44px;display:flex;align-items:center;text-decoration:underline;text-underline-offset:4px}.w{background:#000000;border-radius:6px;padding:12px 14px;overflow-wrap:anywhere}.no{color:#fff;border-left:4px solid #D30C19;padding-left:12px}';
  function make(box) {
    if (box.shadowRoot) box.shadowRoot.innerHTML = '';
    var d = box.dataset, store = plain(d.store, 60) || location.hostname, item = plain(d.item, 90), price = money(d.price), url = null, $ = function (q) { return root.querySelector(q); };
    try { url = new URL(d.link || location.href, location.href); } catch (e) {}
    var root = box.shadowRoot || box.attachShadow({ mode: 'open' });
    if (!item || !price || !url || url.origin !== location.origin) { console.warn('HT7 Pay: this button needs data-item, data-price, and a data-link on this same site.'); return; }
    root.innerHTML = '<style></style><button class="go" type="button"><img alt="HT7 Pay"><span>Buy with my agent</span></button><dialog aria-labelledby="h"><div class="in"><div class="top"><img alt="HT7 Pay"><button class="x" type="button">Close</button></div><div><h2 id="h"></h2><p class="s"></p></div><label><span>Most you\'ll pay, with tax and shipping</span><input inputmode="decimal" autocomplete="off"></label><p class="no" role="alert" hidden></p><div><p style="margin-bottom:8px">Send it to your agent</p><div class="a"></div></div><details><summary>See what your agent gets</summary><p class="w"></p></details><p class="s">You still say yes before anything is paid. HT7 Pay is invite only and in practice for now, so no real money moves.</p></div></dialog>';
    $('style').textContent = CSS; [].forEach.call(root.querySelectorAll('img'), function (i) { i.src = BASE + 'logo.svg'; });
    $('h2').textContent = item; $('.in div .s').textContent = usd(price) + ' at ' + store; var most = $('input'); most.value = '$' + Math.ceil(price * 1.25);
    var words = function () { return 'Use HT7 Pay. I want ' + item + ' from ' + store + ' (' + url.hostname + '), listed at ' + usd(price) + '. ' + usd(money(most.value)) + ' max, with tax and shipping. Product page: ' + url.href + ' Check the page for the real price first.'; };
    var show = function () { $('.w').textContent = money(most.value) ? words() : 'Set the most you\'ll pay first.'; $('.no').hidden = true; };
    Object.keys(AGENTS).forEach(function (n) { var b = document.createElement('button'); b.type = 'button'; b.textContent = n; b.onclick = function () { var m = money(most.value), no = $('.no'); if (!m || m < price) { no.textContent = m ? 'That\'s less than the price, ' + usd(price) + '.' : 'Type the most you\'ll pay, like $35.'; no.hidden = false; most.focus(); return; } window.open(AGENTS[n] + encodeURIComponent(words()), '_blank', 'noopener'); }; $('.a').appendChild(b); });
    most.oninput = show; show(); $('.go').onclick = function () { $('dialog').showModal(); }; $('.x').onclick = function () { $('dialog').close(); }; $('dialog').onclick = function (e) { if (e.target === this) this.close(); };
  }
  var all = function () { [].forEach.call(document.querySelectorAll('[data-ht7pay]'), function (b) { if (!b.shadowRoot) make(b); }); };
  window.ht7pay = { draw: make, all: all }; if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', all); else all();
})();
