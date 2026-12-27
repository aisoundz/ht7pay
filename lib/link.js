/* Link (Stripe's wallet) for HT7 Pay. DRAFT. TEST MODE ONLY: every request below is sent with test: true, so Link never charges anything.
   There is no real-money setting on purpose. Before one is added: Stripe's approval of the app, a safe way to finish checkout without
   HT7 Pay or the AI ever holding a card number, and a lawyer's review before anyone but the owner connects.
   HT7 Pay never asks Link for card numbers (no "include" on any call). It only asks for an approval and reads the status. */
const { createCipheriv, createDecipheriv, createHash, randomBytes } = require('crypto');
const { cmd, on } = require('./store.js'), { k } = require('./ledger.js'), { SITE, key } = require('./auth.js');
const AUTH = 'https://login.link.com/auth', API = 'https://api.link.com/spend_requests', CALLBACK = SITE + '/wallet/callback', SCOPE = 'payment_methods.agentic userinfo:read';
const env = (n) => process.env[n] || '';
const ready = () => on() && env('HT7PAY_WALLET') === 'test' && !!(env('LINK_CLIENT_ID') && env('LINK_CLIENT_SECRET') && env('LINK_PUBLISHABLE_KEY'));

const lock = (o) => { const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key('wallet'), iv), b = Buffer.concat([c.update(JSON.stringify(o)), c.final()]); return Buffer.concat([iv, c.getAuthTag(), b]).toString('base64'); };
const unlock = (s) => { const b = Buffer.from(s, 'base64'), d = createDecipheriv('aes-256-gcm', key('wallet'), b.subarray(0, 12)); d.setAuthTag(b.subarray(12, 28)); return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()])); };
async function auth(path, fields) {
  const r = await fetch(AUTH + path, { method: 'POST', headers: { Authorization: 'Bearer ' + env('LINK_PUBLISHABLE_KEY'), 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: env('LINK_CLIENT_ID'), client_secret: env('LINK_CLIENT_SECRET'), ...fields }), signal: AbortSignal.timeout(8000) });
  const b = await r.json().catch(() => ({})); if (!r.ok) { const e = new Error('link sign-in ' + r.status); e.code = b.error; throw e; } return b;
}
const keep = (who, t) => cmd('SET', k(who, 'link'), lock({ access: t.access_token, refresh: t.refresh_token, until: Date.now() + (t.expires_in || 3600) * 1000 }));

async function begin(who, browser) {
  const state = randomBytes(24).toString('base64url'), verifier = randomBytes(48).toString('base64url');
  await cmd('SET', 'ht7:link-state:' + state, lock({ who: who.hash, verifier, browser }), 'EX', 600);
  return AUTH + '?' + new URLSearchParams({ key: env('LINK_PUBLISHABLE_KEY'), client_id: env('LINK_CLIENT_ID'), redirect_uri: CALLBACK, response_type: 'code', scope: SCOPE, state, code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256' });
}
/* The answer must come back once, within 10 minutes, to the same browser that asked. */
async function finish(state, code, browser, find) {
  const s = /^[\w-]{32}$/.test(state) && await cmd('GETDEL', 'ht7:link-state:' + state), o = s && unlock(s); if (!o || !browser || o.browser !== browser || !code) return null;
  const who = find(o.who); if (!who) return null;
  const t = await auth('/token', { grant_type: 'authorization_code', redirect_uri: CALLBACK, code, code_verifier: o.verifier });
  if (!String(t.scope || '').split(/[ ,]+/).includes('payment_methods.agentic')) { await auth('/revoke', { token: t.refresh_token, token_type_hint: 'refresh_token' }).catch(() => {}); return null; }
  await keep(who, t); return who;
}
const connected = async (who) => !!Number(await cmd('EXISTS', k(who, 'link')));
async function disconnect(who) { const s = await cmd('GETDEL', k(who, 'link')); if (s) await auth('/revoke', { token: unlock(s).refresh, token_type_hint: 'refresh_token' }); }

/* Link gives a new refresh token every time and cancels the old one, so only one request may refresh at a time. */
async function token(who, force) {
  for (let i = 0; i < 12; i++) {
    const s = await cmd('GET', k(who, 'link')); if (!s) throw new Error('no wallet'); const t = unlock(s);
    if (t.until - Date.now() > 120000 && t.access !== force) return t.access;
    if (await cmd('SET', k(who, 'link-lock'), '1', 'NX', 'PX', '10000')) {
      try { const now = unlock(await cmd('GET', k(who, 'link'))); if (now.access !== t.access) return now.access; const n = await auth('/token', { grant_type: 'refresh_token', refresh_token: t.refresh }); await keep(who, n); return n.access_token; }
      catch (e) { if (e.code === 'invalid_grant') await cmd('DEL', k(who, 'link')); throw e; } finally { await cmd('DEL', k(who, 'link-lock')); }
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('wallet busy');
}
async function api(who, method, path, body) {
  let t = await token(who); const go = () => fetch(API + path, { method, headers: { Authorization: 'Bearer ' + t, ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(8000) });
  let r = await go(); if (r.status === 401) { t = await token(who, t); r = await go(); }
  const b = await r.json().catch(() => ({})); if (!r.ok) throw new Error('link ' + r.status); return b;
}
const tidy = (b) => { const a = String(b.approval_url || b.approval_link || ''); return { ref: String(b.id || ''), status: String(b.status || ''), approve: /^https:\/\/app\.link\.com\//.test(a) ? a : '' }; };
async function request(who, o) {
  const $ = (c) => '$' + (c / 100).toFixed(2);
  const b = tidy(await api(who, 'POST', '', { idempotency_key: o.id, test: true, credential_type: 'card', amount: o.total, currency: 'usd', merchant_name: o.store, merchant_url: o.url, request_approval: true,
    context: `${o.item} from ${o.store} for ${$(o.total)}, with tax and shipping. You set a limit of ${$(o.limit)} in HT7 Pay and tapped Yes there. HT7 Pay order ${o.id}. This is a test and nothing will be charged.`,
    line_items: [{ name: o.item, quantity: 1, unit_amount: o.total }], totals: [{ type: 'total', display_text: 'Total', amount: o.total }] }));
  if (!/^lsrq_\w+$/.test(b.ref)) throw new Error('link answer'); await cmd('SET', k(who, 'order:' + o.id), b.ref, 'EX', 60 * 60 * 24 * 40); return b;
}
/* Once Link has a final answer it is kept, so the dashboard doesn't have to ask again. */
const FINAL = ['approved', 'denied', 'declined', 'expired', 'canceled', 'succeeded', 'failed'];
async function status(who, id) {
  const [ref, end] = await cmd('MGET', k(who, 'order:' + id), k(who, 'order-end:' + id)); if (!ref) return null; if (end) return { ref, status: end, approve: '' };
  const b = tidy(await api(who, 'GET', '/' + ref)); if (FINAL.includes(b.status)) await cmd('SET', k(who, 'order-end:' + id), b.status, 'EX', 60 * 60 * 24 * 40); return b;
}
module.exports = { ready, begin, finish, connected, disconnect, request, status };
