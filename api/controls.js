/* The person's dashboard: answer what's waiting, see receipts, set the daily limit, turn everything off or on.
   Agents can't open it. The only thing an agent can do here is turn HT7 Pay off, through its own tool. */
const { seal, open } = require('../lib/seal.js'), { homeFor, key, door, byInvite, whoIs, fromLink } = require('../lib/auth.js'), LEDGER = require('../lib/ledger.js'), DASH = require('../lib/dash.js'), { decide, shop } = require('./mcp.js'), { PICS, find } = require('../lib/find.js'), { right } = require('./ask.js'), SHOPUI = require('../lib/shopui.js'), EARLY = require('../lib/early.js'), GUESTS = require('../lib/guests.js');
/* Practice only. Nothing here can spend money. */
const HOURS = 12, one = (v) => (typeof v === 'string' ? v : '');
const dollars = (v) => (one(v).trim() ? Math.round(Number(one(v).replace(/[$,\s]/g, '')) * 100) : NaN);

async function gather(who) {
  const [st, log, waiting, apps] = await Promise.all([LEDGER.state(who), LEDGER.recent(who, 100), LEDGER.waiting(who), LEDGER.apps(who)]);
  const buys = log.filter((r) => r.kind === 'yes').slice(0, 20);
  const last = Object.keys(apps).filter((a) => DASH.ASK[a]).sort((a, b) => apps[b] - apps[a])[0];
  return { st, log: log.slice(0, 50), waiting, apps, buys, last };
}
module.exports = async (req, res) => {
  const store = one((req.query || {}).p) === 'shop', PATH = store ? '/shop' : '/dashboard', IN = 'ht7', SAY = 'ht7m';
  const put = (c, type, b) => { res.statusCode = c; for (const [n, v] of Object.entries({ 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin', 'Content-Security-Policy': `default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'unsafe-inline'; font-src 'self'; img-src 'self' ${PICS.join(' ')}; form-action 'self' ${Object.values(DASH.ASK).map((u) => new URL(u).origin).join(' ')}; frame-ancestors 'none'; base-uri 'none'` })) res.setHeader(n, v); res.end(b); };
  const html = (c, b) => put(c, 'text/html; charset=utf-8', b), cookies = [], set = (n, v, age) => { cookies.push(`${n}=${v}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax`); res.setHeader('Set-Cookie', cookies.length > 1 ? cookies : cookies[0]); };
  const go = (u = PATH) => { res.statusCode = 303; res.setHeader('Location', u); res.setHeader('Cache-Control', 'no-store'); res.setHeader('Referrer-Policy', 'no-referrer'); res.end(); }, get = (n) => (new RegExp('(?:^|;\\s*)' + n + '=([^;]+)').exec(req.headers.cookie || '') || [])[1] || '';
  if (one((req.query || {}).m)) return go('/dashboard');   // old Regular addresses
  if (!['GET', 'POST'].includes(req.method)) { res.setHeader('Allow', 'GET, POST'); return html(405, DASH.plain('That didn\'t work.', 'Open your dashboard and try again.')); }
  if (!LEDGER.on()) return html(503, DASH.plain('Your dashboard isn\'t on yet.', 'It starts working once saved records are connected.'));
  const post = req.method === 'POST', body = post && req.body && typeof req.body === 'object' ? req.body : {}, act = one(body.do), poll = !post && one((req.query || {}).live) === '1';
  /* The cookie is Lax so a person coming from ht7pay.com stays signed in. Nothing changes on a GET, and every POST has to come from this page. */
  if (post && req.headers.origin !== homeFor(req)) return html(403, DASH.plain('That didn\'t come from this page.', 'Open your dashboard again and retry.'));
  if (act === 'in') { const w = byInvite(fromLink(one(body.invite))); if (!door(w)) return html(401, DASH.signIn('bad')); set(IN, seal(key('session'), { t: 'session', who: w.hash, x: Date.now() + HOURS * 36e5 }), HOURS * 3600); return go(); }
  const s = open(key('session'), get(IN), 'session'), who = s && !s.expired && !s.m ? await whoIs(s.who).catch((e) => { console.error('who', e.message); return 'down'; }) : null;
  if (who === 'down') return poll ? put(503, 'application/json', '{}') : html(503, DASH.plain('We can\'t reach your records.', 'Nothing can be approved while this is happening. Try again in a minute.'));
  if (who && who.guest && store) return go('https://ht7pay.com/');   // the home page does the same, with its own limits
  const json = (o, c = 200) => put(c, 'application/json', JSON.stringify(o));
  if (!who && store && post) return json({}, 401);
  if (!who) return poll ? put(401, 'application/json', '{}') : html(200, DASH.signIn());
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
      if (act === 'erase' && who.guest) { await GUESTS.erase(who); set(IN, '', 0); return go('https://ht7pay.com/'); }
      if (who.guest && !(await GUESTS.spend(who))) { tell('That\'s all the practice for today. It opens again tomorrow.'); return go(); }
      if (act === 'stop') await LEDGER.stop(who, 'you'); else if (act === 'start') await LEDGER.start(who);
      else if (act === 'let in' || act === 'remove') { if (!who.owner) tell('Only the owner can do that.'); else if (!(await EARLY.mark(EARLY.clean(one(body.email)), act))) tell('That person isn\'t on the list anymore.'); }
      else if (act === 'limit') { const n = dollars(body.limit); if (n >= 0 && n <= LEDGER.top(who)) await LEDGER.setLimit(who, n); else tell('That limit didn\'t work, so nothing changed. Use a number like ' + '$250, up to $10,000.'); }
      else if (act === 'yes' || act === 'no') {
        const o = (await LEDGER.waiting(who)).find((x) => x.n === one(body.n)); if (!o) tell('That one was already answered, or it ran out. Nothing new was paid.');
        else { const i = act === 'yes' && o.more ? Number(one(body.pick) || 0) : 0, { more, ...top } = o, pick = i ? (more || [])[i - 1] : top, r = pick ? (await decide(who, pick, act)).structuredContent : { state: 'error', why: 'That choice isn\'t there. Nothing was paid.' }; if (r.state === 'error') tell(r.why); }
      } else if (act === 'ask') {
        const item = one(body.item).replace(/\s+/g, ' ').trim().slice(0, 120), max = dollars(body.max), to = Object.hasOwn(DASH.ASK, one(body.app)) && DASH.ASK[body.app];
        if (item && max > 0 && max <= LEDGER.MAX_LIMIT && to) return go(to + encodeURIComponent(`Use HT7 Pay. Buy ${item}, $${max / 100} max. Find 3 real choices with the full price, tax and shipping, and include the product links.`)); tell('Tell your agent what to buy and the most you\'ll pay, like $25.');
      }
      return go();
    }
    const d = await gather(who); if (poll) return put(200, 'application/json', JSON.stringify(DASH.bits(d)));
    if (who.owner) [d.early, d.people] = await Promise.all([EARLY.all(), GUESTS.counts()]);
    d.guest = !!who.guest;
    const f = open(key('session'), get(SAY), 'flash'); if (get(SAY)) set(SAY, '', 0); if (f && !f.expired) d.flash = f.m;
    html(200, DASH.page(d));
  } catch (e) { console.error('dashboard', e.message); poll ? put(503, 'application/json', '{}') : html(503, DASH.plain('We can\'t reach your records.', 'Nothing can be approved while this is happening. Try again in a minute.')); }
};
