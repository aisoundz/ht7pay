/* "Get early access" on the home page. Takes one email and puts it on the owner's list. It lets nobody in, and it emails no one but the owner (lib/note.js). */
const EARLY = require('../lib/early.js'), NOTE = require('../lib/note.js'), OK = ['https://ht7pay.com', 'https://www.ht7pay.com', 'https://ht7pay.vercel.app'], PER_HOUR = 6, PER_DAY = 1000;
const seen = new Map(); let day = '', total = 0;
module.exports = async (req, res) => {
  const from = req.headers.origin || '', mine = OK.includes(from) || (process.env.VERCEL_ENV === 'preview' && from === 'https://' + req.headers.host); res.setHeader('Vary', 'Origin'); res.setHeader('Cache-Control', 'no-store');
  if (mine) { res.setHeader('Access-Control-Allow-Origin', from); res.setHeader('Access-Control-Allow-Headers', 'content-type'); res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS'); }
  const send = (c, b) => { res.statusCode = c; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(b)); }, b = req.body && typeof req.body === 'object' ? req.body : {};
  if (req.method === 'OPTIONS') return send(204, {}); if (req.method !== 'POST') return send(405, { error: 'method' }); if (!mine) return send(403, { error: 'origin' });
  if (b.site) return send(200, { ok: true });   // a hidden box only bots fill in
  const email = EARLY.clean(b.email); if (!email) return send(400, { error: 'email' }); if (!EARLY.on()) return send(503, { error: 'off' });
  const now = Date.now(), d = new Date(now).toISOString().slice(0, 10); if (d !== day) { day = d; total = 0; seen.clear(); }
  const ip = String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || '').split(',')[0], hits = (seen.get(ip) || []).filter((x) => now - x < 36e5); if (hits.length >= PER_HOUR || total >= PER_DAY) return send(429, { error: 'busy' }); hits.push(now); seen.set(ip, hits); total++;
  /* Every answer takes about as long, so the wait doesn't give away who is already on the list. */
  const slow = NOTE.on() ? new Promise((y) => setTimeout(y, 2500)) : null;
  try { const fresh = await EARLY.add(email); if (NOTE.on()) await Promise.all([slow, fresh ? EARLY.waiting().then(NOTE.joined).catch((e) => console.error('note', e.message)) : null]); return send(200, { ok: true }); } catch (e) { console.error('early', e.message); return send(503, { error: 'down' }); }
};
