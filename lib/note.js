/* Tells the owner when someone new asks for early access. A small script in the HT7 Pay Gmail account sends the email, to itself (tools/note.gs).
   Only the number waiting goes out, never who: the emails stay on the dashboard. The script stops at 20 notes a day.
   Off until NOTE_URL is in the host's private settings. If it fails, the sign-up is still saved. */
const url = () => (/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(process.env.NOTE_URL || '') ? process.env.NOTE_URL : ''), on = () => !!url() && process.env.VERCEL_ENV !== 'preview';
async function joined(waiting) {
  if (!on()) return false;
  const r = await fetch(url(), { method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(6000), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'waiting=' + Number(waiting) }); if (r.status >= 400) throw new Error('note ' + r.status); return true;
}
module.exports = { on, joined };
