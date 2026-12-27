/* node test/practice.js  What the website does when someone asks it to look up a real store. */
const S = require('../say.js'), now = new Date(2026, 11, 27); let n = 0, f = 0; const ok = (l, v) => { n++; if (!v) { f++; console.log('FAIL', l); } };
const buy = (text, name, amt, looked = true) => { const p = S.practice(text), r = S.say(p.text, now), b = r.buys && r.buys[0]; ok(`${text} -> ${JSON.stringify([p, b])}`, p.looked === looked && b && b.name.toLowerCase() === name && b.amt === amt && r.buys.length === 1 && !r.other.length); };
buy('Use HT7 Pay. Find a real phone case on spigen.com, $20 max. Include the product link."', 'phone case', 2000);
buy('Use HT7 Pay. Buy a phone case, $20 max. Use a made-up practice price.', 'phone case', 2000, false);
buy('Buy a phone case from Amazon under $20', 'phone case', 2000); buy('find me running shoes at https://www.nike.com/w/shoes?x=1 under $90 and send me the link', 'running shoes', 9000); buy('Buy a phone case, $20 max', 'phone case', 2000, false);
const same = (t) => { const p = S.practice(t); ok('left alone: ' + t, !p.looked && p.text === t); };
same('I have $640. I get paid $1,850 every other Friday. Rent is $1,400 on the 1st, phone $85 on the 12th. I need tires, $380.'); same('I get paid $900 from Amazon every Friday. I need shoes, $60'); same('Pay my Best Buy card $50 on the 5th'); same('Buy 2 hard drives, $60 each'); same('I got a concert at a warehouse in Anaheim. Help me budget and understand what I need.');
ok('never empties', S.practice('spigen.com').text === 'spigen.com' && S.practice('Use HT7 Pay').text.length > 0);
console.log(n - f, 'of', n, 'passed'); process.exit(f ? 1 : 0);
