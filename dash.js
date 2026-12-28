/* Keeps the dashboard fresh, so a purchase shows up here on its own. It only reads. Only a tap on Yes or No answers. */
(function () {
  var $ = function (id) { return document.getElementById(id); }, last = {}, began = Date.now(), timer;
  var fill = function (id, html) { if (last[id] === html) return; var first = last[id] === undefined, el = $(id); last[id] = html; if (first) { var t = document.createElement(el.tagName); t.innerHTML = html; if (t.innerHTML === el.innerHTML) return; }
    var at = document.activeElement; if (at && at.tagName === 'INPUT' && el.contains(at)) { last[id] = undefined; return; }
    var open = [].map.call(el.querySelectorAll('details[open]'), function (d) { return d.id; }); el.innerHTML = html; open.forEach(function (i) { var d = i && $(i); if (d) d.open = true; }); if (id === 'live') el.hidden = !html; };
  var next = function () { clearTimeout(timer); if (!document.hidden) timer = setTimeout(look, Date.now() - began < 6e5 ? 4000 : 20000); };
  var look = function () {
    fetch((location.pathname === '/regular' ? '/regular' : '/dashboard') + '?live=1', { credentials: 'same-origin' }).then(function (r) { if (r.status === 401) { location.reload(); throw 0; } if (!r.ok) throw 1; return r.json(); })
      .then(function (d) { document.title = d.title; ['h', 'p', 'spent', 'more'].forEach(function (i) { if ($(i).textContent !== d[i]) $(i).textContent = d[i]; }); fill('live', d.live); fill('buys', d.buys); if ($('mac')) fill('mac', d.mac); next(); })
      .catch(function (e) { if (e !== 0) next(); });
  };
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { began = Date.now(); look(); } else clearTimeout(timer); });
  document.addEventListener('submit', function (e) { if (e.target.target !== '_blank') clearTimeout(timer); });
  var row = document.querySelector('.askrow'), V = window.HT7VOICE; if (row && V) {
    var f = row.closest('form'), ready = function () { $('heard').textContent = 'Check it, then open your agent.'; V.say('Got it. ' + f.item.value + ', up to ' + f.max.value + '. Check it, then tap open my agent.'); };
    var fix = function () { [].forEach.call(f.querySelectorAll('.more'), function (x) { x.remove(); }); };
    var more = function (text, use, again) { fix(); var d = document.createElement('div'); d.className = 'more'; f.appendChild(d); $('heard').textContent = text; V.ask(text, d, function (t) { fix(); if (use(t)) need(); else if (!again) more('I didn\'t catch that. ' + text, use, true); }); };
    var need = function () { if (!f.item.value) more('What do you want to buy?', function (t) { return (f.item.value = V.split(t).item); }); else if (!f.max.value) more('What\'s the most you\'ll pay?', function (t) { var n = V.money(t); if (n) f.max.value = '$' + n; return n; }); else ready(); };
    V.talk($('talk'), $('heard'), function (t) { var v = V.split(t); f.item.value = v.item; f.max.value = v.max ? '$' + v.max : ''; need(); });
    f.addEventListener('keydown', function (e) { if (e.target.tagName === 'INPUT') { V.on = false; V.hush(); } }); f.addEventListener('submit', function () { V.hush(); });
    [[f.item, 'Type what you want to buy first.'], [f.max, 'Type the most you\'ll pay, like $25.']].forEach(function (x) { x[0].addEventListener('invalid', function () { x[0].setCustomValidity(x[0].value ? '' : x[1]); }); x[0].addEventListener('input', function () { x[0].setCustomValidity(''); }); });
  }
  next();
})();
