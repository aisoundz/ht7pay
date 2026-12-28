/* A spoken back-and-forth. The agent says a line, listens, and answers. One tap stops it at any time.
   The sound is our own recordings. The listening is the browser's, so HT7 Pay only gets the words. A voice still can't pay: yes is a tap. */
(function () {
  var $ = function (i) { return document.getElementById(i); }, V = window.HT7VOICE, X = window.HT7LINES, D = $('dock'), B = $('mic'), N = $('line'), A = new Audio(), got = {}, me = 0, busy = false, then = null, late = 0;
  A.preload = 'auto'; var url = function (k) { return got[k] || 'voice/' + k + '.mp3?v=2'; };
  /* Common lines are fetched as soon as someone talks, so there is no gap. */
  function warm(a) { a.forEach(function (k) { if (got[k] || !X.lines[k]) return; fetch(url(k)).then(function (r) { return r.ok ? r.blob() : null; }).then(function (b) { if (b) got[k] = URL.createObjectURL(b); }).catch(function () {}); }); }
  /* On an iPhone this sends the sound to the loud speaker, even with the ringer off. */
  function speaker(on) { try { if (navigator.audioSession) navigator.audioSession.type = on ? 'playback' : 'play-and-record'; } catch (e) {} }
  function state(s) { D.className = s; B.textContent = s === 'speaking' ? 'Stop' : 'Talk'; B.setAttribute('aria-pressed', 'false'); }
  function quiet() { me++; clearTimeout(late); busy = false; A.onended = A.onerror = null; A.pause(); V.hush(); state(''); }
  function play(a, end) {
    var id = me, i = 0; a = a.filter(function (k) { return X.lines[k]; }); if (!a.length) return end(); busy = true; state('speaking'); speaker(true);
    (function next() { if (id !== me) return; if (i === a.length) { busy = false; state(''); return end(); } var k = a[i++], done = false; N.textContent = X.lines[k]; var go = function () { if (done) return; done = true; clearTimeout(late); next(); }; A.onended = A.onerror = go; A.src = url(k); late = setTimeout(go, 3000 + X.lines[k].length * 110); var p = A.play(); if (p && p.catch) p.catch(function () { setTimeout(go, 600); }); })();
  }
  function listen() { if (!T.on || !then) return; speaker(false); B.setAttribute('data-idle', 'Talk'); B.setAttribute('data-live', 'Listening'); D.className = 'listening'; V.hear(B, N, function (t) { D.className = ''; N.textContent = '\u201c' + t + '\u201d'; var f = then; if (f) f(t); }, function () { D.className = ''; }); }
  var T = {
    on: false,
    /* Starts from a tap, which is what lets a phone play sound. */
    start: function (heard) { T.on = true; D.hidden = false; document.body.classList.add('talking'); warm(['hi', 'most', 'mostall', 'look', 'still', 'one', 'two', 'three', 'plan', 'want', 'wantall', 'tap', 'second', 'huh', 'again', 'cheap', 'swap', 'out']); T.ask(['hi'], heard); },
    /* Says it, then listens for the answer. */
    ask: function (a, heard) { if (!T.on) return; quiet(); then = heard; play(a, listen); },
    /* Says it and doesn't listen. */
    say: function (a) { if (!T.on) return; quiet(); then = null; play(a, function () {}); },
    also: function (a) { if (!T.on || busy) return; play(a, function () {}); },
    note: function (t) { if (T.on) N.textContent = t; }, warm: warm, about: X.about,
    end: function () { quiet(); then = null; T.on = false; D.hidden = true; document.body.classList.remove('talking'); }
  };
  B.onclick = function () { if (busy) { quiet(); if (then) listen(); return; } if (D.className === 'listening') { V.stop(); return; } if (then) { quiet(); listen(); } };
  $('hang').onclick = T.end; document.addEventListener('visibilitychange', function () { if (document.hidden && T.on) quiet(); });
  /* What they said about the picks. Common answers are read right here; anything else goes to the agent. */
  T.read = function (t, many) {
    t = ' ' + t.toLowerCase().replace(/[^a-z0-9$' ]/g, ' ').replace(/\s+/g, ' ').trim() + ' '; var has = function (r) { return r.test(t); }, short = t.trim().split(' ').length < 8;
    if (!short) return null; if (has(/ (stop|goodbye|bye|never ?mind|cancel|that's all|i'm done|no thanks?|no thank you) /)) return { do: 'stop' };
    if (has(/ (cheaper|less expensive|too (much|expensive)) /) && !many) return { do: 'cheaper' }; if (has(/ (why|how come) /)) return { do: 'why' };
    if (!many) { if (has(/ (second|number two|number 2|2nd) /)) return { do: 'pick', item: 2 }; if (has(/ (third|number three|number 3|3rd|last one) /)) return { do: 'pick', item: 3 }; if (has(/ (first|number one|number 1|1st) /)) return { do: 'pick', item: 1 }; if (has(/^ (next|next one|another one|show me another( one)?|something else|other ones?|the other one) $/)) return { do: 'next' }; }
    if (has(/^ (yes|yeah|yep|yup|sure|ok|okay|perfect|great|do it|buy it|get it|i'll take (it|them)|let's do it|sounds good|looks good|i want (it|that|that one|them|all of it)|all of it|get (them|all of it)|yes please|yeah let's do it)( please)? $/)) return { do: 'yes' };
    return null;
  };
  window.HT7TALK = T;
})();
