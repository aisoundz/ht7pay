/* Sign-in rules shared by the connector and the sign-in pages.
   HT7PAY_SECRET lives only in the host's private settings. Without it, sign-in stays off and nobody gets in this way. */
const { createHmac } = require('crypto');
const INVITES = require('./invites.js'), { sha, open } = require('./seal.js');
/* Practice only. Regular (real money) was taken out on Dec 30, 2026, and there is no sign-in, page or connector for it.
   The code is in the history before that day, if real payments ever come back. */
const SITE = 'https://ht7pay.vercel.app', RESOURCE = SITE + '/mcp', BUILDS_SITE = 'https://connect.anisbuilds.com', BUILDS = BUILDS_SITE + '/mcp', OLD_BUILDS = SITE + '/anisbuilds';   // two addresses, one account. lib/builds.js is the second. OLD_BUILDS was its first address, used for one day
const door = (w) => (w ? { ...w } : null);
const key = (use) => { const s = process.env.HT7PAY_SECRET || ''; return s.length >= 32 ? createHmac('sha256', s).update('ht7pay-' + use).digest() : null; };
const byInvite = (code) => (code.length >= 32 && INVITES.find((i) => i.on && i.hash === sha(code))) || null;
const fromLink = (s) => s.trim().split(/[?#]/)[0].replace(/\/+$/, '').split('/').pop();   // people paste the whole private link
const byHash = (hash) => INVITES.find((i) => i.on && i.hash === hash) || null;   // checked on every call, so turning someone off works right away
/* Reads a signed-in app's token. It says whose it is, not that they're still allowed in: whoIs checks that. */
function byToken(header, builds) {   // the AnisBuilds address takes either token. HT7 Pay's only takes its own
  const k = key('token'), t = /^Bearer (\S+)$/i.exec(header || ''), o = k && t && open(k, t[1], 'access');
  return o && !o.expired && (o.aud === RESOURCE || (builds && [BUILDS, OLD_BUILDS].includes(o.aud))) ? { hash: o.who, app: o.app } : null;
}
/* The person a hash belongs to: someone on the invite list, or a one-tap account that's still there. */
const whoIs = async (hash) => door(byHash(hash) || await require('./guests.js').find(hash));
/* Which address a request came to. Vercel sets the host, and only these two names lead here. */
const atBuilds = (req) => String((req.headers || {})['x-forwarded-host'] || (req.headers || {}).host || '').toLowerCase() === 'connect.anisbuilds.com';
const homeFor = (req) => (atBuilds(req) ? BUILDS_SITE : SITE);   // a sign-in only counts on the address it was made at, so the dashboard link has to match
module.exports = { atBuilds, homeFor, whoIs, SITE, RESOURCE, BUILDS, BUILDS_SITE, OLD_BUILDS, door, key, byInvite, byHash, byToken, fromLink };
