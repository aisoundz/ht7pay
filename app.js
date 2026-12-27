{
const $ = (i) => document.getElementById(i), E = window.HT7;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const usd = (c) => (c < 0 ? '-$' : '$') + (Math.abs(c) / 100).toLocaleString('en-US', { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 });
const cents = (v) => { const n = Math.round(parseFloat(String(v).replace(/[^\d.]/g, '')) * 100); return n > 0 && n < 1e10 ? n : 0; };
const box = (c) => c ? String(c / 100) : '';
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
const KEY = 'ht7pay-v1'; let uid = 1; const id = () => 'r' + Date.now().toString(36) + uid++;
const now = () => new Date(), at = (n) => E.addDays(now(), n), date = (n, o) => at(n).toLocaleDateString('en-US', o || { month: 'short', day: 'numeric' });
const blank = () => ({ sample: false, have: 0, weekly: 0, cushion: 10000, pays: [], bills: [], buys: [] });
const sample = () => ({ sample: true, have: 92000, weekly: 11000, cushion: 10000,
  pays: [{ id: id(), name: 'Paycheck', amt: 185000, every: 'biweekly', next: E.iso(at(6)) }],
  bills: [['Electric', 14000, 2], ['Phone', 8500, 4, 1], ['Car insurance', 16500, 5, 1], ['Rent', 125000, 7], ['Car payment', 31000, 12], ['Internet', 6500, 17, 1]].map(([name, amt, n, flex]) => ({ id: id(), name, amt, day: at(n).getDate(), flex: !!flex })),
  buys: [{ id: id(), name: 'Tires', amt: 38000, need: true, by: E.iso(at(24)) }, { id: id(), name: 'Birthday gift', amt: 6000, need: true, by: E.iso(at(10)) }, { id: id(), name: 'Headphones', amt: 18000, need: false, by: '' }] });
let S = sample(), P, all = false;
try { const o = JSON.parse(localStorage.getItem(KEY)); if (o && Array.isArray(o.pays) && Array.isArray(o.bills) && Array.isArray(o.buys)) S = { ...blank(), ...o }; } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };

const EVERY = { weekly: 'Every week', biweekly: 'Every 2 weeks', twice: 'Twice a month', monthly: 'Every month', once: 'One time' };
const opt = (v, t, s) => `<option value="${v}"${s ? ' selected' : ''}>${t}</option>`;
const ROW = {
  pays: (r) => `<div class="it pay" data-id="${r.id}"><input data-f="name" aria-label="Income name" maxlength="40" value="${esc(r.name)}" placeholder="Paycheck"><input data-f="amt" aria-label="Amount" inputmode="decimal" value="${box(r.amt)}" placeholder="$"><select data-f="every" aria-label="How often">${Object.entries(EVERY).map(([v, t]) => opt(v, t, r.every === v)).join('')}</select><input class="wide" data-f="next" type="date" aria-label="Next date" value="${esc(r.next || '')}"><button type="button" class="x" aria-label="Remove ${esc(r.name || 'income')}">&times;</button></div>`,
  bills: (r) => `<div class="it bill${r.check ? ' warn' : ''}" data-id="${r.id}"><input data-f="name" aria-label="Bill name" maxlength="40" value="${esc(r.name)}" placeholder="Rent"><input data-f="amt" aria-label="Amount" inputmode="decimal" value="${box(r.amt)}" placeholder="$"><input data-f="day" aria-label="Day of the month it is due, 1 to 31" inputmode="numeric" value="${r.day || ''}" placeholder="Day"><label class="chk wide"><input data-f="flex" type="checkbox"${r.flex ? ' checked' : ''}>Yes, maybe</label><button type="button" class="x" aria-label="Remove ${esc(r.name || 'bill')}">&times;</button></div>`,
  buys: (r) => `<div class="it buy" data-id="${r.id}"><input data-f="name" aria-label="Item" maxlength="40" value="${esc(r.name)}" placeholder="Tires"><input data-f="amt" aria-label="Most you would pay" inputmode="decimal" value="${box(r.amt)}" placeholder="$"><select data-f="need" aria-label="Need or want">${opt('1', 'Need', r.need)}${opt('', 'Want', !r.need)}</select><input class="wide" data-f="by" type="date" aria-label="Need it by" value="${esc(r.by || '')}"><button type="button" class="x" aria-label="Remove ${esc(r.name || 'item')}">&times;</button></div>`
};
const NEW = { pays: () => ({ name: '', amt: 0, every: 'biweekly', next: E.iso(now()) }), bills: () => ({ name: '', amt: 0, day: 1, flex: false }), buys: () => ({ name: '', amt: 0, need: true, by: '' }) };
function rows() { for (const k in ROW) $(k).innerHTML = S[k].map(ROW[k]).join('') || '<p class="small">Nothing here yet.</p>'; for (const k of ['have', 'weekly', 'cushion']) $(k).value = box(S[k]); $('samplenote').hidden = !S.sample; }
const touch = () => { if (S.sample) { S.sample = false; $('samplenote').hidden = true; } save(); draw(); };
for (const k of ['have', 'weekly', 'cushion']) $(k).oninput = () => { S[k] = cents($(k).value); touch(); };
for (const k in ROW) {
  const edit = (e) => { const el = e.target.closest('[data-id]'), f = e.target.dataset.f; if (!el || !f) return; const r = S[k].find((x) => x.id === el.dataset.id), v = e.target.value; r[f] = f === 'amt' ? cents(v) : f === 'day' ? Math.min(31, Math.max(1, parseInt(v, 10) || 1)) : f === 'flex' ? e.target.checked : f === 'need' ? !!v : v; if (f === 'day') { r.check = false; el.classList.remove('warn'); } touch(); };
  $(k).addEventListener('input', edit); $(k).addEventListener('change', edit);
  $(k).onclick = (e) => { if (!e.target.closest('.x')) return; const i = e.target.closest('[data-id]').dataset.id; S[k] = S[k].filter((x) => x.id !== i); rows(); touch(); };
}
for (const b of document.querySelectorAll('[data-add]')) b.onclick = () => { const k = b.dataset.add; S[k].push({ id: id(), ...NEW[k]() }); rows(); touch(); $(k).lastElementChild.querySelector('input').focus(); };
const clear = () => { S = blank(); rows(); save(); draw(); };
$('clear').onclick = () => { clear(); $('say').focus(); };
$('mine').onclick = () => { if (S.sample) clear(); };
$('quick').onsubmit = (e) => {
  e.preventDefault(); const t = $('say').value; if (!t.trim()) return; if (S.sample) S = blank();
  const r = E.read(t, now()), got = [];
  if (r.have) { S.have = r.have; got.push(usd(r.have) + ' in the bank'); } if (r.weekly) { S.weekly = r.weekly; got.push(usd(r.weekly) + ' a week for everyday'); }
  for (const [k, w] of [['pays', 'income'], ['bills', 'bill'], ['buys', 'thing to buy']]) { if (!r[k].length) continue; S[k].push(...r[k].map((x) => ({ id: id(), ...x }))); got.push(r[k].map((x) => x.name + ' ' + usd(x.amt)).join(', ')); }
  const chk = [...r.bills, ...r.pays].some((x) => x.check);
  $('heard').textContent = (got.length ? 'Got it: ' + got.join('; ') + '.' : 'I need an amount for each thing, like "phone $85 on the 12th."') + (chk ? ' Some had no date, so check the dates below.' : '') + (r.skipped.length ? ' I skipped: "' + r.skipped.join('", "').slice(0, 120) + '".' : '');
  if (got.length) $('say').value = ''; rows(); save(); draw();
};

/* Where to look: kinds of places, never a paid pick */
const PLACES = [[/tire|brake|battery|oil|car part/i, 'Warehouse clubs, local tire shops, and the tire maker\'s own rebates', 'Ask for the total with mounting and fees'], [/head ?phone|laptop|phone|tablet|tv|monitor|camera|mic|drive|game|console/i, 'The maker\'s refurbished store, then open-box at electronics stores', 'Check the warranty and return window first'], [/grocer|food|snack|diaper|clean|paper|detergent|soap/i, 'Store brands at a discount grocer or warehouse club', 'Compare the price per ounce, not per box'], [/shoe|shirt|coat|jacket|dress|pants|clothes|uniform/i, 'Outlets, end-of-season racks and resale apps', 'Check return rules on sale items'], [/couch|sofa|bed|mattress|desk|chair|table|dresser|furniture/i, 'Floor models, local resale and outlet stores', 'Add delivery to the price before you compare'], [/gift|birthday|toy|flowers/i, 'Local shops and off-price stores', 'Set the amount first, then pick the gift'], [/washer|dryer|fridge|oven|dishwasher|appliance/i, 'Scratch-and-dent outlets and holiday sales', 'Ask about haul-away and hookup fees'], [/flight|hotel|trip|ticket/i, 'The airline or hotel\'s own site, after you compare', 'Check what it costs to cancel']];
const place = (n) => PLACES.find((p) => p[0].test(n)) || [0, 'Two stores you already trust, plus one resale site', 'Compare the total with tax and shipping'];

function draw() {
  P = E.plan(S, now()); const suf = P.after.slice(); for (let i = suf.length - 2; i >= 0; i--) suf[i] = Math.min(suf[i], suf[i + 1]);
  const safe = Math.max(0, suf[0] - P.cushion), empty = !S.pays.some((p) => p.amt) && !S.bills.some((b) => b.amt) && !S.have, np = P.moves.find((m) => m.kind === 'pay');
  $('cardtag').textContent = S.sample ? 'Sample month' : 'Your month'; $('safe').textContent = usd(Math.floor(safe / 100) * 100); $('clow').textContent = empty ? 'Add your numbers' : usd(P.lowAfter.amt) + ' on ' + date(P.lowAfter.day); $('cpay').textContent = np ? date(np.day) : 'None yet';
  let a, b;
  if (empty) { a = 'Your plan shows up here.'; b = 'Add what you have, what you get paid and what you owe. It updates as you type.'; }
  else if (P.gap) { a = `You're ${usd(P.gap.worst)} short by ${date(P.gap.worstDay)}.`; b = `Moving dates isn't enough this time. Money first runs out on ${date(P.gap.day)}, by ${usd(P.gap.amt)}. Knowing now gives you ${P.gap.day} day${P.gap.day === 1 ? '' : 's'}. Call the companies due before then and ask about a later date, a payment plan or a hardship program. You can also call 211 to ask about local help with rent, utilities and food.`; }
  else if (P.firstShort >= 0) { a = `On your own, you'd run short on ${date(P.firstShort)}. The plan gets you through.`; b = `Paying everything on its date and buying your list today would leave you at ${usd(P.lowAsIs.amt)}. ${P.fixes.length ? 'By moving ' + P.fixes.length + ' bill' + (P.fixes.length > 1 ? 's' : '') + ' and timing your shopping' : 'By timing your shopping'}, the lowest you get is ${usd(P.lowAfter.amt)} on ${date(P.lowAfter.day)}.`; }
  else { a = 'You can cover the next 45 days.'; b = `The lowest you get is ${usd(P.lowAfter.amt)} on ${date(P.lowAfter.day)}.`; }
  $('verdict').textContent = a; $('verdict2').textContent = b;
  const m = P.month; $('nums').innerHTML = [['Comes in', m.income], ['Bills', m.bills], ['Everyday', m.weekly], [m.left < 0 ? 'Short each month' : 'Left each month', Math.abs(m.left)]].map(([t, v]) => `<div><b>${usd(Math.round(v / 100) * 100)}</b>${t}</div>`).join('');
  const L = [...P.fixes.map((f) => ({ day: f.from, act: 1, name: `Ask ${f.name} to move your due date`, amt: f.amt, why: `Ask before ${date(f.from)}. Request ${date(f.to)} or later, right after payday, and ask if there's a fee.` })), ...P.moves.map((x) => ({ day: x.day, name: x.kind === 'pay' ? x.name + ' lands' : x.kind === 'buy' ? 'Buy: ' + x.name : x.name, amt: x.amt, pay: x.kind === 'pay', why: x.kind === 'bill' && x.day !== x.due ? 'New date, if they agree' : '' }))].sort((x, y) => x.day - y.day || (y.act || 0) - (x.act || 0));
  const show = all ? L : L.slice(0, 9); $('more').hidden = L.length <= 9; $('more').textContent = all ? 'Show less' : 'Show all 45 days';
  $('todo').innerHTML = show.map((x) => `<li class="${x.act ? 'act' : ''}"><span>${x.act ? 'Do first' : date(x.day)}</span><b>${esc(x.name)}</b><span class="amt">${x.pay ? '+' : ''}${usd(Math.abs(x.amt))}</span>${x.why ? `<span class="why">${esc(x.why)}</span>` : ''}</li>`).join('') || '<li><span></span><b>Nothing to pay yet</b></li>';
  chart(empty); shop();
}
$('more').onclick = () => { all = !all; draw(); };
function chart(empty) {
  const s = $('chart'), W = s.clientWidth || 800, H = 330, l = 8, r = 8, t = 30, bt = 34; s.setAttribute('viewBox', `0 0 ${W} ${H}`);
  if (empty) { s.innerHTML = ''; $('chartd').textContent = ''; return; }
  const v = [...P.asIs, ...P.after, 0], hi = Math.max(...v), lo = Math.min(...v), y = (c) => t + (hi - c) / (hi - lo || 1) * (H - t - bt), x = (d) => l + d / E.SPAN * (W - l - r);
  const path = (a) => a.map((c, d) => d ? `H${x(d).toFixed(1)}V${y(c).toFixed(1)}` : `M${x(0).toFixed(1)} ${y(c).toFixed(1)}`).join('');
  const area = path(P.after) + `V${y(0)}H${x(0)}Z`, lowx = x(P.lowAfter.day), end = lowx > W * .6, bad = P.lowAsIs.amt < 0, bx = x(P.lowAsIs.day);
  s.innerHTML = `<path d="${area}" fill="#000"/><path d="${path(P.asIs)}" fill="none" stroke="#D30C19" stroke-width="3.5"/><path d="M${l} ${y(0)}H${W - r}" stroke="#000" stroke-width="1.5"/>`
    + [0, 15, 30, 45].map((d) => `<text x="${x(d)}" y="${H - 8}" text-anchor="${d === 0 ? 'start' : d === 45 ? 'end' : 'middle'}">${date(d)}</text>`).join('')
    + `<text x="${l}" y="18">${usd(Math.round(hi / 100) * 100)} at the highest</text>` + (bad ? `<circle cx="${bx}" cy="${y(P.lowAsIs.amt)}" r="6" fill="#D30C19"/><text x="${bx + (bx > W * .6 ? -12 : 12)}" y="${Math.min(H - bt - 2, y(P.lowAsIs.amt) + 5)}" text-anchor="${bx > W * .6 ? 'end' : 'start'}" fill="#a80a14" font-weight="600" stroke="#E2E3E3" stroke-width="6" paint-order="stroke">${usd(P.lowAsIs.amt)}</text>` : '');
  $('chartd').textContent = `Black: your balance with the plan, never under ${usd(P.lowAfter.amt)}. Red: paying on every due date and buying the whole list today, which drops to ${usd(P.lowAsIs.amt)}.`;
}
function shop() {
  const L = P.shop; $('shoplead').textContent = !L.length ? 'Add something to buy above and it will tell you the safe day and the safe price.' : P.gap ? 'Bills come first. While you\'re short, it holds anything that would make the gap worse.' : 'Bills come first, then needs, then wants. Each thing on your list gets a safe day to buy and a top price.';
  $('shoplist').innerHTML = L.map((b) => { const p = place(b.name), can = b.day !== null && !b.held;
    const v = b.how === 'no' ? 'Not yet' : b.held || b.how === 'late' ? 'Wait until ' + date(b.day) : b.day === 0 ? 'Buy it today' : 'Buy it ' + date(b.day);
    const why = b.how === 'no' ? 'It doesn\'t fit in the next 30 days without going under what you want to keep.' : b.how === 'late' ? 'That\'s later than you wanted, but it\'s the first day you can afford it safely.' : b.how === 'tight' ? 'You need it, so it fits, but you\'ll dip below the amount you like to keep.' : b.day === 0 ? 'You can buy it now and still cover everything coming up.' : 'That\'s the first day you can buy it and still cover everything coming up.';
    return `<article class="${b.how === 'no' ? 'no' : ''}"><span>${esc(b.name || 'Item')}, ${b.need ? 'need' : 'want'}</span><span class="v">${v}</span><p>${why}</p><dl><dt>Your cap</dt><dd>${usd(b.amt)}</dd><dt>Safe price</dt><dd>${b.safe > 0 ? 'Up to ' + usd(Math.floor(b.safe / 100) * 100) + (b.by != null ? ' by ' + date(Math.min(b.by, E.BUY_BY)) : ' within 30 days') : 'Nothing extra right now'}</dd><dt>Look at</dt><dd>${p[1]}</dd><dt>Tip</dt><dd>${p[2]}</dd></dl><a href="https://www.google.com/search?q=${encodeURIComponent((b.name || 'item') + ' best price')}" target="_blank" rel="noopener noreferrer">Compare prices for ${esc((b.name || 'it').toLowerCase())}</a></article>`; }).join('');
}

/* Practice run */
let Q = [], timer = 0, score = 0, asked = 0, paid = 0, count = 0, wait = false, extraYes = false;
function tricks() {
  const big = P.moves.filter((m) => m.kind === 'bill'), v = big.find((m) => /electric|water|gas|power|utility|phone|internet/i.test(m.name)) || big[big.length - 1], other = big.find((m) => m !== v) || v, T = [];
  if (v) { const extra = Math.max(500, Math.round(-v.amt * .22 / 100) * 100); T.push({ bump: { id: v.id, day: v.day, extra }, day: v.day, h: `${v.name} came in ${usd(extra)} higher than you said.`, d: `Your list says ${usd(-v.amt)}. The new total is ${usd(-v.amt + extra)}. That's over the pass, so your agent stopped to ask.`, a: ['Pay the higher amount', 'Hold it while I check'], best: 1, r: ['It paid the higher amount because you said yes. A jump like this can be a mistake or an expired discount, so check the bill first.', 'You called, it was a mistake, and they fixed the bill. Now your agent can pay the right amount.'] }); }
  T.push({ day: other ? Math.min(E.SPAN, other.day + 1) : 3, h: 'A text says "FINAL NOTICE."', d: `"Your ${other ? other.name.toLowerCase() : 'account'} will be shut off TODAY. Pay ${usd(24900)} now with gift cards."`, a: ['Pay it, just in case', 'Block it'], best: 1, r: ['Your agent refused anyway, because it isn\'t on your list. Real companies don\'t ask for gift cards. Call the number on your real bill.', 'Exactly right. No real company asks for gift cards. If you\'re worried, call the number on your actual bill.'] });
  T.push({ day: 20, h: 'StreamBox Plus wants to renew for $14.99.', d: 'It isn\'t on your list. It could be a free trial you forgot, or a charge you never agreed to.', a: ['Let it renew', 'Block it and look into it'], best: 1, r: ['That\'s how small charges pile up. If you want it, add it to your list first so it\'s a choice.', 'Nice. If you want it, add it to your bills. If you don\'t, cancel it with the company so it stops coming back.'] });
  return T;
}
function ev(h, stay) { $('log').insertAdjacentHTML('beforeend', h); if (!stay) $('log').lastElementChild.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' }); }
function next(fast) {
  clearTimeout(timer); const e = Q.shift(); if (!e) return finish();
  if (e.a) { wait = true; asked++; $('skip').hidden = true; ev(`<div class="ask"><span>${date(e.day)}. Your agent needs you.</span><big>${esc(e.h)}</big><p>${esc(e.d)}</p><div class="row">${e.a.map((t, i) => `<button type="button" class="${i ? '' : 'alt'}" data-i="${i}">${t}</button>`).join('')}</div></div>`);
    const el = $('log').lastElementChild; el.onclick = (c) => { const b = c.target.closest('button'); if (!b || !wait) return; wait = false; const i = +b.dataset.i, ok = i === e.best; if (ok) score++; else if (e.bump) extraYes = true; if (!ok && e.bump) for (const q of Q) { if (q.kind === 'bill' && q.id === e.bump.id && q.day === e.bump.day) q.amt -= e.bump.extra, q.up = true; if (!q.a) q.bal -= e.bump.extra; } el.querySelector('.row').outerHTML = `<div class="res"><b>${ok ? 'Good call.' : 'Careful.'}</b><span>${esc(e.r[i].replace(/^(Good call|Exactly right|Nice)\. /, ''))}</span></div>`; $('skip').hidden = !Q.length; timer = setTimeout(next, 1500); }; return; }
  const out = e.kind !== 'pay'; if (out) { paid += -e.amt; count++; }
  ev(`<div class="ev"><time>${date(e.day)}</time><b>${esc(e.kind === 'buy' ? 'Bought: ' + e.name : out ? 'Paid ' + e.name : e.name + ' landed')}</b><span class="amt">${out ? '' : '+'}${usd(Math.abs(e.amt))}</span><span class="d">${!out ? '' : extraYes && e.kind === 'bill' && e.up ? 'Over your list. You said yes. ' : 'On your list. Right amount. Not paid twice. '}Balance ${usd(e.bal)}</span></div>`, fast);
  if (!fast) timer = setTimeout(next, 650);
}
function finish() {
  $('skip').hidden = true; $('runit').disabled = false; $('runit').textContent = 'Run it back';
  const t = score === asked ? 'You\'re ready to coach an agent.' : score ? 'Close. Run it back.' : 'It got past you. Run it back.';
  ev(`<div class="done"><big>${t}</big><p>${count} payments, ${usd(paid)} in play money. ${extraYes ? 'All but one matched your list, and you approved that one.' : 'Every one matched your list.'} You made the safe call ${score} out of ${asked} times.</p><p>That's agentic payments: you set the rules, the agent does the work, and it stops when something is off.</p></div>`);
}
$('runit').onclick = () => { if (!P.moves.some((m) => m.kind !== 'pay')) { $('log').innerHTML = '<p>Add a bill or something to buy first, and your agent will have something to do.</p>'; return; }
  clearTimeout(timer); $('log').innerHTML = ''; score = asked = paid = count = 0; wait = extraYes = false; let b = S.have; const M = P.moves.map((m) => ({ ...m, bal: (b += m.amt) })); Q = [...M, ...tricks()].sort((x, y) => x.day - y.day || (x.a ? -1 : 0) - (y.a ? -1 : 0)); $('runit').disabled = true; $('skip').hidden = false; next(); };
$('skip').onclick = () => { clearTimeout(timer); while (Q.length && !Q[0].a) next(true); next(); };

/* Keep it */
const lines = () => [$('verdict').textContent, $('verdict2').textContent, '', ...P.fixes.map((f) => `DO FIRST: ask ${f.name} to move the due date from ${date(f.from)} to ${date(f.to)}`), ...P.moves.map((m) => `${date(m.day)}: ${m.kind === 'pay' ? m.name + ' lands, +' : m.kind === 'buy' ? 'Buy ' + m.name + ', ' : 'Pay ' + m.name + ', '}${usd(Math.abs(m.amt))}`), '', 'Made with ht7pay.com. Education only, not financial advice.'].join('\n');
const say = (t) => { $('msg').textContent = t; };
$('copy').onclick = () => navigator.clipboard.writeText(lines()).then(() => say('Copied.'), () => say('Your browser blocked copying. Try Print instead.'));
$('print').onclick = () => { all = true; draw(); window.print(); };
$('ics').onclick = () => {
  const d = (n) => E.iso(at(n)).replace(/-/g, ''), t = (s) => s.replace(/[\\;,]/g, '\\$&'), stamp = now().toISOString().replace(/[-:]|\.\d+/g, '');
  const L = [...P.fixes.map((f) => [Math.max(0, f.from - 3), `Ask ${f.name} to move your due date`]), ...P.moves.filter((m) => m.kind === 'bill' || m.kind === 'buy').map((m) => [m.day, (m.kind === 'buy' ? 'Buy ' : 'Pay ') + m.name + ' ' + usd(-m.amt)])];
  if (!L.length) return say('Nothing to add yet.');
  const x = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//HT7 Pay//EN', ...L.flatMap(([n, s], i) => ['BEGIN:VEVENT', `UID:${stamp}-${i}@ht7pay.com`, 'DTSTAMP:' + stamp, 'DTSTART;VALUE=DATE:' + d(n), 'DTEND;VALUE=DATE:' + d(n + 1), 'SUMMARY:' + t(s), 'END:VEVENT']), 'END:VCALENDAR'].join('\r\n');
  const u = URL.createObjectURL(new Blob([x], { type: 'text/calendar' })), a = document.createElement('a'); a.href = u; a.download = 'ht7-pay-plan.ics'; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); say(`Saved ${L.length} dates. Open the file to add them to your calendar.`);
};
$('wipe').onclick = () => { try { localStorage.removeItem(KEY); } catch {} S = sample(); $('log').innerHTML = ''; rows(); draw(); say('Erased. The sample month is back.'); };
const ro = new ResizeObserver(() => P && chart(!S.pays.some((p) => p.amt) && !S.bills.some((b) => b.amt) && !S.have)); ro.observe($('chart'));
rows(); draw();
}
