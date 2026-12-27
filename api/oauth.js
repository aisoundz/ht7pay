/* HT7 Pay sign-in (OAuth 2.1 with PKCE) for Gemini, Grok, ChatGPT and Claude.
   Nothing is stored: every code and token is sealed, runs out, and names one person from lib/invites.js.
   Limit of storing nothing: a single token can't be cancelled on its own. Turning the person off in lib/invites.js cancels all of theirs. */
const { createHash, randomBytes } = require('crypto');
const { seal, open } = require('../lib/seal.js'), { SITE, RESOURCE, key, byInvite, byHash } = require('../lib/auth.js');
const HOUR = 36e5, SCOPE = 'practice', used = new Map();

/* Only these apps can receive a sign-in. */
const APPS = [
  [/^oauth-redirect(-sandbox|-test)?\.googleusercontent\.com$/, /^\/[ra]\/./, 'Gemini'],
  [/^grok\.com$/, /^\/connectors/, 'Grok'],
  [/^chatgpt\.com$/, /^\/connector/, 'ChatGPT'],
  [/^claude\.(ai|com)$/, /^\/api\/mcp\/auth_callback$/, 'Claude']
];
const appFor = (uri) => { try { const u = new URL(uri); if (u.protocol !== 'https:' || u.username || u.password || u.port || u.hash) return ''; const a = APPS.find((x) => x[0].test(u.hostname) && x[1].test(u.pathname)); return a ? a[2] : ''; } catch { return ''; } };
const one = (v) => (typeof v === 'string' ? v : '');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');

const page = (title, inner) => `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><link rel="icon" href="/favicon.svg"><style>
@font-face{font-family:Jost;font-weight:400;font-display:swap;src:url(/jost-400.woff2) format("woff2")}@font-face{font-family:Jost;font-weight:600;font-display:swap;src:url(/jost-600.woff2) format("woff2")}
:root{color-scheme:dark}*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:20px;background:linear-gradient(118deg,#000 58%,#3a060a);color:#fff;font:18px/1.45 Jost,"Century Gothic",system-ui,sans-serif}
main{width:100%;max-width:440px;display:grid;gap:16px}b{font-size:22px;font-weight:600}h1{font-size:34px;line-height:1.08;font-weight:600;letter-spacing:-.015em;margin:0}p{margin:0;color:#d5d6d8}form,label{display:grid;gap:12px}label{gap:6px}
input{font:inherit;width:100%;min-height:52px;padding:10px 14px;border-radius:6px;border:1px solid #a9abad;background:#000;color:#fff}button{font:600 20px/1.2 inherit;font-family:inherit;min-height:54px;border-radius:6px;border:1px solid #D30C19;background:#D30C19;color:#fff;cursor:pointer}
.no{color:#ff8a90}.small{font-size:16px}:focus-visible{outline:3px solid #fff;outline-offset:3px}</style></head><body><main><b>HT7 Pay</b>${inner}</main></body></html>`;

/* Reads and checks a sign-in request. Returns null unless the app and the return address both match what was registered. */
function request(q) {
  const k = key('client'), c = k && open(k, one(q.client_id), 'client'), uri = one(q.redirect_uri);
  if (!c || !c.uris.includes(uri) || !appFor(uri)) return null;
  const bad = one(q.response_type) !== 'code' ? 'unsupported_response_type' : one(q.code_challenge_method) !== 'S256' || !/^[\w-]{43}$/.test(one(q.code_challenge)) ? 'invalid_request' : one(q.resource) && one(q.resource).replace(/\/$/, '') !== RESOURCE ? 'invalid_target' : '';
  return { app: appFor(uri), uri, bad, state: one(q.state), challenge: one(q.code_challenge), client: one(q.client_id) };
}
const back = (r, p) => { const u = new URL(r.uri); for (const [n, v] of Object.entries({ ...p, ...(r.state ? { state: r.state } : {}), iss: SITE })) u.searchParams.set(n, v); return u.href; };

module.exports = (req, res) => {
  const op = one((req.query || {}).op), body = req.body && typeof req.body === 'object' ? req.body : {};
  res.setHeader('Cache-Control', 'no-store');
  const json = (c, b) => { res.statusCode = c; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(b)); };
  const html = (c, t, inner) => { res.statusCode = c; res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.setHeader('X-Frame-Options', 'DENY'); res.setHeader('Referrer-Policy', 'no-referrer'); res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; font-src 'self'; img-src 'self'; frame-ancestors 'none'; base-uri 'none'"); res.end(page(t, inner)); };
  const go = (url) => { res.statusCode = 303; res.setHeader('Location', url); res.setHeader('Referrer-Policy', 'no-referrer'); res.end(); };
  const need = (m) => { if (req.method === m) return true; res.setHeader('Allow', m); json(405, { error: 'method_not_allowed' }); return false; };

  if (op === 'resource') return json(200, { resource: RESOURCE, authorization_servers: [SITE], scopes_supported: [SCOPE], bearer_methods_supported: ['header'], resource_name: 'HT7 Pay (practice)' });
  if (op === 'server') return json(200, { issuer: SITE, authorization_endpoint: SITE + '/oauth/authorize', token_endpoint: SITE + '/oauth/token', registration_endpoint: SITE + '/oauth/register', response_types_supported: ['code'], grant_types_supported: ['authorization_code', 'refresh_token'], code_challenge_methods_supported: ['S256'], token_endpoint_auth_methods_supported: ['none'], scopes_supported: [SCOPE], authorization_response_iss_parameter_supported: true });
  if (!key('client')) return op === 'authorize' ? html(503, 'Sign-in is off', '<h1>Sign-in isn\'t on yet.</h1><p>Try again later.</p>') : json(503, { error: 'temporarily_unavailable' });

  if (op === 'register') {
    if (!need('POST')) return;
    const uris = body.redirect_uris;
    if (!Array.isArray(uris) || !uris.length || uris.length > 10 || !uris.every((u) => typeof u === 'string' && u.length < 400 && appFor(u))) { console.log('register refused', JSON.stringify(uris || null).slice(0, 300)); return json(400, { error: 'invalid_redirect_uri', error_description: 'HT7 Pay only signs in to Gemini, Grok, ChatGPT and Claude.' }); }
    return json(201, { client_id: seal(key('client'), { t: 'client', uris }), client_id_issued_at: Math.floor(Date.now() / 1000), redirect_uris: uris, token_endpoint_auth_method: 'none', grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], scope: SCOPE });
  }

  if (op === 'authorize') {
    if (req.method !== 'GET' && !need('POST')) return;
    const post = req.method === 'POST', r = request(post ? body : req.query);
    if (!r) return html(400, 'Something is off', '<h1>This sign-in link isn\'t right.</h1><p>Go back to your AI app, remove HT7 Pay, and add it again.</p>');
    if (r.bad) return go(back(r, { error: r.bad }));
    const typed = one(body.invite).trim(), who = post && byInvite(typed.split(/[?#]/)[0].replace(/\/+$/, '').split('/').pop());
    if (who) return go(back(r, { code: seal(key('code'), { t: 'code', n: randomBytes(9).toString('base64url'), who: who.hash, uri: r.uri, ch: r.challenge, cl: r.client, x: Date.now() + 6e4 }) }));
    const keep = { response_type: 'code', client_id: r.client, redirect_uri: r.uri, state: r.state, code_challenge: r.challenge, code_challenge_method: 'S256' };
    return html(post ? 401 : 200, 'Sign in to HT7 Pay', `<h1>Connect HT7 Pay to ${r.app}?</h1><p>${r.app} will be able to run practice purchases with you. No real money, and no card or bank is connected.</p>
<form method="post" action="/oauth/authorize">${Object.entries(keep).map(([n, v]) => `<input type="hidden" name="${n}" value="${esc(v)}">`).join('')}<label>Your private HT7 Pay link<input type="password" name="invite" autocomplete="off" required autofocus${post ? ' aria-describedby="no" aria-invalid="true"' : ''}></label>${post ? '<p class="no" id="no" role="alert">That link didn\'t work. Copy the whole thing and try again.</p>' : ''}<button>Connect to ${r.app}</button></form><p class="small">Didn't ask for this? Close the page and nothing happens.</p>`);
  }

  if (op === 'token') {
    if (!need('POST')) return;
    const no = (e) => json(400, { error: e }), tk = key('token'), type = one(body.grant_type); let who, client;
    if (type === 'authorization_code') {
      const c = open(key('code'), one(body.code), 'code'), v = one(body.code_verifier);
      if (!c || c.expired || used.has(c.n) || c.cl !== one(body.client_id) || c.uri !== one(body.redirect_uri) || !/^[\w.~-]{43,128}$/.test(v) || createHash('sha256').update(v).digest('base64url') !== c.ch) return no('invalid_grant');
      for (const [n, x] of used) if (x < Date.now()) used.delete(n); used.set(c.n, c.x); who = c.who; client = c.cl;
    } else if (type === 'refresh_token') {
      const r = open(tk, one(body.refresh_token), 'refresh'); if (!r || r.expired || (one(body.client_id) && r.cl !== createHash('sha256').update(one(body.client_id)).digest('hex'))) return no('invalid_grant'); who = r.who; client = null;
    } else return no('unsupported_grant_type');
    if (one(body.resource) && one(body.resource).replace(/\/$/, '') !== RESOURCE) return no('invalid_target');
    if (!byHash(who)) return no('invalid_grant');
    return json(200, { access_token: seal(tk, { t: 'access', who, aud: RESOURCE, x: Date.now() + HOUR }), token_type: 'Bearer', expires_in: 3600, scope: SCOPE,
      refresh_token: client ? seal(tk, { t: 'refresh', who, cl: createHash('sha256').update(client).digest('hex'), x: Date.now() + 180 * 24 * HOUR }) : one(body.refresh_token) });
  }
  return json(404, { error: 'not_found' });
};
