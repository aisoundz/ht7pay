/* The home page: you ask, your agent suggests real things, you say yes, it checks out. Practice only: the checkout is acted out here and nothing is sent to a store. */
(function () {
  var $ = function (i) { return document.getElementById(i); }, W = $('work'), V = window.HT7VOICE, turn = 0, S = null;
  var API = (/(^|\.)ht7pay\.com$/.test(location.hostname) ? 'https://ht7pay.vercel.app' : '') + '/api/ask';
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
  var cash = function (c) { return '$' + (c / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }, usd = function (c) { return c % 100 ? cash(c) : '$' + (c / 100).toLocaleString('en-US'); };
  var WAVE = '<div class="wave" aria-hidden="true">' + Array.apply(null, Array(39)).map(function (_, i) { return '<i style="--d:' + (i * 7 % 13) + ';--h:' + Math.max(12, Math.round(112 * Math.abs(Math.sin(i * .47) * Math.cos(i * .19 + .4)) * (1 - Math.abs(i - 19) / 23) + 14)) + '"></i>'; }).join('') + '</div>';
  var safe = function (u) { return /^https:\/\//.test(u || '') ? u : ''; };
  function post(b) { return fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).then(function (r) { if (r.status === 429) return { kind: 'busy' }; if (!r.ok) throw new Error(r.status); return r.json(); }); }
  function draw(html) { $('start').hidden = $('about').hidden = true; W.hidden = false; W.innerHTML = '<div class="you"><p>You asked for: ' + esc(S.text) + (S.max && !S.said ? ', up to ' + usd(S.max) : '') + '</p><button type="button" class="link" id="new">Start over</button></div>' + html; $('new').onclick = fresh; scrollTo(0, 0); var h = W.querySelector('h1'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }
  function fresh() { turn++; V.hush(); S = null; W.hidden = true; W.innerHTML = ''; $('start').hidden = $('about').hidden = false; $('say').value = ''; $('heard').textContent = ''; scrollTo(0, 0); $('say').focus({ preventScroll: true }); }
  function stuck(h, p, again) { draw('<h1>' + esc(h) + '</h1><p class="lead">' + esc(p) + '</p><div class="amt">' + (again ? '<button type="button" id="again">Try again</button>' : '') + '<button type="button" class="line" id="other">Ask for something else</button></div>'); if (again) $('again').onclick = again; $('other').onclick = fresh; }
  var LOST = function (again) { return function () { stuck('I lost the connection.', 'Nothing was bought. Check your internet and try again.', again); }; }, BUSY = ['That\'s a lot of asks.', 'Give it a little while, then try again.'];

  /* 1. You ask */
  function ask(t) {
    t = t.replace(/\s+/g, ' ').trim(); if (!t) { $('heard').textContent = 'Type what you need first.'; $('say').focus(); return; }
    V.hush(); var me = ++turn; S = { text: t }; draw('<h1>On it.</h1><p class="lead" role="status">Working out what to look for.</p>' + WAVE);
    post({ text: t }).then(function (d) { if (me !== turn) return;
      if (d.kind === 'busy') return stuck(BUSY[0], BUSY[1]);
      if (d.kind === 'money') { draw('<h1>That\'s about bills.</h1><p class="lead">Your bills have their own planner. It lines them up with your payday.</p><div class="amt"><a class="btn" style="text-decoration:none" href="money.html">Open the bill planner</a></div>'); return; }
      if (d.kind !== 'shop') { if (d.no) return stuck('I can\'t shop for that.', d.say); return more(d.say, d.solo); }
      S.title = d.title; S.things = d.things; S.also = d.also; S.max = d.max; S.said = !!d.max; if (d.max) look(); else limit();
    }).catch(function () { if (me === turn) LOST(function () { ask(t); })(); });
  }
  function more(q, solo) { draw('<h1>' + esc(q) + '</h1><form class="amt" id="f"><input name="v" autocomplete="off" maxlength="300" aria-label="' + esc(q) + '"><button>Next</button></form>'); $('f').onsubmit = function (e) { e.preventDefault(); var v = this.v.value.trim(); if (v) ask(solo ? v : S.text + '. ' + v); else this.v.focus(); }; $('f').v.focus({ preventScroll: true }); }
  /* The limit always comes from the person. The agent never guesses one. */
  function limit(note) {
    var many = S.things.length > 1, set = many ? [150, 300, 500] : [25, 50, 100];
    draw('<h1>What\'s the most you\'d ' + (many ? 'spend?' : 'pay?') + '</h1><p class="lead">' + (many ? 'I\'ll look for ' + esc(names(S.things)) + '. ' : '') + 'I can\'t go over it.</p><form class="amt" id="f"><input name="v" inputmode="decimal" autocomplete="off" aria-label="The most you\'d pay" placeholder="Example: $' + set[1] + '"><button>Find it</button></form><div class="sums">' + set.map(function (n) { return '<button type="button" class="line" data-n="' + n + '">$' + n + '</button>'; }).join('') + '</div><p class="small" id="bad" role="status">' + esc(note || '') + '</p>');
    var go = function (n) { if (!(n >= 1 && n <= 10000)) { $('bad').textContent = 'Type a dollar amount, like $50.'; $('f').v.focus(); return; } S.max = Math.round(n * 100); S.said = false; look(); };
    $('f').onsubmit = function (e) { e.preventDefault(); go(V.money(this.v.value)); }; [].forEach.call(W.querySelectorAll('[data-n]'), function (b) { b.onclick = function () { go(+b.getAttribute('data-n')); }; }); $('f').v.focus({ preventScroll: true });
  }
  var names = function (a) { a = a.map(function (x) { return x.name.toLowerCase(); }); return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; };

  /* 2. It suggests */
  function look() {
    var me = ++turn; draw('<h1>Checking real stores.</h1><p class="lead" role="status">Adding shipping and tax, so you see the full price.</p>' + WAVE + '<ul class="look">' + S.things.map(function (t) { return '<li>' + (t.qty > 1 ? t.qty + ' &times; ' : '') + esc(t.name) + '</li>'; }).join('') + '</ul>');
    post({ things: S.things, max: S.max }).then(function (d) { if (me !== turn) return; if (d.kind === 'busy') return stuck(BUSY[0], BUSY[1]); if (d.kind !== 'picks') return stuck('The stores didn\'t answer.', 'Nothing was bought. Try again in a minute.', look);
      if (!d.picks.some(function (p) { return p.options.length; })) return limit('Nothing fit ' + usd(S.max) + ' with shipping and tax. Try a higher amount, or start over.');
      S.sure = d.sure; S.picks = d.picks.map(function (p) { return { name: p.name, qty: p.qty, options: p.options, at: 0, on: !!p.options.length }; }); shelf();
    }).catch(function () { if (me === turn) LOST(look)(); });
  }
  var chosen = function () { return S.picks.filter(function (p) { return p.on; }).map(function (p) { var o = p.options[p.at]; return { name: p.name, qty: p.qty, o: o }; }); }, sum = function () { return chosen().reduce(function (n, x) { return n + x.o.total; }, 0); };
  var shot = function (o, k) { return '<span class="shot" style="display:grid">' + (safe(o.img) ? '<img alt="" referrerpolicy="no-referrer" src="' + esc(o.img) + '">' : '<span>' + esc(o.product) + '</span>') + (k ? '<span class="num" aria-hidden="true">' + k + '</span>' : '') + '</span>'; };
  var info = function (o, of) { return '<p class="of">' + of + '</p><h3>' + esc(o.product) + '</h3><p class="tot">' + cash(o.total) + '</p><p class="why">' + parts(o) + '</p>' + (o.notes || []).map(function (n) { return '<p class="warn">' + esc(n) + '</p>'; }).join(''); };
  var parts = function (o) { var p = o.parts || {}; return (typeof p.item === 'number' ? cash(p.item) + ' + ' + cash(p.tax || 0) + (p.est ? ' estimated tax' : ' tax') + (p.ship ? ' + ' + cash(p.ship) + ' shipping' : ', free shipping') : 'Shipping and tax included'); };
  var site = function (o) { return safe(o.url) ? '<a target="_blank" rel="noopener noreferrer" href="' + esc(o.url) + '" aria-label="See ' + esc(o.product) + ' at ' + esc(o.site) + '">See it at ' + esc(o.site) + '</a>' : ''; };
  function shelf(keep) {
    var one = S.picks.length === 1, p = S.picks[0], y = scrollY, n = chosen().length, h;
    if (one) h = '<h1>' + (p.options.length > 1 ? 'I found ' + p.options.length + '. Number 1 is my pick.' : 'I found one that fits.') + '</h1><p class="lead">' + esc(p.options[p.at].why) + '</p><div class="grid one">' + p.options.map(function (o, i) { return '<div class="card"><button type="button" class="pickme" data-at="' + i + '" aria-pressed="' + (i === p.at) + '">' + shot(o, i + 1) + info(o, esc(o.store)) + '</button><div class="foot">' + site(o) + '</div></div>'; }).join('') + '</div>';
    else h = '<h1>Here\'s what I\'d get.</h1><p class="lead">' + esc(S.title) + ', all under your ' + usd(S.max) + ' limit. Swap or remove anything.</p><div class="grid n' + S.picks.length + '">' + S.picks.map(function (q, i) { if (!q.options.length) return '<div class="card miss"><h3 style="min-height:0">' + esc(q.name) + '</h3><p class="why">I couldn\'t find a good one in your limit.</p></div>'; var o = q.options[q.at]; return '<div class="card' + (q.on ? '' : ' off') + '">' + shot(o) + info(o, (q.qty > 1 ? q.qty + ' &times; ' : '') + esc(q.name) + ' from ' + esc(o.store)) + '<div class="foot">' + (q.on && q.options.length > 1 ? '<button type="button" class="link" data-swap="' + i + '" aria-label="Swap ' + esc(q.name) + '">Swap</button>' : '') + '<button type="button" class="link" data-on="' + i + '" aria-label="' + (q.on ? 'Remove ' : 'Add back ') + esc(q.name) + '">' + (q.on ? 'Remove' : 'Add back') + '</button>' + site(o) + '</div></div>'; }).join('') + '</div>';
    var t = sum(), over = t > S.max; h += '<div class="money"><div><p class="t"><b>' + cash(t) + '</b><span class="small" role="status">' + (over ? cash(t - S.max) + ' over your ' + usd(S.max) + ' limit. Swap or remove something.' : cash(S.max - t) + ' under your ' + usd(S.max) + ' limit') + '</span></p><div class="bar" aria-hidden="true">' + chosen().map(function (x) { return '<i style="width:' + (x.o.total / Math.max(S.max, t) * 100).toFixed(2) + '%"></i>'; }).join('') + '</div></div><button type="button" class="go" id="yes"' + (over || !n ? ' disabled' : '') + '>' + (n > 1 ? 'Yes, get these ' + n : 'Yes, get this one') + '</button></div><div class="below">' + (S.also && S.also.length ? '<p>You\'ll also need ' + esc(names(S.also.map(function (x) { return { name: x }; }))) + '. I can\'t order those here.</p>' : '') + '<p class="small">Practice only: saying yes acts out the checkout, and nothing is really bought. ' + (S.sure ? 'Your agent can make mistakes, so check each one.' : 'Your agent couldn\'t double-check these, so look closely.') + ' Tax is estimated on the high side.</p><p><button type="button" class="link" id="lim">Change my limit</button></p></div>';
    draw(h); if (keep) scrollTo(0, y);
    [].forEach.call(W.querySelectorAll('.shot img'), function (im) { im.onerror = function () { im.remove(); }; });
    var on = function (q, f) { [].forEach.call(W.querySelectorAll('[' + q + ']'), function (b) { b.onclick = function () { var v = b.getAttribute(q); f(+v); shelf(true); var x = W.querySelector('[' + q + '="' + v + '"]') || W.querySelector('[data-on="' + v + '"]'); if (x) x.focus({ preventScroll: true }); }; }); };
    on('data-at', function (i) { p.at = i; }); on('data-swap', function (i) { var q = S.picks[i]; q.at = (q.at + 1) % q.options.length; }); on('data-on', function (i) { S.picks[i].on = !S.picks[i].on; }); $('lim').onclick = function () { limit(); }; $('yes').onclick = pay;
  }

  /* 3. You said yes. 4. It checks out. */
  function pay() {
    var me = ++turn, got = chosen(), t = sum(), i = 0; if (!got.length || t > S.max) return;
    draw('<h1>You said yes. Checking out.</h1><p class="lead" id="now" role="status"></p>' + WAVE); (function next() { if (me !== turn) return; if (i === got.length) return done(got, t); $('now').textContent = 'Practicing the checkout at ' + got[i++].o.store + '.'; setTimeout(next, got.length > 1 ? 700 : 1300); })();
  }
  function done(got, t) {
    draw('<div class="paid"><div><h1 class="yes">You<br> said<br> yes.</h1><p class="lead">That\'s an agentic payment. You set the limit, your agent did the shopping, and nothing moved until you tapped.</p><div class="btns"><button type="button" id="again">Ask for something else</button><a class="link" style="display:inline-flex;align-items:center" href="https://ht7pay.vercel.app/shop">Have an invite? Sign in</a></div></div><div class="paper"><h2>' + esc(S.title) + '</h2><ul>' + got.map(function (x) { return '<li><span>' + (x.qty > 1 ? x.qty + ' &times; ' : '') + esc(x.o.product) + '<small>' + esc(x.o.store) + '</small></span><span>' + cash(x.o.total) + '</span></li>'; }).join('') + '</ul><p class="all"><span>Total</span><span>' + cash(t) + '</span></p><p style="font-weight:600;font-size:20px">' + (S.max > t ? cash(S.max - t) + ' under your limit.' : 'Right at your limit.') + '</p><p class="small">Practice receipt. Nothing was really bought.</p></div></div>'); $('again').onclick = fresh;
  }
  $('ask').onsubmit = function (e) { e.preventDefault(); ask($('say').value); }; V.talk($('talk'), $('heard'), function (t) { $('say').value = t; ask(t); });
  [].forEach.call(document.querySelectorAll('.try button'), function (b) { b.onclick = function () { $('say').value = b.textContent; ask(b.textContent); }; });
  $('more').onclick = function () { if (S) fresh(); };
  $('home').onclick = function (e) { e.preventDefault(); fresh(); };
})();
