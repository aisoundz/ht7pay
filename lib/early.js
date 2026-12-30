/* The early access list: an email, the day they asked, and where they stand. Nothing else is kept.
   Letting someone in here only marks them. Their private link is still made by hand (lib/invites.js), so nobody gets in by filling out a form.
   Drafts of the site keep their own list, so testing never mixes with real people. */
const { on, cmd } = require('./store.js'), KEY = () => (process.env.VERCEL_ENV === 'preview' ? 'ht7:early:draft' : 'ht7:early'), MOST = 5000;
const clean = (v) => { const e = typeof v === 'string' ? v.trim().toLowerCase() : ''; return e.length <= 200 && /^[^\s@<>"'(),;:\\[\]]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(e) ? e : ''; };
/* Asking twice changes nothing, and the person sees the same answer either way, so nobody can use the form to check who's on the list. */
async function add(email) { if (await cmd('HLEN', KEY()) >= MOST) throw new Error('early list is full'); return (await cmd('HSETNX', KEY(), email, JSON.stringify({ at: Date.now(), state: 'waiting' }))) === 1; }
async function all() { const a = await cmd('HGETALL', KEY()), o = []; for (let i = 0; i < (a || []).length; i += 2) o.push({ email: a[i], ...JSON.parse(a[i + 1]) }); return o.sort((x, y) => (x.state === y.state ? x.at - y.at : x.state === 'waiting' ? -1 : 1)); }
async function mark(email, act) {
  const was = await cmd('HGET', KEY(), email); if (!was) return false;
  if (act === 'remove') await cmd('HDEL', KEY(), email); else await cmd('HSET', KEY(), email, JSON.stringify({ ...JSON.parse(was), state: 'in', yes: Date.now() })); return true;
}
const waiting = async () => (await all()).filter((x) => x.state === 'waiting').length;
module.exports = { on, clean, add, waiting, all, mark };
