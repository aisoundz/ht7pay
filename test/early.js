/* node test/early.js  (needs redis-server). SAVE=folder writes the dashboard out to look at. */
const c = require('crypto'), fs = require('fs'), R = require('path').join(__dirname, '..') + '/';
(async () => {
  const db = await require('./redis-rest.js')(6811), list = require(R + 'lib/invites.js'), sha = (s) => c.createHash('sha256').update(s).digest('hex'), inv = c.randomBytes(27).toString('base64url'), inv2 = c.randomBytes(27).toString('base64url');
  list.push({ name: 'Own', on: true, owner: true, regular: true, hash: sha(inv) }, { name: 'B', on: true, hash: sha(inv2) });
  Object.assign(process.env, { HT7PAY_SECRET: 'x'.repeat(40), KV_REST_API_URL: db.url, KV_REST_API_TOKEN: 't' }); const log = console.log; console.error = () => {};
  const api = require(R + 'api/early.js'), ctl = require(R + 'api/controls.js'), SITE = 'https://ht7pay.vercel.app';
  const call = (h, q) => new Promise((ok) => { const H = {}, s = { setHeader: (k, v) => { H[k.toLowerCase()] = v; }, end: (b) => ok({ status: s.statusCode, headers: H, body: b || '' }) }; h({ headers: {}, query: {}, method: 'POST', ...q }, s); });
  let ip = 0; const join = (email, x = {}, o = 'https://ht7pay.com', a = 'ip' + ip++) => call(api, { body: { email, ...x }, headers: { origin: o, 'x-real-ip': a } }), jar = (r) => [].concat(r.headers['set-cookie'] || []).map((x) => x.split(';')[0]).join('; ');
  const post = (body, cookie, query = {}, origin = SITE) => call(ctl, { body, headers: { origin, cookie }, query }), page = async (cookie, query = {}) => (await call(ctl, { method: 'GET', headers: { cookie }, query })).body, len = () => db.run(['HLEN', 'ht7:early']);
  let n = 0, f = 0; const ok = (l, v) => { n++; if (!v) { f++; log('FAIL', l); } };
  const a = await join(' Pat@Example.com '); ok('joins', a.status === 200 && await len() === 1); const again = await join('pat@example.com'); ok('twice is once, same answer', again.body === a.body && await len() === 1);
  for (const e of ['', 'x', 'a@b', 'a b@c.com', '<b>@c.com', 'a@c.com,b@d.com', 'a'.repeat(200) + '@c.com', null, { a: 1 }]) ok('refuses ' + JSON.stringify(e).slice(0, 20), (await join(e)).status === 400);
  ok('another site can\'t', (await join('z@c.com', {}, 'https://evil.example')).status === 403); ok('GET can\'t', (await call(api, { method: 'GET', headers: { origin: SITE } })).status === 405); await join('bot@c.com', { site: 'x' }); ok('bots aren\'t saved', await len() === 1);
  let last; for (let i = 0; i < 7; i++) last = await join(`p${i}@c.com`, {}, undefined, 'same'); ok('slows one person down', last.status === 429 && await len() === 7);
  const ck = jar(await post({ do: 'in', invite: inv })), ck2 = jar(await post({ do: 'in', invite: inv2 })), ckr = jar(await post({ do: 'in', invite: inv }, '', { m: 'real' }));
  let h = await page(ck); ok('owner sees them', /7 waiting, 0 let in/.test(h) && /pat@example\.com/.test(h)); ok('others don\'t', !/pat@example|Early access/.test(await page(ck2))); ok('not on Regular', !/pat@example/.test(await page(ckr, { m: 'real' }))); ok('not signed in sees nothing', !/pat@example/.test(await page('')));
  await post({ do: 'let in', email: 'pat@example.com' }, ck2); await post({ do: 'remove', email: 'pat@example.com' }, ck2); await post({ do: 'remove', email: 'pat@example.com' }, ckr, { m: 'real' }); await post({ do: 'remove', email: 'pat@example.com' }, ck, {}, 'https://evil.example'); ok('only the owner changes it', /7 waiting, 0 let in/.test(await page(ck)));
  await post({ do: 'let in', email: 'pat@example.com' }, ck); h = await page(ck); process.env.SAVE && fs.writeFileSync(process.env.SAVE + '/early-dash.html', h); ok('let in', /6 waiting, 1 let in/.test(h)); await post({ do: 'remove', email: 'p0@c.com' }, ck); ok('remove', /5 waiting, 1 let in/.test(await page(ck)) && await len() === 6);
  ok('unknown person is said plainly', (await post({ do: 'let in', email: 'no@c.com' }, ck)).status === 303 && await len() === 6);
  process.env.VERCEL_ENV = 'preview'; await join('draft@c.com'); ok('drafts keep their own list', await len() === 6 && await db.run(['HLEN', 'ht7:early:draft']) === 1); delete process.env.VERCEL_ENV;
  const u = process.env.KV_REST_API_URL; process.env.KV_REST_API_URL = 'http://127.0.0.1:1'; ok('says so when it can\'t save', (await join('q@c.com')).status === 503); process.env.KV_REST_API_URL = ''; ok('off without storage', (await join('q@c.com')).status === 503); process.env.KV_REST_API_URL = u;
  log(`${n - f}/${n} passed`); db.stop(); process.exit(f ? 1 : 0);
})();
