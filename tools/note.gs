/* Runs inside the HT7Pay@gmail.com Google account (script.google.com), not on the site.
   All it can do is email that same account how many people are waiting. It takes one number and ignores everything else.
   Deploy as a web app: run as me, anyone can reach it. Its address goes in Vercel as NOTE_URL. Treat the address like a password. */
function doPost(e) {
  var lock = LockService.getScriptLock(); if (!lock.tryLock(5000)) return ContentService.createTextOutput('busy');
  try {
    var n = Math.min(5000, Math.max(0, Math.floor(Number((e && e.parameter && e.parameter.waiting) || 0)))), p = PropertiesService.getScriptProperties(), day = Utilities.formatDate(new Date(), 'America/Los_Angeles', 'yyyy-MM-dd');
    var sent = p.getProperty('day') === day ? Number(p.getProperty('sent')) : 0; if (!n || sent >= 20) return ContentService.createTextOutput('no');
    p.setProperties({ day: day, sent: String(sent + 1) });
    MailApp.sendEmail({ to: Session.getEffectiveUser().getEmail(), name: 'HT7 Pay', subject: 'HT7 Pay: ' + n + ' waiting for early access', body: 'Someone new asked for early access to HT7 Pay.\n\n' + n + ' waiting now.\n\nSee who, and let them in: https://ht7pay.vercel.app/dashboard\n' + (sent === 19 ? '\nThat\'s a lot for one day, so this is the last note until tomorrow. New people are still being saved.\n' : '') });
    return ContentService.createTextOutput('sent');
  } finally { lock.releaseLock(); }
}
