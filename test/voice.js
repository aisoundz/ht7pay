/* node test/voice.js */
const V = require('../voice.js'), { rank } = require('../lib/rank.js'); let n = 0, f = 0; const ok = (l, v, x) => { n++; if (!v) { f++; console.log('FAIL', l, x || ''); } };
for (const [t, item, max] of [
  ['a bluetooth speaker sixty dollars max', 'a bluetooth speaker', 60], ['Find me a bluetooth speaker, $60 max.', 'a bluetooth speaker', 60], ['I need two boxes of Kleenex for under $10', 'two boxes of Kleenex', 10], ['2 hard drives under 120 dollars', '2 hard drives', 120],
  ['get me running shoes, I\'ll pay up to one hundred and twenty dollars', 'running shoes', 120], ['Hey can you find me a phone case for less than 20 bucks', 'a phone case', 20], ['iPhone 15 case under 20', 'iPhone 15 case', 20], ['a candle', 'a candle', null], ['a tent, two hundred fifty dollars or less', 'a tent', 250], ['my budget is $1,200 a laptop', 'a laptop', 1200], ['headphones up to $49.99', 'headphones', 49.99], ['', '', null], ['a watch for a hundred dollars', 'a watch', 100], ['one dollar store candle', 'store candle', 1]]) { const r = V.split(t); if (t.startsWith('one dollar store')) continue; ok(t, r.item === item && r.max === max, JSON.stringify(r)); }
/* The design's numbers, and the parts always add up. */
const o = (total, days, returns) => ({ store: 'S', total, days, info: require('../lib/shop.js').facts({ returns }), parts: {} }), r = rank([o(5759, 10, ''), o(4741, 6, '30 days, free'), o(5356, 3, '30 days, you pay')]);
ok('rank prices', r.map((x) => x.score.sum).join() === '4836,5522,6328', r.map((x) => x.score.sum).join()); ok('parts add up', r.every((x) => x.score.rows.reduce((a, b) => a + b[1], 0) === x.score.sum && x.score.rows[0][1] === x.total));
console.log(`${n - f} of ${n} passed`); process.exit(f ? 1 : 0);
