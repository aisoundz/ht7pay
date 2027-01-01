/* node test/city.js  (needs redis-server). Lights come on only after real use, count once for each account, and go when the account goes. */
const c = require('crypto'), R = require('path').join(__dirname, '..') + '/';
(async () => {
  const db = await require('./redis-rest.js')(6731); process.env.KV_REST_API_URL = db.url; process.env.KV_REST_API_TOKEN = 't'; process.env.HT7PAY_SECRET = c.randomBytes(32).toString('hex');
  const real = fetch; globalThis.fetch = (u, o) => String(u) === 'https://anisbuilds.com/posts.js' ? Promise.resolve(new Response('window.POSTS = [{ id: "hot", topic: "Chips", title: "Why your phone gets hot", body: ["x"], lesson: "y", src: [] }];')) : real(u, o);
  const CITY = require(R + 'lib/city.js'), B = require(R + 'lib/builds.js'), G = require(R + 'lib/guests.js'), MCP = require(R + 'api/mcp.js'), API = require(R + 'api/city.js');
  let n = 0, f = 0; const ok = (l, v) => { n++; if (!v) { f++; console.log('FAIL', l); } }, same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const get = async (method = 'GET') => { const r = { h: {}, setHeader(k, v) { this.h[k] = v; }, end(b) { this.b = JSON.parse(b); } }; await API({ method }, r); return r; };
  const A = await G.create('1.1.1.1'), Z = await G.create('2.2.2.2'), T = (w, name, a = {}, ui = true) => B.call(name, a, ui, w), X = (r) => r.content[0].text;
  ok('starts empty', same((await get()).b, { connect: 0, pay: 0, tele: 0 })); ok('no light just for connecting', !(await CITY.mine(A)).length);
  ok('missed lesson, no light', !/turned on/.test(X(await T(A, 'find_lesson', { about: 'volcanoes' }))) && !(await CITY.mine(A)).length);
  ok('lesson lights', /turned on their window in the AnisBuilds building/.test(X(await T(A, 'find_lesson', { about: 'phone hot' })))); ok('says it once', !/turned on/.test(X(await T(A, 'find_lesson', { about: 'phone hot' }))));
  ok('empty script, no light', (await T(A, 'send_to_teleprompter', { script: ' ' })).isError && !(await CITY.mine(A)).includes('tele'));
  let r = await T(A, 'my_city'); ok('next is the teleprompter', /teleprompter/.test(r.structuredContent.next.say) && r.structuredContent.title === 'Your first light is on.');
  ok('script lights', /Teleprompter building/.test(X(await T(A, 'send_to_teleprompter', { script: 'Hi there' })))); await T(A, 'send_to_teleprompter', { script: 'Again' });
  const buy = (w, yes) => MCP.decide(w, { n: c.randomBytes(9).toString('base64url'), item: 'speaker', store: 'S', limit: 5000, total: 4000 }, yes ? 'yes' : 'no');
  await buy(A, false); ok('a no is not a light', !(await CITY.mine(A)).includes('pay')); await buy(A, true); await buy(A, true);
  r = await T(A, 'my_city', {}, false); ok('all on', r.structuredContent.title === 'Your whole city is on.' && !r.structuredContent.next && r.structuredContent.url === 'https://anisbuilds.com/city/#on-connect+pay+tele' && X(r).includes(r.structuredContent.url));
  ok('once each', same((await get()).b, { connect: 1, pay: 1, tele: 1 })); await T(Z, 'send_to_teleprompter', { script: 'Yo' }); ok('second person', same((await get()).b, { connect: 2, pay: 1, tele: 2 })); ok('people never mix', same(await CITY.mine(Z), ['connect', 'tele']));
  await Promise.all([1, 2, 3, 4, 5].map(() => CITY.light(Z, 'pay'))); ok('five at once count once', (await CITY.totals()).pay === 2); ok('unknown part', !(await CITY.light(Z, 'x')));
  await G.touch(A); const keys = (await db.run(['KEYS', '*city*'])), own = keys.filter((k) => k !== 'ht7:city'); ok('lights expire with the account', own.length === 2 && Number(await db.run(['TTL', own.find((k) => k.includes(A.hash.slice(0, 24)))])) > 5e6);
  await G.erase(A); ok('erased', !(await CITY.mine(A)).length); ok('read only', (await get('POST')).statusCode === 405);
  ok('card', /Open my city/.test(B.resource('ui://anisbuilds/city-1.html').contents[0].text)); db.stop(); await new Promise((r) => setTimeout(r, 200));
  ok('teleprompter works with records down', (await T(Z, 'send_to_teleprompter', { script: 'Hi' })).structuredContent.words === 1); ok('city says so', (await T(Z, 'my_city')).isError); ok('totals say so', (await get()).statusCode === 503);
  console.log(n - f, 'of', n, 'passed'); process.exit(f ? 1 : 0);
})();
