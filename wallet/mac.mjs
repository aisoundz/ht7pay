/* HT7 Pay on your Mac. It connects the dashboard to your Link wallet, where Link is already signed in.
   Start it once and leave it open:   node ht7-mac.mjs
   When your agent finds something in Regular, this asks Link, $25 at most. Your yes in Link is the only yes.
   The card shows here and nowhere else. It is never sent to HT7 Pay or to an agent. Needs @stripe/link-cli. */
import { execFile } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const MAX = 2500, near = join(dirname(fileURLToPath(import.meta.url)), 'node_modules/.bin/link-cli'), CLI = process.env.HT7_LINK_CLI || (existsSync(near) ? near : 'link-cli'), SITE = process.env.HT7_SITE || 'https://ht7pay.vercel.app', STEP = Number(process.env.HT7_WAIT || 3000), IDLE = 2 * 36e5;
const DIR = join(homedir(), '.ht7pay'), FILE = join(DIR, 'card-now.json'), usd = (c) => '$' + (c / 100).toFixed(2), wait = (ms) => new Promise((q) => setTimeout(q, ms)), say = (m) => console.log(m);
const wipe = () => rmSync(FILE, { force: true }), stop = (m) => { say('\n' + m + '\n'); process.exit(1); };
const link = (...args) => new Promise((ok, no) => execFile(CLI, [...args, '--format', 'json'], { env: { ...process.env, NO_UPDATE_NOTIFIER: '1' }, timeout: 60000, maxBuffer: 1e7 }, (e, out, err) => { let b; try { b = JSON.parse(out); } catch {} if (e && e.code === 'ENOENT') return no(new Error('Link\'s tool isn\'t installed yet.')); if (e || !b) return no(new Error(((b && (b.message || (b.error && b.error.message))) || err || out || e.message).toString().trim().slice(0, 400))); ok(Array.isArray(b) ? b[b.length - 1] : b); }));

mkdirSync(DIR, { recursive: true, mode: 0o700 }); chmodSync(DIR, 0o700); wipe();
let mine = ''; try { mine = readFileSync(join(DIR, 'key'), 'utf8').trim(); } catch {} if (!mine) stop('This Mac doesn\'t have your private HT7 Pay link yet. Run ht7-buy.mjs once first.');
let now = null, busy = false;      // the purchase in hand: { id, ref, state }
const site = async (body) => { const r = await fetch(SITE + '/wallet/mac', { method: 'POST', headers: { authorization: 'Bearer ' + mine, 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(12000) }); if (r.status === 401) stop('HT7 Pay doesn\'t know this Mac\'s private link anymore.'); if (!r.ok && r.status !== 409) throw new Error('HT7 Pay ' + r.status); return r.json(); };
const tell = async (id, state, more) => { for (let i = 0; i < 5; i++) { try { return (await site({ do: 'state', id, state, ...more })).state === state; } catch { await wait(STEP); } } return false; };
const cancel = (ref) => (ref ? link('spend-request', 'cancel', ref).then(() => true, () => false) : Promise.resolve(true));
const clear = () => { if (process.stdout.isTTY) process.stdout.write('\x1b[2J\x1b[3J\x1b[H'); };
const quit = async (code) => { if (busy) return; busy = true; wipe(); if (now) { clear(); const o = now; now = null; await Promise.race([Promise.all([cancel(o.ref), tell(o.id, 'stopped', { why: 'HT7 Pay was closed on your Mac.' })]), wait(8000)]); } say('HT7 Pay is closed on this Mac.'); process.exit(code); };
process.on('exit', wipe); for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => quit(0));

async function ask(o) {
  const host = (() => { try { const u = new URL(o.url); return u.protocol === 'https:' ? u.hostname.replace(/^www\./, '') : ''; } catch { return ''; } })();
  if (!Number.isInteger(o.total) || o.total <= 0 || o.total > MAX) return tell(o.id, 'failed', { why: `Over the ${usd(MAX)} cap on this Mac.` });
  if (!host || !o.site || (host !== o.site && !host.endsWith('.' + o.site))) return tell(o.id, 'failed', { why: 'The store page doesn\'t match the store\'s address.' });
  say(`\n${o.item} from ${o.store}, ${usd(o.total)}. Asking Link...`);
  const make = () => link('spend-request', 'create', '--amount', String(o.total), '--currency', 'usd', '--merchant-name', o.store, '--merchant-url', o.url, '--context', `${o.item} from ${o.store} for ${usd(o.total)}, with tax and shipping. You set a limit of ${usd(o.limit)} in HT7 Pay Regular. Approving this here is your yes, for real money. HT7 Pay order ${o.id}.`, '--total', `type:total,display_text:Total,amount:${o.total}`, '--idempotency-key', `${o.id}-real`);
  now = { id: o.id, ref: '', state: 'queued' }; let s;
  for (let i = 0; ; i++) {
    try { s = await make(); break; } catch (e) {
      const old = /matching spend request already exists: (lsrq_\w+) \(status: (?:pending_approval|created)\)/.exec(e.message);      // an earlier one nobody approved. Canceling it is safe: nothing was charged
      if (i < 4 && (old || /duplicate spend request/i.test(e.message))) { say('Link still has an earlier request. Clearing it...'); if (old) await cancel(old[1]); await wait(STEP * (i + 1) * 3); continue; }
      now = null; say('Link said: ' + e.message); return tell(o.id, 'failed', { why: 'Link said: ' + e.message.slice(0, 150) });
    }
  }
  if (!/^lsrq_\w+$/.test(s.id || '')) { now = null; return tell(o.id, 'failed', { why: 'Link didn\'t give us a request.' }); }
  now = { id: o.id, ref: s.id, state: 'asked', until: Date.now() + 30 * 6e4, o };
  if (!(await tell(o.id, 'asked', { ref: s.id, approve: String(s.approval_url || '') }))) { await cancel(s.id); now = null; return say('That one was stopped. Nothing was bought.'); }
  say('Approve it in Link. The button is in your agent\'s chat and on your HT7 Pay dashboard.');
}
async function check() {
  const s = await link('spend-request', 'retrieve', now.ref), n = s.status === 'requires_action' && ((s.status_details || {}).requires_action || {}).next_action;
  if (['created', 'pending_approval', 'requires_action'].includes(s.status) && !(n && n.resolution !== 'auto_resume') && Date.now() < now.until) return;
  const { id, ref, o } = now;
  if (s.status !== 'approved') { await cancel(ref); now = null; const why = n ? `Link needs something first: ${n.display_message || n.type}` : s.status === 'pending_approval' ? 'It ran out after 30 minutes.' : `Link says "${s.status}".`; say(why + ' Nothing was bought.'); return tell(id, 'failed', { why }); }
  await link('spend-request', 'retrieve', ref, '--include', 'card', '--output-file', FILE); const c = JSON.parse(readFileSync(FILE, 'utf8')), d = c.card || c, b = d.billing_address || {}; wipe();
  if (!d.number) throw new Error('no card yet');
  if (!(await tell(id, 'card'))) { await cancel(ref); now = null; return say('That one was stopped, so the card is canceled.'); }
  now.state = 'card'; clear();
  say(`\nApproved. Type this card in at ${o.store} yourself. It's only for this purchase, ${usd(o.total)}.\n\n   Number   ${d.number}\n   Expires  ${String(d.exp_month).padStart(2, '0')}/${d.exp_year}\n   Code     ${d.cvc}\n   Name     ${b.name || ''}\n   Address  ${[b.line1, b.line2, b.city, b.state, b.postal_code].filter(Boolean).join(', ')}\n\nThen tap "I bought it" on your dashboard. This clears by itself. Don't screenshot it.\n`);
}

try { if (!(await link('auth', 'status')).authenticated) stop('Sign in to Link first. Run: ./node_modules/.bin/link-cli auth login --client-name "HT7 Pay" --no-financial-insights'); } catch (e) { stop(e.message); }
say('\nHT7 Pay is connected to Link on this Mac.\nLeave this window open and go to your dashboard. Press Control + C to close it.\n');
for (let last = Date.now(), missed = 0; !busy;) {
  try {
    const r = await site({ do: 'next', ...(now ? { id: now.id } : {}) }); if (missed > 2) say('Back online.'); missed = 0;
    if (now) {
      last = Date.now(); const st = r.order && r.order.state, { ref, id, state } = now;
      if (st === 'bought') { now = null; clear(); say(`\nDone. You bought it. HT7 Pay order ${id}. The card is cleared from this window.\n`); }
      else if (r.off || !['asked', 'card'].includes(st)) { now = null; clear(); const ok = await cancel(ref); if (r.off) await tell(id, 'stopped', { why: 'HT7 Pay was turned off.' }); say(ok ? '\nStopped. The Link request is canceled.\n' : '\nStopped, but I couldn\'t cancel it. Cancel it in the Link app.\n'); }
      else if (state === 'asked') await check();
    } else if (r.order && !r.off) {
      last = Date.now(); const o = r.order;
      if (o.state === 'queued') await ask(o);
      else { await cancel(o.ref); await tell(o.id, 'stopped', { why: 'HT7 Pay restarted on your Mac, so the card was canceled. If you already paid, the store\'s receipt is your proof.' }); }
    } else if (r.order && r.off) await tell(r.order.id, 'stopped', { why: 'HT7 Pay was turned off.' });
    if (Date.now() - last > IDLE) { say('Nothing to do for two hours, so HT7 Pay is closing. Start it again any time.'); await quit(0); }
  } catch (e) { if (++missed === 3) say('Having trouble: ' + e.message.slice(0, 200) + '. Still trying...'); }
  await wait(STEP);
}
