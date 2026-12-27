/* Sign-in rules shared by the connector and the sign-in pages.
   HT7PAY_SECRET lives only in the host's private settings. Without it, sign-in stays off and nobody gets in this way. */
const { createHmac } = require('crypto');
const INVITES = require('./invites.js'), { sha, open } = require('./seal.js');
const SITE = 'https://ht7pay.vercel.app', RESOURCE = SITE + '/mcp';
const key = (use) => { const s = process.env.HT7PAY_SECRET || ''; return s.length >= 32 ? createHmac('sha256', s).update('ht7pay-' + use).digest() : null; };
const byInvite = (code) => (code.length >= 32 && INVITES.find((i) => i.on && i.hash === sha(code))) || null;
const fromLink = (s) => s.trim().split(/[?#]/)[0].replace(/\/+$/, '').split('/').pop();   // people paste the whole private link
const byHash = (hash) => INVITES.find((i) => i.on && i.hash === hash) || null;   // checked on every call, so turning someone off works right away
function byToken(header) {
  const k = key('token'), t = /^Bearer (\S+)$/i.exec(header || ''), o = k && t && open(k, t[1], 'access');
  const w = o && !o.expired && o.aud === RESOURCE ? byHash(o.who) : null; return w && o.app ? { ...w, app: o.app } : w;
}
module.exports = { SITE, RESOURCE, key, byInvite, byHash, byToken, fromLink };
