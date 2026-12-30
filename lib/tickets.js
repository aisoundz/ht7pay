/* Real event listings from Ticketmaster's Discovery API. On when TICKETMASTER_KEY is in the host's private settings; without it, people get a filled-in search link instead.
   It only looks. The person picks seats and pays on Ticketmaster. Nothing is kept. Prices are what Ticketmaster lists, and it may add fees. */
const HOSTS = /(^|\.)(ticketmaster\.com|ticketweb\.com|livenation\.com|universe\.com|frontgatetickets\.com)$/, PIC = 'https://s1.ticketm.net';
const text = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n), on = () => !!process.env.TICKETMASTER_KEY;
const link = (u) => { try { const x = new URL(u); return x.protocol === 'https:' && HOSTS.test(x.hostname) && x.href.length <= 800 ? x.href : ''; } catch { return ''; } };
const EXTRA = /\b(parking|suite|deposit|voucher|gift|add-?on|upgrade|locker|shuttle|vip club|test event)\b/i;
function pic(a) { const ok = (Array.isArray(a) ? a : []).filter((i) => i && String(i.url).startsWith(PIC + '/') && i.width >= 500 && !i.fallback).sort((x, y) => (y.ratio === '3_2') - (x.ratio === '3_2') || x.width - y.width)[0]; return ok ? ok.url.slice(0, 600) : ''; }
function one(e, count) {
  const s = (e.dates || {}).start || {}, v = ((e._embedded || {}).venues || [])[0] || {}, p = (e.priceRanges || []).find((x) => x && x.currency === 'USD' && x.min > 0), url = link(e.url); if (!url || !/^\d{4}-\d\d-\d\d$/.test(s.localDate || '')) return null;
  const time = /^\d\d:\d\d/.test(s.localTime || '') && !s.timeTBA && !s.noSpecificTime ? s.localTime.slice(0, 5) : '', each = p ? Math.round(p.min * 100) : null;
  return { name: text(e.name, 110), date: s.localDate, time, venue: text(v.name, 70), city: text([(v.city || {}).name, (v.state || {}).stateCode].filter(Boolean).join(', '), 60), each, total: each == null ? null : each * count, url, img: pic(e.images) };
}
/* Soonest first. Listings that start over the limit are left out. Ones with no listed price come last, and the page says so. */
function pick(events, { max, count }) {
  const all = events.filter((e) => e && ((e.dates || {}).status || {}).code === 'onsale' && !EXTRA.test(e.name)).map((e) => one(e, count)).filter(Boolean).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)), seen = new Set(), uniq = all.filter((x) => { const k = x.name + x.date + x.time; return seen.has(k) ? false : seen.add(k); });
  const fit = uniq.filter((x) => x.total != null && x.total <= max), unknown = uniq.filter((x) => x.total == null); return { options: fit.concat(unknown).slice(0, 3), over: uniq.length > 0 && !fit.length && !unknown.length };
}
async function find(o, max) {
  const q = new URLSearchParams({ apikey: process.env.TICKETMASTER_KEY, size: '50', sort: 'relevance,desc', countryCode: 'US', includeTBA: 'no', includeTBD: 'no', startDateTime: (o.date ? o.date + 'T08:00:00Z' : new Date().toISOString().slice(0, 19) + 'Z') });
  if (o.name) q.set('keyword', o.name); if (o.place) q.set('city', o.place); if (o.state) q.set('stateCode', o.state); if (o.date) q.set('endDateTime', new Date(Date.parse(o.end || o.date) + 36 * 36e5).toISOString().slice(0, 19) + 'Z');
  const r = await fetch('https://app.ticketmaster.com/discovery/v2/events.json?' + q, { signal: AbortSignal.timeout(9000) }); if (!r.ok) throw new Error('tickets ' + r.status); const j = await r.json(); return pick(((j._embedded || {}).events) || [], { max, count: o.count });
}
module.exports = { on, find, pick };
