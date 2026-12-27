/* HT7 Pay money engine. Plain rules, no AI, nothing leaves the browser.
   All money is in cents. Days are counted from today (0). */
(function (root) {
  const SPAN = 45;                       // how far ahead we look
  const BUY_BY = 30;                     // the plan only buys inside 30 days
  const day0 = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const diff = (a, b) => Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5);
  const lastOf = (y, m) => new Date(y, m + 1, 0).getDate();
  const parseISO = (s) => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ''); return m ? new Date(+m[1], m[2] - 1, +m[3]) : null; };
  const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

  function monthlyDays(today, dom) {     // every date a monthly thing lands on
    const out = [];
    for (let k = 0; k < 3; k++) {
      const y = today.getFullYear(), m = today.getMonth() + k, f = new Date(y, m, 1);
      const n = diff(today, new Date(f.getFullYear(), f.getMonth(), Math.min(dom, lastOf(f.getFullYear(), f.getMonth()))));
      if (n >= 0 && n <= SPAN) out.push(n);
    }
    return out;
  }
  function payDays(today, p) {
    const start = parseISO(p.next); if (!start || !p.amt) return [];
    let n = diff(today, start); const out = [];
    if (p.every === 'once') return n >= 0 && n <= SPAN ? [n] : [];
    if (p.every === 'monthly') return monthlyDays(today, start.getDate()).filter((x) => x >= n);
    if (p.every === 'twice') {           // the chosen date, then about half a month later
      const a = start.getDate(), b = a > 15 ? a - 15 : a + 15;
      return [...monthlyDays(today, a), ...monthlyDays(today, b)].filter((x) => x >= n).sort((x, y) => x - y);
    }
    const step = p.every === 'weekly' ? 7 : 14;
    while (n < 0) n += step;
    for (; n <= SPAN; n += step) out.push(n);
    return out;
  }
  const perMonth = (p) => p.every === 'weekly' ? p.amt * 52 / 12 : p.every === 'biweekly' ? p.amt * 26 / 12 : p.every === 'twice' ? p.amt * 2 : p.every === 'monthly' ? p.amt : 0;

  // Balance at the end of each day. Money in lands before money out on the same day.
  function run(start, moves) {
    const net = new Array(SPAN + 1).fill(0);
    for (const m of moves) if (m.day >= 0 && m.day <= SPAN) net[m.day] += m.amt;
    let b = start; return net.map((x) => (b += x));
  }
  const lowest = (bal) => { let i = 0; bal.forEach((b, k) => { if (b < bal[i]) i = k; }); return { amt: bal[i], day: i }; };

  function plan(s, now) {
    const today = day0(now || new Date()), have = s.have || 0, cushion = Math.max(0, s.cushion || 0);
    const pays = s.pays.flatMap((p) => payDays(today, p).map((day) => ({ kind: 'pay', name: p.name || 'Paycheck', day, amt: p.amt })));
    const bills = s.bills.filter((b) => b.amt > 0).flatMap((b) => monthlyDays(today, b.day || 1).slice(0, b.once ? 1 : 9).map((day) => ({ kind: 'bill', id: b.id, name: b.name || 'Bill', day, due: day, amt: -b.amt, flex: !!b.flex })));
    const daily = []; if (s.weekly > 0) for (let d = 0; d <= SPAN; d += 7) daily.push({ kind: 'weekly', name: 'Groceries, gas and everyday', day: d, amt: -s.weekly });
    const buys = s.buys.filter((b) => b.amt > 0).map((b) => { const d = parseISO(b.by), n = d ? Math.max(0, diff(today, d)) : null; return { ...b, by: n }; });

    // If you did nothing: bills on their dates, and everything on the list bought today.
    const asIs = run(have, [...pays, ...bills, ...daily, ...buys.map((b) => ({ day: 0, amt: -b.amt }))]);

    // Step 1: cover the bills. Only move the ones marked as movable, to the next payday.
    const fixes = []; const bal = () => run(have, [...pays, ...bills, ...daily]);
    for (let guard = 0; guard < 40; guard++) {
      const b = bal(), t = b.findIndex((x) => x < 0); if (t < 0) break;
      const before = lowest(b).amt; let best = null;
      for (const x of bills) {
        if (!x.flex || x.day !== x.due || x.day > t) continue;
        const p = pays.map((q) => q.day).filter((d) => d > x.due && d - x.due <= 16).sort((m, n) => m - n)[0];
        if (p === undefined || p <= t) continue;
        const old = x.day; x.day = p; const low = bal(), nt = low.findIndex((v) => v < 0), gain = lowest(low).amt - before; x.day = old;
        if ((nt < 0 || nt > t || gain > 0) && (!best || (nt < 0) > best.clear || ((nt < 0) === best.clear && -x.amt < -best.x.amt && nt < 0) || (nt >= 0 && !best.clear && gain > best.gain))) best = { x, p, gain, clear: nt < 0 };
      }
      if (!best) break; best.x.day = best.p; fixes.push({ name: best.x.name, amt: -best.x.amt, from: best.x.due, to: best.p });
    }
    const base = bal(), low = lowest(base), first = base.findIndex((x) => x < 0);
    const gap = first < 0 ? null : { day: first, amt: -base[first], worst: -low.amt, worstDay: low.day };

    // Step 2: fit the shopping in. Needs first, then wants, cheapest want first.
    const spent = []; const suffix = () => { const b = run(have, [...pays, ...bills, ...daily, ...spent]); const m = b.slice(); for (let i = m.length - 2; i >= 0; i--) m[i] = Math.min(m[i], m[i + 1]); return m; };
    const order = buys.slice().sort((a, b) => (b.need ? 1 : 0) - (a.need ? 1 : 0) || (a.need ? (a.by ?? 99) - (b.by ?? 99) : a.amt - b.amt));
    const shop = order.map((b) => {
      const m = suffix(), end = Math.min(BUY_BY, b.by ?? BUY_BY);
      const find = (floor, to) => { for (let d = 0; d <= to; d++) if (m[d] - b.amt >= floor) return d; return -1; };
      const safe = Math.max(0, m[end] - cushion);
      let day = find(cushion, end), how = 'ok';
      if (day < 0 && b.need) { day = find(0, end); how = 'tight'; }
      if (day < 0) { day = b.by === null || b.by === undefined ? -1 : find(cushion, BUY_BY); how = 'late'; }
      if (day < 0) return { ...b, day: null, how: 'no', safe };
      if (how === 'late' && !b.need) return { ...b, day, how, safe, held: true };
      spent.push({ kind: 'buy', id: b.id, name: b.name || 'Item', day, amt: -b.amt }); return { ...b, day, how, safe };
    });
    const moves = [...pays, ...bills, ...daily, ...spent].sort((a, b) => a.day - b.day || b.amt - a.amt);
    const after = run(have, moves);
    const income = Math.round(s.pays.reduce((a, p) => a + perMonth(p), 0)), billSum = s.bills.reduce((a, b) => a + (b.amt || 0), 0), week = Math.round((s.weekly || 0) * 52 / 12);
    return { today, moves, asIs, after, lowAsIs: lowest(asIs), lowAfter: lowest(after), firstShort: asIs.findIndex((x) => x < 0), gap, fixes, shop, cushion,
      month: { income, bills: billSum, weekly: week, left: income - billSum - week } };
  }

  /* Turns "Rent $1,400 on the 1st, phone 85 on the 12th" into rows. */
  const WEEK = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  function read(text, now) {
    const today = day0(now || new Date()), out = { pays: [], bills: [], buys: [], skipped: [] };
    const AMT = /\$\s*(\d+(?:\.\d{1,2})?)|(?<![\w.])(\d+(?:\.\d{1,2})?)(?!\s*(?:st|nd|rd|th|weeks?|days?|months?|x)\b)(?![\w])/i;
    const clean = String(text).replace(/[\u2018\u2019]/g, "'").replace(/(\d),(?=\d{3}\b)/g, '$1');
    const parts = []; for (const raw of clean.split(/\n|;|,|\.(?=\s|$)|\s+and\s+(?=[^,.;]*\d)/i)) { const c = raw.trim(); if (!c) continue; if (AMT.test(c) || !parts.length) parts.push(c); else parts[parts.length - 1] += ' ' + c; }
    for (const c of parts) {
      const m = AMT.exec(c); if (!m) { out.skipped.push(c); continue; }
      const amt = Math.round(parseFloat(m[1] || m[2]) * 100); if (!(amt > 0) || amt > 1e9) { out.skipped.push(c); continue; }
      let r = c.replace(m[0], ' ');
      const dom = /\b(\d{1,2})(?:st|nd|rd|th)\b/i.exec(r), dayN = dom && +dom[1] >= 1 && +dom[1] <= 31 ? +dom[1] : null;
      const wd = WEEK.findIndex((w) => new RegExp('\\b' + w + 's?\\b', 'i').test(r));
      const every = /\b(every (other|2|two) weeks?|every other|bi-?weekly)\b/i.test(r) ? 'biweekly' : /\b(twice a month|semi-?monthly)\b/i.test(r) ? 'twice' : /\b(weekly|every week|a week|per week)\b/i.test(r) || (wd >= 0 && /\bevery\b/i.test(r)) ? 'weekly' : /\b(monthly|every month|a month|per month)\b/i.test(r) ? 'monthly' : '';
      const nextDom = dayN ? monthlyDays(today, dayN)[0] : null, nextWd = wd >= 0 ? (wd - today.getDay() + 7) % 7 : null, when = nextDom ?? nextWd;
      if (/\b(i have|in the bank|in my (bank|account|checking)|checking has|balance)\b/i.test(r)) { out.have = amt; continue; }
      if (/\b(groceries|gas|food|everyday)\b/i.test(r) && every === 'weekly') { out.weekly = (out.weekly || 0) + amt; continue; }
      const need = /\bneed\b/i.test(r), buy = need || /\b(want|buy|get|gift)\b/i.test(r) && !/\bget paid\b/i.test(r), pay = /\b(paid|paycheck|payday|salary|income|i make)\b/i.test(r);
      let name = r.replace(/\b(every other|every (?:2|two) weeks|every week|every month|bi-?weekly|weekly|semi-?monthly|twice a month|monthly|(?:a|per) (?:week|month))\b/gi, ' ').replace(/\b\d{1,2}(?:st|nd|rd|th)\b/gi, ' ').replace(new RegExp('\\b(' + WEEK.join('|') + ')s?\\b', 'gi'), ' ')
        .replace(/\b(i|i'm|i'll|my|we|is|are|due|on|the|by|of|for about|about|around|costs?|every|each|need|want|to|buy|get|pay|under|up|a|an|some)\b/gi, ' ').replace(/[^\p{L}\p{N}' &/-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
      name = name.replace(/^./, (x) => x.toUpperCase());
      if (pay) out.pays.push({ name: 'Paycheck', amt, every: every || (dayN ? 'monthly' : 'biweekly'), next: iso(addDays(today, when ?? 0)), check: when === null || when === undefined });
      else if (buy) out.buys.push({ name: name || 'Item', amt, need, by: when === null || when === undefined ? '' : iso(addDays(today, when)) });
      else out.bills.push({ name: name || 'Bill', amt, day: dayN || (wd >= 0 ? addDays(today, nextWd).getDate() : 1), flex: false, check: !dayN && wd < 0 });
    }
    return out;
  }
  const api = { plan, read, iso, addDays, parseISO, SPAN, BUY_BY };
  if (typeof module !== 'undefined') module.exports = api; else root.HT7 = api;
})(this);
