/* Where records are kept: Upstash Redis over HTTPS, added from Vercel's Storage tab (it fills in the two settings by itself).
   Not connected: practice works like before, with no saved records. Connected but not answering: nothing gets approved. */
const url = () => process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '', token = () => process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '';
const on = () => !!(url() && token() && (process.env.HT7PAY_SECRET || '').length >= 32);
async function cmd(...args) {
  const r = await fetch(url(), { method: 'POST', headers: { Authorization: 'Bearer ' + token(), 'Content-Type': 'application/json' }, body: JSON.stringify(args.map(String)), signal: AbortSignal.timeout(4000) });
  const b = await r.json(); if (!r.ok || b.error) throw new Error('store ' + r.status); return b.result;
}
module.exports = { on, cmd };
