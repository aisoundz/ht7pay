#!/usr/bin/env node
/* HT7 Pay + Link, on your own computer. For the owner's first purchase.
     node buy.mjs          practice run. Link sends test details and charges nothing.
     node buy.mjs --real   real money. $25 at most.
   Add --receipt CODE and --page STORE_PAGE to skip those two questions. Your private link is asked for once, then kept in ~/.ht7pay on this computer.
   It takes a receipt you approved in HT7 Pay, checks it is genuine, and asks Link for a one-time card for exactly that amount.
   You approve it in Link, you type the card in at the store, and the card file is deleted when you finish. No AI sees the card. */
import { execFile } from 'node:child_process';
import { createInterface } from 'node:readline';
import { mkdirSync, readFileSync, writeFileSync, rmSync, chmodSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const REAL = process.argv.includes('--real'), MAX = 2500, CLI = process.env.HT7_LINK_CLI || 'link-cli', SITE = process.env.HT7_SITE || 'https://ht7pay.vercel.app';
const given = (n) => { const i = process.argv.indexOf(n); return i > 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1].trim() : ''; };
const DIR = join(homedir(), '.ht7pay'), KEY = join(DIR, 'key'), USED = join(DIR, 'used.json'), usd = (c) => '$' + (c / 100).toFixed(2);
const stop = (m) => { console.log('\n' + m + '\n'); process.exit(1); };
const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: process.stdin.isTTY }), lines = rl[Symbol.asyncIterator]();
const ask = async (q, hide) => { process.stdout.write(q); const w = rl._writeToOutput; if (hide && process.stdin.isTTY) rl._writeToOutput = () => {}; const { value, done } = await lines.next(); rl._writeToOutput = w; if (hide) process.stdout.write('\n'); if (done) stop('Stopped. Nothing was bought.'); return value.trim(); };
const link = (...args) => new Promise((ok, no) => execFile(CLI, [...args, '--format', 'json'], { env: { ...process.env, NO_UPDATE_NOTIFIER: '1' }, timeout: 60000, maxBuffer: 1e7 }, (e, out, err) => { let b; try { b = JSON.parse(out); } catch {} if (e && e.code === 'ENOENT') return no(new Error('Link\'s tool isn\'t installed yet. Run: npm install -g @stripe/link-cli')); if (e || !b) return no(new Error('Link said: ' + ((b && (b.message || (b.error && b.error.message))) || err || out || e.message).toString().trim().slice(0, 300))); ok(Array.isArray(b) ? b[b.length - 1] : b); }));

mkdirSync(DIR, { recursive: true, mode: 0o700 }); chmodSync(DIR, 0o700);
let used = []; try { used = JSON.parse(readFileSync(USED, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') stop('I can\'t read the list of receipts you already used, so I stopped to be safe. File: ' + USED); }
let card = ''; const wipe = () => { if (card) rmSync(card, { force: true }); }; process.on('exit', wipe); for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => process.exit(1));

try {
  console.log(REAL ? '\nHT7 Pay: REAL MONEY. $25 at most.' : '\nHT7 Pay: practice run. Nothing will be charged.');
  if (!(await link('auth', 'status')).authenticated) stop('Sign in to Link first. Run: link-cli auth login --client-name "HT7 Pay" --no-financial-insights');
  let kept = ''; try { kept = readFileSync(KEY, 'utf8').trim(); } catch {}
  const mine = (kept || await ask('\n1. Paste your private HT7 Pay link (it stays hidden): ', true)).split(/[?#]/)[0].replace(/\/+$/, '').split('/').pop();
  const code = given('--receipt') || await ask('2. Paste the receipt code from HT7 Pay: ');
  const r = await fetch(`${SITE}/connect/${encodeURIComponent(mine)}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'check_receipt', arguments: { receipt_code: code } } }) });
  if (r.status === 404) { rmSync(KEY, { force: true }); stop('That private link didn\'t work. Copy the whole thing and try again.'); }
  if (r.ok && !kept) writeFileSync(KEY, mine, { mode: 0o600 });
  const said = (((await r.json()).result || {}).content || [{}])[0].text || ''; if (!said.startsWith('Genuine practice receipt ')) stop('HT7 Pay didn\'t make that receipt, or it was changed. Nothing was bought.');
  const o = JSON.parse(Buffer.from(code.split('.')[0], 'base64url'));   // safe to read now: HT7 Pay just confirmed nobody changed it
  if (Date.now() - Date.parse(o.at.replace('Z', ':00Z')) > 864e5) stop('That receipt is over a day old. Ask HT7 Pay again so the price is fresh.');
  if (used.includes(o.id)) stop('You already used that receipt. Each yes works once.');
  if (REAL && o.total > MAX) stop(`${usd(o.total)} is over the ${usd(MAX)} cap for real purchases.`);
  let url; try { url = new URL(given('--page') || await ask('3. Paste the store page for the item: ')); } catch { stop('That isn\'t a web address.'); } if (url.protocol !== 'https:') stop('The store page has to start with https.');
  const host = url.hostname.replace(/^www\./, ''); if (REAL && !o.site) stop('That receipt was for a made-up price, so it can\'t be used with real money.');
  if (o.site && host !== o.site && !host.endsWith('.' + o.site)) stop(`Your yes was for ${o.site}, but that page is on ${host}. Nothing was bought.`);
  console.log(`\n   ${o.item}\n   From ${o.store} (${url.hostname})\n   Total ${usd(o.total)}, limit ${usd(o.limit)}\n   HT7 Pay order ${o.id}`);
  if ((await ask(`\n4. Does the store's checkout show exactly ${usd(o.total)}, with tax and shipping? Type yes or no: `)).toLowerCase() !== 'yes') stop('Then stop here. Go back to HT7 Pay with the full price, so your yes matches what you pay.');
  if (REAL && await ask('5. This is real money. Type BUY to ask Link for the card: ') !== 'BUY') stop('Stopped. Nothing was bought.');
  const s = await link('spend-request', 'create', '--amount', String(o.total), '--currency', 'usd', '--merchant-name', o.store, '--merchant-url', url.href, '--context', `${o.item} from ${o.store} for ${usd(o.total)}, with tax and shipping. You set a limit of ${usd(o.limit)} in HT7 Pay and said yes there. HT7 Pay order ${o.id}.`, '--total', `type:total,display_text:Total,amount:${o.total}`, '--idempotency-key', `${o.id}-${REAL ? 'real' : 'test'}`, ...(REAL ? [] : ['--test']));
  if (!/^lsrq_\w+$/.test(s.id || '')) stop('Link didn\'t give me a request. Nothing was bought.');
  if (REAL) { used.push(o.id); writeFileSync(USED, JSON.stringify(used), { mode: 0o600 }); }
  const at = /^https:\/\/app\.link\.com\//.test(s.approval_url || '') ? s.approval_url : 'https://app.link.com/', opens = process.platform === 'darwin' && process.stdin.isTTY; if (opens) execFile('open', [at], () => {});
  console.log(`\n${opens ? 'Link is opening in your browser. Approve it there. If it doesn\'t open, go here:' : 'Approve it here:'}\n${at}\n\nWaiting for Link. Don't type anything here yet...`);
  let now = s; for (const end = Date.now() + 30 * 6e4; Date.now() < end && ['created', 'pending_approval', 'requires_action'].includes(now.status);) {
    const n = now.status === 'requires_action' && ((now.status_details || {}).requires_action || {}).next_action; if (n && n.resolution !== 'auto_resume') stop(`Link needs something first: ${n.display_message || n.type}\n${n.action_url || ''}\nDo that, then start again with a new HT7 Pay receipt.`);
    await new Promise((q) => setTimeout(q, Number(process.env.HT7_WAIT || 3000))); now = await link('spend-request', 'retrieve', s.id); }
  if (now.status !== 'approved') { await link('spend-request', 'cancel', s.id).catch(() => {}); stop(`Link says "${now.status}". Nothing was bought.`); }
  card = join(DIR, `card-${o.id}.json`); rmSync(card, { force: true });
  await link('spend-request', 'retrieve', s.id, '--include', 'card', '--output-file', card); const c = JSON.parse(readFileSync(card, 'utf8')), d = c.card || c, b = d.billing_address || {};
  console.log(`\nApproved. Type this card in at the store yourself. It works once, for this purchase.\n\n   Number   ${d.number}\n   Expires  ${String(d.exp_month).padStart(2, '0')}/${d.exp_year}\n   Code     ${d.cvc}\n   Name     ${b.name || ''}\n   Address  ${[b.line1, b.line2, b.city, b.state, b.postal_code].filter(Boolean).join(', ')}\n${REAL ? '' : '\n   This is a TEST card. Don\'t use it at a real store.\n'}`);
  let done = ''; while (!['bought', 'stopped'].includes(done)) done = (await ask('When you finish, type bought or stopped: ')).toLowerCase();   // anything else, like a stray yes, just asks again
  wipe(); card = '';
  if (done !== 'bought') { const x = await link('spend-request', 'cancel', s.id).then(() => 1, () => 0); stop(x ? 'The one-time card is canceled and its file is deleted.' : 'The card file is deleted, but I couldn\'t cancel the card. Cancel it in the Link app.'); }
  console.log(`\nDone. ${REAL ? 'Save the store\'s order number next to' : 'That was practice. Your order was'} ${o.id}.\nThe card file is deleted. Press Command + K to clear this window.\n`); process.exit(0);
} catch (e) { stop(e.message); }
