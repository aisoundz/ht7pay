/* The person's dashboard: answer what's waiting, see receipts, connect a wallet, set the daily limit, turn everything off or on.
   Agents can't open it. The only thing an agent can do here is turn HT7 Pay off, through its own tool. */
const { seal, open } = require('../lib/seal.js'), { SITE, key, door, byInvite, byHash, fromLink } = require('../lib/auth.js'), LEDGER = require('../lib/ledger.js'), LINK = require('../lib/link.js'), REAL = require('../lib/real.js'), DASH = require('../lib/dash.js'), { decide, shop } = require('./mcp.js'), { PICS, find } = require('../lib/find.js'), { right } = require('./ask.js'), SHOPUI = require('../lib/shopui.js'), EARLY = require('../lib/early.js');
/* Practice is at /dashboard and Regular (real money) is at /regular. Two sign-ins, two cookies, two sets of records. Being in one never lets you into the other. */
const HOURS = 12, one = (v) => (typeof v === 'string' ? v : '');
const dollars = (v) => (one(v).trim() ? Math.round(Number(one(v).replace(/[$,\s]/g, '')) * 100) : NaN);

async function gather(who) {
  const [st, log, waiting, apps] = await Promise.all([LEDGER.state(who), LEDGER.recent(who, 100), LEDGER.waiting(who), LEDGER.apps(who)]), wallet = LINK.ready() ? await LINK.connected(who) : null;
  const buys = log.filter((r) => r.kind === 'yes').slice(0, 20);
  if (wallet) await Promise.all(buys.slice(0, 3).map(async (b) => { b.link = await LINK.status(who, b.id).catch(() => null); }));
  const last = Object.keys(apps).filter((a) => DASH.ASK[a]).sort((a, b) => apps[b] - apps[a])[0];
  return { real: false, st, log: log.slice(0, 50), waiting, apps, wallet, buys, last, going: null };
}
async function gatherReal(who) {
  const [st, log, apps, mac, orders] = await Promise.all([REAL.state(who), LEDGER.recent(who, 50), LEDGER.apps(who), REAL.mac(who), REAL.all(who)]), last = Object.keys(apps).filter((a) => DASH.ASK[a]).sort((a, b) => apps[b] - apps[a])[0];
  return { real: true, st, log, waiting: [], apps, wallet: null, mac, orders, last, buys: orders.filter((o) => !DASH.GOING.includes(o.state)).slice(0, 20).map((o) => ({ ...o, genuine: true, by_seller: '', real: o })), going: orders.find((o) => DASH.GOING.includes(o.state)) || null };
}
module.exports = async (req, res) => {
  const real = one((req.query || {}).m) === 'real', store = !real && one((req.query || {}).p) === 'shop', PATH = real ? '/regular' : store ? '/shop' : '/dashboard', IN = real ? 'ht7r' : 'ht7', SAY = real ? 'ht7rm' : 'ht7m', M = real ? { m: 'regular' } : {};
  const put = (c, type, b) => { res.statusCode = c; for (const [n, v] of Object.entries({ 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin', 'Content-Security-Policy': `default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'unsafe-inline'; font-src 'self'; img-src 'self' ${PICS.join(' ')}; form-action 'self' https://login.link.com ${Object.values(DASH.ASK).map((u) => new URL(u).origin).join(' ')}; frame-ancestors 'none'; base-uri 'none'` })) res.setHeader(n, v); res.end(b); };
  const html = (c, b) => put(c, 'text/html; charset=utf-8', b), cookies = [], set = (n, v, age) => { cookies.push(`${n}=${v}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict`); res.setHeader('Set-Cookie', cookies.length > 1 ? cookies : cookies[0]); };
  const go = (u = PATH) => { res.statusCode = 303; res.setHeader('Location', u); res.setHeader('Cache-Control', 'no-store'); res.setHeader('Referrer-Policy', 'no-referrer'); res.end(); }, get = (n) => (new RegExp('(?:^|;\\s*)' + n + '=([^;]+)').exec(req.headers.cookie || '') || [])[1] || '';
  if (!['GET', 'POST'].includes(req.method)) { res.setHeader('Allow', 'GET, POST'); return html(405, DASH.plain('That didn\'t work.', 'Open your dashboard and try again.')); }
  if (!LEDGER.on()) return html(503, DASH.plain('Your dashboard isn\'t on yet.', 'It starts working once saved records are connected.'));
  const post = req.method === 'POST', body = post && req.body && typeof req.body === 'object' ? req.body : {}, act = one(body.do), poll = !post && one((req.query || {}).live) === '1';
  if (post && req.headers.origin !== SITE) return html(403, DASH.plain('That didn\'t come from this page.', 'Open your dashboard again and retry.'));
  if (act === 'in') { const w = byInvite(fromLink(one(body.invite))); if (!door(w, real)) return html(401, DASH.signIn(real, w ? 'closed' : 'bad')); set(IN, seal(key('session'), { t: 'session', ...M, who: w.hash, x: Date.now() + HOURS * 36e5 }), HOURS * 3600); return go(); }
  const s = open(key('session'), get(IN), 'session'), who = s && !s.expired && (s.m === 'regular') === real && door(byHash(s.who), real);
  const json = (o, c = 200) => put(c, 'application/json', JSON.stringify(o));
  if (!who && store && post) return json({}, 401);
  if (!who) return poll ? put(401, 'application/json', '{}') : html(200, DASH.signIn(real));
  if (store) {
    if (!post) return html(200, SHOPUI);
    try {
      if (act === 'find') {
        const item = one(body.item).replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100), limit = Math.round(Number(body.max) * 100), zip = /^\d{5}$/.test(one(body.zip)) ? body.zip : '';
        if (!item || !(limit > 0 && limit <= LEDGER.MAX_LIMIT)) return json({ state: 'error', title: 'I missed something.', why: 'Tell me what to buy and the most you\'ll pay, like $60.' });
        if ((await LEDGER.state(who)).stopped) return json({ state: 'error', title: 'HT7 Pay is off.', why: 'Turn it back on from your dashboard, then try again.' });
        await LEDGER.note(who, { kind: 'looked', item, limit }); const r = await find({ q: item, max: limit, zip }), found = await right(item, r.found);
        if (r.down.length === r.asked.length) return json({ state: 'error', title: 'The stores didn\'t answer.', why: 'Try again in a minute.' });
        if (!found.length) return json({ state: 'none', item, limit, left: [] });
        return json(await shop(who, item, limit, found));
      }
      if (act === 'yes' || act === 'no') {
        const o = (await LEDGER.waiting(who)).find((x) => x.n === one(body.n)), n = String(one(body.pick)), i = act === 'no' ? 0 : /^\d$/.test(n) ? Number(n) : -1, { more, ...top } = o || {}, pick = o && (i > 0 ? (more || [])[i - 1] : i === 0 && top);
        return json(pick ? (await decide(who, pick, act)).structuredContent : { state: 'error', why: 'That one was already answered, or it ran out. Nothing new was paid.' });
      }
      return json({ state: 'error' }, 400);
    } catch (e) { console.error('shop', e.message); return json({ state: 'error', title: 'We can\'t reach your records.', why: 'Try again in a minute. Check your dashboard to see if anything went through.' }, 503); }
  }
  try {
    if (post) {
      const tell = (m) => set(SAY, seal(key('session'), { t: 'flash', m, x: Date.now() + 6e4 }), 60);
      if (act === 'out') { set(IN, '', 0); return go(); }
      if (act === 'stop') await LEDGER.stop(who, 'you'); else if (act === 'start') await LEDGER.start(who);
      else if (act === 'let in' || act === 'remove') { if (!who.owner || real) tell('Only the owner can do that.'); else if (!(await EARLY.mark(EARLY.clean(one(body.email)), act))) tell('That person isn\'t on the list anymore.'); }
      else if (act === 'limit') { const n = dollars(body.limit); if (n >= 0 && n <= LEDGER.top(who)) await LEDGER.setLimit(who, n); else tell('That limit didn\'t work, so nothing changed. Use a number like ' + (real ? '$25, up to $100.' : '$250, up to $10,000.')); }
      else if (!real && (act === 'yes' || act === 'no')) {
        const o = (await LEDGER.waiting(who)).find((x) => x.n === one(body.n)); if (!o) tell('That one was already answered, or it ran out. Nothing new was paid.');
        else { const i = act === 'yes' && o.more ? Number(one(body.pick) || 0) : 0, { more, ...top } = o, pick = i ? (more || [])[i - 1] : top, r = pick ? (await decide(who, pick, act)).structuredContent : { state: 'error', why: 'That choice isn\'t there. Nothing was paid.' }; if (r.state === 'error') tell(r.why); }
      } else if (real && (act === 'bought' || act === 'quit')) {
        const o = await REAL.move(who, one(body.id), act === 'bought' ? 'bought' : 'stopped', act === 'bought' ? { order: one(body.order).replace(/[^\w #-]/g, '').trim().slice(0, 40) } : { why: 'You stopped it.' });
        if (o) await LEDGER.note(who, { kind: act === 'bought' ? 'bought' : 'stopped real', id: o.id, item: o.item, store: o.store, total: o.total, by: 'you' }); else tell('That one already changed. Here\'s where it stands now.');
      } else if (act === 'ask') {
        const item = one(body.item).replace(/\s+/g, ' ').trim().slice(0, 120), max = dollars(body.max), to = Object.hasOwn(DASH.ASK, one(body.app)) && DASH.ASK[body.app];
        if (item && max > 0 && max <= (real ? REAL.MAX : LEDGER.MAX_LIMIT) && to) return go(to + encodeURIComponent(`Use HT7 Pay${real ? ' Regular' : ''}. Buy ${item}, $${max / 100} max. ${real ? 'Find a real store and price, with tax and shipping, and include the product link.' : 'Find 3 real choices with the full price, tax and shipping, and include the product links.'}`)); tell('Tell your agent what to buy and the most you\'ll pay, like $' + (real ? '10. Real purchases stop at $25 for now.' : '25.'));
      }
      return go();
    }
    const d = await (real ? gatherReal : gather)(who); if (poll) return put(200, 'application/json', JSON.stringify(DASH.bits(d)));
    if (who.owner && !real) d.early = await EARLY.all();
    const f = open(key('session'), get(SAY), 'flash'); if (get(SAY)) set(SAY, '', 0); if (f && !f.expired) d.flash = f.m;
    html(200, DASH.page(d));
  } catch (e) { console.error('dashboard', e.message); poll ? put(503, 'application/json', '{}') : html(503, DASH.plain('We can\'t reach your records.', 'Nothing can be approved while this is happening. Try again in a minute.')); }
};
