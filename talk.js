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
  function quiet() { me++; clearTimeout(late); busy = false; A.onended = A.onerror = null; A.pause(); deaf(); V.hush(); state(''); }
  function play(a, end) {
    var id = me, i = 0; a = a.filter(function (k) { return X.lines[k]; }); if (!a.length) return end(); busy = true; state('speaking'); speaker(true);
    (function next() { if (id !== me) return; if (i === a.length) { busy = false; state(''); return end(); } var k = a[i++], done = false; N.textContent = said = X.lines[k]; log('says: ' + k); var go = function () { if (done) return; done = true; clearTimeout(late); next(); }; A.onended = A.onerror = go; A.src = url(k); late = setTimeout(go, 3000 + X.lines[k].length * 110); var p = A.play(); if (p && p.catch) p.catch(function () { setTimeout(go, 600); }); })();
  }
  /* Listening. Phones put the microphone to sleep without saying so, so this notices, tries again by itself, and asks for a tap only when it has to. */
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition, ear = null, said = '', heardOnce = false, L = /[?&]debug/.test(location.search) ? document.body.appendChild(document.createElement('pre')) : null; if (L) L.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:9;margin:0;padding:6px;background:#000c;font:12px monospace;color:#8f8;max-height:34vh;overflow:auto;white-space:pre-wrap';
  var t0 = Date.now(), log = function (m) { if (L) L.textContent = ((Date.now() - t0) / 1000).toFixed(1) + ' ' + m + '\n' + L.textContent; };
  function deaf() { if (ear) { var x = ear; ear = null; x.off(); } }
  function listen(tries) {
    if (!T.on || !then) return; tries = tries || 0; deaf(); speaker(false); D.className = 'listening'; B.textContent = 'Listening'; B.setAttribute('aria-pressed', 'true');
    var x = new SR(), id = me, got = '', over = false, live = false, rest = 0, watch = 0, clear = function () { clearTimeout(rest); clearTimeout(watch); };
    var stop = function () { over = true; clear(); if (ear === x) ear = null; try { x.abort(); } catch (e) {} };
    var fin = function (why) {
      if (over) return; log('mic: ' + why + (got ? ' "' + got + '"' : '')); stop(); if (id !== me) return; state('');
      if (got) { heardOnce = true; N.textContent = '\u201c' + got + '\u201d'; var f = then; if (f) f(got); return; }
      if (why === 'blocked' && !heardOnce) { N.textContent = 'Your browser blocked the microphone. Allow it for this site, or type instead.'; return; }
      if (why !== 'blocked' && tries < 2) { setTimeout(function () { if (id === me && !ear) listen(tries + 1); }, 350); return; }
      N.textContent = said || 'Tap to talk.'; D.className = 'tap'; B.textContent = 'Tap to talk';
    };
    x.off = stop; x.done = function () { try { x.stop(); } catch (e) {} setTimeout(function () { fin('stopped'); }, 700); };
    x.lang = 'en-US'; x.interimResults = true; x.continuous = false; ear = x;
    x.onstart = x.onaudiostart = function () { if (over || live) return; live = true; log('mic: on'); clearTimeout(watch); watch = setTimeout(function () { fin('heard nothing'); }, 12000); };
    x.onresult = function (e) { if (over) return; live = true; clear(); got = [].map.call(e.results, function (y) { return y[0].transcript; }).join(' ').trim(); if (got) N.textContent = got; rest = setTimeout(x.done, 1500); };
    x.onerror = function (e) { log('mic error: ' + e.error); if (/not-allowed|service/.test(e.error)) fin('blocked'); }; x.onend = function () { fin('ended'); };
    watch = setTimeout(function () { fin('never started'); }, heardOnce ? 2500 : 25000); /* the first time, the phone may be asking for permission */
    try { x.start(); } catch (e) { fin('blocked'); }
  }
  var T = {
    on: false,
    /* Starts from a tap, which is what lets a phone play sound. */
    start: function (heard) { T.on = true; D.hidden = false; document.body.classList.add('talking'); warm(['hi', 'most', 'mostall', 'look', 'still', 'one', 'two', 'three', 'plan', 'want', 'wantall', 'tap', 'second', 'huh', 'again', 'cheap', 'swap', 'out']); T.ask(['hi'], heard); },
    /* Says it, then listens for the answer. */
    ask: function (a, heard) { if (!T.on) return; quiet(); then = heard; play(a, listen); },
    /* Says it and doesn't listen. */
    say: function (a) { if (!T.on) return; quiet(); then = null; play(a, function () {}); },
    also: function (a) { if (!T.on || busy) return; play(a, function () {}); },
    note: function (t) { if (T.on) { N.textContent = t; said = t; } }, warm: warm, about: X.about,
    end: function () { quiet(); then = null; T.on = false; D.hidden = true; document.body.classList.remove('talking'); }
  };
  B.onclick = function () { if (busy) { quiet(); if (then) listen(); return; } if (ear) { ear.done(); return; } if (then) { quiet(); listen(); } };
  $('hang').onclick = T.end; document.addEventListener('visibilitychange', function () { if (document.hidden && T.on) quiet(); });
  /* What they said about the picks. Common answers are read right here; anything else goes to the agent. */
  T.read = function (t, many) {
    t = ' ' + t.toLowerCase().replace(/\u2019/g, "'").replace(/[^a-z0-9$' ]/g, ' ').replace(/\s+/g, ' ').trim() + ' '; var has = function (r) { return r.test(t); }, short = t.trim().split(' ').length < 8;
    if (!short) return null; if (has(/ (stop|goodbye|bye|never ?mind|cancel|that's all|i'm done|no thanks?|no thank you) /)) return { do: 'stop' };
    if (has(/ (cheaper|less expensive|too (much|expensive)) /) && !many) return { do: 'cheaper' }; if (has(/ (why|how come) /)) return { do: 'why' };
    var go = has(/ (go(ing)? with|take|want|have|get|gimme|give me|pick|choose|buy|do|order) /) && !has(/ (show|see|about|look|don't|not) /), n = has(/ (second|number two|number 2|2nd) /) ? 2 : has(/ (third|number three|number 3|3rd|last one) /) ? 3 : has(/ (first|number one|number 1|1st) /) ? 1 : 0; if (!many && n) return go ? { do: 'yes', item: n } : { do: 'pick', item: n };
    if (!many) { if (has(/^ (next|next one|another one|show me another( one)?|something else|other ones?|the other one) $/)) return { do: 'next' }; }
    if (has(/^ (yes|yeah|yep|yup|sure|ok|okay|perfect|great|do it|buy it|get it|i'll take (it|them)|let's do it|sounds good|looks good|i want (it|that|that one|them|all of it)|all of it|get (them|all of it)|yes please|yeah let's do it)( please)? $/)) return { do: 'yes' };
    return null;
  };
  window.HT7TALK = T;
})();
