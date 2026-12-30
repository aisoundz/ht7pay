/* The home page: you ask, your agent suggests real things, you say yes, it checks out. Practice only: the checkout is acted out here and nothing is sent to a store. */
(function () {
  var $ = function (i) { return document.getElementById(i); }, W = $('work'), V = window.HT7VOICE, T = window.HT7TALK, turn = 0, S = null;
  var API = (/(^|\.)ht7pay\.com$/.test(location.hostname) ? 'https://ht7pay.vercel.app' : '') + '/api/ask';
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
  var cash = function (c) { return '$' + (c / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }, usd = function (c) { return c % 100 ? cash(c) : '$' + (c / 100).toLocaleString('en-US'); };
  var WAVE = '<div class="wave" aria-hidden="true">' + Array.apply(null, Array(39)).map(function (_, i) { return '<i style="--d:' + (i * 7 % 13) + ';--h:' + Math.max(12, Math.round(112 * Math.abs(Math.sin(i * .47) * Math.cos(i * .19 + .4)) * (1 - Math.abs(i - 19) / 23) + 14)) + '"></i>'; }).join('') + '</div>';
  var safe = function (u) { return /^https:\/\//.test(u || '') ? u : ''; };
  function post(b) { return fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).then(function (r) { if (r.status === 429) return { kind: 'busy' }; if (!r.ok) throw new Error(r.status); return r.json(); }); }
  function draw(html) { $('start').hidden = $('about').hidden = $('early').hidden = true; W.hidden = false; W.innerHTML = '<div class="you"><p>You asked for: ' + esc(S.show) + (S.max && !S.said ? ', up to ' + usd(S.max) : '') + '</p><button type="button" class="link" id="new">Start over</button></div>' + html; $('new').onclick = fresh; scrollTo(0, 0); var h = W.querySelector('h1'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }
  var focus = function (x) { if (!T.on) x.focus({ preventScroll: true }); };
  function fresh() { turn++; V.hush(); T.end(); S = null; W.hidden = true; W.innerHTML = ''; $('start').hidden = $('about').hidden = $('early').hidden = false; $('say').value = ''; $('heard').textContent = ''; scrollTo(0, 0); $('say').focus({ preventScroll: true }); }
  function stuck(h, p, again) { draw('<h1>' + esc(h) + '</h1><p class="lead">' + esc(p) + '</p><div class="amt">' + (again ? '<button type="button" id="again">Try again</button>' : '') + '<button type="button" class="line" id="other">Ask for something else</button></div>'); if (again) $('again').onclick = again; $('other').onclick = fresh; }
  var LOST = function (again) { return function () { stuck('I lost the connection.', 'Nothing was bought. Check your internet and try again.', again); }; }, BUSY = ['That\'s a lot of asks.', 'Give it a little while, then try again.'];

  /* 1. You ask */
  /* show is what they really said, when the agent had to add the rest of the story to t. */
  function ask(t, show) {
    t = t.replace(/\s+/g, ' ').trim(); if (!t) { $('heard').textContent = 'Type what you need first.'; $('say').focus(); return; }
    if (!T.on) V.hush(); var me = ++turn; S = { text: t, show: show || t }; draw('<h1>On it.</h1><p class="lead" role="status">Working out what to look for.</p>' + WAVE);
    post({ text: t }).then(function (d) { if (me !== turn) return;
      if (d.kind === 'busy') { T.say([]); T.note(BUSY[0]); return stuck(BUSY[0], BUSY[1]); }
      if (d.kind === 'money') { T.say(['bills']); draw('<h1>That\'s about bills.</h1><p class="lead">Your bills have their own planner. It lines them up with your payday.</p><div class="amt"><a class="btn" style="text-decoration:none" href="money.html">Open the bill planner</a></div>'); return; }
      if (d.kind === 'away') return away(d); if (d.kind === 'tickets') { S.title = d.title; S.tix = d.tickets; S.things = [{ name: d.title + ' tickets' }]; S.max = d.max; S.said = !!d.max; return d.max ? shows() : limit(); }
      if (d.kind !== 'shop') { if (d.no) { stuck('I can\'t shop for that.', d.say); T.ask(['cant'], ask); return; } return more(d.say, d.solo); }
      S.title = d.title; S.things = d.things; S.also = d.also; S.max = d.max; S.said = !!d.max; if (d.max) look(); else limit();
    }).catch(function () { if (me === turn) { LOST(function () { ask(t, show); })(); T.ask(['lost'], ask); } });
  }
  /* The agent gets its own question back with the answer, so "Los Angeles" isn't a mystery and it doesn't ask twice. */
  function more(q, solo) { var was = S.text, shown = S.show, reply = function (v) { if (solo) ask(v); else ask(was.replace(/[.\s]+$/, '') + '. You asked: ' + q + ' My answer: ' + v, shown.replace(/[.\s]+$/, '') + '. ' + v); }; draw('<h1>' + esc(q) + '</h1><form class="amt" id="f"><input name="v" autocomplete="off" maxlength="300" aria-label="' + esc(q) + '"><button>Next</button></form>'); $('f').onsubmit = function (e) { e.preventDefault(); var v = this.v.value.trim(); if (v) reply(v); else this.v.focus(); }; focus($('f').v); T.ask(['tell'], reply); }
  /* The limit always comes from the person. The agent never guesses one. */
  function limit(note, line) {
    var many = S.things.length > 1, set = many ? [150, 300, 500] : [25, 50, 100];
    draw('<h1>What\'s the most you\'d ' + (many ? 'spend?' : 'pay?') + '</h1><p class="lead">' + (many ? 'I\'ll look for ' + esc(names(S.things)) + '. ' : '') + 'I can\'t go over it.</p><form class="amt" id="f"><input name="v" inputmode="decimal" autocomplete="off" aria-label="The most you\'d pay" placeholder="Example: $' + set[1] + '"><button>Find it</button></form><div class="sums">' + set.map(function (n) { return '<button type="button" class="line" data-n="' + n + '">$' + n + '</button>'; }).join('') + '</div><p class="small" id="bad" role="status">' + esc(note || '') + '</p>');
    var go = function (n) { if (!(n >= 1 && n <= 10000)) { $('bad').textContent = 'Type a dollar amount, like $50.'; $('f').v.focus(); return; } S.max = Math.round(n * 100); S.said = false; if (S.tix) shows(); else look(); };
    $('f').onsubmit = function (e) { e.preventDefault(); go(V.money(this.v.value)); }; [].forEach.call(W.querySelectorAll('[data-n]'), function (b) { b.onclick = function () { go(+b.getAttribute('data-n')); }; }); focus($('f').v);
    T.ask([line || (note ? 'none' : many ? 'mostall' : 'most')], function hear(v) { var n = V.money(v); if (n >= 1 && n <= 10000) return go(n); if (V.split(v).item.split(' ').length > 3) return ask(v); T.ask(['num'], hear); });
  }
  var names = function (a) { a = a.map(function (x) { return x.name.toLowerCase(); }); return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; };

  /* 2. It suggests */
  function look(line) {
    var me = ++turn; T.say([line || 'look']); var wait = true; if (T.on) setTimeout(function () { if (wait && me === turn) T.also(['still']); }, 7000); draw('<h1>Checking real stores.</h1><p class="lead" role="status">Adding shipping and tax, so you see the full price.</p>' + WAVE + '<ul class="look">' + S.things.map(function (t) { return '<li>' + (t.qty > 1 ? t.qty + ' &times; ' : '') + esc(t.name) + '</li>'; }).join('') + '</ul>');
    post({ things: S.things, max: S.max }).then(function (d) { wait = false; if (me !== turn) return; if (d.kind === 'busy') return stuck(BUSY[0], BUSY[1]); if (d.kind !== 'picks') { T.say(['down']); return stuck('The stores didn\'t answer.', 'Nothing was bought. Try again in a minute.', function () { look(); }); }
      if (!d.picks.some(function (p) { return p.options.length; })) return limit('Nothing fit ' + usd(S.max) + ' with shipping and tax. Try a higher amount, or start over.', line === 'cheap' ? 'nocheap' : 'none');
      S.sure = d.sure; S.picks = d.picks.map(function (p) { return { name: p.name, qty: p.qty, options: p.options, at: 0, on: !!p.options.length }; }); shelf(); tell();
    }).catch(function () { if (me === turn) { LOST(function () { look(); })(); T.say(['lost']); } });
  }
  /* Tickets, flights, restaurants and rides. They're booked at the other place, by the person, for real. */
  var REAL = function (s) { return '<p class="small">You finish from ' + esc(s) + ', not here. Anything you book there is real money, and HT7 Pay\'s limit doesn\'t cover it.</p>'; };
  function away(d) {
    draw('<h1>' + esc(d.title) + '</h1><p class="lead">I can\'t ' + ({ tickets: 'see ticket prices', flight: 'compare flights', restaurant: 'book a table', ride: 'book a ride' })[d.what] + ' myself yet, ' + (d.what === 'ride' ? 'but I can open Uber for you. On a phone with the app, it should fill in where you\'re going. On a computer, type it in.' : 'so I filled in the search for you.') + '</p><dl class="away">' + d.rows.map(function (r) { return '<div><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>'; }).join('') + '</dl><div class="amt goes"><a class="btn" style="text-decoration:none" target="_blank" rel="noopener noreferrer" href="' + esc(safe(d.url)) + '">Open ' + esc(d.site) + '</a><button type="button" class="line" id="other">Ask for something else</button></div>' + REAL(d.site)); $('other').onclick = fresh; T.ask([d.what], ask);
  }
  var clock = function (e) { var d = new Date(e.date + 'T' + (e.time || '12:00') + ':00Z'), o = { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' }; return d.toLocaleDateString('en-US', o) + (e.time ? ', ' + d.toLocaleTimeString('en-US', { timeZone: 'UTC', hour: 'numeric', minute: '2-digit' }) : ''); };
  function shows() {
    var me = ++turn; T.say(['looktix']); draw('<h1>Checking what\'s on sale.</h1><p class="lead" role="status">Looking at real events.</p>' + WAVE);
    post({ tickets: S.tix, max: S.max }).then(function (d) { if (me !== turn) return; if (d.kind === 'busy') return stuck(BUSY[0], BUSY[1]); if (d.kind === 'away') return away(d); if (d.over) return limit('Everything I found starts over ' + usd(S.max) + '. Try a higher amount, or start over.', 'none');
      if (!d.options.length) { stuck('I couldn\'t find that one on sale.', 'Try another name, city or date.'); T.ask(['noevent'], ask); return; }
      draw('<h1>' + (d.options.length > 1 ? 'I found ' + d.options.length + ' on sale.' : 'I found one on sale.') + '</h1><p class="lead">' + (d.options.length > 1 ? 'Soonest first. Any without a listed price come last.' : 'Tap it to pick your seats.') + '</p><div class="grid">' + d.options.map(function (o) { return '<div class="card"><span class="shot" style="display:grid">' + (safe(o.img) ? '<img alt="" referrerpolicy="no-referrer" style="object-fit:cover" data-n="' + esc(o.name) + '" src="' + esc(o.img) + '">' : '<span>' + esc(o.name) + '</span>') + '</span><p class="of">' + esc(clock(o)) + '</p><h3>' + esc(o.name) + '</h3><p class="why">' + esc([o.venue, o.city].filter(Boolean).join(', ')) + '</p><p class="tot">' + (o.total == null ? 'Price not listed' : 'From ' + cash(o.total)) + '</p><p class="why">' + (o.total == null ? 'Check it before you pick seats. It may be over your limit.' : (d.count > 1 ? d.count + ' tickets at ' + cash(o.each) + ' each. ' : '') + 'Fees may be extra.') + '</p><div class="foot" style="margin-top:12px"><a class="btn" style="text-decoration:none" target="_blank" rel="noopener noreferrer" href="' + esc(safe(o.url)) + '" aria-label="Pick seats for ' + esc(o.name) + ', ' + esc(clock(o)) + '">Pick seats</a></div></div>'; }).join('') + '</div><div class="below"><p class="small">Event listings from Ticketmaster.</p>' + REAL('Ticketmaster') + '<p><button type="button" class="link" id="lim">Change my limit</button></p></div>'); $('lim').onclick = function () { limit(); }; [].forEach.call(W.querySelectorAll('.shot img'), function (im, i) { im.onerror = function () { var s = document.createElement('span'); s.textContent = im.getAttribute('data-n'); im.replaceWith(s); }; }); T.ask(['events'], ask);
    }).catch(function () { if (me === turn) { LOST(shows)(); T.say(['lost']); } });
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

  /* Talking about the picks. It can change the list, but only a tap can say yes. */
  var one = function () { return S.picks.length === 1; }, price = function () { var k = T.about(sum()); return k ? [k] : []; };
  function tell() { if (!T.on) return; var k = S.picks[0].options.length; T.warm(price()); T.ask((one() ? [k > 2 ? 'three' : k > 1 ? 'two' : 'one'] : ['plan']).concat(price(), one() ? 'want' : 'wantall'), chat); }
  function chat(t) {
    var a = T.read(t, !one()); if (a) return act(a, t); var me = turn; T.note('Thinking.');
    post({ text: t, on: { asked: S.text, max: S.max, many: !one(), shown: (one() ? S.picks[0].options : S.picks.map(function (q) { return q.options[q.at] || { product: 'nothing found' }; })).map(function (o, i) { return (one() ? '' : S.picks[i].name + (S.picks[i].on ? ': ' : ' (removed): ')) + o.product + (o.store ? ', ' + o.store + ', ' + cash(o.total) : ''); }) } }).then(function (d) { if (me === turn) act(d.kind === 'turn' ? d : { do: 'unsure' }, t); }).catch(function () { if (me === turn) T.ask(['lost'], chat); });
  }
  function act(a, said) {
    var p = S.picks[0], q = one() ? null : S.picks[a.item - 1], redo = function (l) { shelf(true); var c = W.querySelectorAll('.card')[one() ? p.at : a.item - 1]; if (c) c.scrollIntoView({ block: 'center', behavior: 'smooth' }); T.ask(l, chat); }, go = function (i) { if (!p.options[i]) return T.ask(['only', 'want'], chat); p.at = i; redo([['first', 'second', 'third'][i]].concat(price(), 'want')); };
    if (a.do === 'yes') { var w = one() && a.item > 0 ? a.item - 1 : -1, l = ['tap']; if (w >= 0 && !p.options[w]) return T.ask(['only', 'want'], chat); if (w >= 0 && w !== p.at) { p.at = w; l = [['first', 'second', 'third'][w], 'tap']; } if (sum() > S.max) return T.ask(['over'], chat); if (l.length > 1) redo(l); else T.ask(l, chat); $('yes').classList.add('now'); return; }
    if (a.do === 'pick' && one()) return go(a.item - 1); if (a.do === 'next' && one()) return p.options.length > 1 ? go((p.at + 1) % p.options.length) : T.ask(['only', 'want'], chat);
    if (a.do === 'cheaper' && one()) { var o = p.options.reduce(function (m, x) { return x.total < m.total ? x : m; }), i = p.options.indexOf(o); if (o.total < p.options[p.at].total) return go(i); if (o.total < 300) return T.ask(['nocheap'], chat); S.max = Math.floor(o.total * .9); S.said = false; return look('cheap'); }
    if (q && a.do === 'swap') { if (q.options.length < 2) return T.ask(['only', 'else'], chat); q.on = true; q.at = (q.at + 1) % q.options.length; return redo(['swap'].concat(price(), sum() > S.max ? 'over' : 'else')); }
    if (q && a.do === 'remove') { q.on = false; return chosen().length ? redo(['out'].concat(price(), 'else')) : redo(['out', 'next']); } if (q && a.do === 'add' && q.options.length) { q.on = true; return redo(['back'].concat(price(), 'else')); }
    if (a.do === 'limit' && a.max) { S.max = a.max; S.said = false; return look('again'); }
    if (a.do === 'search' && a.request) { var keep = S.max; return ask(a.request + (V.split(a.request).max ? '' : ', $' + keep / 100 + ' max'), said); }
    if (a.do === 'why') return T.ask(['why', 'want'], chat); if (a.do === 'answer' && a.reply) { T.ask(['answer'], chat); T.note(a.reply); return; } if (a.do === 'stop') { T.say(['bye']); return; }
    T.ask(['huh'], chat);
  }

  /* 3. You said yes. 4. It checks out. */
  function pay() {
    var got = chosen(), t = sum(), i = 0; if (!got.length || t > S.max) return; var me = ++turn; T.say([]);
    draw('<h1>You said yes. Checking out.</h1><p class="lead" id="now" role="status"></p>' + WAVE); (function next() { if (me !== turn) return; if (i === got.length) return done(got, t); $('now').textContent = 'Practicing the checkout at ' + got[i++].o.store + '.'; setTimeout(next, got.length > 1 ? 700 : 1300); })();
  }
  function done(got, t) {
    draw('<div class="paid"><div><h1 class="yes">You<br> said<br> yes.</h1><p class="lead">That\'s an agentic payment. You set the limit, your agent did the shopping, and nothing moved until you tapped.</p><div class="btns"><button type="button" id="again">Ask for something else</button><a class="btn line" style="text-decoration:none" id="join2" href="#early">Get early access</a><a class="link" style="display:inline-flex;align-items:center" href="https://ht7pay.vercel.app/shop">Have an invite? Sign in</a></div></div><div class="paper"><h2>' + esc(S.title) + '</h2><ul>' + got.map(function (x) { return '<li><span>' + (x.qty > 1 ? x.qty + ' &times; ' : '') + esc(x.o.product) + '<small>' + esc(x.o.store) + '</small></span><span>' + cash(x.o.total) + '</span></li>'; }).join('') + '</ul><p class="all"><span>Total</span><span>' + cash(t) + '</span></p><p style="font-weight:600;font-size:20px">' + (S.max > t ? cash(S.max - t) + ' under your limit.' : 'Right at your limit.') + '</p><p class="small">Practice receipt. Nothing was really bought.</p></div></div>'); $('again').onclick = fresh; $('join2').onclick = join; T.ask(['paid', 'practice', 'next'], ask);
  }
  $('ask').onsubmit = function (e) { e.preventDefault(); T.end(); ask($('say').value); }; if (V.can) { $('talk').hidden = false; $('talk').onclick = function () { $('heard').textContent = ''; T.start(ask); }; }
  document.addEventListener('keydown', function (e) { if (T.on && e.target.tagName === 'INPUT') T.end(); });
  [].forEach.call(document.querySelectorAll('.try button'), function (b) { b.onclick = function () { $('say').value = b.textContent; ask(b.textContent); }; });
  $('more').onclick = function () { if (S) fresh(); };
  /* From anywhere, straight to the email box. */
  function join(e) { e.preventDefault(); if (S) fresh(); $('early').scrollIntoView(); var m = $('join').email; if (!$('join').hidden) m.focus({ preventScroll: true }); }
  $('soon').onclick = join;
  $('home').onclick = function (e) { e.preventDefault(); fresh(); };
})();
