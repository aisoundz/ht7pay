/* Ranks what an agent found. HT7 Pay does this, not the agent, so an agent can't push a favorite.
   It starts with the real total, tax and shipping in it, then adds a little for things that can cost the person later.
   Nobody can pay to move up. There is no input for it here, and there must never be one.
   The facts still come from the store's page by way of the agent, so the words say "the store says" and never "safe" or "best". */
const SHOP = require('./shop.js'), usd = (c) => '$' + (c / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const NONE = /final sale|no returns|non-?returnable|not returnable|can'?t be returned|all sales final/i, NOTFREE = /not free|n't free|restocking|fee\b|you pay|buyer pays|customer pays/i;
const back = (t) => (!t ? 'unlisted' : NONE.test(t) ? 'none' : /free/i.test(t) && !NOTFREE.test(t) ? 'free' : 'some');
const seller = (o) => { const n = (SHOP.about(o.info, o.store, true) || { notes: [] }).notes.find((x) => /isn't the seller/.test(x.title)); return !!n; };
/* What each worry adds, as a share of the lowest total. */
const ADD = { returns: { free: 0, some: 0.03, unlisted: 0.08, none: 0.15 }, seller: 0.05, abroad: 0.1, used: 0.15, day: 0.005, dayMax: 0.1, stranger: 0.12 };
function traits(o) {
  const i = o.info || {}; return { ret: back(i.returns), other: seller(o), abroad: !!i.abroad, used: !!i.cond && i.cond !== 'new', days: Number.isFinite(o.days) ? o.days : null, stranger: !!o.link && !SHOP.big(o.link) };
}
/* The rank price: the real total, plus what each worry adds, in cents. The person never pays the extra. It only sets the order, and they can see every part. */
function price(total, low, t) {
  const c = (x) => Math.round(low * x), rows = [['Real total', total], [{ free: 'Free returns', some: 'Returns may cost you', unlisted: 'No return policy listed', none: 'Can\'t be returned' }[t.ret], c(ADD.returns[t.ret]), 1], [t.days == null ? 'No delivery date listed' : `Arrives in ${t.days} ${t.days === 1 ? 'day' : 'days'}`, c(t.days == null ? 0.03 : Math.min(ADD.dayMax, Math.max(0, t.days - 2) * ADD.day)), 1]];
  if (t.other) rows.push(['Sold by someone else', c(ADD.seller), 1]); if (t.abroad) rows.push(['Ships from outside the US', c(ADD.abroad), 1]); if (t.used) rows.push(['Not new', c(ADD.used), 1]); if (t.stranger) rows.push(['A store we don\'t know', c(ADD.stranger), 1]);
  return { rows, sum: rows.reduce((n, r) => n + r[1], 0) };
}
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1), list = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
/* Good and bad points of x next to y, in plain words. */
function next(x, y) {
  const good = [], bad = [], r = { free: 0, some: 1, unlisted: 2, none: 3 };
  if (r[x.ret] < r[y.ret]) good.push(x.ret === 'free' ? 'returns are free' : 'you can return it');
  if (r[x.ret] > r[y.ret]) bad.push(x.ret === 'none' ? 'you can\'t return it' : x.ret === 'unlisted' ? 'no return policy is listed' : 'returns aren\'t free');
  if (x.used !== y.used) (x.used ? bad : good).push(x.used ? 'it isn\'t new' : 'it\'s new');
  if (x.abroad !== y.abroad) (x.abroad ? bad : good).push(x.abroad ? 'it ships from outside the US' : 'it ships from inside the US');
  if (x.other !== y.other) (x.other ? bad : good).push(x.other ? 'someone else is the seller' : 'the store sells it itself');
  if (x.stranger !== y.stranger) (x.stranger ? bad : good).push(x.stranger ? 'it\'s a store we don\'t know' : 'it\'s a well-known store');
  if (x.days != null && y.days != null && x.days !== y.days) (x.days < y.days ? good : bad).push(x.days < y.days ? 'it gets here sooner' : 'it takes longer');
  return { good, bad };
}
function rank(found) {
  const low = Math.min(...found.map((o) => o.total)), a = found.map((o, i) => { const t = traits(o); return { o, t, i, score: price(o.total, low, t) }; }).sort((x, y) => x.score.sum - y.score.sum || x.o.total - y.o.total || x.i - y.i), top = a[0];
  return a.slice(0, 3).map((x, k) => ({ ...x.o, rank: k + 1, score: x.score, why: k ? other(x, top) : first(x, a) }));
}
function first(x, a) {
  const { o, t } = x, cheap = a.reduce((m, y) => (y.o.total < m.o.total ? y : m), x), says = [];
  if (a.length < 2) says.push('The only one that passed.');
  else if (cheap === x) says.push(a.some((y) => y !== x && y.o.total === o.total) ? 'Tied for the lowest total.' : 'Lowest real total.');
  else { const g = next(t, cheap.t).good; says.push(`${usd(o.total - cheap.o.total)} more than the cheapest${g.length ? `, but ${list(g.slice(0, 2))}` : ''}.`); }
  if (o.parts && o.parts.ship === 0) says.push('Free shipping.');
  if (t.ret === 'free' && !/returns are free/.test(says[0])) says.push('Free returns.');
  return says.join(' ');
}
function other(x, top) {
  const { o, t } = x, d = o.total - top.o.total, n = next(t, top.t), p = o.parts, q = top.o.parts;
  if (d > 0) {
    if (p && q && p.item != null && q.item != null && p.item < q.item) return `Looks cheaper at ${usd(p.item)}, until ${p.tax && p.ship ? 'tax and shipping add' : p.ship ? 'shipping adds' : 'tax adds'} ${usd(o.total - p.item)}.${n.good.length ? ` ${cap(list(n.good.slice(0, 2)))}.` : ''}`;
    return `${usd(d)} more than the top pick${n.good.length ? `, but ${list(n.good.slice(0, 2))}` : ''}.${!n.good.length && n.bad.length ? ` Also, ${list(n.bad.slice(0, 2))}.` : ''}`;
  }
  const less = d < 0 ? `${usd(-d)} less than the top pick` : 'Same total as the top pick'; return `${less}${n.bad.length ? `, but ${list(n.bad.slice(0, 3))}` : ''}.`;
}
module.exports = { rank };
