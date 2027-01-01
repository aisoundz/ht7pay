/* The city on anisbuilds.com/city. Every app is a building, and each account lights one window in it, once, by really using it.
   connect: their agent used AnisBuilds. tele: their agent sent a script to the teleprompter. pay: they made a practice payment, from any screen.
   People with no agent count too, once per device for each building: tap() is for a light turned on at anisbuilds.com/city (connect), a first read or film in the
   teleprompter (tele), and a practice yes on ht7pay.com (pay).
   Saved for each account or device: which lights are on, and when. Saved for everyone: three totals that don't say who. */
const { createHmac } = require('crypto');
const { on, cmd } = require('./store.js'), PARTS = ['connect', 'pay', 'tele'], ALL = 'ht7:city';
const mineKey = (who) => require('./ledger.js').k(who, 'city'), num = (a) => Object.fromEntries(PARTS.map((p, i) => [p, Math.max(0, Number((a || [])[i]) || 0)]));
/* Turns on a light. True only the first time, so using something twice never counts twice. */
async function light(who, part) {
  if (!on() || !PARTS.includes(part) || !(await cmd('HSETNX', mineKey(who), part, Date.now()))) return false;
  await cmd('HINCRBY', ALL, part, 1); return true;
}
/* One light from a phone or computer with no account. The device sends a random number it made up, kept here only in scrambled form for a year.
   1 = new light, 0 = already counted, -1 = too many today from one place or in all. One command, so two taps at once can't count twice. */
const PER_PLACE = 200, PER_DAY = 10000, TAP = `if redis.call('HSETNX', KEYS[1], ARGV[1], ARGV[2]) == 0 then return 0 end
redis.call('EXPIRE', KEYS[1], 31536000)
for i = 2, 3 do local n = redis.call('INCR', KEYS[i]); if n == 1 then redis.call('EXPIRE', KEYS[i], 172800) end
if n > tonumber(ARGV[i + 1]) then redis.call('HDEL', KEYS[1], ARGV[1]); return -1 end end
redis.call('HINCRBY', KEYS[4], ARGV[1], 1); return 1`;
const isId = (id) => typeof id === 'string' && /^[0-9a-f]{32}$/.test(id);
async function tap(id, part, ip) {
  if (!on() || !PARTS.includes(part) || !isId(id)) return null; const day = new Date().toISOString().slice(0, 10), hide = (s) => createHmac('sha256', require('./auth.js').key('records')).update(s).digest('hex').slice(0, 24);
  return Number(await cmd('EVAL', TAP, 4, 'ht7:city:d:' + hide('device' + id), 'ht7:city:ip:' + hide('ip' + ip + day), 'ht7:city:day:' + day, ALL, part, Date.now(), PER_PLACE, PER_DAY));
}
const mine = async (who) => (on() ? (await cmd('HMGET', mineKey(who), ...PARTS)).map((v, i) => (v ? PARTS[i] : '')).filter(Boolean) : []);
const totals = async () => (on() ? num(await cmd('HMGET', ALL, ...PARTS)) : num());
module.exports = { PARTS, light, tap, mine, totals, on };
