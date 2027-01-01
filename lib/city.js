/* The city on anisbuilds.com/city. Every app is a building, and each account lights one window in it, once, by really using it.
   connect: their agent used AnisBuilds. tele: their agent sent a script to the teleprompter. pay: they made a practice payment, from any screen.
   Saved for each account: which lights are on, and when. Saved for everyone: three totals that don't say who. */
const { on, cmd } = require('./store.js'), PARTS = ['connect', 'pay', 'tele'], ALL = 'ht7:city';
const mineKey = (who) => require('./ledger.js').k(who, 'city'), num = (a) => Object.fromEntries(PARTS.map((p, i) => [p, Math.max(0, Number((a || [])[i]) || 0)]));
/* Turns on a light. True only the first time, so using something twice never counts twice. */
async function light(who, part) {
  if (!on() || !PARTS.includes(part) || !(await cmd('HSETNX', mineKey(who), part, Date.now()))) return false;
  await cmd('HINCRBY', ALL, part, 1); return true;
}
const mine = async (who) => (on() ? (await cmd('HMGET', mineKey(who), ...PARTS)).map((v, i) => (v ? PARTS[i] : '')).filter(Boolean) : []);
const totals = async () => (on() ? num(await cmd('HMGET', ALL, ...PARTS)) : num());
module.exports = { PARTS, light, mine, totals, on };
