/* The early access form. Sends one email address, only when the person presses the button. */
(function () {
  var f = document.getElementById('join'), say = document.getElementById('joined'), API = (/(^|\.)ht7pay\.com$/.test(location.hostname) ? 'https://ht7pay.vercel.app' : '') + '/api/early', b = f.querySelector('button');
  var bad = function (t) { say.textContent = t; f.email.setAttribute('aria-invalid', 'true'); f.email.focus(); };
  f.onsubmit = function (e) {
    e.preventDefault(); var v = f.email.value.trim(); f.email.removeAttribute('aria-invalid'); if (!/^\S+@\S+\.\S{2,}$/.test(v)) return bad('Type your email, like name@example.com.');
    b.disabled = true; say.textContent = 'Adding you.';
    fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: v, site: f.site.value }) }).then(function (r) {
      b.disabled = false; if (r.ok) { f.hidden = true; say.className = 'lead'; say.textContent = 'You\'re on the list. We\'ll email you when there\'s something new.'; return; }
      if (r.status === 400) return bad('That email didn\'t work. Check it and try again.'); say.textContent = r.status === 429 ? 'That\'s a lot of tries. Give it an hour, then try again.' : 'We couldn\'t save that. Try again in a minute.';
    }).catch(function () { b.disabled = false; say.textContent = 'You\'re offline or we are. Try again in a minute.'; });
  };
})();
