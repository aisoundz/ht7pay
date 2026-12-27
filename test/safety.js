/* node test/safety.js  (needs redis-server installed) */
const c = require('crypto'), R = require('path').join(__dirname, '..') + '/';
(async () => {
  const db = await require('./redis-rest.js')(), inv = c.randomBytes(27).toString('base64url'), list = require(R + 'lib/invites.js'); list.push({ name: 'T', on: true, hash: c.createHash('sha256').update(inv).digest('hex') });
  Object.assign(process.env, { HT7PAY_SECRET: 'x'.repeat(40), KV_REST_API_URL: db.url, KV_REST_API_TOKEN: 't' }); const log = console.log; console.log = () => {}; const err = console.error; console.error = () => {};
  const mcp = require(R + 'api/mcp.js'), ctl = require(R + 'api/controls.js'), L = require(R + 'lib/ledger.js'), who = list[list.length - 1];
  const call = (h, q) => new Promise((ok) => { const H = {}, s = { setHeader: (k, v) => { H[k.toLowerCase()] = v; }, end: (b) => ok({ status: s.statusCode, headers: H, body: b || '' }) }; h({ headers: {}, query: {}, method: 'POST', ...q }, s); });
  const T = async (name, a = {}) => JSON.parse((await call(mcp, { query: { key: inv }, body: { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: a } } })).body).result;
  const lim = async (n) => (await T('set_limit', { item: '2 hard drives', limit_usd: n })).content[0].text.split('limit_code: ')[1], show = async (t, l, x) => T('show_purchase', { limit_code: await lim(l), store: 'S', total_usd: t, pay_method: 'card', price_is_real: true, tax: 'included', shipping: 'free', ...x });
  const tap = (s, answer = 'yes') => T('answer_purchase', { yes_code: s._meta['ht7pay/yes'], answer }), st = (r) => r.structuredContent && r.structuredContent.state;
  let n = 0, f = 0; const ok = (l, v) => { n++; if (!v) { f++; log('FAIL', l); } };
  let s = await show(113.98, 120, { tax: 'not_included' }); ok('the hard drive case warns', s.structuredContent.gap.over && /\$126\.52/.test(s.structuredContent.gap.text) && /over their \$120 limit/.test(s.content[0].text));
  s = await show(50, 120, { tax: undefined, shipping: undefined }); ok('not told is not sure', /may not be included/.test(s.structuredContent.gap.title) && !s.structuredContent.gap.over);
  s = await show(50, 120); ok('all in, no warning', !s.structuredContent.gap);
  const both = await Promise.all(Array.from({ length: 12 }, () => tap(s))); ok('twelve taps at once, one yes', both.filter((r) => st(r) === 'paid').length === 1); ok('spent counted once', (await L.state(who)).spent === 5000);
  s = await show(20, 30); ok('no', st(await tap(s, 'no')) === 'no'); ok('no then yes refused', st(await tap(s)) === 'error');
  await L.setLimit(who, 10000); const a = await show(40, 50), b = await show(45, 50); const two = await Promise.all([tap(a), tap(b)]); ok('two different buys cannot both pass the daily limit', two.filter((r) => st(r) === 'paid').length === 1);
  ok('over daily is blocked early', st(await show(60, 80)) === 'blocked');
  await L.setLimit(who, 100000); s = await show(10, 20); await T('stop_everything'); ok('off beats a waiting yes', st(await tap(s)) === 'error'); 
  const flip = (c, answer = 'yes') => T('answer_purchase', { yes_code: c, answer }); let o = await show(10, 20); ok('off: card has the on button, no yes', st(o) === 'off' && o._meta['ht7pay/on'] && !o._meta['ht7pay/yes']); ok('the on code is not in the text', !JSON.stringify([o.content, o.structuredContent]).includes(o._meta['ht7pay/on']));
  ok('off code cannot turn on', st(await flip(s._meta['ht7pay/off'])) === 'off' && (await L.state(who)).stopped); ok('a yes code cannot turn on', st(await flip(s._meta['ht7pay/yes'])) === 'error' && (await L.state(who)).stopped);
  const lc = await lim(5); await flip(lc); ok('a limit code cannot turn on', (await L.state(who)).stopped); await T('person_said', { ask_code: o._meta['ht7pay/on'], answer: 'yes', their_exact_words: 'on' }); ok('typed words cannot turn on', (await L.state(who)).stopped);
  ok('card turns on', st(await flip(o._meta['ht7pay/on'])) === 'ask' && !(await L.state(who)).stopped); o = await show(10, 20); ok('card turns off', st(await flip(o._meta['ht7pay/off'])) === 'off' && (await L.state(who)).stopped);
  // back on goes straight back to the purchase
  const M = (r, x) => (r._meta || {})['ht7pay/' + x]; await L.start(who); await L.setLimit(who, 100000);
  o = await show(16.5, 20); let w = await flip(M(o, 'off')); ok('off keeps nothing to approve', st(w) === 'off' && !M(w, 'yes')); w = await flip(M(w, 'on'));
  ok('back to the same purchase', st(w) === 'ask' && w.structuredContent.total === 1650 && w.structuredContent.limit === 2000 && M(w, 'yes') && M(w, 'off')); ok('the new yes is not in the text', !JSON.stringify([w.content, w.structuredContent]).includes(M(w, 'yes')) && !/ask_code/.test(w.content[0].text));
  const pair = await Promise.all([tap(o), tap(w)]); ok('old and new yes: only one works', pair.filter((r) => st(r) === 'paid').length === 1);
  w = await flip(M(await flip(M(w, 'off')), 'on')); ok('an answered purchase shows its receipt, with no new yes', st(w) === 'paid' && w.structuredContent.again && pair.some((r) => (r.structuredContent || {}).id === w.structuredContent.id) && !M(w, 'yes'));
  o = await show(16.5, 20); await tap(o, 'no'); w = await flip(M(await flip(M(o, 'off')), 'on')); ok('a no stays no', st(w) === 'no' && !M(w, 'yes')); const spent = (await L.state(who)).spent; await flip(M(await flip(M(w, 'off')), 'on')); ok('off and on spends nothing', (await L.state(who)).spent === spent);
  await L.stop(who, 'you'); o = await show(16.5, 20); w = await flip(M(o, 'on')); ok('found while off, shown when on', st(w) === 'ask' && st(await tap(w)) === 'paid');
  await L.stop(who, 'you'); o = await show(30, 20); ok('over the limit stays blocked after on', st(await flip(M(o, 'on'))) === 'blocked');
  await L.stop(who, 'you'); o = await show(16.5, 20, { pay_method: 'gift_card' }); w = await flip(M(o, 'on')); ok('gift card stays blocked after on', st(w) === 'blocked' && !M(w, 'yes'));
  o = await show(16.5, 20); w = await flip(M(o, 'off')); await L.setLimit(who, 100); ok('daily limit is checked again', st(await flip(M(w, 'on'))) === 'blocked'); await L.setLimit(who, 100000);
  s = await show(10, 20); await L.stop(who, 'you');
  // store links
  await L.start(who);
  const { check } = require(R + 'lib/shop.js'), yes = (a, b) => ok(`fits: ${a} ${b}`, check(a, b).ok && check(a, b).url), nope = (a, b) => ok(`warns: ${a} ${b}`, !check(a, b).ok && !check(a, b).url);
  [['Best Buy', 'https://www.bestbuy.com/site/x/1.p?skuId=1'], ['Amazon', 'https://www.amazon.com/dp/B0'], ['Anker on Amazon', 'https://amazon.com/dp/B0'], ["Lowe's", 'https://www.lowes.com/pd/1'], ['The Home Depot', 'https://www.homedepot.com/p/1'], ['Apple Store', 'https://store.apple.com/x'], ['Peak Design', 'https://www.peakdesign.com/products/case'], ['Apple Valley Farm', 'https://applevalleyfarm.com/'], ['Casetify', 'https://www.casetify.com/x'], ['Acme Gear', 'https://acme-gear.co.uk/x']].forEach((x) => yes(...x));
  [['Best Buy', 'https://bestbuy-deals.com/x'], ['Best Buy', 'https://bestbuy.com.deals.shop/x'], ['Best Buy', 'https://bestbuy.myshopify.com/x'], ['Best Buy Deals', 'https://bestbuydeals.com/'], ['Amazon', 'https://amaz0n.com/'], ['Amaz0n', 'https://amaz0n.com/'], ['Walrnart', 'https://walrnart.com/'], ['Acme Gear', 'https://totally-other.com/'], ['Acme Gear', 'https://acmegear.wixsite.com/shop'], ['Amazon', 'https://amzn.to/abc'], ['Amazon', 'https://amazon.com@evil.com/'], ['Amazon', 'http://amazon.com/'], ['Amazon', 'https://amazon.com:8443/'], ['Amazon', 'javascript:alert(1)'], ['Amazon', 'https://\u0430mazon.com/'], ['Amazon', 'https://xn--mazon-3ve.com/'], ['X', 'https://127.0.0.1/'], ['X', 'https://localhost/'], ['Best Buy', undefined], ['Best Buy', 'https://bestbuy.com/"onclick="x']].forEach((x) => nope(...x));
  o = await show(16.5, 20, { store: 'Best Buy', link: 'https://www.bestbuy.com/p/1' }); ok('real store: address and link', o.structuredContent.shop.site === 'bestbuy.com' && o.structuredContent.shop.url); w = await flip(M(await flip(M(o, 'off')), 'on')); ok('link comes back after on', w.structuredContent.shop.url === o.structuredContent.shop.url); w = await tap(w); ok('receipt has the address', w.structuredContent.shop.site === 'bestbuy.com' && /\(bestbuy\.com\)/.test((await T('check_receipt', { receipt_code: w.structuredContent.code })).content[0].text));
  o = await show(16.5, 20, { store: 'Best Buy', link: 'https://bestbuy-deals.com/' }); ok('the agent is told about a bad address', /Tell them this/.test(o.content[0].text) && !JSON.stringify(o.structuredContent).includes('https://')); o = await show(16.5, 20, { store: 'Best Buy', price_is_real: false, link: 'https://www.bestbuy.com/p/1' }); ok('a made-up price never gets a link', !o.structuredContent.shop && !JSON.stringify(o).includes('https://www.bestbuy')); ok('never says a store is safe', !/\bis safe\b|\bverified\b/i.test(require('fs').readFileSync(R + 'lib/shop.js', 'utf8').split('*/').slice(1).join('')));
  await L.stop(who, 'you');
  // controls page
  const SITE = 'https://ht7pay.vercel.app', P = (body, cookie, origin = SITE) => call(ctl, { body, headers: { origin, cookie } });
  ok('locked without sign in', /Open my controls/.test((await call(ctl, { method: 'GET' })).body)); ok('wrong link', (await P({ do: 'in', invite: 'z'.repeat(40) })).status === 401);
  let r = await P({ do: 'in', invite: 'https://ht7pay.vercel.app/connect/' + inv }); const ck = r.headers['set-cookie'].split(';')[0]; ok('sign in', r.status === 303 && /HttpOnly; Secure; SameSite=Strict/.test(r.headers['set-cookie']));
  ok('other site refused', (await P({ do: 'start' }, ck, 'https://evil.example')).status === 403 && (await L.state(who)).stopped); ok('no cookie refused', (await P({ do: 'start' })).status === 200 && (await L.state(who)).stopped);
  await P({ do: 'start' }, ck); ok('person turns it on', !(await L.state(who)).stopped); ok('then yes works', st(await tap(s)) === 'paid');
  await P({ do: 'limit', limit: '$250' }, ck); ok('limit saved', (await L.state(who)).limit === 25000); await P({ do: 'limit', limit: 'abc' }, ck); await P({ do: 'limit', limit: '-5' }, ck); await P({ do: 'limit', limit: '' }, ck); ok('bad limits ignored', (await L.state(who)).limit === 25000);
  await T('set_limit', { item: '"><script>x</script>', limit_usd: 5 }); const pg = (await call(ctl, { method: 'GET', headers: { cookie: ck } })).body; ok('page', /HT7 Pay is on/.test(pg) && !/<script/.test(pg) && /You said yes/.test(pg)); if (process.env.SAVE) require('fs').writeFileSync(process.env.SAVE, pg);
  const logkey = L.k(who, 'log'), first = await db.run(['LINDEX', logkey, '-1']); await db.run(['LSET', logkey, '-1', first.replace('limit', 'limi7')]); ok('a changed record shows', (await L.recent(who, 1))[0].genuine === false);
  // store down: nothing approved
  s = await show(5, 9); db.stop(); await new Promise((q) => setTimeout(q, 200)); ok('store down means no yes', st(await tap(s)) === 'error'); ok('controls say so', (await call(ctl, { method: 'GET', headers: { cookie: ck } })).status === 503);
  delete process.env.KV_REST_API_URL; ok('no store: practice still works', st(await tap(await show(5, 9))) === 'paid');
  log(n - f, 'of', n, 'passed'); process.exit(f ? 1 : 0);
})();
