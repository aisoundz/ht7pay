/* Shows the picture from a store's product page on the HT7 Pay card. Only works with a sealed code HT7 Pay made, so nobody can use it to open other addresses. */
const { open } = require('../lib/seal.js'), { key } = require('../lib/auth.js'), { photo } = require('../lib/photo.js');
module.exports = async (req, res) => {
  const end = (c, b) => { res.statusCode = c; res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox"); if (c !== 200) res.setHeader('Cache-Control', 'no-store'); res.end(b); };
  if (req.method !== 'GET') return end(405); const k = key('photo'), o = k && open(k, String((req.query || {}).c || ''), 'photo'); if (!o || o.expired) return end(404);
  try { const p = await photo(o.link); res.setHeader('Content-Type', p.type); res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=86400'); res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin'); return end(200, p.body); }
  catch (e) { console.log('photo', new URL(o.link).hostname, e.message); return end(404); }
};
