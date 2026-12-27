/* Turns what a person types into something the agent can plan. Plain rules, no AI, nothing leaves the browser. */
(function (root) {
const H = typeof require === 'function' ? require('./engine.js') : root.HT7;
const WEEK = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'], MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const NUMS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, dozen: 12 };
const BUY = /\b(buy|get|grab|order|book|find|pick up|purchase|need|want|shop for|replace)\b(?! paid)/i, VERB = /^(?:(?:i|we|please|also|then|and|can you|could you|to|go ahead and|just)\s+)*(?:i'd like to\s+)?(buy|get|grab|order|book|find|pick up|purchase|need|want|shop for|pay|replace)\b/i;
const INCOME = /\b(get paid|gets paid|got paid|paid|paychecks?|payday|salary|income|i make|we make|i earn|bring home|my job pays|tips)\b/i;
const HAVE = /\b(in (?:the|my) (?:bank|checking|account|savings)|in (?:checking|savings)|bank(?: account| balance)?|checking|balance)\b|^(?:right now )?(?:i|we)(?:'ve| have| got|'ve got| have about| only have| currently have)+ (?:about |around |only |like )?\$?\d/i;
const BILLS = /\b(bills?|rent|mortgage|electric(?:ity)?|power|water|phone|internet|wi-?fi|cable|insurance|loan|car payment|car note|car|credit card|netflix|hulu|spotify|gym|childcare|daycare|tuition|student loans?|utilities|subscription|child support|storage)\b/i;
const FLEX = /\b(phone|electric|power|water|internet|wi-?fi|cable|insurance|credit card|utilities|gas bill)\b/i;

function amount(c) {                       // the number that is really the money
  let best = null; const re = /(\$\s*)?(\d+(?:\.\d{1,2})?)(\s*k\b)?/gi; let m;
  while ((m = re.exec(c))) {
    const at = m.index, before = c.slice(0, at), after = c.slice(at + m[0].length); let v = parseFloat(m[2]) * (m[3] ? 1000 : 1), s = 0;
    if (!m[1] && /[\w.:/-]$/.test(before)) continue; if (!m[3] && /^[\w:/%]/.test(after)) continue;
    const cash = m[1] || m[3] || /^\s*(dollars?|bucks|usd)\b/i.test(after); if (cash) s += 10;
    else {
      if (/^\s*(x|weeks?|days?|months?|years?|hours?|hrs?|minutes?|am|pm|people|guests?|friends|kids|tickets?|inch(?:es)?|tb|gb|miles?|nights?|bedroom|percent|of (?:them|those|these))\b/i.test(after)) continue;
      if (new RegExp('\\b(' + MON.join('|') + ')[a-z]*\\.?\\s*$', 'i').test(before) || (v >= 2024 && v <= 2040 && /\b(in|for|by|of)\s*$/i.test(before))) continue;
      if (/\b(under|below|max(?:imum)?|up to|less than|for|about|around|is|are|at|costs?|of|spend|budget|with|make|earn|paid|only|than|=|:)\s*$/i.test(before)) s += 5;
      if (/^\s*($|[,.!?]|(?:a|per|each|every|due|on|by|in|from|total|max|tops|monthly|weekly|bi)\b)/i.test(after)) s += 4; if (v >= 20) s += 2; if (/^\s*[a-z]/i.test(after) && v <= 12) s -= 6;
    }
    if (s > 0 && v > 0 && v < 1e7 && (!best || s > best.s)) best = { v: Math.round(v * 100), s, at, len: m[0].length + (/^\s*(dollars?|bucks|usd)\b/i.exec(after) || [''])[0].length };
  }
  return best;
}
const DATE = new RegExp('\\b(?:(?:due|on|by|before|every|each|starting|this|next|the|and)\\s+)*(?:(?:' + MON.join('|') + ')[a-z]*\\.?\\s+\\d{1,2}(?:st|nd|rd|th)?|\\d{1,2}(?:st|nd|rd|th)(?:\\s+of\\s+(?:the|every|each)\\s+month)?|(?:' + WEEK.join('|') + ')s?|today|tonight|tomorrow|next week|this week|next month|the end of the month|christmas|in \\d+ (?:days?|weeks?))\\b', 'gi');
const OFTEN = /\b(?:every other (?:week|\w+day)?|every (?:2|two) weeks|bi-?weekly|twice a month|semi-?monthly|every (?:week|month|year)|(?:a|per|each) (?:week|month|year|mo)|weekly|monthly|yearly)\b/gi;
function when(c, today) {
  const t = c.toLowerCase(), ago = (d) => Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())) / 864e5); let m;
  if (/\b(today|tonight|right now)\b/.test(t)) return { n: 0 }; if (/\btomorrow\b/.test(t)) return { n: 1 };
  if ((m = /\bin (\d+) (day|week)/.exec(t))) return { n: +m[1] * (m[2] === 'week' ? 7 : 1) };
  if ((m = new RegExp('\\b(' + MON.join('|') + ')[a-z]*\\.?\\s+(\\d{1,2})').exec(t))) { let d = new Date(today.getFullYear(), MON.indexOf(m[1]), +m[2]); if (ago(d) < 0) d = new Date(today.getFullYear() + 1, MON.indexOf(m[1]), +m[2]); return { n: ago(d), dom: +m[2] }; }
  const all = [...t.matchAll(/\b(\d{1,2})(?:st|nd|rd|th)\b/g)].map((x) => +x[1]).filter((x) => x > 0 && x < 32);
  if (all.length) { const n = Math.min(...all.map((dom) => { for (let k = 0; ; k++) { const y = today.getFullYear(), mo = today.getMonth() + k, d = new Date(y, mo, Math.min(dom, new Date(y, mo + 1, 0).getDate())); if (ago(d) >= 0) return ago(d); } })); return { n, dom: all[0], two: all.length > 1 }; }
  const wd = WEEK.findIndex((w) => t.includes(w)); if (wd >= 0) return { n: (wd - today.getDay() + 7) % 7, wd };
  if (/\bnext week\b/.test(t)) return { n: 7 }; if (/\bend of the month\b/.test(t)) return { n: ago(new Date(today.getFullYear(), today.getMonth() + 1, 0)) };
  return null;
}
function label(c, a, verbs) {
  let r = a ? c.slice(0, a.at).replace(/\b(?:under|below|max(?:imum)?|up to|less than|for|about|around|is|are|at|costs?|of|no more than|like|=|:|than|with)\s*(?:about |around |like )?$/i, '') + ' ' + c.slice(a.at + a.len) : c;
  if (verbs) { const m = [...r.matchAll(/\b(?:buy|get|grab|order|book|find|pick up|purchase|need|want|shop for|pay(?: for| off)?|replace)\b(?! paid)/gi)].pop(); if (m) { const tail = r.slice(m.index + m[0].length); if (/[a-z]{2}/i.test(tail.replace(DATE, ' '))) r = tail; } }
  r = r.replace(DATE, ' ').replace(OFTEN, ' ').replace(/[^\p{L}\p{N}' &/+-]/gu, ' ').replace(/\s+/g, ' ').trim(); let qty = 1, p;
  do { p = r; r = r.replace(/^(?:me|my|us|our|owe|a|an|the|some|to|i|we|i'm|and|then|also|have|got|has|just|please|new pair of|pair of|for|need|want|of|is|are|by|on|due)\s+/i, '').replace(/\s+(?:each|total|max|tops|or less|by|on|for|due|and|is|are|the|a|an|to|at|or|in|of|that|please|today|now|me|every|costs?|bucks|dollars)$/i, ''); const q = /^(\d{1,2})\s+(?=[a-z])/i.exec(r); if (q) { qty = +q[1]; r = r.slice(q[0].length); } } while (r !== p);
  if (/^(?:by|on|due|the|a|for|is|and|me|my|it|them)$/i.test(r)) r = ''; r = r.slice(0, 44).trim(); return { name: r.replace(/^./, (x) => x.toUpperCase()), qty };
}

/* Bigger jobs. Shares are a starting split, not price quotes. */
const JOBS = [
  { re: /\b(concert|gig|festival|live show|showcase|open mic|music event|rave|my show|a show)\b/i, not: /\btickets?\b/i, name: 'concert', use: 500000, items: [
    ['City permits and fire rules', 5, 'Do this before you pay a deposit. Ask the city and the fire department if this space can hold a crowd, and how many.'], ['Event insurance', 4, 'Many venues want proof before they hand you the keys.'], ['Venue deposit', 23, 'Get the date, hours, power and cleanup in writing.'], ['Sound, lights and power', 20, 'Warehouses often need extra power. Ask the sound company to look first.'], ['Performers', 20, 'Pay part now and the rest after the set.'], ['Security and door staff', 11, 'The city may set how many you need.'], ['Restrooms, water and cleanup', 6, 'Easy to forget in a warehouse.'], ['Flyers, posts and tickets', 6, 'Start once the space is approved.'], ['Keep for surprises', 5, 'Something always comes up.']] },
  { re: /\bwedding\b/i, not: /\b(gift|dress|ring|guest)\b/i, name: 'wedding', use: 1500000, items: [['Venue and food', 45, 'Book this first. Everything else follows the date.'], ['Photos and video', 12, 'Good ones book early.'], ['Outfits', 9, 'Leave time for fittings.'], ['Music', 8, 'Ask for a set list and hours.'], ['Flowers and decor', 9, 'In-season flowers cost less.'], ['License and officiant', 2, 'Check the county rules and dates.'], ['Invites and cake', 6, 'Order after your guest count is close.'], ['Keep for surprises', 9, 'Tips, rush fees and extra guests.']] },
  { re: /\b(film|movie|short film|music video|video shoot|documentary|photo ?shoot)\b/i, not: /\b(tickets?|watch)\b/i, name: 'shoot', use: 300000, items: [['Permits and insurance', 12, 'Ask the city film office first.'], ['Location', 15, 'Get it in writing, with hours.'], ['Crew', 28, 'Lock your camera and sound people first.'], ['Cast', 12, 'Agree on pay before the day.'], ['Camera, lights and sound', 15, 'Rent for the shoot days only.'], ['Food', 7, 'Feed your crew well.'], ['Hard drives', 4, 'Two copies of everything, every day.'], ['Keep for surprises', 7, 'Weather and extra hours.']] },
  { re: /\b(party|birthday|quince(?:a[nñ]era)?|baby shower|graduation|reunion|cookout|bbq|get-?together|fundraiser|event)\b/i, not: /\b(gift|present|dress|tickets?|card)\b/i, name: 'party', use: 60000, items: [['The space', 25, 'Home or a park keeps this near zero.'], ['Food', 32, 'Order by the number of people, plus a few.'], ['Drinks and ice', 12, 'Buy ice the same day.'], ['Cake', 10, 'Order a week ahead.'], ['Music and fun', 9, 'A good speaker and a playlist can be enough.'], ['Decorations and plates', 7, 'Buy these early, on sale.'], ['Keep for surprises', 5, 'Extra guests.']] },
  { re: /\b(trip|vacation|travel(?:ing)?|honeymoon|road trip|getaway|visit(?:ing)?)\b/i, not: /\b(insurance)\b/i, name: 'trip', use: 150000, items: [['Getting there', 35, 'Compare a few days on each side of your dates.'], ['Place to stay', 32, 'Check the total with fees, and the cancel date.'], ['Food', 15, 'Set an amount for each day.'], ['Getting around', 7, 'Check trains and buses before a rental car.'], ['Fun', 6, 'Book the one thing you care about most.'], ['Keep for surprises', 5, 'Bags, tips and delays.']] },
  { re: /\b(moving|move (?:to|out|into)|new apartment|new place|relocat\w+)\b/i, name: 'move', use: 400000, items: [['Application and deposit', 40, 'See the place and check who owns it before you send money.'], ['First month', 35, 'Ask what is included.'], ['Truck or movers', 12, 'Midweek is often cheaper.'], ['Turn on power and internet', 5, 'Schedule it a week before.'], ['Boxes and basics', 3, 'Ask local stores for free boxes.'], ['Keep for surprises', 5, 'Keys, parking and cleaning.']] },
  { re: /\b(start(?:ing)? (?:a|my|an)\b.*\b(?:business|company|store|shop|brand)|launch(?:ing)?|food truck|small business|my business|side hustle)\b/i, name: 'launch', use: 200000, items: [['Register and license it', 12, 'Check your state and city sites. They are the real price.'], ['Insurance', 10, 'Ask what your kind of work needs.'], ['Tools and supplies', 33, 'Buy only what the first ten customers need.'], ['Website and phone', 8, 'One simple page is enough to start.'], ['Getting the word out', 20, 'Spend a little, see what works, then add.'], ['Bookkeeping', 5, 'Keep business money in its own account.'], ['Keep for surprises', 12, 'The first sale takes longer than you think.']] },
  { re: /\b(remodel|renovat\w+|redo (?:my|the|our)|fix up|repaint)\b/i, name: 'home project', use: 500000, items: [['Permits', 5, 'Ask the city if you need one first.'], ['Materials', 38, 'Measure twice and add a little extra.'], ['Labor', 40, 'Get three bids and check the license.'], ['Tools and dump fees', 5, 'Rent what you will use once.'], ['Keep for surprises', 12, 'Old walls hide things.']] },
  { re: /\b(christmas|holiday|hanukkah|holidays)\b.*\b(gifts?|shopping|budget|presents?)\b|\b(gifts?|shopping|presents?)\b.*\b(christmas|holidays?)\b/i, name: 'holiday', use: 50000, items: [['Gifts for close family', 50, 'Write names and amounts before you shop.'], ['Gifts for friends', 18, 'One small thing each is plenty.'], ['Food', 18, 'Plan the meal, then the list.'], ['Wrapping and shipping', 7, 'Check the ship-by date.'], ['Keep for surprises', 7, 'The person you forgot.']] },
  { re: /\b(new baby|newborn|having a baby|baby coming|baby is coming)\b/i, name: 'baby', use: 150000, items: [['Car seat', 15, 'Get this first. You need it to leave the hospital by car.'], ['Safe place to sleep', 20, 'Buy the crib new or check it for recalls.'], ['Diapers and wipes', 20, 'Do not stock up on one size.'], ['Feeding', 15, 'Buy a little until you know what works.'], ['Clothes', 10, 'They grow fast. Used is great.'], ['Stroller', 12, 'Try folding it in the store.'], ['Keep for surprises', 8, 'Late-night store runs.']] },
  { re: /\b(back to school|school supplies|dorm|college)\b/i, not: /\b(loan|tuition)\b/i, name: 'school', use: 40000, items: [['Books and supplies', 30, 'Wait for the class list.'], ['Clothes and shoes', 30, 'Start with what fits already.'], ['Computer or bag', 25, 'Ask about student prices.'], ['Fees', 8, 'Check the school site for due dates.'], ['Keep for surprises', 7, 'Project week.']] }
];
/* "Pay my bills" with no amounts. We can't see anyone's bills, so the page asks which ones, one tap each. */
const BILL_LIST = [['Rent', /\brent\b/i], ['Mortgage', /\bmortgage\b/i], ['Phone bill', /\bphone\b/i], ['Power bill', /\b(power|electric(?:ity)?|light bill|lights)\b/i], ['Internet bill', /\b(internet|wi-?fi|cable)\b/i], ['Water bill', /\bwater\b/i], ['Car payment', /\b(car (?:payment|note|loan)|car)\b(?! insurance)/i], ['Insurance', /\binsurance\b/i], ['Credit card', /\bcredit cards?\b/i], ['Student loan', /\bstudent loans?\b/i]];
const ANY_BILLS = /\b(?:pay|handle|cover|do|take care of|deal with|sort(?: out)?|catch up on|manage|organi[sz]e|figure out|keep track of|help(?: me)?(?: with)?)\b[^.!?\n]*\b(?:bills|everything (?:i owe|that's due)|what i owe)\b|\bbills\b[\s\S]*\b(?:pay (?:it|them|those|these|all|everything)|(?:what|which) bills|for me|help|handle|due|behind|late)\b|\b(?:what|which|all my|ton of|lot of|lots of|so many|too many|bunch of|have|got|my) (?:my )?bills\b|^\s*(?:my )?bills\s*$/i;
const OUT = [[/\b(?:movies?|cinema|theat(?:er|re))\b/i, 'Enjoy the movie.'], [/\b(?:to|at|for) work\b|\bmy shift\b/i, 'Have a good day at work.'], [/\b(?:sleep|bed|nap)\b/i, 'Get some rest.'], [/\b(?:gym|workout|work out|practice|run)\b/i, 'Have a good workout.'], [/\b(?:dinner|lunch|eat|date|party|beach|game|trip|vacation|church|class|school)\b/i, 'Go have a good time.']];
const split = (total, items) => { let left = total; return items.map(([name, pct, why], i) => { const a = i === items.length - 1 ? left : Math.min(left, Math.round(total * pct / 100 / 500) * 500); left -= a; return { name, amt: a, why, keep: /^Keep for/i.test(name) }; }); };
const place = (t) => { const m = /\bin ((?:[A-Z][a-z]+)(?: [A-Z][a-z]+)*)/.exec(t); return m && !new RegExp('^(' + MON.join('|') + ')', 'i').test(m[1]) ? m[1] : ''; };

function say(text, now) {
  const n0 = now || new Date(), today = new Date(n0.getFullYear(), n0.getMonth(), n0.getDate()), iso = (n) => H.iso(H.addDays(today, n));
  let t = String(text).replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d"]/g, ' ').replace(/(\d),(?=\d{3}\b)/g, '$1').replace(/\ba couple(?: of)?\b/gi, '2').replace(new RegExp('\\b(' + Object.keys(NUMS).join('|') + ')\\b(?! of us)', 'gi'), (w) => NUMS[w.toLowerCase()]);
  t = t.replace(/\b(?:buy|get|order)\s+(?:the |some |a |new )?([a-z][a-z ]*?),?\s+(?:go ahead and|then|just)\s+(?:buy|get|order)\s+(\d+)(?:\s+of (?:them|those|it))?/gi, 'buy $2 $1');
  const named = BILL_LIST.filter((b) => b[1].test(t)).map((b) => b[0]), bills = ANY_BILLS.test(t) || (/\bpay\b/i.test(t) && named.length > 1 && !/\d/.test(t)), job = !bills && JOBS.find((j) => j.re.test(t) && !(j.not && j.not.test(t))), a0 = [...t.matchAll(/\d[\d.]*/g)].length ? t.split(/\n|[;!?]|[,.](?=\s|$)|\band\b/).map(amount).filter(Boolean) : [];
  if (job && a0.length <= 1) { const total = a0.length ? a0[0].v : job.use; return { kind: 'job', name: job.name, where: place(text), total, guessed: !a0.length, items: job.items }; }
  t = t.replace(/\b(?:my |our |the )?bills (?:are|is|include)\b:?\s*/gi, '');
  const rough = []; for (const line of t.split(/\n|[;!?]|[,.](?=\s|$)/)) { let rest = line.trim(); if (!rest) continue;
    for (;;) { let cut = null; const re = /\s+(?:and|then|plus|also)\s+/gi; let m; while ((m = re.exec(rest))) { const L = rest.slice(0, m.index), R = rest.slice(m.index + m[0].length); if (VERB.test(R) || (amount(L) && amount(R))) { cut = [L, R]; break; } } if (!cut) break; rough.push(cut[0].trim()); rest = cut[1].trim(); } rough.push(rest); }
  const parts = []; let hold = ''; const flush = () => { if (hold) parts.push(hold); hold = ''; };
  for (const c of rough) { const a = amount(c), bare = a && !/[a-z]{2}/i.test((c.slice(0, a.at) + c.slice(a.at + a.len)).replace(DATE, ' ').replace(OFTEN, ' ').replace(/\b(under|for|about|around|max|each|up to|total|or less|tops|it's|its|is|and|that's|costs?|budget|my|like)\b/gi, ''));
    if (a) { if (hold && (bare || (/^and\b/i.test(c) && !VERB.test(c)))) { parts.push(hold + ', ' + c); hold = ''; } else { flush(); parts.push(c); } }
    else if (hold && !VERB.test(c)) hold += ', ' + c; else if (!hold && parts.length && !BUY.test(c) && !/\bpay\b/i.test(c) && c.replace(DATE, '').replace(/\b(it's|its|is|due|and|that's)\b/gi, '').trim().length < 3) parts[parts.length - 1] += ' ' + c; else { flush(); hold = c; } } flush();
  const o = { kind: 'money', have: null, weekly: 0, pays: [], bills: [], buys: [], asks: [], notes: [], other: [] };
  for (const c of parts) {
    const a = amount(c), d = when(c, today), of = /every other|every (?:2|two) weeks|bi-?weekly/i.test(c) ? 'biweekly' : /twice a month|semi-?monthly/i.test(c) || (d && d.two) ? 'twice' : /\b(weekly|every week|(?:a|per|each) week)\b/i.test(c) || (d && d.wd >= 0 && /\bevery\b/i.test(c)) ? 'weekly' : /\b(monthly|every month|(?:a|per|each) mo(?:nth)?)\b/i.test(c) ? 'monthly' : /\b(yearly|(?:a|per) year)\b/i.test(c) ? 'yearly' : '';
    const pay = /\bpay\b/i.test(c) && !/job pays/i.test(c), buy = BUY.test(c) && !(pay && BILLS.test(c));
    if (!a) { if (buy || (pay && BILLS.test(c))) { const l = label(c, null, true); if (l.name && !/^(help|to|know|understand|save|budget|better|money|advice|out|it|what)\b/i.test(l.name)) { o.asks.push({ ...l, bill: !buy, need: /\bneed\b/i.test(c), by: d ? iso(d.n) : '' }); continue; } } if (c.trim()) o.other.push(c.trim()); continue; }
    if (INCOME.test(c) && !buy) { if (of === 'yearly') { o.notes.push('For pay, tell me what lands in your bank each payday.'); continue; } const every = of || (d && d.dom ? 'monthly' : 'biweekly'), n = d ? d.n : every === 'monthly' ? when('1st', today).n : (5 - today.getDay() + 7) % 7 || 7; if (!d) o.notes.push('You didn\'t say when you get paid, so I used ' + H.addDays(today, n).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + '.'); o.pays.push({ name: 'Paycheck', amt: a.v, every, next: iso(n) }); continue; }
    if (HAVE.test(c) && !BILLS.test(c.replace(/\bbank\b/gi, '')) && !pay) { o.have = (o.have || 0) + a.v; continue; }
    if (of === 'weekly' && !buy) { o.weekly += a.v; continue; } if (/\b(groceries|gas|food|eating out)\b/i.test(c) && of === 'monthly') { o.weekly += Math.round(a.v * 12 / 52); continue; }
    const l = label(c, a, buy || pay), each = /\beach\b|\bapiece\b/i.test(c) ? l.qty : 1;
    if (buy || (!BILLS.test(c) && !of && (!d || /\bby\b/i.test(c) || /\b(groceries|gas|food|gift|flowers|tickets?)\b/i.test(c)))) o.buys.push({ name: (l.qty > 1 ? l.qty + ' ' + l.name.toLowerCase() : l.name) || 'Your item', amt: a.v * each, need: /\bneed\b/i.test(c) || !buy, by: d ? iso(d.n) : '' });
    else { const name = l.name || 'Bill'; if (!d) o.notes.push('You didn\'t give a date for ' + name.toLowerCase() + ', so I used the 1st.'); o.bills.push({ name, amt: a.v, day: d ? d.dom || H.addDays(today, d.n).getDate() : 1, flex: FLEX.test(c) }); }
  }
  if (o.notes.filter((x) => /date for/.test(x)).length > 1) { const nm = o.notes.filter((x) => /date for/.test(x)).map((x) => /date for (.*), so/.exec(x)[1]); o.notes = [...o.notes.filter((x) => !/date for/.test(x)), 'No dates for ' + nm.join(', ') + ', so I used the 1st.']; }
  if (bills && !o.bills.length && !o.buys.length) return { ...o, kind: 'bills', asks: [], other: [], picked: named, hello: (OUT.find((x) => x[0].test(t)) || [0, ''])[1] };
  return o;
}
/* "Find a real phone case on spigen.com and include the link." This page can't look up stores, but it can still practice the purchase.
   Takes out only the looking-up part, so the item and the price are planned like any other. */
const SITE = /\s*\b(?:(?:on|from|at|in|through|via)\s+)?(?:https?:\/\/\S+|(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|net|org|co|io|shop|store)\b(?:\/\S*)?)/gi;
const STORE = /\s+(?:on|from|at)\s+(?:amazon|walmart|best buy|target|ebay|etsy|costco|newegg|home depot|lowe'?s|ikea|apple|nike|spigen|wayfair|macy'?s|staples)\b(?! (?:gift )?card)/gi;
const EXTRA = /(?:^|(?<=[.!?,;\n])\s*|\s+(?:and|then|with)\s+)(?:please\s+|also\s+|and\s+)*(?:(?:include|send|give|show|add|share|get)(?:\s+me)?\s+)(?:(?:the|a|its|real|product|store|page)\s+)*(?:links?|urls?|photos?|pictures?|website)\b[^.!?\n]*[.!?]?/gi;
function practice(text) {
  let t = String(text).replace(/[\u201c\u201d"]/g, ' ').replace(/^\s*(?:please\s+)?use ht7 ?pay\b[\s:,.!-]*(?:(?:to|and)\s+)?/i, '').replace(/\buse (?:a |an )?(?:made-?up|fake|practice)\b[^.!?\n]*[.!?]?/gi, ' '), looked = false;
  if (BUY.test(t) && !INCOME.test(t)) { const was = t; t = t.replace(EXTRA, ' ').replace(SITE, '').replace(STORE, '').replace(/\b(buy|get|grab|order|find|need|want)(\s+me)?(\s+(?:a|an|the|some))?\s+real\s+/gi, '$1$2$3 '); looked = t !== was; }
  t = t.replace(/[ \t]+/g, ' ').replace(/ ([.,!?])/g, '$1').trim(); return t ? { text: t, looked } : { text: String(text).trim(), looked: false };
}
const api = { say, practice, split, amount, BILLS: BILL_LIST.map((b) => b[0]) }; if (typeof module !== 'undefined') module.exports = api; else root.SAY = api;
})(this);
