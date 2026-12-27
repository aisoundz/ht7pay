/* Gets the one picture a product page offers for sharing (og:image). The agent never picks the picture.
   Fetching addresses that come from outside is risky, so: https only, public addresses only (checked at the moment of connecting,
   so a name can't switch to a private address), no odd ports, few redirects, short waits, small sizes, and real picture bytes only. */
const https = require('https'), dns = require('dns'), net = require('net'), zlib = require('zlib');
const { tidy, owned } = require('./shop.js');
const PAGE = 2e6, PIC = 3e6, WAIT = 3500;
const block = new net.BlockList();
for (const [a, n] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 3]]) block.addSubnet(a, n, 'ipv4');
const PUBLIC6 = new net.BlockList(); PUBLIC6.addSubnet('2000::', 3, 'ipv6');
const ODD6 = new net.BlockList(); for (const [a, n] of [['2001::', 23], ['2001:db8::', 32], ['2002::', 16], ['3fff::', 20]]) ODD6.addSubnet(a, n, 'ipv6');
const open = (ip) => (net.isIPv4(ip) ? !block.check(ip, 'ipv4') : net.isIPv6(ip) ? PUBLIC6.check(ip, 'ipv6') && !ODD6.check(ip, 'ipv6') : false);
const lookup = (host, o, cb) => dns.lookup(host, { all: true, family: o.family || 0 }, (e, list) => {
  if (e) return cb(e); if (!list.length || !list.every((x) => open(x.address))) return cb(new Error('not a public address'));
  return o.all ? cb(null, list) : cb(null, list[0].address, list[0].family);
});
const once = (url, max, cut) => new Promise((ok, no) => {
  let done = false; const end = (f, v) => { if (done) return; done = true; clearTimeout(t); r.destroy(); f(v); };
  const r = https.get(url, { lookup, agent: false, headers: { 'User-Agent': 'HT7Pay/1.0 (+https://ht7pay.com)', Accept: cut ? 'text/html' : 'image/avif,image/webp,image/*', 'Accept-Encoding': 'identity' } }, (s) => {
    if (s.statusCode >= 300 && s.statusCode < 400 && s.headers.location) return end(ok, { to: s.headers.location });
    if (s.statusCode !== 200) return end(no, new Error('status ' + s.statusCode));
    const enc = String(s.headers['content-encoding'] || 'identity').toLowerCase(), un = enc === 'identity' ? null : enc === 'gzip' ? zlib.createGunzip() : enc === 'br' ? zlib.createBrotliDecompress() : 0; if (un === 0) return end(no, new Error('encoding'));
    const from = un ? s.pipe(un) : s, got = []; let n = 0;
    from.on('data', (d) => { got.push(d); n += d.length; if (n > max) end(cut ? ok : no, cut ? { body: Buffer.concat(got) } : new Error('too big')); });
    from.on('end', () => end(ok, { body: Buffer.concat(got) })); from.on('error', (e) => end(no, e)); s.on('error', (e) => end(no, e));
  });
  const t = setTimeout(() => end(no, new Error('too slow')), WAIT); r.on('error', (e) => end(no, e));
});
/* Follows up to three redirects. A page has to stay on the store's own site. */
async function get(url, max, page, one = once) {
  for (let i = 0; i < 4; i++) { const r = await one(url, max, page); if (!r.to) return { url, body: r.body }; const next = tidy(new URL(r.to, url).href); if (!next || (page && owned(new URL(next).hostname) !== owned(new URL(url).hostname))) throw new Error('redirect'); url = next; }
  throw new Error('redirects');
}
const plain = (s) => s.replace(/&amp;/g, '&').replace(/&#x2f;|&#47;/gi, '/').trim();
function find(html, base) {
  const got = {}; for (const [tag] of String(html).matchAll(/<meta\b[^>]{0,3000}>/gi)) { const k = /\b(?:property|name)\s*=\s*["']?([\w:]+)/i.exec(tag), v = /\bcontent\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(tag); if (k && v && !got[k[1].toLowerCase()]) got[k[1].toLowerCase()] = plain(v[1] || v[2] || ''); }
  const src = got['og:image:secure_url'] || got['og:image'] || got['twitter:image']; if (!src) return '';
  let u; try { u = new URL(src, base); } catch { return ''; } if (u.protocol === 'http:') u.protocol = 'https:';
  if (u.hostname === 'cdn.shopify.com' || u.pathname.startsWith('/cdn/shop/')) { u.searchParams.set('width', '480'); u.searchParams.delete('height'); }
  return tidy(u.href);
}
/* What the bytes really are, whatever the store calls them. No SVG: it can carry code. */
function kind(b) {
  const s = b.toString('latin1', 0, 12); if (b.length < 100) return '';
  return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? 'image/jpeg' : s.startsWith('\x89PNG\r\n\x1a\n') ? 'image/png' : /^GIF8[79]a/.test(s) ? 'image/gif' : s.startsWith('RIFF') && s.endsWith('WEBP') ? 'image/webp' : /ftypavi[fs]$/.test(s) ? 'image/avif' : '';
}
async function photo(link, one) {
  const page = await get(link, PAGE, true, one), src = find(page.body.toString('utf8'), page.url); if (!src) throw new Error('no picture');
  const pic = await get(src, PIC, false, one), type = kind(pic.body); if (!type) throw new Error('not a picture'); return { type, body: pic.body };
}
module.exports = { photo, find, kind, open };
