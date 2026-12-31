/* One tap at connect.anisbuilds.com, then the dashboard at that same address: the person is signed in, their waiting purchase is there, and the links agents give point to it. Needs redis-server. */
const { spawn } = require('child_process'), http = require('http'), c = require('crypto'), net = require('net'), R = require('path').join(__dirname, '..') + '/';
const redis = spawn('redis-server', ['--port', '6399', '--save', '', '--appendonly', 'no'], { stdio: 'ignore' });
const raw = (args) => new Promise((ok, no) => { const s = net.connect(6399, '127.0.0.1'), out = []; s.on('error', no); s.on('data', (d) => { out.push(d); const b = Buffer.concat(out); try { const r = parse(b, 0); s.end(); ok(r[0]); } catch (e) { if (e !== 'more') no(e); } }); s.write(`*${args.length}\r\n` + args.map((a) => `$${Buffer.byteLength(a)}\r\n${a}\r\n`).join('')); });
const parse = (b, i) => { const e = b.indexOf('\r\n', i); if (e < 0) throw 'more'; const t = String.fromCharCode(b[i]), l = b.toString('utf8', i + 1, e), n = e + 2; if (t === '+') return [l, n]; if (t === '-') throw new Error(l); if (t === ':') return [Number(l), n]; if (t === '$') { if (l === '-1') return [null, n]; const z = n + Number(l); if (b.length < z + 2) throw 'more'; return [b.toString('utf8', n, z), z + 2]; } let a = [], p = n; if (l === '-1') return [null, n]; for (let k = 0; k < Number(l); k++) { const [v, q] = parse(b, p); a.push(v); p = q; } return [a, p]; };
const rest = http.createServer((q, s) => { let b = ''; q.on('data', (d) => b += d).on('end', async () => { try { s.end(JSON.stringify({ result: await raw(JSON.parse(b)) })); } catch (e) { s.statusCode = 400; s.end(JSON.stringify({ error: String(e.message || e) })); } }); });
let n = 0, f = 0; const ok = (l, v) => { n++; if (!v) { f++; console.log('FAIL', l); } };
rest.listen(6398, async () => { try {
  await new Promise((r) => setTimeout(r, 700)); Object.assign(process.env, { KV_REST_API_URL: 'http://127.0.0.1:6398', KV_REST_API_TOKEN: 'x', HT7PAY_SECRET: c.randomBytes(32).toString('hex') });
  const oauth = require(R + 'api/oauth.js'), mcp = require(R + 'api/mcp.js'), ctl = require(R + 'api/controls.js');
  const call = (h, o) => new Promise((done) => { const H = {}, s = { setHeader: (k, v) => { H[k.toLowerCase()] = v; }, end: (b) => done({ status: s.statusCode, headers: H, body: b || '' }) }; h({ query: {}, method: 'POST', ...o, headers: { ...o.headers } }, s); });
  for (const [host, site, path] of [['connect.anisbuilds.com', 'https://connect.anisbuilds.com', '/mcp'], ['ht7pay.vercel.app', 'https://ht7pay.vercel.app', '/mcp']]) {
    const hd = { host, 'x-forwarded-host': host }, uri = 'https://claude.ai/api/mcp/auth_callback', v = c.randomBytes(32).toString('base64url');
    const cl = JSON.parse((await call(oauth, { query: { op: 'register' }, headers: hd, body: { redirect_uris: [uri] } })).body).client_id;
    const q = { response_type: 'code', client_id: cl, redirect_uri: uri, state: 's', code_challenge: c.createHash('sha256').update(v).digest('base64url'), code_challenge_method: 'S256', resource: site + path };
    ok('another page can\'t tap ' + host, (await call(oauth, { query: { op: 'authorize' }, headers: { ...hd, origin: 'https://evil.example' }, body: { ...q, do: 'connect' } })).status === 403);
    const tap = await call(oauth, { query: { op: 'authorize' }, headers: { ...hd, origin: site, 'x-real-ip': '1.1.1.1' }, body: { ...q, do: 'connect' } }); ok('one tap ' + host, tap.status === 303 && tap.headers['set-cookie']);
    const cookie = String(tap.headers['set-cookie']).split(';')[0], code = new URL(tap.headers.location).searchParams.get('code');
    const tok = JSON.parse((await call(oauth, { query: { op: 'token' }, headers: hd, body: { grant_type: 'authorization_code', code, redirect_uri: uri, client_id: cl, code_verifier: v, resource: site + path } })).body), au = { ...hd, authorization: 'Bearer ' + tok.access_token };
    const T = async (name, a) => JSON.parse((await call(mcp, { headers: au, body: { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: a } } })).body).result.content[0].text;
    const lim = (await T('set_limit', { item: 'blue lamp', limit_usd: 50 })).split('limit_code: ')[1].trim(); await T('show_purchase', { limit_code: lim, store: 'S', total_usd: 40, pay_method: 'card', price_is_real: false, tax: 'included', shipping: 'free' });
    ok('agent gives the right dashboard ' + host, (await T('purchase_status', {})).includes(site + '/dashboard'));
    const d = await call(ctl, { method: 'GET', headers: { ...hd, cookie } }); ok('dashboard opens signed in ' + host, d.status === 200 && /blue lamp/.test(d.body));
    ok('dashboard buttons work ' + host, (await call(ctl, { headers: { ...hd, cookie, origin: site }, body: { do: 'stop' } })).status === 303 && /turned off/.test(await T('set_limit', { item: 'x', limit_usd: 5 })));
    ok('other pages still can\'t ' + host, (await call(ctl, { headers: { ...hd, cookie, origin: 'https://evil.example' }, body: { do: 'start' } })).status === 403 && (await call(ctl, { headers: { ...hd, cookie, origin: host === 'ht7pay.vercel.app' ? 'https://connect.anisbuilds.com' : 'https://ht7pay.vercel.app' }, body: { do: 'start' } })).status === 403);
  }
} catch (e) { f++; console.log('FAIL', e); } console.log(n - f, 'of', n, 'passed'); redis.kill(); process.exit(f ? 1 : 0); });
