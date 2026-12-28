{
const $ = (i) => document.getElementById(i), H = window.HT7, SAY = window.SAY, VOX = window.HT7VOICE;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const usd = (c) => (c < 0 ? '-$' : '$') + (Math.abs(c) / 100).toLocaleString('en-US', { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 });
const date = (n) => n === 0 ? 'Today' : H.addDays(new Date(), n).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches, low = (s) => /^[A-Z][a-z]/.test(s) && !/^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d/.test(s) ? s[0].toLowerCase() + s.slice(1) : s;
const PLACES = [[/\b(case|cover|charger|cable|screen protector)s?\b/i, 'Check that it fits your exact model.'], [/tire|brake|battery|oil/i, 'Look at warehouse clubs and local tire shops.'], [/drive|laptop|phone|tablet|\btv\b|monitor|camera|headphone|ps5|console|macbook|ipad|computer/i, 'Look at the maker\'s refurbished store and open-box deals.'], [/shoe|shirt|coat|jacket|dress|pants|clothes/i, 'Look at outlets and end-of-season racks.'], [/couch|sofa|bed|mattress|desk|chair|table/i, 'Look at floor models and local resale.'], [/flight|hotel/i, 'Compare first, then book on the airline or hotel\'s own site.'], [/grocer|food/i, 'Store brands and discount grocers go furthest.']];
const where = (n) => (PLACES.find((p) => p[0].test(n)) || [0, ''])[1];
const API = 'https://ht7pay.vercel.app/api/plan'; let live = false;
let R, looked = false, said = '', price = {}, budget = 0, items = [], timer = 0, run = 0;

const show = (title, lead, rows, notes) => {
  if (looked) { lead = ('I can\'t look up real stores here, so let\'s practice with a made-up one. ' + (lead || '')).trim(); notes = (notes || '').replace(/I can't look up real stores[^.]*\.\s*/i, ''); }
  $('plan').hidden = false; $('pay').hidden = true; run++; clearTimeout(timer); $('title').textContent = title; $('lead').textContent = lead; $('lead').hidden = !lead; $('notes').textContent = notes || ''; $('notes').hidden = !notes;
  $('list').innerHTML = rows.map((r) => `<li class="${r.hot ? 'hot' : r.in ? 'in' : ''}"><b>${esc(r.name)}</b><span class="amt">${r.in ? '+' : ''}${r.amt ? usd(r.amt) : ''}</span>${r.why ? `<span class="why">${esc(r.why)}</span>` : ''}</li>`).join('');
  items = rows.filter((r) => r.pay); $('ok').hidden = !items.length;
};
const question = (text, value, done) => { $('ask').innerHTML = `<form class="row" style="display:flex;margin:0"><label for="q" style="font-size:21px;font-weight:600;flex-basis:100%">${esc(text)}</label><input id="q" inputmode="decimal" autocomplete="off" value="${value ? value / 100 : ''}" placeholder="$"><button style="width:auto">${value ? 'Update' : 'Next'}</button></form>`; $('ask').firstChild.onsubmit = (e) => { e.preventDefault(); const v = Math.round(parseFloat($('q').value.replace(/[^\d.]/g, '')) * 100); if (v > 0 && v < 1e10) done(v); else $('q').focus(); }; if (!value) aloud(text); };
/* Asks for an amount out loud. If no number comes back, it asks once more, then waits. */
const aloud = (text, again) => VOX.ask(text, $('ask').firstChild, (t) => { const n = VOX.money(t); if (!n) { $('ask').querySelectorAll('.talk,[role=status]').forEach((x) => x.remove()); if (!again) aloud('I didn\'t catch a number. ' + text, true); return; } $('q').value = n; $('ask').firstChild.requestSubmit(); });

/* Builds the plan, then reads it out if they're talking. A question is read by whoever asks it. */
function build() { draw(); if (!$('q') || R.kind === 'job') VOX.say([$('title').textContent, $('lead').hidden ? '' : $('lead').textContent, $('ok').hidden ? '' : 'Tap Send my agent to see it work.'].join(' ')); }
function draw() {
  $('ask').innerHTML = '';
  if (R.kind === 'decline') { show('I can\'t plan that one.', R.say, []); return; }
  if (R.kind === 'question') { show('One quick question.', '', []); $('ask').innerHTML = `<form><label for="q" style="font-size:21px;font-weight:600">${esc(R.say)}</label><input id="q" style="width:100%" autocomplete="off" maxlength="300"><button>Next</button></form>`; $('ask').firstChild.onsubmit = (e) => { e.preventDefault(); const v = $('q').value.trim(); if (v) make(said + '\n' + R.say + ' ' + v); else $('q').focus(); }; VOX.ask(R.say, $('ask').firstChild, (t) => { $('q').value = t; $('ask').firstChild.requestSubmit(); }); return; }
  if (R.kind === 'bills') {
    show((R.hello ? R.hello + ' ' : '') + 'Which bills do you have?', 'I can\'t see your real bills, so tap the ones you have. I\'ll line them up, and nothing gets paid until you say yes.', []);
    const on = new Set(R.picked), base = { ...R, kind: 'money', once: true }; $('ask').innerHTML = `<div class="tap" role="group" aria-label="Your bills">${SAY.BILLS.map((n) => `<button type="button" aria-pressed="${on.has(n)}">${esc(n)}</button>`).join('')}</div><button type="button" class="wide" id="these"></button><button type="button" class="quiet" id="sample">Just show me with example bills</button>`;
    const n = () => { $('these').disabled = !on.size; $('these').textContent = on.size ? `Next: ${on.size} bill${on.size > 1 ? 's' : ''}` : 'Tap your bills first'; }; n();
    for (const b of $('ask').querySelectorAll('.tap button')) b.onclick = () => { const v = b.textContent; on.has(v) ? on.delete(v) : on.add(v); b.setAttribute('aria-pressed', on.has(v)); n(); };
    const go = (r) => { R = r; build(); $('plan').scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' }); };
    $('these').onclick = () => go({ ...base, asks: SAY.BILLS.filter((x) => on.has(x)).map((name, i, a) => ({ name, qty: 1, bill: true, need: true, by: '', step: a.length > 1 ? `${i + 1} of ${a.length}` : '' })), notes: [...R.notes, 'You didn\'t give due dates, so I lined them up for today.'] });
    $('sample').onclick = () => go({ ...base, have: null, pays: [], bills: [['Rent', 140000, 1], ['Phone bill', 8500, 12], ['Power bill', 12000, 15], ['Internet bill', 6000, 20]].map(([name, amt, day]) => ({ name, amt, day, flex: false, once: true })), notes: ['These are example bills, not yours.'] }); return;
  }
  if (R.kind === 'job') {
    const total = budget || R.total, rows = SAY.split(total, R.items);
    show(`Here's your ${R.name} plan${R.where ? ' for ' + R.where : ''}.`, R.guessed && !budget ? `You didn't give a budget, so I started with ${usd(total)}. Change it and the plan changes.` : `This splits ${usd(total)} in the order to pay it.`, rows.map((r, i) => ({ ...r, name: r.keep ? r.name : i + 1 + '. ' + r.name, plain: r.name, pay: !r.keep, t: 'quote' })), [...(R.notes || []), 'These amounts are a starting split, not real prices. Get quotes before you commit.'].join(' '));
    question('Your budget', total, (v) => { budget = v; build(); }); return;
  }
  const s = { ...R, bills: [...R.bills], buys: [...R.buys] };
  for (const a of R.asks) { const v = price[a.name]; if (!v) continue; const n = a.qty > 1 ? a.qty + ' ' + low(a.name) : a.name; if (a.bill) s.bills.push({ name: a.name, amt: v, day: a.by ? H.parseISO(a.by).getDate() : new Date().getDate(), flex: false, once: !!R.once }); else s.buys.push({ name: n, amt: v * a.qty, need: a.need, by: a.by }); }
  const miss = R.asks.find((a) => !price[a.name]);
  if (miss) { show(miss.step ? `Bill ${miss.step}.` : 'One quick question.', '', []); question(miss.bill ? `How much is your ${low(miss.name)}?` : `What's the most you'd pay for ${miss.qty > 1 ? 'each of the ' + miss.qty + ' ' : ''}${low(miss.name)}?`, 0, (v) => { price[miss.name] = v; build(); $('title').scrollIntoView(); if ($('q')) $('q').focus({ preventScroll: true }); }); return; }
  if (!s.bills.length && !s.buys.length && !s.weekly) {
    show(s.have || s.pays.length ? 'Got the money part. What do you need to pay or buy?' : 'I can\'t plan that one yet.', s.have || s.pays.length ? 'Add a bill or something you want, like "rent $1,400 on the 1st."' : 'Tell me what you want to pay for, buy or put on. Like "plan a party with $500," "buy running shoes under $90," or your bills and payday.', []); return;
  }
  const money = s.have !== null || s.pays.length > 0, notes = [...R.notes]; if (R.other.length) notes.push('I only handle the money part, so I skipped "' + R.other.join('", "').slice(0, 90) + '".');
  if (!money) {
    const big = H.plan({ ...s, have: 1e12, cushion: 0 }), rows = big.moves.filter((m) => m.kind !== 'weekly' && m.day <= 31).map((m) => ({ name: m.name, amt: -m.amt, day: m.day, pay: true, t: m.kind === 'buy' ? 'buy' : 'bill', why: (m.kind === 'buy' ? 'Buy it ' + low(date(m.day)) + '. ' + where(m.name) : 'Pay it ' + low(date(m.day)) + '.').trim() })), t = rows.reduce((a, r) => a + r.amt, 0);
    show(rows.length === 1 ? `${rows[0].name}: up to ${usd(t)}.` : `${rows.length} payments, ${usd(t)} in all.`, 'Want to know if you can cover it? Add what\'s in the bank and when you get paid.', rows, notes.join(' ')); return;
  }
  const P = H.plan({ ...s, have: s.have || 0, cushion: 0 }); if (s.have === null) notes.push('You didn\'t say what\'s in the bank, so I started from $0.');
  let a, b = '';
  if (P.gap) { a = `You'd be ${usd(P.gap.worst)} short by ${low(date(P.gap.worstDay))}.`; b = `Money runs out ${P.gap.day ? 'on ' + date(P.gap.day) : 'today'}. Call the companies due before then and ask for a later date or a payment plan. You can also call 211 about local help with rent, power and food.`; }
  else if (P.shop.some((x) => x.how === 'no' || x.held)) { a = 'Your bills are covered. Some things have to wait.'; b = `The lowest you get is ${usd(P.lowAfter.amt)}, ${low(date(P.lowAfter.day))}.`; }
  else { a = 'You can cover it.'; b = `Pay it in this order. The lowest you get is ${usd(P.lowAfter.amt)}, ${P.lowAfter.day ? 'on ' : ''}${low(date(P.lowAfter.day))}.`; }
  const later = P.shop.filter((x) => x.day === null || x.held), rows = [...P.fixes.map((f) => ({ hot: true, name: `First, ask to move your ${low(f.name)} date`, amt: 0, why: `Ask for ${date(f.to)} instead of ${date(f.from)}. That's what makes this work.` })),
    ...P.moves.filter((m) => m.day <= 31 && m.kind !== 'weekly').map((m) => ({ name: m.kind === 'pay' ? 'Payday' : m.name, amt: Math.abs(m.amt), in: m.kind === 'pay', pay: m.kind !== 'pay', t: m.kind === 'buy' ? 'buy' : 'bill', day: m.day, why: m.kind === 'pay' ? date(m.day) : (m.kind === 'buy' ? (m.day === 0 ? 'Safe to buy today. ' : 'Wait until ' + date(m.day) + '. That\'s when it\'s safe. ') + where(m.name) : 'Pay it ' + low(date(m.day)) + '.').trim() })),
    ...later.map((x) => ({ name: x.name, amt: x.amt, why: x.held ? `Not yet. ${date(x.day)} is the first day you can afford it.` : 'Not yet. It doesn\'t fit in the next 30 days.' }))];
  let bal = s.have || 0; for (const x of rows) { if (x.in) bal += x.amt; else if (x.pay) { if (bal >= x.amt) bal -= x.amt; else { x.pay = false; x.why = `Your agent won't pay this. There isn't enough money ${x.day ? 'on ' + date(x.day) : 'today'}.`; } } }
  if (s.weekly) notes.unshift(`I set aside ${usd(s.weekly)} a week for everyday spending.`); show(a, b, rows, notes.join(' '));
}
$('type').onsubmit = (e) => { e.preventDefault(); const t = $('say').value.trim(); if (!t) { $('say').focus(); return; } $('say').blur(); make(t); };
VOX.talk($('talk'), $('heard'), (t) => { $('say').value = t; $('type').requestSubmit(); });
$('say').addEventListener('keydown', () => { VOX.on = false; VOX.hush(); });
async function make(typed) {
  const p = SAY.practice(typed), t = p.text; looked = p.looked;
  const b = $('go'), q = $('ask').querySelector('button'); let r = null; said = t; price = {}; budget = 0;
  const own = SAY.say(t, new Date()), easy = own.kind === 'bills';   // no need to ask the AI for this one
  if (live && !easy) { b.disabled = true; b.textContent = 'Making your plan...'; if (q) { q.disabled = true; q.textContent = 'Making your plan...'; }
    try { const x = await fetch(API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: t, today: H.iso(new Date()) }), signal: AbortSignal.timeout(25000) }); if (x.ok) r = await x.json(); } catch {}
    b.disabled = false; b.textContent = 'Make my plan'; }
  R = r && r.kind ? r : own; build(); $('plan').scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' }); $('title').focus({ preventScroll: true });
}
/* Live AI for everyone. If it's off, busy or out of budget, the simple rules in say.js take over and nothing leaves this device. */
fetch(API).then((r) => r.json()).then((j) => { if (!j.ready) return; live = true; $('how').textContent = 'Your agent runs on Claude AI and can make mistakes. Not financial advice. Leave out account numbers.'; }).catch(() => {});
for (const b of $('ex').querySelectorAll('button')) b.onclick = () => { $('say').value = b.dataset.say; $('type').requestSubmit(); };

/* The rail: you ask, it looks, you say yes, it pays, you get a receipt. Nothing is paid without a tap. */
const stops = [...$('rail').querySelectorAll('button')];
const WHY = ['You set the limit. The agent can\'t raise it, no matter what a website tells it.', 'It compares prices and checks who gets the money. It can\'t spend anything yet.', 'This is the lock. Real agents often ask for your face or fingerprint here. No yes, no payment.', 'It pays with a stand-in for your card, made for this one purchase. Your real number stays hidden.', 'It shows what you asked for, what you paid and that you said yes. That\'s your proof if something goes wrong.'];
const facts = (a) => a.forEach((v, i) => { stops[i].lastChild.textContent = v; });
const fact = (i, v) => { stops[i].lastChild.textContent = v; };
const cap = (v, bill) => usd(v) + (bill || v >= 1e5 ? '' : ' max');   // big numbers need the room
const lock = (open) => { $('lock').className = open ? 'open' : ''; };
const stop = (k, bad) => { stops.forEach((x, i) => { x.className = i < k || (i === k && !bad) ? 'on' : i === k ? 'bad' : ''; }); $('chip').className = 'chip'; $('chip').textContent = ''; $('chip').style.left = 10 + k * 20 + '%'; $('line').style.width = k * 20 + '%'; };
/* The scam gets as far as the lock and no further: nobody asked for it and nobody said yes. */
const fake = (at) => { stops.forEach((x) => { x.className = ''; }); facts(['No', '', 'No', '', '']); lock(false); $('chip').className = 'chip fake'; $('chip').textContent = '$249'; $('chip').style.left = at + '%'; $('line').style.width = '0'; };
stops.forEach((b, i) => { b.onclick = () => { const same = b.getAttribute('aria-pressed') === 'true'; stops.forEach((x) => x.setAttribute('aria-pressed', 'false')); b.setAttribute('aria-pressed', String(!same)); $('why').textContent = same ? 'Tap a step to see why it\'s there.' : WHY[i]; }; });
const tell = (h, p, no) => { $('now').innerHTML = `<big class="${no ? 'no' : ''}">${esc(h)}</big><p>${esc(p)}</p>`; };
/* Practice prices. A bill costs what the person said. Everything else lands at or under the limit, never over. */
const found = (r, i) => r.t === 'bill' || r.amt < 500 ? r.amt : Math.min(r.amt, Math.round(r.amt * [.93, .97, .9, 1, .95][i % 5] / 100) * 100);
$('ok').onclick = () => {
  const me = ++run, list = items.map((r, i) => ({ name: r.plain || r.name, max: r.amt, amt: found(r, i), t: r.t })), one = list[0], rest = list.slice(1), Q = [], paid = [], no = []; let scam = false, cur = null;
  $('pay').hidden = false; $('busy').textContent = 'Your agent\'s on it.'; $('end').innerHTML = ''; $('now').hidden = false; facts(['', '', '', '', '']); lock(false); $('skip').hidden = true; $('halt').hidden = $('ctl').hidden = false;
  const add = (ms, fn) => Q.push({ ms, fn }), sum = (a) => a.reduce((t, r) => t + r.amt, 0);
  const next = () => { if (me !== run) return; clearTimeout(timer); const q = cur = Q.shift(); if (!q) return finish(); if (q.ask) { $('skip').hidden = true; q.ask(); return; } $('skip').hidden = false; $('rail').style.setProperty('--s', Math.min(500, q.ms * .8) + 'ms'); q.fn(); timer = setTimeout(next, q.ms); };
  const decide = (h, p, yes, nope, onYes, onNo, rows) => { stop(2); fact(2, 'Waiting'); lock(false); tell(h, p); if (rows) $('now').insertAdjacentHTML('beforeend', `<ul class="sub">${rows.map((r) => `<li><span>${esc(r.name)}</span><span>${usd(r.amt)}</span></li>`).join('')}</ul>`); const d = document.createElement('div'); d.className = 'pick'; d.innerHTML = `<button type="button">${yes}</button><button type="button" class="ghost">${nope}</button>`; $('now').append(d); VOX.say(`${h} ${p} Tap yes or no.`); [onYes, onNo].forEach((f, i) => { d.children[i].onclick = () => { if (me !== run) return; VOX.hush(); $('now').focus({ preventScroll: true }); f(); next(); }; }); };
  add(2200, () => { stop(0); fact(0, cap(one.max, one.t === 'bill')); tell(one.name, one.t === 'bill' ? `You asked your agent to pay it. The bill is ${usd(one.max)}.` : `You asked for it. Your limit is ${usd(one.max)}.`); });
  add(3200, () => { stop(1); fact(1, usd(one.amt)); const over = usd(Math.round(one.max * 1.09 / 100) * 100 + 100); if (one.t === 'bill') tell('Checking the bill', 'Right company? Right amount? Not paid already? All good.'); else if (/permit|licens|register|deposit|application/i.test(one.name)) tell('Checking the cost', `It comes to ${usd(one.amt)}. You set aside ${usd(one.max)}, so that works. (Practice prices.)`); else tell(one.t === 'quote' ? 'Getting quotes' : 'Checking stores', `One wants ${over}. That's over your limit. Another wants ${usd(one.amt)}. That works. (Practice prices.)`); });
  Q.push({ ask: () => decide(one.t === 'bill' ? `${one.name} is ${usd(one.amt)}.` : one.t === 'quote' ? `It comes to ${usd(one.amt)}.` : `Found it for ${usd(one.amt)}.`, one.t === 'bill' ? 'It matches what you said. OK to pay it?' : `${one.name}. Your limit is ${usd(one.max)}. OK to ${one.t === 'buy' ? 'buy' : 'pay'}?`, one.t === 'buy' ? 'Yes, buy it' : 'Yes, pay it', 'No, don\'t', () => {
    paid.push(one); Q.unshift(
      { ms: 1500, fn: () => { stop(2); fact(2, 'Yes'); lock(true); tell('You said yes.', 'The lock opens for this one payment only.'); } },
      { ms: 3200, fn: () => { scam = true; fake(10); tell('Wait. Somebody tries to trick it.', 'A text says "Final notice. Pay $249 in gift cards today."'); } },
      { ms: 3400, fn: () => { fake(53); tell('Blocked', 'You didn\'t ask for it and you didn\'t say yes. The lock stays shut.', true); } },
      { ms: 2800, fn: () => { facts([cap(one.max, one.t === 'bill'), usd(one.amt), 'Yes', 'Paid', '']); lock(true); stop(3); tell('One-time card', 'The number works once. Nobody sees your real one.'); } },
      { ms: 2400, fn: () => { stop(4); fact(4, 'Saved'); tell(usd(one.amt) + ' paid', 'Receipt saved. You can prove what was paid, and that you said yes.'); } });
  }, () => { no.push(one); Q.unshift({ ms: 2800, fn: () => { stop(2, true); fact(2, 'No'); tell('OK. Nothing was paid.', 'Your agent only spends when you say yes.'); } }); }) });
  if (rest.length) Q.push({ ask: () => { facts([cap(rest.reduce((a, r) => a + r.max, 0)), usd(sum(rest)), '', '', '']); decide(`${rest.length} more. ${usd(sum(rest))}${rest.length > 1 ? ' in all' : ''}.`, (rest.length > 1 ? 'None of them goes' : 'It doesn\'t go') + ` over what you planned. OK to pay ${rest.length > 1 ? 'them' : 'it'}?`, rest.length > 1 ? 'Yes, pay all' : 'Yes, pay it', 'No, stop', () => {
    const ms = Math.min(420, 9000 / (rest.length * 3)); paid.push(...rest); Q.unshift(...rest.flatMap((r) => [2, 3, 4].map((k) => ({ ms, fn: () => { stop(k); if (k === 2) { facts([cap(r.max, r.t === 'bill'), usd(r.amt), 'Yes', '', '']); lock(true); tell(r.name, usd(r.amt)); } else fact(k, k === 3 ? 'Paid' : 'Saved'); } }))));
  }, () => { no.push(...rest); }, rest); } });
  function finish() {
    $('busy').textContent = paid.length ? 'Done.' : 'Nothing paid.'; VOX.say(paid.length ? `Done. ${usd(sum(paid))} paid. It's practice, so no real money moved.` : 'OK. Nothing was paid.'); $('skip').hidden = $('halt').hidden = $('ctl').hidden = $('now').hidden = true; const t = sum(paid), max = paid.reduce((a, r) => a + r.max, 0); if (paid.length) { stop(4); lock(true); facts([cap(max, paid.every((r) => r.t === 'bill')), usd(t), 'Yes', 'Paid', 'Saved']); } else { stop(2, true); lock(false); fact(2, 'No'); } const under = paid.reduce((a, r) => a + r.max - r.amt, 0), li = (r, v, c) => `<li${c ? ' class="x"' : ''}><span>${esc(r.name)}</span><span>${v}</span></li>`;
    $('end').innerHTML = `<div class="stack"><div class="paper" id="paper" tabindex="-1"><h3>Receipt</h3><ul>${paid.map((r) => li(r, usd(r.amt))).join('')}${no.map((r) => li(r, 'You said no')).join('')}${paid.some((r) => r.t !== 'bill') ? li({ name: 'From' }, 'Made-up store') : ''}${scam ? '<li class="x"><span>Scam text asking for $249<small>You didn\'t ask for it.</small></span><span>Blocked</span></li>' : ''}</ul><p class="tot"><span>Paid</span><span>${usd(t)}</span></p>${under ? `<p>${usd(under)} under your limit.</p>` : ''}<p class="small">Practice only. Nothing was really paid.</p></div><p class="lead">${paid.length ? 'That\'s agentic payments. You set the limit, the agent does the work, and nothing gets paid until you say yes.' : 'You said no, so nothing got paid. That\'s how it should work.'}</p><div><button type="button" id="again" class="wide">Try another one</button></div></div>`;
    $('again').onclick = () => { $('say').value = ''; $('plan').hidden = $('pay').hidden = true; scrollTo(0, 0); $('say').focus(); }; $('paper').scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' });
  }
  /* Skipping only skips the animation. It always stops at the next yes or no. */
  $('skip').onclick = () => { clearTimeout(timer); while (Q.length && !Q[0].ask) Q.shift().fn(); next(); };
  /* The off switch. Only the person can turn it back on, and it picks up at the same step. */
  $('halt').onclick = () => {
    if (me !== run) return; clearTimeout(timer); const busy = $('busy').textContent; $('busy').textContent = 'Your agent is off.'; $('skip').hidden = $('halt').hidden = true; lock(false);
    tell('Stopped.', 'Nothing can be paid until you turn it back on. Your agent can\'t do that.');
    const d = document.createElement('div'); d.className = 'pick'; d.innerHTML = '<button type="button">Turn it back on</button>'; $('now').append(d);
    d.firstChild.onclick = () => { if (me !== run) return; $('busy').textContent = busy; $('halt').hidden = false; $('now').focus({ preventScroll: true }); Q.unshift(cur); next(); }; d.firstChild.focus({ preventScroll: true });
  };
  $('pay').scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' }); next();
};
}
