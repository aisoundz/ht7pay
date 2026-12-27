/* Connect or disconnect the person's Link wallet. DRAFT, and off unless HT7PAY_WALLET is "test". */
const { randomBytes } = require('crypto');
const { open } = require('../lib/seal.js'), { SITE, key, byHash } = require('../lib/auth.js'), LINK = require('../lib/link.js'), LEDGER = require('../lib/ledger.js'), { page } = require('../lib/page.js');
const one = (v) => (typeof v === 'string' ? v : ''), get = (req, n) => { const m = new RegExp('(?:^|;\\s*)' + n + '=([^;]+)').exec(req.headers.cookie || ''); return m ? m[1] : ''; };
module.exports = async (req, res) => {
  const head = () => { res.setHeader('Cache-Control', 'no-store'); res.setHeader('Referrer-Policy', 'same-origin'); res.setHeader('X-Frame-Options', 'DENY'); };
  const html = (c, h, p) => { head(); res.statusCode = c; res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; font-src 'self'; img-src 'self'; frame-ancestors 'none'; base-uri 'none'"); res.end(page(h, `<h1>${h}</h1><p>${p}</p><p><a style="color:#fff" href="/dashboard">Back to my dashboard</a></p>`)); };
  const go = (u) => { head(); res.statusCode = 303; res.setHeader('Location', u); res.end(); }, op = one((req.query || {}).op);
  if (!LINK.ready()) return html(503, 'Wallets aren\'t on yet.', 'HT7 Pay is still practice only.');
  try {
    if (op === 'callback') {
      if (req.method !== 'GET') return html(405, 'That didn\'t work.', 'Start again from your dashboard.');
      const who = await LINK.finish(one(req.query.state), one(req.query.code), get(req, 'ht7w'), byHash);
      if (!who) return html(400, 'Your wallet isn\'t connected.', 'Link didn\'t finish, or it took too long. Start again from your dashboard.');
      await LEDGER.note(who, { kind: 'wallet connected', by: 'you' }); return html(200, 'Your Link wallet is connected.', 'This is test mode. HT7 Pay can ask Link for an approval, but nothing gets charged.');
    }
    if (req.method !== 'POST' || req.headers.origin !== SITE) return html(403, 'That didn\'t come from your dashboard.', 'Open your dashboard and try again.');
    const s = open(key('session'), get(req, 'ht7'), 'session'), who = s && !s.expired && byHash(s.who); if (!who) return go('/dashboard');
    if (op === 'connect') { const b = randomBytes(24).toString('base64url'); res.setHeader('Set-Cookie', `ht7w=${b}; Path=/wallet; Max-Age=600; HttpOnly; Secure; SameSite=Lax`); return go(await LINK.begin(who, b)); }
    if (op === 'disconnect') { await LINK.disconnect(who); await LEDGER.note(who, { kind: 'wallet disconnected', by: 'you' }); return go('/dashboard'); }
    return html(404, 'Nothing here.', 'Open your dashboard instead.');
  } catch (e) { console.error('wallet', op, e.message); return html(502, 'Link didn\'t answer.', 'Nothing was charged. Try again in a minute.'); }
};
