/* The person's dashboard: answer what's waiting, see receipts, connect a wallet, set the daily limit, turn everything off or on.
   Agents can't open it. The only thing an agent can do here is turn HT7 Pay off, through its own tool. */
const { seal, open } = require('../lib/seal.js'), { SITE, key, byInvite, byHash, fromLink } = require('../lib/auth.js'), LEDGER = require('../lib/ledger.js'), LINK = require('../lib/link.js'), REAL = require('../lib/real.js'), DASH = require('../lib/dash.js'), { decide } = require('./mcp.js');
const HOURS = 12, one = (v) => (typeof v === 'string' ? v : ''), PATH = '/dashboard';
const dollars = (v) => (one(v).trim() ? Math.round(Number(one(v).replace(/[$,\s]/g, '')) * 100) : NaN);

async function gather(who) {
  const [st, log, waiting, apps, real, mac, orders] = await Promise.all([LEDGER.state(who), LEDGER.recent(who, 100), LEDGER.waiting(who), LEDGER.apps(who), REAL.mode(who), REAL.mac(who), REAL.all(who)]), wallet = LINK.ready() ? await LINK.connected(who) : null;
  const buys = log.filter((r) => r.kind === 'yes').slice(0, 20);
  if (wallet) await Promise.all(buys.slice(0, 3).map(async (b) => { b.link = await LINK.status(who, b.id).catch(() => null); }));
  for (const b of buys) b.real = orders.find((o) => o.id === b.id);
  const last = Object.keys(apps).filter((a) => DASH.ASK[a]).sort((a, b) => apps[b] - apps[a])[0];
  return { st, log: log.slice(0, 50), waiting, apps, wallet, buys, last, real, mac, orders, going: orders.find((o) => ['queued', 'asked', 'card'].includes(o.state)) || null };
}

module.exports = async (req, res) => {
  const put = (c, type, b) => { res.statusCode = c; for (const [n, v] of Object.entries({ 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin', 'Content-Security-Policy': `default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'unsafe-inline'; font-src 'self'; img-src 'self'; form-action 'self' https://login.link.com ${Object.values(DASH.ASK).map((u) => new URL(u).origin).join(' ')}; frame-ancestors 'none'; base-uri 'none'` })) res.setHeader(n, v); res.end(b); };
  const html = (c, b) => put(c, 'text/html; charset=utf-8', b), cookies = [], set = (n, v, age) => { cookies.push(`${n}=${v}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict`); res.setHeader('Set-Cookie', cookies.length > 1 ? cookies : cookies[0]); };
  const go = (u = PATH) => { res.statusCode = 303; res.setHeader('Location', u); res.setHeader('Cache-Control', 'no-store'); res.setHeader('Referrer-Policy', 'no-referrer'); res.end(); }, get = (n) => (new RegExp('(?:^|;\\s*)' + n + '=([^;]+)').exec(req.headers.cookie || '') || [])[1] || '';
  if (!['GET', 'POST'].includes(req.method)) { res.setHeader('Allow', 'GET, POST'); return html(405, DASH.plain('That didn\'t work.', 'Open your dashboard and try again.')); }
  if (!LEDGER.on()) return html(503, DASH.plain('Your dashboard isn\'t on yet.', 'It starts working once saved records are connected.'));
  const post = req.method === 'POST', body = post && req.body && typeof req.body === 'object' ? req.body : {}, act = one(body.do), poll = !post && one((req.query || {}).live) === '1';
  if (post && req.headers.origin !== SITE) return html(403, DASH.plain('That didn\'t come from this page.', 'Open your dashboard again and retry.'));
  if (act === 'in') { const w = byInvite(fromLink(one(body.invite))); if (!w) return html(401, DASH.signIn(true)); set('ht7', seal(key('session'), { t: 'session', who: w.hash, x: Date.now() + HOURS * 36e5 }), HOURS * 3600); return go(); }
  const s = open(key('session'), get('ht7'), 'session'), who = s && !s.expired && byHash(s.who);
  if (!who) return poll ? put(401, 'application/json', '{}') : html(200, DASH.signIn(false));
  try {
    if (post) {
      const tell = (m) => set('ht7m', seal(key('session'), { t: 'flash', m, x: Date.now() + 6e4 }), 60);
      if (act === 'out') { set('ht7', '', 0); return go(); }
      if (act === 'mode') await REAL.setMode(who, one(body.mode) === 'real');
      else if (act === 'stop') await LEDGER.stop(who, 'you'); else if (act === 'start') await LEDGER.start(who);
      else if (act === 'limit') { const n = dollars(body.limit); if (n >= 0 && n <= LEDGER.MAX_LIMIT) await LEDGER.setLimit(who, n); else tell('That limit didn\'t work, so nothing changed. Use a number like $250, up to $10,000.'); }
      else if (act === 'yes' || act === 'no') {
        const o = (await LEDGER.waiting(who)).find((x) => x.n === one(body.n)); if (!o) tell('That one was already answered, or it ran out. Nothing new was paid.');
        else { const r = (await decide(who, o, act)).structuredContent; if (r.state === 'error') tell(r.why); else if (act === 'yes' && one(body.real) === '1') { const no = await REAL.start(who, { ...o, id: r.id, url: r.shop && r.shop.ok ? r.shop.url : '', site: r.shop && r.shop.site, product: r.product, at: Date.now() }); if (no) tell(no); } }
      } else if (act === 'real') {      // an earlier yes, from the card in a chat
        const b = (await LEDGER.recent(who, 100)).find((r) => r.genuine && r.kind === 'yes' && r.id === one(body.id)), no = b ? await REAL.start(who, { ...b, at: Date.parse(b.at) }) : 'We can\'t find that yes, so nothing was bought.'; if (no) tell(no);
      } else if (act === 'bought' || act === 'quit') {
        const o = await REAL.move(who, one(body.id), act === 'bought' ? 'bought' : 'stopped', act === 'bought' ? { order: one(body.order).replace(/[^\w #-]/g, '').trim().slice(0, 40) } : { why: 'You stopped it.' });
        if (o) await LEDGER.note(who, { kind: act === 'bought' ? 'bought' : 'stopped real', id: o.id, item: o.item, store: o.store, total: o.total, by: 'you' }); else tell('That one already changed. Here\'s where it stands now.');
      } else if (act === 'ask') {
        const item = one(body.item).replace(/\s+/g, ' ').trim().slice(0, 120), max = dollars(body.max), to = Object.hasOwn(DASH.ASK, one(body.app)) && DASH.ASK[body.app];
        if (item && max > 0 && max <= LEDGER.MAX_LIMIT && to) return go(to + encodeURIComponent(`Use HT7 Pay. Buy ${item}, $${max / 100} max. Find a real store and price, and include the product link.`)); tell('Tell your agent what to buy and the most you\'ll pay, like $25.');
      }
      return go();
    }
    const d = await gather(who); if (poll) return put(200, 'application/json', JSON.stringify(DASH.bits(d)));
    const f = open(key('session'), get('ht7m'), 'flash'); if (get('ht7m')) set('ht7m', '', 0); if (f && !f.expired) d.flash = f.m;
    html(200, DASH.page(d));
  } catch (e) { console.error('dashboard', e.message); poll ? put(503, 'application/json', '{}') : html(503, DASH.plain('We can\'t reach your records.', 'Nothing can be approved while this is happening. Try again in a minute.')); }
};
