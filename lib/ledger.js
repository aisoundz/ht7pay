/* The rules that protect the person, checked in one step so two taps at the same moment can't both get through:
   a yes works once, the off switch wins, and the day's total can't pass the daily limit. Every step is written down and signed.
   Limit: a signature shows if a record was changed. It can't show that someone with access to the store deleted one. Gaps in the numbers can. */
const { createHmac } = require('crypto');
const { on, cmd } = require('./store.js'), { key } = require('./auth.js'), { seal, open } = require('./seal.js');
const DEFAULT_LIMIT = 50000, MAX_LIMIT = 1000000, STEPS_PER_DAY = 1000, ZONE = 'America/Los_Angeles', KEEP = 60 * 60 * 24 * 40;
const day = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: ZONE }).format(t ? new Date(t) : new Date());
/* Practice and Regular keep separate records, limits and totals. Only these are shared: the off switch turns both off, and there is one wallet. */
const BOTH = ['stop', 'real', 'real-lock', 'mac', 'link', 'link-lock'], REAL_LIMIT = 5000, REAL_MAX = 10000;
const k = (who, name) => `ht7:{${who.hash.slice(0, 24)}}:${who.real && !BOTH.includes(name) ? 'regular:' : ''}${name}`, top = (who) => (who.real ? REAL_MAX : MAX_LIMIT);
const sign = (r) => { const b = JSON.stringify({ at: new Date().toISOString(), ...r }); return JSON.stringify([b, createHmac('sha256', key('records')).update(b).digest('base64url')]); };
const read = (s) => { try { const [b, m] = JSON.parse(s); return { ...JSON.parse(b), genuine: createHmac('sha256', key('records')).update(b).digest('base64url') === m }; } catch { return { kind: 'unreadable', genuine: false }; } };

const DECIDE = `
local was = redis.call('GET', KEYS[1]); if was then return {'used', was} end
if ARGV[1] == 'no' then redis.call('SET', KEYS[1], 'no', 'EX', ARGV[5]); redis.call('RPUSH', KEYS[5], ARGV[4]); return {'no'} end
if redis.call('GET', KEYS[2]) then return {'stopped'} end
local limit = tonumber(redis.call('GET', KEYS[3]) or ARGV[3]); local spent = tonumber(redis.call('GET', KEYS[4]) or '0')
if spent + tonumber(ARGV[2]) > limit then return {'daily', tostring(limit), tostring(spent)} end
redis.call('SET', KEYS[1], 'yes', 'EX', ARGV[5]); redis.call('INCRBY', KEYS[4], ARGV[2]); redis.call('EXPIRE', KEYS[4], ARGV[5]); redis.call('RPUSH', KEYS[5], ARGV[4])
return {'yes'}`;
const NOTE = `if redis.call('INCR', KEYS[1]) > tonumber(ARGV[1]) then return 0 end redis.call('EXPIRE', KEYS[1], 172800); return redis.call('RPUSH', KEYS[2], ARGV[2])`;

const decide = (who, answer, o, rec) => cmd('EVAL', DECIDE, 5, k(who, 'used:' + o.n), k(who, 'stop'), k(who, 'limit'), k(who, 'spent:' + day()), k(who, 'log'), answer, o.total, DEFAULT_LIMIT, sign(rec), KEEP);
const note = async (who, rec) => { if (!Number(await cmd('EVAL', NOTE, 2, k(who, 'steps:' + day()), k(who, 'log'), STEPS_PER_DAY, sign(rec)))) throw new Error('too many steps today'); };
const used = async (who, n) => (await cmd('GET', k(who, 'used:' + n))) || '';   // 'yes', 'no' or nothing yet
async function state(who) { const [s, l, t] = await cmd('MGET', k(who, 'stop'), k(who, 'limit'), k(who, 'spent:' + day())); return { stopped: !!s, limit: l ? Number(l) : who.real ? REAL_LIMIT : DEFAULT_LIMIT, spent: Number(t || 0) }; }
async function stop(who, by) { await cmd('SET', k(who, 'stop'), '1'); await cmd('RPUSH', k(who, 'log'), sign({ kind: 'stop', by })); }
async function start(who) { await cmd('RPUSH', k(who, 'log'), sign({ kind: 'start', by: 'you' })); await cmd('DEL', k(who, 'stop')); }
async function setLimit(who, c) { if (!(c >= 0 && c <= top(who))) throw new Error('limit'); await cmd('RPUSH', k(who, 'log'), sign({ kind: 'daily limit', total: c, by: 'you' })); await cmd('SET', k(who, 'limit'), c); }
/* What is waiting for a yes. The dashboard shows it, and it works once, like the card: whichever is tapped first counts. */
const hold = async (who, o) => { await cmd('HSET', k(who, 'pend'), o.n, seal(key('pending'), { ...o, t: 'pend' })); await cmd('EXPIRE', k(who, 'pend'), 1800); };
const drop = (who, n) => cmd('HDEL', k(who, 'pend'), n);
const flat = (a) => { const o = []; for (let i = 0; i + 1 < (a || []).length; i += 2) o.push([a[i], a[i + 1]]); return o; };
async function waiting(who) { return flat(await cmd('HGETALL', k(who, 'pend'))).map(([n, s]) => { const o = open(key('pending'), s, 'pend'); return o && !o.expired && o.n === n ? o : null; }).filter(Boolean).sort((a, b) => b.x - a.x); }
/* What a store search found, for the purchase in hand. Gone after 30 minutes. */
const keep = (who, id, v) => cmd('SET', k(who, 'found:' + id), JSON.stringify(v), 'EX', 1800), kept = async (who, id) => { const s = await cmd('GET', k(who, 'found:' + id)); return s ? JSON.parse(s) : null; };
const seen = (who, app) => cmd('HSET', k(who, 'apps'), app, Date.now());
const apps = async (who) => Object.fromEntries(flat(await cmd('HGETALL', k(who, 'apps'))).map(([n, t]) => [n, Number(t)]));
async function recent(who, n) { const len = Number(await cmd('LLEN', k(who, 'log'))), from = Math.max(0, len - n); return (await cmd('LRANGE', k(who, 'log'), from, -1)).map((s, i) => ({ no: from + i + 1, ...read(s) })).reverse(); }
module.exports = { on, k, keep, kept, hold, drop, waiting, seen, apps, decide, used, note, state, stop, start, setLimit, recent, day, top, MAX_LIMIT };
