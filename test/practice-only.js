/* node test/practice-only.js  (needs redis-server). Proves nothing on the site can reach a wallet or spend real money, even with the owner's own link and an old Regular sign-in. */
const c = require('crypto'), fs = require('fs'), path = require('path'), R = path.join(__dirname, '..') + '/';
(async () => {
  const db = await require('./redis-rest.js')(6611), list = require(R + 'lib/invites.js'), sha = (s) => c.createHash('sha256').update(s).digest('hex'), inv = c.randomBytes(27).toString('base64url'); list.push({ name: 'Owner', on: true, owner: true, regular: true, hash: sha(inv) });
  Object.assign(process.env, { HT7PAY_SECRET: 'x'.repeat(40), KV_REST_API_URL: db.url, KV_REST_API_TOKEN: 't', HT7PAY_WALLET: 'test', LINK_CLIENT_ID: 'c', LINK_CLIENT_SECRET: 's', LINK_PUBLISHABLE_KEY: 'p' }); const log = console.log; console.log = console.error = () => {};
  const went = [], real = global.fetch; global.fetch = (u, q) => { went.push(String(u)); return real(u, q); };
  let n = 0, f = 0; const ok = (l, v) => { n++; if (!v) { f++; log('FAIL', l); } };
  const SITE = 'https://ht7pay.vercel.app', { seal } = require(R + 'lib/seal.js'), A = require(R + 'lib/auth.js'), mcp = require(R + 'api/mcp.js'), ctl = require(R + 'api/controls.js'), oauth = require(R + 'api/oauth.js');
  const call = (h, q) => new Promise((done) => { const H = {}, s = { setHeader: (k, v) => { H[k.toLowerCase()] = v; }, end: (b) => done({ status: s.statusCode, headers: H, body: b || '' }) }; h({ headers: {}, query: {}, method: 'POST', ...q }, s); });
  const soon = Date.now() + 1e6, tok = (aud) => 'Bearer ' + seal(A.key('token'), { t: 'access', who: sha(inv), app: 'x', aud, x: soon }), ping = { jsonrpc: '2.0', id: 1, method: 'ping' };
  ok('Practice still works', (await call(mcp, { headers: { authorization: tok(SITE + '/mcp') }, body: ping })).status === 200);
  ok('an old Regular token opens nothing', (await call(mcp, { headers: { authorization: tok(SITE + '/regular/mcp') }, body: ping })).status === 401 && (await call(mcp, { query: { m: 'real' }, headers: { authorization: tok(SITE + '/regular/mcp') }, body: ping })).status === 404);
  ok('nor does a Practice token at the old address', (await call(mcp, { query: { m: 'real' }, headers: { authorization: tok(SITE + '/mcp') }, body: ping })).status === 404);
  for (const op of ['resource', 'server', 'register', 'authorize', 'token']) ok('no Regular sign-in: ' + op, (await call(oauth, { query: { op, m: 'real' }, body: { invite: inv } })).status === 404);
  const old = seal(A.key('session'), { t: 'session', m: 'regular', who: sha(inv), x: soon });
  let r = await call(ctl, { method: 'GET', query: { m: 'real' }, headers: { cookie: 'ht7r=' + old } }); ok('/regular goes to Practice', r.status === 303 && r.headers.location === '/dashboard');
  r = await call(ctl, { method: 'GET', headers: { cookie: 'ht7=' + old } }); ok('an old Regular cookie shows only the sign-in', /Sign in/.test(r.body) && !/Early access/.test(r.body));
  r = await call(ctl, { headers: { origin: SITE }, body: { do: 'in', invite: inv } }); const ck = [].concat(r.headers['set-cookie']).map((x) => x.split(';')[0]).join('; '); r = await call(ctl, { method: 'GET', headers: { cookie: ck } });
  ok('the dashboard has no wallet and no way to pay', r.status === 200 && !/Regular|\bLink\b|wallet<|link\.com/.test(r.body.replace(/<style>.*?<\/style>/gs, '').replace(/private HT7 Pay link|private link/g, '')) && !/link\.com/.test(r.headers['content-security-policy']));
  for (const x of ['bought', 'quit']) ok('old button does nothing: ' + x, (await call(ctl, { headers: { origin: SITE, cookie: ck }, body: { do: x, id: 'HT7-00000000' } })).status === 303);
  const t = await call(mcp, { query: { key: inv }, body: { jsonrpc: '2.0', id: 1, method: 'tools/list' } }); ok('agents only see practice tools', t.status === 200 && !/REAL purchase|Link wallet/.test(t.body));
  const v = JSON.parse(fs.readFileSync(R + 'vercel.json', 'utf8')); ok('no address for either', !/regular|wallet/.test(JSON.stringify(v.rewrites)) && !v.functions['api/wallet.js']);
  for (const x of ['api/wallet.js', 'lib/link.js', 'lib/real.js', 'wallet']) ok('gone: ' + x, !fs.existsSync(R + x));
  const code = ['api', 'lib'].flatMap((d) => fs.readdirSync(R + d).map((x) => fs.readFileSync(R + d + '/' + x, 'utf8'))).join('\n'); ok('nothing calls Link or Stripe', !/api\.link\.com|login\.link\.com|api\.stripe\.com|LINK_CLIENT|spend_request/.test(code));
  ok('and nothing left this computer', went.every((u) => u.startsWith(db.url))); log(`${n - f} of ${n} passed`); db.stop(); process.exit(f ? 1 : 0);
})().catch((e) => { process.stderr.write(e.stack + '\n'); process.exit(1); });
