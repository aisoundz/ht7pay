/* The person's own page: turn HT7 Pay off or on, set the daily limit, see every step. The AI has no way to do these except turning it off. */
const { seal, open } = require('../lib/seal.js'), { SITE, key, byInvite, byHash, fromLink } = require('../lib/auth.js'), LEDGER = require('../lib/ledger.js'), LINK = require('../lib/link.js'), { esc, page } = require('../lib/page.js');
const HOURS = 12, one = (v) => (typeof v === 'string' ? v : ''), usd = (c) => '$' + (c / 100).toLocaleString('en-US', { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 });
const when = (s) => new Date(s).toLocaleString('en-US', { timeZone: 'America/Los_Angeles', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const NAMES = { asked: 'You asked', found: 'It found', blocked: 'Blocked', yes: 'You said yes', no: 'You said no', stop: 'Turned off', start: 'Turned on', 'daily limit': 'New daily limit', 'wallet connected': 'Wallet connected', 'wallet disconnected': 'Wallet disconnected' };
const CSS = '<style>body{place-items:start center}.big{display:grid;gap:12px;border-top:1px solid #4a4c50;padding-top:20px}h2{font-size:24px;font-weight:600;margin:0}.off{background:#000;border-color:#fff}ol{list-style:none;margin:0;padding:0}li{border-top:1px solid #4a4c50;padding:12px 0;display:grid;gap:2px}li b{font-size:19px}li span{color:#d5d6d8}.out{background:none;border:0;min-height:44px;text-decoration:underline;font-weight:400;font-size:18px;justify-self:start;padding:0}</style>';

module.exports = async (req, res) => {
  const html = (c, inner) => { res.statusCode = c; for (const [n, v] of Object.entries({ 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; font-src 'self'; img-src 'self'; form-action 'self' https://login.link.com; frame-ancestors 'none'; base-uri 'none'" })) res.setHeader(n, v); res.end(page('HT7 Pay controls', CSS + inner)); };
  const go = () => { res.statusCode = 303; res.setHeader('Location', '/controls'); res.setHeader('Cache-Control', 'no-store'); res.end(); };
  const cookie = (v, age) => res.setHeader('Set-Cookie', `ht7=${v}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict`);
  if (!['GET', 'POST'].includes(req.method)) { res.setHeader('Allow', 'GET, POST'); return html(405, '<h1>That didn\'t work.</h1>'); }
  if (!LEDGER.on()) return html(503, '<h1>Controls aren\'t on yet.</h1><p>They start working once saved records are connected.</p>');
  const post = req.method === 'POST', body = post && req.body && typeof req.body === 'object' ? req.body : {}, act = one(body.do);
  if (post && req.headers.origin !== SITE) return html(403, '<h1>That didn\'t come from this page.</h1><p>Open the controls again and retry.</p>');
  const signIn = (bad) => html(bad ? 401 : 200, `<h1>Your controls</h1><p>Turn HT7 Pay off, set your daily limit, and see every step it took.</p><form method="post"><input type="hidden" name="do" value="in"><label>Your private HT7 Pay link<input type="password" name="invite" autocomplete="off" required autofocus></label>${bad ? '<p class="no" role="alert">That link didn\'t work. Copy the whole thing and try again.</p>' : ''}<button>Open my controls</button></form>`);
  if (act === 'in') { const w = byInvite(fromLink(one(body.invite))); if (!w) return signIn(true); cookie(seal(key('session'), { t: 'session', who: w.hash, x: Date.now() + HOURS * 36e5 }), HOURS * 3600); return go(); }
  const c = /(?:^|;\s*)ht7=([^;]+)/.exec(req.headers.cookie || ''), s = c && open(key('session'), c[1], 'session'), who = s && !s.expired && byHash(s.who);
  if (!who) return signIn(false);
  try {
    if (post) {
      if (act === 'out') { cookie('', 0); return go(); }
      if (act === 'stop') await LEDGER.stop(who, 'you'); else if (act === 'start') await LEDGER.start(who);
      else if (act === 'limit') { const n = Math.round(Number(one(body.limit).replace(/[$,\s]/g, '')) * 100); if (one(body.limit).trim() && n >= 0 && n <= LEDGER.MAX_LIMIT) await LEDGER.setLimit(who, n); }
      return go();
    }
    const st = await LEDGER.state(who), log = await LEDGER.recent(who, 50), wallet = LINK.ready() ? await LINK.connected(who) : null;
    html(200, `<h1>HT7 Pay is ${st.stopped ? 'off' : 'on'}.</h1><p>${st.stopped ? 'Nothing can be approved until you turn it back on.' : 'Nothing gets paid until you say yes.'}</p>
<form method="post"><input type="hidden" name="do" value="${st.stopped ? 'start' : 'stop'}"><button${st.stopped ? ' class="off"' : ''}>${st.stopped ? 'Turn it back on' : 'Stop everything'}</button></form>
<section class="big"><h2>Daily limit</h2><p>${usd(st.spent)} of ${usd(st.limit)} used today. Practice money.</p><form method="post"><input type="hidden" name="do" value="limit"><label>New daily limit, in dollars<input name="limit" inputmode="decimal" required placeholder="${st.limit / 100}"></label><button class="off">Save my limit</button></form></section>
${wallet === null ? '' : `<section class="big"><h2>Your wallet</h2><p>${wallet ? 'Link is connected in test mode. Nothing gets charged.' : 'Connect Link in test mode. Your card stays in Link, and HT7 Pay never sees it.'}</p><form method="post" action="/wallet/${wallet ? 'disconnect' : 'connect'}"><button class="off">${wallet ? 'Disconnect Link' : 'Connect Link'}</button></form></section>`}
<section class="big"><h2>Every step</h2>${log.length ? `<ol>${log.map((r) => `<li><b>${r.no}. ${esc(NAMES[r.kind] || r.kind)}${r.item ? ': ' + esc(r.item) : ''}</b><span>${[r.store && esc(r.store), r.total != null && usd(r.total), r.limit && usd(r.limit) + ' limit', r.id && esc(r.id), r.by && 'by ' + esc(r.by), r.at && when(r.at)].filter(Boolean).join(' · ')}</span>${r.why || r.missing ? `<span>${esc(r.why || r.missing)}</span>` : ''}${r.genuine ? '' : '<span class="no">This record was changed. Don\'t trust it.</span>'}</li>`).join('')}</ol>` : '<p>Nothing yet.</p>'}</section>
<form method="post"><input type="hidden" name="do" value="out"><button class="out">Sign out</button></form>`);
  } catch (e) { console.error('controls', e.message); html(503, '<h1>We can\'t reach your records.</h1><p>Nothing can be approved while this is happening. Try again in a minute.</p>'); }
};
