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
  var ask = document.querySelector('.askrow'); if (ask && window.HT7VOICE) HT7VOICE.talk($('talk'), $('heard'), function (t) {
    var v = HT7VOICE.split(t), f = ask.closest('form'); if (v.item) f.item.value = v.item; if (v.max) f.max.value = '$' + v.max;
    $('heard').textContent = v.item && v.max ? 'Check it, then open your agent.' : v.item ? 'What\'s the most you\'ll pay?' : 'I heard: ' + t; (!v.item ? f.item : !v.max ? f.max : f.querySelector('button:not([type=button])')).focus();
  });
  next();
})();
