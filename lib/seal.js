/* Sealed codes: readable by us, impossible to edit without the key. */
const { createHash, createHmac, timingSafeEqual } = require('crypto');
const sha = (s) => createHash('sha256').update(s).digest('hex');
const mark = (key, b) => createHmac('sha256', key).update(b).digest('base64url').slice(0, 27);
const seal = (key, o) => { const b = Buffer.from(JSON.stringify(o)).toString('base64url'); return b + '.' + mark(key, b); };
const open = (key, code, type) => {
  const [b, m] = String(code || '').trim().split('.'); if (!b || !m) return null;
  const want = Buffer.from(mark(key, b)), got = Buffer.from(m);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  try { const o = JSON.parse(Buffer.from(b, 'base64url')); return o.t !== type ? null : o.x && Date.now() > o.x ? { expired: true } : o; } catch { return null; }
};
module.exports = { sha, seal, open };
