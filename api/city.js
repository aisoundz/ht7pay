/* The city's public numbers. GET: how many lights are on in each building. Three numbers, no names.
   POST { part, id }: one light from a phone or computer with no account (lib/city.js, tap). Only our own sites may send it. */
const CITY = require('../lib/city.js'), OURS = ['https://anisbuilds.com', 'https://www.anisbuilds.com', 'https://ht7pay.com', 'https://www.ht7pay.com'];
module.exports = async (req, res) => {
  const from = (req.headers || {}).origin || '', send = (c, b) => { res.statusCode = c; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(b)); };
  if (req.method === 'GET') {
    res.setHeader('Access-Control-Allow-Origin', '*');
    try { const t = await CITY.totals(); res.setHeader('Cache-Control', 'public, s-maxage=20, stale-while-revalidate=10'); return send(200, t); }
    catch (e) { console.error('city', e.message); res.setHeader('Cache-Control', 'no-store'); return send(503, { error: 'Try again in a minute' }); }
  }
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('Vary', 'Origin');
  if (OURS.includes(from)) { res.setHeader('Access-Control-Allow-Origin', from); res.setHeader('Access-Control-Allow-Headers', 'content-type'); res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS'); res.setHeader('Access-Control-Max-Age', '86400'); }
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
  if (req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); return send(405, { error: 'method' }); }
  if (!OURS.includes(from)) return send(403, { error: 'origin' });
  const b = req.body && typeof req.body === 'object' ? req.body : {}, ip = String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || '').split(',')[0];
  try { const r = await CITY.tap(b.id, b.part, ip); return r === null ? send(400, { error: 'light' }) : r < 0 ? send(429, { error: 'busy' }) : send(200, { ok: true, fresh: r === 1 }); }
  catch (e) { console.error('city', e.message); return send(503, { error: 'down' }); }
};
