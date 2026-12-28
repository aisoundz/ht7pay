/* Regular: real purchases, for now through the person's own Mac, where Link is signed in (wallet/mac.mjs).
   One approval: the agent finds it, HT7 Pay checks it and asks Link, and the person's yes in Link is the only yes. No yes, no money.
   HT7 Pay passes along what to buy and gets back a status. It never sees the card.
   queued > asked (Link wants the yes) > card (approved, the one-time card is on the Mac) > bought, stopped or failed */
const { cmd } = require('./store.js'), LEDGER = require('./ledger.js'), { k } = LEDGER, { key } = require('./auth.js'), { seal, open } = require('./seal.js');
const MAX = 2500, KEEP = 60 * 60 * 24 * 40, ACTIVE = ['queued', 'asked', 'card'], NEXT = { queued: ['asked', 'failed', 'stopped'], asked: ['card', 'failed', 'stopped'], card: ['bought', 'stopped', 'failed'] };
const pack = (o) => seal(key('real'), { ...o, t: 'real' }), unpack = (s) => (s ? open(key('real'), s, 'real') : null);
const beat = (who) => cmd('SET', k(who, 'mac'), '1', 'EX', 20), mac = async (who) => !!(await cmd('GET', k(who, 'mac')));
const get = async (who, id) => unpack(await cmd('HGET', k(who, 'real'), id));
async function all(who) { const a = (await cmd('HGETALL', k(who, 'real'))) || [], o = []; for (let i = 1; i < a.length; i += 2) { const r = unpack(a[i]); if (r) o.push(r); } return o.sort((x, y) => y.at - x.at); }
const active = async (who) => (await all(who)).find((o) => ACTIVE.includes(o.state)) || null;

/* What's really spent today: approved in Link and not stopped. */
async function state(who) { const [st, a] = await Promise.all([LEDGER.state(who), all(who)]); return { ...st, spent: a.filter((o) => ['card', 'bought'].includes(o.state) && LEDGER.day(o.yes || o.moved || o.at) === LEDGER.day()).reduce((n, o) => n + o.total, 0) }; }

/* Why this one can't be bought for real, or ''. */
const why = (o) => (!o.url ? 'Regular needs a real product page, at an address that fits the store.' : !(o.total > 0) || o.total > MAX ? 'Real purchases stop at $25 for now.' : '');
/* Starting one spends nothing. It only lets HT7 Pay ask Link, and Link asks the person. */
async function start(who, o) {
  if (!who.real) return 'This is Practice. Real purchases only work in Regular.'; const no = why(o); if (no) return no;
  if (!(await mac(who))) return 'Your Mac isn\'t connected to HT7 Pay, so Link can\'t be asked.';
  const lock = k(who, 'real-lock'); if (!(await cmd('SET', lock, '1', 'NX', 'PX', '8000'))) return 'One moment. HT7 Pay is already working on one.';
  try {
    const st = await state(who); if (st.stopped) return 'HT7 Pay is turned off.'; if (st.spent + o.total > st.limit) return 'This would pass your daily limit for real money.';
    if (await active(who)) return 'You already have a real purchase going. Finish or stop that one first.';
    const { id, item, store, total, limit, url, site, product, parts, info } = o;
    if (!Number(await cmd('HSETNX', k(who, 'real'), id, pack({ id, item, store, total, limit, url, site, product, parts, info, state: 'queued', at: Date.now() })))) return 'That one was already started.';
    await cmd('EXPIRE', k(who, 'real'), KEEP); return '';
  } finally { await cmd('DEL', lock); }
}
const SWAP = "if redis.call('HGET', KEYS[1], ARGV[1]) == ARGV[2] then redis.call('HSET', KEYS[1], ARGV[1], ARGV[3]) return 1 end return 0";
async function move(who, id, to, more) {
  const was = await cmd('HGET', k(who, 'real'), id), o = unpack(was); if (!o || !(NEXT[o.state] || []).includes(to)) return null;
  const n = { ...o, ...more, state: to, moved: Date.now() }; return Number(await cmd('EVAL', SWAP, 1, k(who, 'real'), id, was, pack(n))) ? n : null;
}
module.exports = { MAX, state, beat, mac, get, all, active, why, start, move };
