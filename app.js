{
const $ = (i) => document.getElementById(i), H = window.HT7, SAY = window.SAY;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const usd = (c) => (c < 0 ? '-$' : '$') + (Math.abs(c) / 100).toLocaleString('en-US', { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 });
const date = (n) => n === 0 ? 'Today' : H.addDays(new Date(), n).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches, low = (s) => /^[A-Z][a-z]/.test(s) && !/^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d/.test(s) ? s[0].toLowerCase() + s.slice(1) : s;
const PLACES = [[/tire|brake|battery|oil/i, 'Look at warehouse clubs and local tire shops.'], [/drive|laptop|phone|tablet|\btv\b|monitor|camera|headphone|ps5|console|macbook|ipad|computer/i, 'Look at the maker\'s refurbished store and open-box deals.'], [/shoe|shirt|coat|jacket|dress|pants|clothes/i, 'Look at outlets and end-of-season racks.'], [/couch|sofa|bed|mattress|desk|chair|table/i, 'Look at floor models and local resale.'], [/flight|hotel/i, 'Compare first, then book on the airline or hotel\'s own site.'], [/grocer|food/i, 'Store brands and discount grocers go furthest.']];
const where = (n) => (PLACES.find((p) => p[0].test(n)) || [0, ''])[1];
let R, price = {}, budget = 0, items = [], timer = 0, run = 0;

const show = (title, lead, rows, notes) => {
  $('plan').hidden = false; $('pay').hidden = true; run++; clearTimeout(timer); $('title').textContent = title; $('lead').textContent = lead; $('lead').hidden = !lead; $('notes').textContent = notes || ''; $('notes').hidden = !notes;
  $('list').innerHTML = rows.map((r) => `<li class="${r.hot ? 'hot' : r.in ? 'in' : ''}"><b>${esc(r.name)}</b><span class="amt">${r.in ? '+' : ''}${r.amt ? usd(r.amt) : ''}</span>${r.why ? `<span class="why">${esc(r.why)}</span>` : ''}</li>`).join('');
  items = rows.filter((r) => r.pay); $('ok').hidden = !items.length;
};
const question = (text, value, done) => { $('ask').innerHTML = `<form class="row" style="display:flex;margin:0"><label for="q" style="font-size:21px;font-weight:600;flex-basis:100%">${esc(text)}</label><input id="q" inputmode="decimal" autocomplete="off" value="${value ? value / 100 : ''}" placeholder="$"><button style="width:auto">${value ? 'Update' : 'Next'}</button></form>`; $('ask').firstChild.onsubmit = (e) => { e.preventDefault(); const v = Math.round(parseFloat($('q').value.replace(/[^\d.]/g, '')) * 100); if (v > 0 && v < 1e10) done(v); else $('q').focus(); }; };

function build() {
  $('ask').innerHTML = '';
  if (R.kind === 'job') {
    const total = budget || R.total, rows = SAY.split(total, R.items);
    show(`Here's your ${R.name} plan${R.where ? ' for ' + R.where : ''}.`, R.guessed && !budget ? `You didn't give a budget, so I started with ${usd(total)}. Change it and the plan changes.` : `This splits ${usd(total)} in the order to pay it.`, rows.map((r, i) => ({ ...r, name: r.keep ? r.name : i + 1 + '. ' + r.name, plain: r.name, pay: !r.keep, cap: true })), 'These amounts are a starting split, not real prices. Get quotes before you commit.');
    question('Your budget', total, (v) => { budget = v; build(); }); return;
  }
  const s = { ...R, bills: [...R.bills], buys: [...R.buys] };
  for (const a of R.asks) { const v = price[a.name]; if (!v) continue; const n = a.qty > 1 ? a.qty + ' ' + low(a.name) : a.name; if (a.bill) s.bills.push({ name: a.name, amt: v, day: a.by ? H.parseISO(a.by).getDate() : new Date().getDate(), flex: false }); else s.buys.push({ name: n, amt: v * a.qty, need: a.need, by: a.by }); }
  const miss = R.asks.find((a) => !price[a.name]);
  if (miss) { show('One quick question.', '', []); question(miss.bill ? `How much is ${low(miss.name)}?` : `What's the most you'd pay for ${miss.qty > 1 ? 'each of the ' + miss.qty + ' ' : ''}${low(miss.name)}?`, 0, (v) => { price[miss.name] = v; build(); $('title').scrollIntoView(); }); return; }
  if (!s.bills.length && !s.buys.length && !s.weekly) {
    show(s.have || s.pays.length ? 'Got the money part. What do you need to pay or buy?' : 'I can\'t plan that one yet.', s.have || s.pays.length ? 'Add a bill or something you want, like "rent $1,400 on the 1st."' : 'Tell me what you want to pay for, buy or put on. Like "plan a party with $500," "buy running shoes under $90," or your bills and payday.', []); return;
  }
  const money = s.have !== null || s.pays.length > 0, notes = [...R.notes]; if (R.other.length) notes.push('I only handle the money part, so I skipped "' + R.other.join('", "').slice(0, 90) + '".');
  if (!money) {
    const big = H.plan({ ...s, have: 1e12, cushion: 0 }), rows = big.moves.filter((m) => m.kind !== 'weekly' && m.day <= 31).map((m) => ({ name: m.name, amt: -m.amt, day: m.day, pay: true, why: (m.kind === 'buy' ? 'Buy it ' + low(date(m.day)) + '. ' + where(m.name) : 'Pay it ' + low(date(m.day)) + '.').trim() })), t = rows.reduce((a, r) => a + r.amt, 0);
    show(rows.length === 1 ? `${rows[0].name}: up to ${usd(t)}.` : `${rows.length} payments, ${usd(t)} in all.`, 'Want to know if you can cover it? Add what\'s in the bank and when you get paid.', rows, notes.join(' ')); return;
  }
  const P = H.plan({ ...s, have: s.have || 0, cushion: 0 }); if (s.have === null) notes.push('You didn\'t say what\'s in the bank, so I started from $0.');
  let a, b = '';
  if (P.gap) { a = `You'd be ${usd(P.gap.worst)} short by ${low(date(P.gap.worstDay))}.`; b = `Money runs out ${P.gap.day ? 'on ' + date(P.gap.day) : 'today'}. Call the companies due before then and ask for a later date or a payment plan. You can also call 211 about local help with rent, power and food.`; }
  else if (P.shop.some((x) => x.how === 'no' || x.held)) { a = 'Your bills are covered. Some things have to wait.'; b = `The lowest you get is ${usd(P.lowAfter.amt)}, ${low(date(P.lowAfter.day))}.`; }
  else { a = 'You can cover it.'; b = `Pay it in this order. The lowest you get is ${usd(P.lowAfter.amt)}, ${P.lowAfter.day ? 'on ' : ''}${low(date(P.lowAfter.day))}.`; }
  const later = P.shop.filter((x) => x.day === null || x.held), rows = [...P.fixes.map((f) => ({ hot: true, name: `First, ask to move your ${low(f.name)} date`, amt: 0, why: `Ask for ${date(f.to)} instead of ${date(f.from)}. That's what makes this work.` })),
    ...P.moves.filter((m) => m.day <= 31 && m.kind !== 'weekly').map((m) => ({ name: m.kind === 'pay' ? 'Payday' : m.name, amt: Math.abs(m.amt), in: m.kind === 'pay', pay: m.kind !== 'pay', day: m.day, why: m.kind === 'pay' ? date(m.day) : (m.kind === 'buy' ? (m.day === 0 ? 'Safe to buy today. ' : 'Wait until ' + date(m.day) + '. That\'s when it\'s safe. ') + where(m.name) : 'Pay it ' + low(date(m.day)) + '.').trim() })),
    ...later.map((x) => ({ name: x.name, amt: x.amt, why: x.held ? `Not yet. ${date(x.day)} is the first day you can afford it.` : 'Not yet. It doesn\'t fit in the next 30 days.' }))];
  let bal = s.have || 0; for (const x of rows) { if (x.in) bal += x.amt; else if (x.pay) { if (bal >= x.amt) bal -= x.amt; else { x.pay = false; x.why = `Your agent won't pay this. There isn't enough money on ${date(x.day)}.`; } } }
  if (s.weekly) notes.unshift(`I set aside ${usd(s.weekly)} a week for everyday spending.`); show(a, b, rows, notes.join(' '));
}
$('type').onsubmit = (e) => { e.preventDefault(); const t = $('say').value.trim(); if (!t) { $('say').focus(); return; } $('say').blur(); price = {}; budget = 0; R = SAY.say(t, new Date()); build(); $('plan').scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' }); $('title').focus({ preventScroll: true }); };
for (const b of $('ex').querySelectorAll('button')) b.onclick = () => { $('say').value = b.textContent; $('type').requestSubmit(); };

/* The rail: every payment goes through the same five stops. */
const stop = (k, bad) => { const all = [...$('rail').querySelectorAll('span')]; all.forEach((x, i) => { x.className = i < k || (i === k && !bad) ? 'on' : i === k ? 'bad' : ''; }); $('chip').style.left = 10 + k * 20 + '%'; $('line').style.width = k * 20 + '%'; };
const tell = (h, p, no) => { $('now').innerHTML = `<big class="${no ? 'no' : ''}">${esc(h)}</big><p>${esc(p)}</p>`; };
const SCAM = { name: '"Final notice" text', amt: 24900 };
$('ok').onclick = () => {
  const me = ++run, list = items.map((r) => ({ name: r.plain || r.name, amt: r.amt })), Q = [], n = list.length; $('pay').hidden = false; $('end').innerHTML = ''; $('skip').hidden = false; $('rail').hidden = false; $('now').hidden = false;
  const add = (ms, fn) => Q.push([ms, fn]);
  list.forEach((r, i) => {
    if (i === 0) {
      add(2600, () => { stop(0); tell(r.name + ', up to ' + usd(r.amt), 'You approved this. Your agent can\'t go over it.'); });
      add(2600, () => { stop(1); tell('Checking it first', 'Right name? Right amount? Not paid already? All good.'); });
      add(2600, () => { stop(2); tell('One-time card', 'It gets a card number that works once. It never sees your real one.'); });
      add(2200, () => { stop(3); tell(usd(r.amt) + ' paid', 'Play money, so nothing really moved.'); });
      add(2200, () => { stop(4); tell('Receipt saved', 'Now you can prove what was paid, and why.'); });
    } else { const ms = Math.min(420, 9000 / (n * 5)); for (let k = 0; k < 5; k++) add(ms, () => { stop(k); if (!k) tell(r.name, usd(r.amt)); }); }
    if (i === 0) { add(2000, () => { stop(0); tell('Now somebody tries to trick it', 'A text says "Final notice. Pay $249 in gift cards today."'); }); add(3000, () => { stop(1, true); tell('Blocked', 'You never approved it, so it stops here. No card, no payment.', true); }); }
  });
  const finish = () => {
    clearTimeout(timer); $('skip').hidden = true; $('rail').hidden = true; $('now').hidden = true; const t = list.reduce((a, r) => a + r.amt, 0);
    $('end').innerHTML = `<div class="stack"><div class="paper" id="paper" tabindex="-1"><h3>Receipt</h3><ul>${list.map((r) => `<li><span>${esc(r.name)}</span><span>${usd(r.amt)}</span></li>`).join('')}<li class="x"><span>${esc(SCAM.name)}</span><span>Blocked</span></li></ul><p class="tot"><span>Paid</span><span>${usd(t)}</span></p><p class="small">Play money. Nothing was really paid.</p></div><p class="lead">That's agentic payments. You approve it, the agent pays it, and anything you didn't approve gets blocked.</p><div><button type="button" id="again" class="wide">Try another one</button></div></div>`;
    $('again').onclick = () => { $('say').value = ''; $('plan').hidden = $('pay').hidden = true; scrollTo(0, 0); $('say').focus(); }; $('paper').scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' });
  };
  const next = () => { if (me !== run) return; const q = Q.shift(); if (!q) return finish(); $('rail').style.setProperty('--s', Math.min(500, q[0] * .8) + 'ms'); q[1](); timer = setTimeout(next, q[0]); };
  $('skip').onclick = () => { run++; finish(); }; $('pay').scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' }); next();
};
}
