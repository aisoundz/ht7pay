/* Runs the Shop screen. It asks one thing at a time, by voice or typing, then shows what HT7 Pay found. A voice never says yes: only a tap does. */
(function () {
  var app = document.getElementById('app'), V = window.HT7VOICE, S = {}, busy = false, R = null, turn = 0;
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }, $ = function (q) { return app.querySelector(q); };
  var cash = function (c) { return '$' + (c / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }, usd = function (c) { return c % 100 ? cash(c) : '$' + (c / 100).toLocaleString('en-US'); };
  var zip = function (v) { try { if (v !== undefined) localStorage.setItem('ht7zip', v); return localStorage.getItem('ht7zip') || ''; } catch (e) { return S.zip || ''; } };
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  var WAVE = '<div class="wave" aria-hidden="true">' + Array.apply(null, Array(39)).map(function (_, i) { return '<i style="--d:' + (i * 7 % 13) + ';--h:' + Math.max(12, Math.round(112 * Math.abs(Math.sin(i * .47) * Math.cos(i * .19 + .4)) * (1 - Math.abs(i - 19) / 23) + 14)) + '"></i>'; }).join('') + '</div>';
  var draw = function (html) { quiet(); app.className = 'screen'; app.innerHTML = html; window.scrollTo(0, 0); var h = $('h1'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } };
  function quiet() { turn++; if (R) { var r = R; R = null; try { r.abort(); } catch (e) {} } app.classList.remove('live'); }
  /* Listens for one answer. It shows the words as it hears them. */
  function listen(use) {
    if (!SR) return; quiet(); var me = turn, got = '', r = R = new SR(), note = $('#note'), btn = $('#talk'); r.lang = 'en-US'; r.interimResults = true; app.classList.add('live'); btn.textContent = 'Done talking'; note.textContent = 'Listening. ' + (S.item ? 'Say it like "sixty dollars."' : 'Say it like "a bluetooth speaker, sixty dollars."');
    var end = function (msg) { if (me !== turn) return; R = null; app.classList.remove('live'); btn.textContent = 'Talk'; note.textContent = msg; };
    r.onresult = function (e) { got = [].map.call(e.results, function (x) { return x[0].transcript; }).join(' ').trim(); if (me === turn) note.textContent = '"' + got + '"'; };
    r.onerror = function (e) { if (e.error === 'no-speech' || e.error === 'aborted') return; got = ''; end(/not-allowed|service/.test(e.error) ? 'Your browser didn\'t let me listen. Tap Talk to try again, or type it.' : 'I couldn\'t hear that. Try again, or type it.'); };
    r.onend = function () { if (me !== turn || R !== r) return; if (!got) return end('I didn\'t hear anything. Tap Talk to try again.'); var bad = use(got); if (bad) end(bad); };
    try { r.start(); } catch (e) { end('Tap Talk to try again, or type it.'); }
  }
  /* Takes "a bluetooth speaker, sixty dollars" in one go, or asks for what's missing. */
  function heard(t) {
    if (S.item) { var m = V.money(t); if (!m) return 'I heard "' + t + '." I need a dollar amount.'; S.max = m; look(); return ''; }
    var v = V.split(t); if (!v.item) return 'I heard "' + t + '." What do you want to buy?'; S.item = v.item; S.max = v.max; if (S.max) look(); else ask(true); return '';
  }
  function ask(go) {
    var q = S.item ? 'What\'s the most you\'d pay?' : 'What do you need?', type = !SR || S.type;
    draw((S.item ? '<div id="you"><p class="said">You want</p><button type="button" class="quote" id="edit" aria-label="Change ' + esc(S.item) + '">' + esc(S.item) + '</button></div>' : '') + '<h1 class="ask">' + q + '</h1>' + WAVE + '<p class="small" id="note" role="status">' + (SR ? 'Tap Talk, or type it.' : '') + '</p><div class="end">' + (SR ? '<button type="button" class="btn" id="talk">Talk</button>' : '') +
      '<form id="f"' + (type ? '' : ' hidden') + '><input name="v" aria-label="' + q + '" autocomplete="off" maxlength="160" ' + (S.item ? 'inputmode="decimal" placeholder="Like $60"' : 'placeholder="Example: a bluetooth speaker"') + '><button class="btn red">Next</button></form>' + (type ? '' : '<button type="button" class="btn" id="type">Type it instead</button>') + (S.item ? '' : '<details><summary>' + (zip() ? 'Shipping to ' + esc(zip()) : 'Add your ZIP for real shipping costs') + '</summary><label>ZIP code<input id="zip" inputmode="numeric" maxlength="5" value="' + esc(zip()) + '"></label></details>') + '</div>');
    if (SR) $('#talk').onclick = function () { if (R) { try { R.stop(); } catch (e) {} return; } listen(heard); };
    if ($('#type')) $('#type').onclick = function () { quiet(); S.type = true; ask(); $('#f input').focus(); }; if ($('#edit')) $('#edit').onclick = function () { S.item = ''; ask(); };
    $('#f').onsubmit = function (e) { e.preventDefault(); var bad = this.v.value.trim() ? heard(this.v.value) : 'Type ' + (S.item ? 'an amount, like $60.' : 'what you want first.'); if (bad) { $('#note').textContent = bad; this.v.focus(); } };
    if ($('#zip')) $('#zip').oninput = function () { var z = this.value.replace(/\D/g, ''); if (z.length === 5 || !z) { S.zip = z; zip(z); } };
    if (go && SR && !type) listen(heard);
  }
  function send(body) { return fetch('/shop', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(function (r) { if (r.status === 401) { location.reload(); throw 0; } return r.json(); }); }
  var oops = function (h, p) { draw('<h1 class="ask">' + esc(h) + '</h1><p style="margin-top:16px">' + esc(p) + '</p><div class="end"><button type="button" class="btn red" id="again">Try again</button><a class="btn" href="/dashboard">My dashboard</a></div>'); $('#again').onclick = fresh; };
  function fresh() { S = { type: S.type }; ask(); }
  function look() {
    if (busy) return; busy = true; draw('<p class="said">' + esc(S.item) + ', up to $' + S.max + '</p><h1 class="ask">Checking the stores.</h1>' + WAVE + '<p class="small" role="status">Adding tax and shipping to every price.</p>'); app.classList.add('live');
    send({ do: 'find', item: S.item, max: S.max, zip: zip() }).then(function (d) { busy = false; if (d.state === 'choices') return picks(d); if (d.state === 'none') return none(d); oops(d.title || 'That didn\'t work.', d.why || 'Try again in a minute.'); }).catch(function (e) { busy = false; if (e !== 0) oops('I couldn\'t reach the stores.', 'Check your connection and try again.'); });
  }
  var row = function (a, b) { return '<div><span>' + esc(a) + '</span><span>' + esc(b) + '</span></div>'; }, part = function (v) { return v == null ? 'Not listed' : v === 'in' ? 'In the total' : v ? cash(v) : 'Free'; };
  var price = function (o) { var p = o.parts || {}; return row('Item', p.item == null ? cash(o.total) : cash(p.item)) + row(p.est ? 'Tax (estimated high)' : 'Tax', p.tax === 0 ? '$0.00' : part(p.tax)) + row('Shipping', part(p.ship)); };
  var out = function (d) { return d.left && d.left.length ? '<details><summary>Left out: ' + d.left.length + '</summary><div class="sum">' + d.left.map(function (x) { return row(x.store + ', ' + cash(x.total), x.why); }).join('') + '</div></details>' : ''; };
  function none(d) { draw('<p class="said">' + esc(d.item) + ', up to ' + usd(d.limit) + '</p><h1 class="ask">Nothing fit your limit.</h1><p style="margin-top:16px">' + (d.left && d.left.length ? 'I found some, but none passed. See why below.' : 'The stores didn\'t have it at that price.') + (zip() ? '' : ' Adding your ZIP code can help, because many stores only show shipping with one.') + '</p>' + out(d) + '<div class="end"><button type="button" class="btn red" id="more">Change my limit</button><button type="button" class="btn" id="again">Look for something else</button></div>'); $('#more').onclick = function () { S.max = null; ask(); }; $('#again').onclick = fresh; }
  function picks(d) {
    var wide = function (c) { return Math.max(0, Math.min(100, c / d.limit * 88)).toFixed(2) + '%'; };
    draw('<div id="hero"></div><div class="lims"><p class="cap"><span class="soft">Stripes: tax and shipping</span><b style="font-weight:600">Your ' + usd(d.limit) + ' limit</b></p>' + d.options.map(function (o, i) { var it = o.parts && o.parts.item != null ? o.parts.item : o.total; return '<button type="button" class="lim" data-i="' + i + '"><p><b>' + o.rank + '</b><span>' + esc(o.store) + '</span><span>' + cash(o.total) + '</span></p><span class="bar"><i style="width:' + wide(it) + '"></i><u style="width:' + wide(o.total - it) + '"></u></span></button>'; }).join('') + '</div><div id="info"></div><div class="end"><p class="small" id="bad" role="alert" hidden></p><button type="button" class="btn red" id="yes">Yes, get this one</button><button type="button" class="link" id="no" style="justify-self:center">None of these</button></div>' + out(d) + '<p class="small" style="margin-top:14px">Ranked by the full total first. Nobody can pay to move up. Check that it\'s the right item before you say yes. Practice only.</p>');
    var cur = 0, pick = function (i) {
      cur = i; var o = d.options[i], img = /^https:\/\//.test(d.pics[i] || '') ? d.pics[i] : '', notes = o.about ? o.about.notes : [];
      $('#hero').innerHTML = '<div class="stage' + (img ? '' : ' bare') + '">' + (img ? '<img alt="" referrerpolicy="no-referrer" src="' + esc(img) + '">' : '') + '<span class="num" aria-hidden="true">' + o.rank + '</span></div><div class="name"><div><p class="soft">' + esc(o.store) + '</p><h1>' + esc(o.product || d.item) + '</h1></div><span class="tot">' + cash(o.total) + '</span></div><p class="why">' + (i ? '' : 'Top pick. ') + esc(o.why) + '</p>' + notes.map(function (n) { return '<p class="warn">' + esc(n.title) + ' ' + esc(n.text) + '</p>'; }).join('');
      var im = $('#hero img'); if (im) im.onerror = function () { this.parentNode.className = 'stage bare'; this.remove(); };
      $('#info').innerHTML = (o.score ? '<details><summary>Why it\'s ' + ['first', 'second', 'third'][i] + '</summary><div class="sum">' + o.score.rows.map(function (r) { return row(r[0], (r[2] ? '+ ' : '') + cash(r[1])); }).join('') + '<div class="all"><span>Rank price</span><span>' + cash(o.score.sum) + '</span></div></div><p class="small">You pay ' + cash(o.total) + '. The extra only sets the order.</p></details>' : '') + '<details><summary>See the full price</summary><div class="sum">' + price(o) + '<div class="all"><span>Total</span><span>' + cash(o.total) + '</span></div></div></details>' + (o.shop && o.shop.ok ? '<a class="link" target="_blank" rel="noopener noreferrer" href="' + esc(o.shop.url) + '">See it at ' + esc(o.shop.site) + '</a>' : '');
      [].forEach.call(app.querySelectorAll('.lim'), function (b, k) { b.setAttribute('aria-pressed', k === i); });
    };
    [].forEach.call(app.querySelectorAll('.lim'), function (b) { b.onclick = function () { pick(+b.getAttribute('data-i')); }; }); pick(0);
    var answer = function (a) { if (busy) return; busy = true; $('#yes').disabled = $('#no').disabled = true; send({ do: a, n: d.n, pick: String(cur) }).then(function (r) { busy = false; if (r.state === 'no') return fresh(); if (r.state === 'paid' || r.state === 'wallet') return done(d, cur, r); $('#yes').disabled = $('#no').disabled = false; $('#bad').hidden = false; $('#bad').textContent = r.why || 'That didn\'t go through. Nothing was paid.'; }).catch(function (e) { busy = false; if (e === 0) return; oops('I lost the connection.', 'I can\'t tell if that went through. Check your dashboard before you try again.'); }); };
    $('#yes').onclick = function () { answer('yes'); }; $('#no').onclick = function () { answer('no'); };
  }
  function done(d, i, r) {
    var o = d.options[i], img = /^https:\/\//.test(d.pics[i] || '') ? d.pics[i] : '';
    draw('<div class="got"><h1 class="yes">You<br>said<br>yes.</h1>' + (img ? '<img alt="" referrerpolicy="no-referrer" src="' + esc(img) + '">' : '') + '</div><div class="paper"><p class="soft">' + esc(o.store) + '</p><h2>' + esc(o.product || d.item) + '</h2><div class="sum">' + price(o) + (d.options.length > 1 ? row('You picked', o.rank + ' of ' + d.options.length) : '') + '<div class="all"><span>Total</span><span>' + cash(o.total) + '</span></div></div><p style="font-weight:600;font-size:20px;margin-top:6px">' + (d.limit > o.total ? cash(d.limit - o.total) + ' under your limit.' : 'Right at your limit.') + '</p><p class="small">Receipt ' + esc(r.id) + '. Practice only. Nothing was really bought.' + (r.state === 'wallet' ? ' Your Link wallet asks you too. It\'s a test, so nothing gets charged.' : '') + '</p></div><div class="end"><button type="button" class="btn" id="again">Shop again</button><a class="link" style="justify-self:center" href="/dashboard">See all my purchases</a></div>'); $('#again').onclick = fresh;
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden && R) { quiet(); if ($('#talk')) $('#talk').textContent = 'Talk'; } }); ask();
})();
