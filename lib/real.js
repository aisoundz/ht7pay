/* Regular mode: real purchases, for now through the person's own Mac, where Link is signed in (wallet/mac.mjs).
   Only a tap on the dashboard can start one. An agent can't, and neither can a Yes on the card in a chat.
   HT7 Pay passes along what to buy and gets back a status. It never sees the card.
   queued > asked (Link wants a yes) > card (the one-time card is on the Mac) > bought, stopped or failed */
const { cmd } = require('./store.js'), { k, state: rules } = require('./ledger.js'), { key } = require('./auth.js'), { seal, open } = require('./seal.js');
const MAX = 2500, HALF_DAY = 43200, KEEP = 60 * 60 * 24 * 40, ACTIVE = ['queued', 'asked', 'card'], NEXT = { queued: ['asked', 'failed', 'stopped'], asked: ['card', 'failed', 'stopped'], card: ['bought', 'stopped', 'failed'] };
const pack = (o) => seal(key('real'), { ...o, t: 'real' }), unpack = (s) => (s ? open(key('real'), s, 'real') : null);
/* It goes back to practice by itself after 12 hours. */
const mode = async (who) => (await cmd('GET', k(who, 'mode'))) === 'real', setMode = (who, on) => (on ? cmd('SET', k(who, 'mode'), 'real', 'EX', HALF_DAY) : cmd('DEL', k(who, 'mode')));
const beat = (who) => cmd('SET', k(who, 'mac'), '1', 'EX', 20), mac = async (who) => !!(await cmd('GET', k(who, 'mac')));
const get = async (who, id) => unpack(await cmd('HGET', k(who, 'real'), id));
async function all(who) { const a = (await cmd('HGETALL', k(who, 'real'))) || [], o = []; for (let i = 1; i < a.length; i += 2) { const r = unpack(a[i]); if (r) o.push(r); } return o.sort((x, y) => y.at - x.at); }
const active = async (who) => (await all(who)).find((o) => ACTIVE.includes(o.state)) || null;

/* Why this one can't be bought for real, or ''. o has total, url and at (when they said yes). */
const why = (o) => (!o.url ? 'We don\'t have a real product page at an address that fits the store, so this one is practice only.' : o.total > MAX ? 'Real purchases stop at $25 for now, so this one is practice only.' : o.at && Date.now() - o.at > 864e5 ? 'Your yes is over a day old. Ask your agent for a fresh price.' : '');
async function start(who, o) {
  const no = why(o); if (no) return no;
  if ((await rules(who)).stopped) return 'HT7 Pay is turned off.'; if (!(await mode(who))) return 'You\'re in Practice. Switch to Regular first.';
  if (!(await mac(who))) return 'Your Mac isn\'t connected, so nothing was bought. Start it, then try again.';
  const lock = k(who, 'real-lock'); if (!(await cmd('SET', lock, '1', 'NX', 'PX', '8000'))) return 'One moment. HT7 Pay is already working on one.';
  try {
    if (await active(who)) return 'You already have a real purchase going. Finish or stop that one first.';
    const { id, item, store, total, limit, url, site, product } = o;
    if (!Number(await cmd('HSETNX', k(who, 'real'), id, pack({ id, item, store, total, limit, url, site, product, state: 'queued', at: Date.now() })))) return 'You already used that yes for a real purchase. Each one works once.';
    await cmd('EXPIRE', k(who, 'real'), KEEP); return '';
  } finally { await cmd('DEL', lock); }
}
const SWAP = "if redis.call('HGET', KEYS[1], ARGV[1]) == ARGV[2] then redis.call('HSET', KEYS[1], ARGV[1], ARGV[3]) return 1 end return 0";
async function move(who, id, to, more) {
  const was = await cmd('HGET', k(who, 'real'), id), o = unpack(was); if (!o || !(NEXT[o.state] || []).includes(to)) return null;
  const n = { ...o, ...more, state: to, moved: Date.now() }; return Number(await cmd('EVAL', SWAP, 1, k(who, 'real'), id, was, pack(n))) ? n : null;
}
module.exports = { MAX, mode, setMode, beat, mac, get, all, active, why, start, move };
