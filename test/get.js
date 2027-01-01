/* The phone page and the sound. Run: node test/get.js */
const fs = require('fs'), R = __dirname + '/../', rd = (f) => fs.readFileSync(R + f, 'utf8'); let n = 0, f = 0; const ok = (m, t) => { n++; if (!t) { f++; console.log('FAIL', m); } };
const h = rd('get.html'), g = rd('get.js'), t = rd('talk.js'), i = rd('index.html');
ok('home links to it', /href="get"/.test(i)); ok('icon and manifest', /rel="manifest"/.test(h) && /apple-touch-icon/.test(h)); ok('steps for each phone', ['howIos', 'howAnd', 'howApp', 'howPc', 'howOk'].every((k) => h.includes('id="' + k + '"') && g.includes(k)));
ok('says nothing is bought', /nothing is really bought/.test(h)); ok('vercel serves /get', JSON.parse(rd('vercel.json')).rewrites.some((x) => x.source === '/get' && x.destination === '/get.html'));
ok('sound does not need Talk', !/bed \|\| !T\.on/.test(t)); ok('sound can be turned off', /ht7-sound/.test(t) && /T\.mute\(/.test(rd('home.js')));
console.log(`${n - f} of ${n} passed`); process.exit(f ? 1 : 0);
