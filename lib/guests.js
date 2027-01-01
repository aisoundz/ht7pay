/* One-tap accounts. Anyone can press Connect and get their own practice account: no name, email, password or private link.
   An account is a random number with its own limit, receipts and off switch. It goes away after 60 days without use, or when the person deletes it.
   Limits: 5 new accounts a day from one internet address, 150 a day in all, 300 actions a day for each account and 4,000 a day for all of them.
   To close the door to everyone new and old, set HT7PAY_GUESTS to off in the host's private settings and redeploy. Private links keep working. */
const { createHmac, randomBytes } = require('crypto');
const LEDGER = require('./ledger.js'), { cmd } = require('./store.js'), { key } = require('./auth.js'), { k, day } = LEDGER;
const DAYS = 60, KEEP = DAYS * 86400, PER_IP = 5, PER_DAY = 150, CALLS = 300, ALL_CALLS = 4000, OURS = ['guest', 'log', 'limit', 'stop', 'apps', 'city'], COUNT = 'ht7:guests:count';
const open = () => LEDGER.on() && process.env.HT7PAY_GUESTS !== 'off', is = (hash) => /^guest[0-9a-f]{40}$/.test(hash || ''), person = (hash) => ({ name: 'Guest', guest: true, hash });
const tick = async (name, most) => { const n = Number(await cmd('INCR', name)); if (n === 1) await cmd('EXPIRE', name, 172800); return n <= most; };
/* Says if the account is still there, and starts its 60 days over. With count, it also uses up one of the day's actions. */
const TOUCH = `if redis.call('EXPIRE', KEYS[1], ARGV[1]) == 0 then return 0 end
for i = 2, #KEYS - 1 do redis.call('EXPIRE', KEYS[i], ARGV[1]) end
if ARGV[2] == '0' then return 1 end
local n = redis.call('INCR', KEYS[#KEYS]); if n == 1 then redis.call('EXPIRE', KEYS[#KEYS], 172800) end
if n > tonumber(ARGV[2]) then return 2 end return 1`;
async function touch(who, count) { const names = [...OURS, 'calls:' + day()].map((n) => k(who, n)); return Number(await cmd('EVAL', TOUCH, names.length, ...names, KEEP, count ? CALLS : 0)); }
async function create(ip) {
  if (!open()) return null; const from = createHmac('sha256', key('records')).update('ip' + ip + day()).digest('hex').slice(0, 24);   // never the address itself
  if (!(await tick('ht7:guests:ip:' + from, PER_IP)) || !(await tick('ht7:guests:new:' + day(), PER_DAY))) return null;
  const who = person('guest' + randomBytes(20).toString('hex')); await cmd('SET', k(who, 'guest'), Date.now(), 'EX', KEEP); await cmd('HINCRBY', COUNT, 'connected', 1); return who;
}
/* Who a sealed hash belongs to, if the account is still there. */
async function find(hash) { if (!open() || !is(hash)) return null; const who = person(hash); return (await touch(who)) ? who : null; }
/* One action by an agent. False when the day's actions are used up. */
const spend = async (who) => (await touch(who, true)) === 1 && tick('ht7:guests:calls:' + day(), ALL_CALLS);
/* Counted once for each account: how many people got all the way to a first practice payment. */
async function paid(who) { if (who.guest && (await cmd('SET', k(who, 'first'), '1', 'NX', 'EX', KEEP))) await cmd('HINCRBY', COUNT, 'paid', 1); }
async function counts() { const [c, p] = await cmd('HMGET', COUNT, 'connected', 'paid'); return { connected: Number(c || 0), paid: Number(p || 0) }; }
const erase = (who) => cmd('DEL', ...[...OURS, 'pend', 'first'].map((n) => k(who, n)));
module.exports = { open, is, create, find, spend, touch, paid, counts, erase, DAYS };
