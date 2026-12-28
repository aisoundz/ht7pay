/* Sign-in rules shared by the connector and the sign-in pages.
   HT7PAY_SECRET lives only in the host's private settings. Without it, sign-in stays off and nobody gets in this way. */
const { createHmac } = require('crypto');
const INVITES = require('./invites.js'), { sha, open } = require('./seal.js');
/* Two separate ways in: Practice (no real money) and Regular (real money). Each has its own address, sign-in, records and limit.
   who.real says which one this is. A sign-in for one never works on the other. */
const SITE = 'https://ht7pay.vercel.app', RESOURCE = SITE + '/mcp', REGULAR = SITE + '/regular/mcp';
const door = (w, real) => (!w || (real && !w.regular) ? null : { ...w, real: !!real });
const key = (use) => { const s = process.env.HT7PAY_SECRET || ''; return s.length >= 32 ? createHmac('sha256', s).update('ht7pay-' + use).digest() : null; };
const byInvite = (code) => (code.length >= 32 && INVITES.find((i) => i.on && i.hash === sha(code))) || null;
const fromLink = (s) => s.trim().split(/[?#]/)[0].replace(/\/+$/, '').split('/').pop();   // people paste the whole private link
const byHash = (hash) => INVITES.find((i) => i.on && i.hash === hash) || null;   // checked on every call, so turning someone off works right away
function byToken(header, real) {
  const k = key('token'), t = /^Bearer (\S+)$/i.exec(header || ''), o = k && t && open(k, t[1], 'access');
  const w = o && !o.expired && o.aud === (real ? REGULAR : RESOURCE) ? door(byHash(o.who), real) : null; return w && o.app ? { ...w, app: o.app } : w;
}
module.exports = { SITE, RESOURCE, REGULAR, door, key, byInvite, byHash, byToken, fromLink };
