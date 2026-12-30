/* Tells the owner when someone new asks for early access. It goes only to NOTE_TO, never to the person who asked.
   It says how many are waiting, not who: the emails stay on the dashboard, so no one's address goes to another company.
   Off until RESEND_API_KEY, NOTE_FROM and NOTE_TO are in the host's private settings. If it fails, the sign-up is still saved. */
const { cmd } = require('./store.js'), MOST = 20;   // a day, so a flood of sign-ups can't flood the inbox
const on = () => !!(process.env.RESEND_API_KEY && process.env.NOTE_FROM && process.env.NOTE_TO) && process.env.VERCEL_ENV !== 'preview';
async function joined(waiting) {
  if (!on()) return false; const k = 'ht7:early:notes:' + new Date().toISOString().slice(0, 10), n = await cmd('INCR', k); if (n === 1) await cmd('EXPIRE', k, 172800); if (n > MOST) return false;
  const text = `Someone new asked for early access to HT7 Pay.\n\n${waiting} waiting now.\n\nSee who, and let them in: https://ht7pay.vercel.app/dashboard\n${n === MOST ? '\nThat\'s a lot for one day, so this is the last note until tomorrow. New people are still being saved.\n' : ''}`;
  const r = await fetch('https://api.resend.com/emails', { method: 'POST', signal: AbortSignal.timeout(3000), headers: { Authorization: 'Bearer ' + process.env.RESEND_API_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: `HT7 Pay <${process.env.NOTE_FROM}>`, to: [process.env.NOTE_TO], subject: `HT7 Pay: ${waiting} waiting for early access`, text }) });
  if (!r.ok) throw new Error('note ' + r.status); return true;
}
module.exports = { on, joined };
