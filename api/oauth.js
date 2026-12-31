/* HT7 Pay sign-in (OAuth 2.1 with PKCE) for Gemini, Grok, ChatGPT and Claude.
   Nothing is stored: every code and token is sealed, runs out, and names one person from lib/invites.js.
   Limit of storing nothing: a single token can't be cancelled on its own. Turning the person off in lib/invites.js cancels all of theirs. */
const { createHash, randomBytes } = require('crypto');
const { seal, open } = require('../lib/seal.js'), { SITE, RESOURCE, BUILDS, BUILDS_SITE, OLD_BUILDS, atBuilds, door, key, byInvite, whoIs, fromLink } = require('../lib/auth.js'), GUESTS = require('../lib/guests.js');
const { esc, page, buildsPage } = require('../lib/page.js');
const HOUR = 36e5, used = new Map();
const SIDE = { practice: { home: SITE, aud: RESOURCE, scope: 'practice', name: 'HT7 Pay' }, builds: { home: BUILDS_SITE, aud: BUILDS, scope: 'practice', name: 'AnisBuilds' } };

/* Only these apps can receive a sign-in. */
const APPS = [
  [/^oauth-redirect(-sandbox|-test)?\.googleusercontent\.com$/, /^\/[ra]\/./, 'Gemini'],
  [/^grok\.com$/, /^\/connectors/, 'Grok'],
  [/^chatgpt\.com$/, /^\/connector/, 'ChatGPT'],
  [/^claude\.(ai|com)$/, /^\/api\/mcp\/auth_callback$/, 'Claude']
];
const appFor = (uri) => { try { const u = new URL(uri); if (u.protocol !== 'https:' || u.username || u.password || u.port || u.hash) return ''; const a = APPS.find((x) => x[0].test(u.hostname) && x[1].test(u.pathname)); return a ? a[2] : ''; } catch { return ''; } };
const one = (v) => (typeof v === 'string' ? v : '');
/* Reads and checks a sign-in request. Returns null unless the app and the return address both match what was registered. */
function request(q, on) {
  const k = key('client'), c = k && open(k, one(q.client_id), 'client'), uri = one(q.redirect_uri);
  if (!c || !c.uris.includes(uri) || !appFor(uri)) return null;
  const aud = one(q.resource).replace(/\/$/, '') || on.aud, bad = one(q.response_type) !== 'code' ? 'unsupported_response_type' : one(q.code_challenge_method) !== 'S256' || !/^[\w-]{43}$/.test(one(q.code_challenge)) ? 'invalid_request' : !(on.aud === BUILDS ? [BUILDS] : [RESOURCE, OLD_BUILDS]).includes(aud) ? 'invalid_target' : '';
  return { app: appFor(uri), uri, bad, aud, builds: aud === BUILDS || aud === OLD_BUILDS, state: one(q.state), challenge: one(q.code_challenge), client: one(q.client_id) };
}
const back = (r, p, on) => { const u = new URL(r.uri); for (const [n, v] of Object.entries({ ...p, ...(r.state ? { state: r.state } : {}), iss: on.home })) u.searchParams.set(n, v); return u.href; };

module.exports = async (req, res) => {
  const op = one((req.query || {}).op), on = atBuilds(req) ? SIDE.builds : SIDE.practice, SCOPE = on.scope, body = req.body && typeof req.body === 'object' ? req.body : {};
  res.setHeader('Cache-Control', 'no-store');
  const json = (c, b) => { res.statusCode = c; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(b)); };
  const html = (c, t, inner, look = page) => { res.statusCode = c; res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.setHeader('X-Frame-Options', 'DENY'); res.setHeader('Referrer-Policy', 'same-origin'); res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; font-src 'self'; img-src 'self'; frame-ancestors 'none'; base-uri 'none'"); res.end(look(t, inner)); };
  const go = (url) => { res.statusCode = 303; res.setHeader('Location', url); res.setHeader('Referrer-Policy', 'no-referrer'); res.end(); };
  const need = (m) => { if (req.method === m) return true; res.setHeader('Allow', m); json(405, { error: 'method_not_allowed' }); return false; };

  if (one((req.query || {}).m)) return json(404, { error: 'not_found' });   // old Regular addresses
  if (op === 'resource') return json(200, { resource: on.aud === RESOURCE && one((req.query || {}).at) === 'anisbuilds' ? OLD_BUILDS : on.aud, authorization_servers: [on.home], scopes_supported: [SCOPE], bearer_methods_supported: ['header'], resource_name: on.aud === BUILDS || one((req.query || {}).at) === 'anisbuilds' ? 'AnisBuilds' : 'HT7 Pay (practice)' });
  if (op === 'server') return json(200, { issuer: on.home, authorization_endpoint: on.home + '/oauth/authorize', token_endpoint: on.home + '/oauth/token', registration_endpoint: on.home + '/oauth/register', response_types_supported: ['code'], grant_types_supported: ['authorization_code', 'refresh_token'], code_challenge_methods_supported: ['S256'], token_endpoint_auth_methods_supported: ['none'], scopes_supported: [SCOPE], authorization_response_iss_parameter_supported: true });
  if (!key('client')) return op === 'authorize' ? html(503, 'Sign-in is off', '<h1>Sign-in isn\'t on yet.</h1><p>Try again later.</p>') : json(503, { error: 'temporarily_unavailable' });

  if (op === 'register') {
    if (!need('POST')) return;
    const uris = body.redirect_uris;
    if (!Array.isArray(uris) || !uris.length || uris.length > 10 || !uris.every((u) => typeof u === 'string' && u.length < 400 && appFor(u))) { console.log('register refused', JSON.stringify(uris || null).slice(0, 300)); return json(400, { error: 'invalid_redirect_uri', error_description: 'HT7 Pay only signs in to Gemini, Grok, ChatGPT and Claude.' }); }
    return json(201, { client_id: seal(key('client'), { t: 'client', uris }), client_id_issued_at: Math.floor(Date.now() / 1000), redirect_uris: uris, token_endpoint_auth_method: 'none', grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], scope: SCOPE });
  }

  if (op === 'authorize') {
    if (req.method !== 'GET' && !need('POST')) return;
    const post = req.method === 'POST', r = request(post ? body : req.query, on);
    if (!r) return html(400, 'Something is off', '<h1>This sign-in link isn\'t right.</h1><p>Go back to the app you came from, remove HT7 Pay, and add it again.</p>');
    if (r.bad) return go(back(r, { error: r.bad }, on));
    /* Three ways in: already signed in on this browser, a new one-tap account, or a private link. The first two only count from this page's own button. */
    const s = open(key('session'), (/(?:^|;\s*)ht7=([^;]+)/.exec(req.headers.cookie || '') || [])[1], 'session'), tap = post && one(body.do) === 'connect', link = post && !tap; let who = null, why = '', me = null;
    try {
      me = s && !s.expired && !s.m ? await whoIs(s.who) : null;
      if (link) { who = door(byInvite(fromLink(one(body.invite)))); if (!who) why = 'That link didn\'t work. Copy the whole thing and try again.'; }
      else if (tap && req.headers.origin !== on.home) why = 'That didn\'t come from this page. Press Connect again.';
      else if (tap && me) who = me;
      else if (tap) {
        who = await GUESTS.create(String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || '').split(',')[0]);
        if (who) res.setHeader('Set-Cookie', `ht7=${seal(key('session'), { t: 'session', who: who.hash, x: Date.now() + GUESTS.DAYS * 864e5 })}; Path=/; Max-Age=${GUESTS.DAYS * 86400}; HttpOnly; Secure; SameSite=Lax`); else why = 'We can\'t open more practice accounts right now. Try again tomorrow.';
      }
    } catch (e) { console.error('connect', e.message); why = 'We can\'t reach our records. Try again in a minute.'; }
    if (who) return go(back(r, { code: seal(key('code'), { t: 'code', n: randomBytes(9).toString('base64url'), who: who.hash, m: SCOPE, aud: r.aud, app: r.app, uri: r.uri, ch: r.challenge, cl: r.client, x: Date.now() + 6e4 }) }, on));
    const keep = Object.entries({ response_type: 'code', client_id: r.client, redirect_uri: r.uri, state: r.state, code_challenge: r.challenge, code_challenge_method: 'S256', resource: r.aud }).map(([n, v]) => `<input type="hidden" name="${n}" value="${esc(v)}">`).join(''), easy = me || GUESTS.open(), no = why ? `<p class="no" id="no" role="alert">${why}</p>` : '';
    const byLink = `<form method="post" action="/oauth/authorize">${keep}<label>Your private HT7 Pay link<input type="password" name="invite" autocomplete="off" required${easy ? '' : ' autofocus'}${link ? ' aria-describedby="no" aria-invalid="true"' : ''}></label>${link ? no : ''}<button${easy ? ' class="off"' : ''}>Connect with my link</button></form>`;
    if (r.builds) return html(post ? (link ? 401 : 403) : 200, 'Connect AnisBuilds', `<h1>Connect AnisBuilds to ${r.app}?</h1><p>Then you can ask ${r.app} for these, right in the chat:</p>
<ul><li><b>Lessons</b>One-minute lessons on chips, AI and payments</li><li><b>Teleprompter</b>Write a script and open it on your phone</li><li><b>HT7 Pay</b>Practice shopping with an agent. No real money</li></ul>
${easy ? `<form method="post" action="/oauth/authorize">${keep}${tap ? no : ''}<button name="do" value="connect">Connect to ${r.app}</button></form><p class="small">Free. No name, email or password, and no card or bank is connected.</p>` : byLink}<p class="small">Didn't ask for this? Close the page and nothing happens. <a href="https://ht7pay.com/privacy.html">Privacy</a></p>`, buildsPage);
    return html(post ? (link ? 401 : 403) : 200, 'Connect HT7 Pay', `<h1>Connect ${on.name} to ${r.app}?</h1><p>${r.app} will be able to run practice purchases with you. No real money, and no card or bank is connected.</p>
${easy ? `<form method="post" action="/oauth/authorize">${keep}${tap ? no : ''}<button name="do" value="connect">Connect to ${r.app}</button></form><p class="small">${me && !me.guest ? 'You\'re signed in, so this uses your own limit and receipts.' : me ? 'This uses the same limit and receipts as your other agents.' : 'You get your own practice account. No name, email or password.'}</p>${me ? '' : `<details${link ? ' open' : ''}><summary>I have a private link</summary>${byLink}</details>`}` : byLink}<p class="small">Didn't ask for this? Close the page and nothing happens. <a href="https://ht7pay.com/privacy.html">Privacy</a></p>`);
  }

  if (op === 'token') {
    if (!need('POST')) return;
    const no = (e) => json(400, { error: e }), tk = key('token'), type = one(body.grant_type); let who, client, app, aud = on.aud;
    if (type === 'authorization_code') {
      const c = open(key('code'), one(body.code), 'code'), v = one(body.code_verifier);
      if (!c || c.expired || c.m !== SCOPE || used.has(c.n) || c.cl !== one(body.client_id) || c.uri !== one(body.redirect_uri) || !/^[\w.~-]{43,128}$/.test(v) || createHash('sha256').update(v).digest('base64url') !== c.ch) return no('invalid_grant');
      for (const [n, x] of used) if (x < Date.now()) used.delete(n); used.set(c.n, c.x); who = c.who; client = c.cl; app = c.app; aud = c.aud || on.aud;
    } else if (type === 'refresh_token') {
      const r = open(tk, one(body.refresh_token), 'refresh'); if (!r || r.expired || (r.m || 'practice') !== SCOPE || (one(body.client_id) && r.cl !== createHash('sha256').update(one(body.client_id)).digest('hex'))) return no('invalid_grant'); who = r.who; client = null; app = r.app; aud = r.aud || on.aud;
    } else return no('unsupported_grant_type');
    if (one(body.resource) && one(body.resource).replace(/\/$/, '') !== aud) return no('invalid_target');
    try { if (!(await whoIs(who))) return no('invalid_grant'); } catch (e) { console.error('token', e.message); return json(503, { error: 'temporarily_unavailable' }); }
    return json(200, { access_token: seal(tk, { t: 'access', who, app, aud, x: Date.now() + HOUR }), token_type: 'Bearer', expires_in: 3600, scope: SCOPE,
      refresh_token: client ? seal(tk, { t: 'refresh', who, app, aud, m: SCOPE, cl: createHash('sha256').update(client).digest('hex'), x: Date.now() + 180 * 24 * HOUR }) : one(body.refresh_token) });
  }
  return json(404, { error: 'not_found' });
};
