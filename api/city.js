/* How many people have lit each building. Three numbers, no names, nothing about who asked. The City page reads it. */
const CITY = require('../lib/city.js');
module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Content-Type', 'application/json');
  if (req.method !== 'GET') { res.statusCode = 405; res.setHeader('Allow', 'GET'); return res.end('{"error":"GET only"}'); }
  try { const t = await CITY.totals(); res.setHeader('Cache-Control', 'public, s-maxage=20, stale-while-revalidate=60'); res.statusCode = 200; res.end(JSON.stringify(t)); }
  catch (e) { console.error('city', e.message); res.setHeader('Cache-Control', 'no-store'); res.statusCode = 503; res.end('{"error":"Try again in a minute"}'); }
};
