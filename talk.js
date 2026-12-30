/* A spoken back-and-forth. The agent says a line, listens, and answers. One tap stops it at any time.
   The sound is our own recordings. The listening is the browser's, so HT7 Pay only gets the words. A voice still can't pay: yes is a tap. */
(function () {
  var $ = function (i) { return document.getElementById(i); }, V = window.HT7VOICE, X = window.HT7LINES, D = $('dock'), B = $('mic'), N = $('line'), A = new Audio(), F = $('typed'), I = $('type'), got = {}, me = 0, busy = false, then = null, late = 0;
  /* iPhones can stop hearing after a page plays sound (WebKit bug 321436, still open in Dec 2026). What helps, from the reports there:
     play sound through Web Audio, never force the audio mode before listening, let a turn end by itself, and speak one silent word before each turn.
     It can still happen, so the box to type in shows up fast and the talk goes on from there. */
  var IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1), AC = window.AudioContext || window.webkitAudioContext, C = null, src = null, bufs = {};
  function buffer(k) { return bufs[k] || (bufs[k] = fetch('voice/' + k + '.mp3?v=2').then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(function (b) { return new Promise(function (y, n) { C.decodeAudioData(b, y, n); }); }).catch(function (e) { delete bufs[k]; throw e; })); }
  function cut() { if (src) { var s = src; src = null; s.onended = null; try { s.stop(); } catch (e) {} } }
  function wake() { if (!AC) return; try { if (!C) C = new AC(); if (C.state !== 'running') C.resume().catch(function () {}); } catch (e) { C = null; } }
  function prime(go) { var S = window.speechSynthesis, U = window.SpeechSynthesisUtterance, over = false, end = function () { if (!over) { over = true; go(); } }; if (!IOS || !S || !U) return end(); try { S.cancel(); var u = new U('a'); u.volume = 0; u.rate = 2; u.onend = u.onerror = end; T.last = u; S.speak(u); } catch (e) { return end(); } setTimeout(end, 900); }
  A.preload = 'auto'; var url = function (k) { return got[k] || 'voice/' + k + '.mp3?v=2'; };
  /* Common lines are fetched as soon as someone talks, so there is no gap. */
  function warm(a) { if (C) { a.forEach(function (k) { if (X.lines[k]) buffer(k).catch(function () {}); }); return; } a.forEach(function (k) { if (got[k] || !X.lines[k]) return; fetch(url(k)).then(function (r) { return r.ok ? r.blob() : null; }).then(function (b) { if (b) got[k] = URL.createObjectURL(b); }).catch(function () {}); }); }
  /* On an iPhone this sends the sound to the loud speaker, even with the ringer off. */
  function speaker(on) { try { if (navigator.audioSession) navigator.audioSession.type = on ? 'playback' : 'auto'; } catch (e) {} }
  function state(s) { D.className = s + (F.hidden ? '' : ' typing'); B.textContent = s === 'speaking' ? 'Stop' : 'Talk'; B.setAttribute('aria-pressed', 'false'); }
  function quiet() { me++; clearTimeout(late); busy = false; A.onended = A.onerror = null; A.pause(); cut(); deaf(); V.hush(); state(''); }
  function play(a, end) {
    var id = me, i = 0; a = a.filter(function (k) { return X.lines[k]; }); if (!a.length) return end(); busy = true; state('speaking'); speaker(true);
    (function next() { if (id !== me) return; if (i === a.length) { busy = false; state(''); return end(); } var k = a[i++], done = false; N.textContent = said = X.lines[k]; log('says: ' + k); var go = function () { if (done) return; done = true; clearTimeout(late); next(); }; var el = function () { if (done || id !== me) return; A.onended = A.onerror = go; A.src = url(k); var p = A.play(); if (p && p.catch) p.catch(function () { setTimeout(go, 600); }); }; late = setTimeout(go, 3000 + X.lines[k].length * 110); wake(); if (!C) return el(); buffer(k).then(function (b) { if (done || id !== me) return; if (C.state !== 'running') return el(); cut(); src = C.createBufferSource(); src.buffer = b; src.connect(C.destination); src.onended = function () { src = null; go(); }; src.start(0); }, el); })();
  }
  /* Listening. Phones put the microphone to sleep without saying so, so this notices, tries again by itself, and asks for a tap only when it has to. */
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition, ear = null, said = '', heardOnce = false, L = /[?&]debug/.test(location.search) ? document.body.appendChild(document.createElement('pre')) : null; if (L) L.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:9;margin:0;padding:6px;background:#000c;font:12px monospace;color:#8f8;max-height:34vh;overflow:auto;white-space:pre-wrap';
  var t0 = Date.now(), log = function (m) { if (L) L.textContent = ((Date.now() - t0) / 1000).toFixed(1) + ' ' + m + '\n' + L.textContent; };
  function deaf() { if (ear) { var x = ear; ear = null; x.off(); } }
  function box(on) { F.hidden = !on; D.classList.toggle('typing', on); document.body.classList.toggle('typed', on); if (!on) I.value = ''; }
  function listen(tries) { if (!T.on || !then || document.activeElement === I) return; deaf(); speaker(false); D.className = 'listening' + (F.hidden ? '' : ' typing'); B.textContent = 'Listening'; var id = me; prime(function () { if (id === me && T.on && then && document.activeElement !== I) hear(tries); }); }
  function hear(tries) {
    tries = tries || 0; deaf(); B.setAttribute('aria-pressed', 'true');
    var x = new SR(), id = me, got = '', over = false, ended = false, live = false, rest = 0, watch = 0, clear = function () { clearTimeout(rest); clearTimeout(watch); };
    var stop = function () { over = true; clear(); if (ear === x) ear = null; if (!ended) try { x.abort(); } catch (e) {} };
    var fin = function (why) {
      if (over) return; log('mic: ' + why + (got ? ' "' + got + '"' : '')); stop(); if (id !== me) return; state('');
      if (got) { heardOnce = true; box(false); N.textContent = '\u201c' + got + '\u201d'; var f = then; if (f) f(got); return; }
      if (why === 'blocked' && !heardOnce) { N.textContent = 'Your browser blocked the microphone. Allow it for this site, or type instead.'; box(true); return; }
      box(true); if (why !== 'blocked' && tries < (IOS ? 1 : 2)) { setTimeout(function () { if (id === me && !ear) listen(tries + 1); }, 350); return; }
      N.textContent = 'I can\'t hear you. Type your answer, or tap to talk again.'; D.className = 'tap typing'; B.textContent = 'Tap to talk';
    };
    x.off = stop; x.done = function () { try { x.stop(); } catch (e) {} setTimeout(function () { fin('stopped'); }, 700); };
    x.lang = 'en-US'; x.interimResults = true; x.continuous = false; ear = x;
    x.onstart = x.onaudiostart = function () { if (over || live) return; live = true; log('mic: on'); clearTimeout(watch); watch = setTimeout(function () { fin('heard nothing'); }, IOS ? 7000 : 12000); };
    x.onresult = function (e) { if (over) return; live = true; clear(); got = [].map.call(e.results, function (y) { return y[0].transcript; }).join(' ').trim(); if (got) N.textContent = got; rest = setTimeout(x.done, IOS ? 2200 : 1500); /* give the phone time to end the turn itself */ };
    x.onerror = function (e) { log('mic error: ' + e.error); if (/not-allowed|service/.test(e.error)) fin('blocked'); }; x.onend = function () { ended = true; fin('ended'); };
    watch = setTimeout(function () { fin('never started'); }, heardOnce ? 2500 : 25000); /* the first time, the phone may be asking for permission */
    try { x.start(); } catch (e) { fin('blocked'); }
  }
  var T = {
    on: false,
    /* Starts from a tap, which is what lets a phone play sound. */
    start: function (heard) { T.on = true; wake(); box(false); if (IOS) prime(function () {}); D.hidden = false; document.body.classList.add('talking'); warm(['hi', 'most', 'mostall', 'look', 'still', 'one', 'two', 'three', 'plan', 'want', 'wantall', 'tap', 'second', 'huh', 'again', 'cheap', 'swap', 'out']); T.ask(['hi'], heard); },
    /* Says it, then listens for the answer. */
    ask: function (a, heard) { if (!T.on) return; quiet(); then = heard; play(a, listen); },
    /* Says it and doesn't listen. */
    say: function (a) { if (!T.on) return; quiet(); then = null; play(a, function () {}); },
    also: function (a) { if (!T.on || busy) return; play(a, function () {}); },
    note: function (t) { if (T.on) { N.textContent = t; said = t; } }, warm: warm, about: X.about,
    end: function () { quiet(); box(false); then = null; T.on = false; D.hidden = true; document.body.classList.remove('talking'); }
  };
  /* Typing answers the same question a voice would. The next line is still spoken. */
  I.onfocus = function () { if (ear) deaf(); if (!busy) state(''); };
  F.onsubmit = function (e) { e.preventDefault(); var v = I.value.trim(), f = then; if (!v || !f) return; wake(); quiet(); I.blur(); box(false); N.textContent = '\u201c' + v + '\u201d'; f(v); };
  B.onclick = function () { wake(); if (busy) { quiet(); if (then) listen(); return; } if (ear) { ear.done(); return; } if (then) { quiet(); listen(); } };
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
