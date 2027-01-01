/* Bills, in the same conversation as shopping. It lines them up around payday, says what's safe to spend, and makes calendar reminders.
   The math is engine.js: plain rules, in the browser. The AI only reads what they said. If it's off, say.js reads it instead. Nothing is saved and nothing is really paid. */
(function (root) {
  var node = typeof module === 'object' && module.exports, H = node ? require('./engine.js') : root.HT7, SAY = node ? require('./say.js') : root.SAY;
  var usd = function (c) { return (c < 0 ? '-$' : '$') + (Math.abs(c) / 100).toLocaleString('en-US', { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 }); };
  var low = function (s) { return /^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s; };
  /* Turns what was read into what to show. asked holds the questions already used, so none comes up twice. */
  function look(r, asked, now) {
    now = now || new Date(); var day = function (n) { return n === 0 ? 'Today' : H.addDays(now, n).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }); }, on = function (n) { return n === 0 ? 'today' : 'on ' + day(n); };
    if (r.kind === 'job') { var got = SAY.split(r.total, r.items); return { state: 'job', head: 'Here\'s your ' + r.name + ' plan.', sub: (r.guessed ? 'You didn\'t give a budget, so I started with ' : 'This splits ') + usd(r.total) + (r.guessed ? '.' : ' in the order to pay it.'), rows: got.map(function (x, i) { return { when: String(i + 1), name: x.name, amt: x.amt, why: x.why }; }), notes: (r.notes || []).concat('These are starting amounts, not real prices. Get quotes first.') }; }
    if (r.kind === 'question' || r.kind === 'decline') return { state: r.kind, say: r.say };
    var bills = r.bills || [], buys = r.buys || [], pays = r.pays || [];
    if (!bills.length && !buys.length && !asked.due) return { state: 'ask', what: 'due' }; if (!bills.length && !buys.length) return { state: 'none' };
    if (r.have == null && !asked.bank) return { state: 'ask', what: 'bank' }; if (!pays.length && !asked.payday) return { state: 'ask', what: 'payday' }; if (!r.weekly && !asked.weekly) return { state: 'ask', what: 'weekly' };
    var P = H.plan({ have: r.have || 0, cushion: 0, pays: pays, bills: bills, weekly: r.weekly || 0, buys: buys }, now), notes = (r.notes || []).slice(), end = 31;
    var rows = P.fixes.map(function (f) { return { hot: true, when: 'First', name: 'Ask to move your ' + low(f.name) + ' date', amt: 0, why: 'Ask for ' + day(f.to) + ' instead of ' + day(f.from) + '. That\'s what makes this work.' }; });
    var paid = false, bal = r.have || 0; P.moves.forEach(function (m) { bal += m.amt; if (m.day > end || m.kind === 'weekly') return; var short = m.amt < 0 && bal < 0; rows.push({ day: m.day, due: m.due, kind: m.kind, when: day(m.day), name: m.kind === 'pay' ? 'Payday' : m.name, amt: Math.abs(m.amt), plus: m.kind === 'pay', short: short, why: short ? 'There isn\'t enough for this yet.' : m.kind === 'buy' ? (m.day ? 'Wait until then. That\'s when it\'s safe.' : 'Safe to buy today.') : m.kind === 'pay' && !paid ? 'Is this your next payday? If not, tell me the date.' : '' }); if (m.kind === 'pay') paid = true; });
    P.shop.filter(function (x) { return x.day == null || x.held; }).forEach(function (x) { rows.push({ when: 'Later', name: x.name, amt: x.amt, kind: 'wait', why: x.held ? day(x.day) + ' is the first day you can afford it.' : 'It doesn\'t fit in the next 30 days.' }); });
    if (r.have == null) notes.push('I started from $0, because you didn\'t say what\'s in the bank.'); if (!pays.length) notes.push('I didn\'t count any pay coming in.'); if (r.weekly) notes.push('I set aside ' + usd(r.weekly) + ' a week for everyday spending.');
    var out = { rows: rows, notes: notes, plan: P, safe: 0 };
    if (P.gap) { out.state = 'short'; out.head = 'You\'d be ' + usd(P.gap.worst) + ' short ' + on(P.gap.worstDay) + '.'; out.sub = 'Money runs out ' + on(P.gap.day) + '. Before then, call who you owe and ask for a later date or a payment plan. You can also call 211 for local help with rent, power and food.'; return out; }
    out.safe = Math.max(0, P.lowAfter.amt); out.sure = !!r.weekly; out.state = P.shop.some(function (x) { return x.how === 'no' || x.held; }) ? 'wait' : 'cover'; out.head = out.state === 'wait' ? 'Your bills are covered. Some things have to wait.' : 'You can cover it.';
    out.sub = 'Pay them in this order. The least you\'ll have is ' + usd(P.lowAfter.amt) + ', ' + on(P.lowAfter.day) + '.' + (r.weekly ? '' : ' That doesn\'t count food or gas yet.'); return out;
  }
  /* One all-day event for each bill, with a reminder the morning before. */
  function calendar(rows, now) {
    now = now || new Date(); var d = function (x) { return H.iso(x).replace(/-/g, ''); }, t = function (s) { return String(s).replace(/[\\;,]/g, '\\$&').replace(/\s+/g, ' '); }, stamp = now.toISOString().replace(/[-:]|\.\d+/g, '');
    return Array.prototype.concat.apply(['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//HT7 Pay//Bills//EN'], rows.filter(function (r) { return r.kind === 'bill'; }).map(function (r, i) { return ['BEGIN:VEVENT', 'UID:' + stamp + '-' + i + '@ht7pay.com', 'DTSTAMP:' + stamp, 'DTSTART;VALUE=DATE:' + d(H.addDays(now, r.day)), 'DTEND;VALUE=DATE:' + d(H.addDays(now, r.day + 1)), 'SUMMARY:' + t('Pay ' + r.name + ', ' + usd(r.amt)), 'DESCRIPTION:From your HT7 Pay plan. HT7 Pay does not pay this for you.', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + t(r.name + ' is due tomorrow'), 'TRIGGER:-PT15H', 'END:VALARM', 'END:VEVENT']; })).concat('END:VCALENDAR').join('\r\n') + '\r\n';
  }
  var Q = { due: ['What are your bills?', 'Say each one, how much it is, and the day it\'s due.', 'Example: rent $1,400 on the 1st, phone $85 on the 12th'], bank: ['How much is in the bank right now?', 'A close guess is fine.', 'Example: $640'], payday: ['When do you get paid next, and how much?', '', 'Example: $1,850 on Friday, then every other week'], weekly: ['About how much a week goes to food and gas?', 'This comes out first, so what\'s left is really yours to spend.', 'Example: $150'] };
  /* k is what the page shares: draw, T (the talk), V (reading speech), esc, wave, ask (go back to shopping), stuck, api, alive. */
  function start(text, show, k) {
    var asked = {}, have = null, week = 0, story = text, shown = show, esc = k.esc, $ = function (i) { return document.getElementById(i); };
    var add = function (a, b) { return a.replace(/[.\s]+$/, '') + '. ' + b; };
    function read() {
      var live = k.alive(shown); k.T.say(['bills']); k.draw('<h1>Lining up your bills.</h1><p class="lead" role="status">Putting them in order around your payday.</p>' + k.wave);
      var own = function () { return SAY.say(story, new Date()); };
      fetch(k.api, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: story, today: H.iso(new Date()) }) }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).catch(own).then(function (r) { if (!live()) return; if (!r || !r.kind) r = own(); if (have != null && r.have == null) r.have = have; if (week && !r.weekly && r.kind === 'money') r.weekly = week; screen(look(r, asked)); });
    }
    function question(o) {
      var q = Q[o.what] || [o.say, '', '']; asked[o.what || 'x'] = true;
      var next = function (v) { if (o.what === 'bank') { var n = k.V.money(v); if (n) have = Math.round(n * 100); story = add(story, 'I have ' + (n ? '$' + n : v) + ' in the bank'); } else if (o.what === 'weekly') { var w = k.V.money(v); if (w) week = Math.round(w * 100); story = add(story, 'I spend ' + (w ? '$' + w : v) + ' a week on groceries and gas'); } else story = add(story, (o.what === 'payday' ? 'I get paid ' : o.what === 'due' ? 'My bills are: ' : '') + v); read(); };
      k.draw('<h1>' + esc(q[0]) + '</h1>' + (q[1] ? '<p class="lead">' + esc(q[1]) + '</p>' : '') + '<form class="amt wide" id="f"><input name="v" autocomplete="off" maxlength="600" aria-label="' + esc(q[0]) + '" placeholder="' + esc(q[2]) + '"><button>Next</button></form>' + (o.what === 'bank' || o.what === 'payday' || o.what === 'weekly' ? '<button type="button" class="link" id="skip">Skip this</button>' : ''));
      $('f').onsubmit = function (e) { e.preventDefault(); var v = this.v.value.trim(); if (v) next(v); else this.v.focus(); }; if ($('skip')) $('skip').onclick = read; if (!k.T.on) $('f').v.focus({ preventScroll: true });
      k.T.ask([o.what || 'tell'], function (v) { if (/^\W*(skip|pass|not sure|i don'?t know|i'm not sure)\b/i.test(v) && o.what !== 'due') return read(); next(v); });
    }
    function screen(o) {
      if (o.state === 'ask') return question(o); if (o.state === 'question') return question({ say: o.say });
      if (o.state === 'decline' || o.state === 'none') { k.stuck('I can\'t plan that one yet.', o.say || 'Tell me a bill, how much it is, and when it\'s due.'); k.T.ask(['tell'], function (v) { story = add(story, v); read(); }); return; }
      var bills = o.rows.filter(function (r) { return r.kind === 'bill'; }), first = bills.filter(function (r) { return !r.short; })[0];
      k.draw('<h1>' + esc(o.head) + '</h1><p class="lead">' + esc(o.sub) + '</p>' + (o.safe >= 500 ? '<div class="safe"><div><p class="small">' + (o.sure ? 'Safe to spend' : 'Left after bills, before food and gas') + '</p><p class="big">' + usd(o.safe) + '</p></div><button type="button" id="spend">Shop with it</button></div>' : '') +
        '<ol class="due">' + o.rows.map(function (r) { return '<li class="' + (r.hot ? 'hot' : r.short ? 'short' : r.plus ? 'in' : '') + '"><span class="when">' + esc(r.when) + '</span><span class="what"><b>' + esc(r.name) + '</b>' + (r.why ? '<span class="small">' + esc(r.why) + '</span>' : '') + '</span><span class="amount">' + (r.amt ? (r.plus ? '+' : '') + usd(r.amt) : '') + '</span></li>'; }).join('') + '</ol>' +
        '<div class="btns">' + (bills.length ? '<button type="button" id="cal">Add them to my calendar</button>' : '') + (first ? '<button type="button" class="line" id="try">Practice paying ' + esc(low(first.name)) + '</button>' : '') + '</div><p class="small" id="saved" role="status"></p>' +
        '<form class="amt wide" id="f"><input name="v" autocomplete="off" maxlength="600" aria-label="Add or change something" placeholder="Add or change something"><button class="line">Update</button></form>' +
        '<p class="small">' + esc(o.notes.concat('I can\'t see your bank or pay real bills. Check the dates and amounts. Not financial advice.').join(' ')) + '</p>');
      var change = function (v) { var w = /\b(food|gas|groceries|week)\b/i.test(v) ? k.V.money(v) : 0; if (w) week = Math.round(w * 100); story = add(story, v); read(); }; $('f').onsubmit = function (e) { e.preventDefault(); var v = this.v.value.trim(); if (v) change(v); else this.v.focus(); };
      if ($('spend')) $('spend').onclick = function () { k.spend(o.safe, o.sure); }; if ($('cal')) $('cal').onclick = function () { save(o.rows); }; if ($('try')) $('try').onclick = function () { practice(first, o); };
      k.T.ask([{ cover: 'cover', wait: 'wait', short: 'short', job: 'jobplan' }[o.state], 'change'], function (v) {
        var d = k.T.read(v, true); if (d && d.do === 'stop') return k.T.say(['bye']); if (/\b(shop|spend it)\b/i.test(v) && o.safe >= 500) return k.spend(o.safe, o.sure); if (/\bcalendar|remind\b/i.test(v) && $('cal')) { $('cal').classList.add('now'); return k.T.ask(['tapcal'], change); } change(v); });
    }
    function save(rows) {
      var body = calendar(rows), file = null, say = function (t) { if ($('saved')) $('saved').textContent = t; }; try { file = new File([body], 'HT7 Pay bills.ics', { type: 'text/calendar' }); } catch (e) {}
      var down = function () { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([body], { type: 'text/calendar' })); a.download = 'HT7 Pay bills.ics'; document.body.appendChild(a); a.click(); a.remove(); say('Open the file to add your bills. Each one reminds you the morning before.'); };
      if (file && navigator.maxTouchPoints > 1 && navigator.canShare && navigator.canShare({ files: [file] })) navigator.share({ files: [file] }).then(function () { say('Each bill reminds you the morning before.'); }, function (e) { if (e.name !== 'AbortError') down(); }); else down();
    }
    /* The practice part: the agent gets it ready, and stops at the yes. */
    function practice(b, o) {
      k.T.say([]); k.draw('<h1>Pay ' + esc(low(b.name)) + ', ' + usd(b.amt) + '?</h1><p class="lead">' + (b.day ? 'It\'s set for ' + esc(b.when) + '. ' : 'It\'s set for today. ') + 'Your agent has it ready. Nothing moves until you tap yes.</p><div class="btns"><button type="button" class="go" id="yes">Yes, pay it</button><button type="button" class="line" id="no">Not now</button></div><p class="small">Practice only. No real money moves, and your real bill still needs to be paid.</p>');
      $('no').onclick = function () { screen(o); }; $('yes').onclick = function () { var live = k.alive(shown); k.draw('<h1>You said yes. Paying it.</h1><p class="lead" role="status">Practicing the payment for ' + esc(low(b.name)) + '.</p>' + k.wave); setTimeout(function () { if (!live()) return;
        if (window.lightCity) window.lightCity(); k.draw('<h1 class="yes">You said yes.</h1><p class="lead">That\'s an agentic payment. Your agent knew what was due and when, and nothing moved until you tapped.</p><dl class="away"><div><dt>Bill</dt><dd>' + esc(b.name) + '</dd></div><div><dt>Amount</dt><dd>' + usd(b.amt) + '</dd></div><div><dt>Date</dt><dd>' + esc(b.when) + '</dd></div></dl><div class="btns"><button type="button" id="backto">Back to my plan</button></div><p class="small"><a href="https://anisbuilds.com/city/#lit-pay" target="_blank" rel="noopener">Your window is lit in the AnisBuilds city. See it</a></p><p class="small">Practice receipt. Nothing was really paid.</p>'); $('backto').onclick = function () { screen(o); }; k.T.ask(['paid', 'practice', 'change'], function (v) { story = add(story, v); read(); }); }, 1600); };
    }
    read();
  }
  var api = { look: look, calendar: calendar, start: start }; if (node) module.exports = api; else root.HT7BILLS = api;
})(typeof window === 'object' ? window : this);
