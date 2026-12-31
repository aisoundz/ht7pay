/* A spoken back-and-forth. The agent says a line, listens, and answers. One tap stops it at any time.
   The sound is our own recordings. On iPhones the listening is our own and stays on the phone (ears.js). Elsewhere it's the browser's. Either way HT7 Pay only gets the words. A voice still can't pay: yes is a tap. */
(function () {
  var $ = function (i) { return document.getElementById(i); }, V = window.HT7VOICE, X = window.HT7LINES, D = $('dock'), B = $('mic'), N = $('line'), A = new Audio(), F = $('typed'), I = $('type'), got = {}, me = 0, busy = false, then = null, late = 0;
  /* iPhones can stop hearing after a page plays sound (WebKit bug 321436, still open in Dec 2026). What helps, from the reports there:
     It still died on a real iPhone after every workaround, so iPhones use our own ears. If those can't load, the browser's listening is the backup,
     and the box to type in always shows up when nothing is heard. */
  var IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1), AC = window.AudioContext || window.webkitAudioContext, C = null, src = null, bufs = {};
  var Q = window.HT7EARS, OWN = !!(Q && Q.can && (IOS || /[?&]ears/.test(location.search) || !(window.SpeechRecognition || window.webkitSpeechRecognition)));
  function buffer(k) { return bufs[k] || (bufs[k] = fetch('voice/' + k + '.mp3?v=3').then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(function (b) { return new Promise(function (y, n) { C.decodeAudioData(b, y, n); }); }).catch(function (e) { delete bufs[k]; throw e; })); }
  function cut() { if (src) { var s = src; src = null; s.onended = null; try { s.stop(); } catch (e) {} } }
  function wake() { if (!AC) return; try { if (C && C.state === 'closed') C = null; if (!C) { C = new AC(); /* a silent blip inside the tap is what unlocks sound on an iPhone */ var z = C.createBufferSource(); z.buffer = C.createBuffer(1, 1, 22050); z.connect(C.destination); z.start(0); } if (C.state !== 'running') C.resume().catch(function () {}); } catch (e) { C = null; } }
  function prime(go) { var S = window.speechSynthesis, U = window.SpeechSynthesisUtterance, over = false, end = function () { if (!over) { over = true; go(); } }; if (!IOS || !S || !U) return end(); try { S.cancel(); var u = new U('a'); u.volume = 0; u.rate = 2; u.onend = u.onerror = end; T.last = u; S.speak(u); } catch (e) { return end(); } setTimeout(end, 900); }
  /* The HT7 sound: three notes, then a pulse for as long as the wave is on the screen. It drops under the voice. */
  var bed = null, off = 0;
  function duck() { if (bed) bed.g.gain.setTargetAtTime(busy ? .3 : 1, C.currentTime, .08); }
  function once(k, g, at) { return buffer(k).then(function (b) { var s = C.createBufferSource(); s.buffer = b; s.connect(g); s.start(at || 0); return s; }); }
  var mute = false; try { mute = localStorage.getItem('ht7-sound') === 'off'; } catch (e) {}
  /* Plays however they asked: a tap on a suggestion, typing or talking. good = it came back with something. */
  /* An iPhone on silent mutes a page's sound unless the page says it's playing something. While talking, the microphone's own setting stays. */
  function loud() { if (T.on) return; try { if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback'; } catch (e) {} }
  /* A tap plays one ready-made file the way a video plays. iPhones let that through even on silent, with no microphone open. Talk keeps its own way, so the voice and the sound can overlap. */
  /* The first search opens with the three notes. The next steps of the same one only pulse. When the answer is in, the pulse fades and the chime lands on the next beat: out0 to out5 are those endings, one for each place in the pulse, so nothing is cut or doubled. */
  var P = new Audio(), E = new Audio(), tap = 0, opened = false, head = 1.55, timer = 0, outs = [], BEAT = .6, UP = .16; P.preload = 'none'; E.preload = 'auto'; P.onended = function () { if (tap === 1) { try { P.currentTime = head; } catch (e) {} P.play().catch(function () {}); } }; E.onended = function () { if (tap === 2) tap = 0; };
  function load(n) { if (outs[n]) return; outs[n] = 'voice/ht7-out' + n + '.mp3?v=1'; fetch(outs[n]).then(function (r) { return r.ok ? r.blob() : null; }).then(function (b) { if (b) outs[n] = URL.createObjectURL(b); }).catch(function () {}); }
  function hum() {
    var id = {}; loud(); clearTimeout(timer); E.pause(); head = opened ? 0 : 1.55; P.src = 'voice/ht7-' + (opened ? 'pulse' : 'bed') + '.mp3?v=1'; opened = true; P.volume = 1; tap = 1; hum.id = id; for (var n = 0; n < 6; n++) load(n);
    /* The ending has its own player. Starting it silently inside the tap is what lets an iPhone play it later. */
    if (!hum.ok) { E.src = 'voice/ht7-out0.mp3?v=1'; E.muted = true; var q = E.play(); if (q && q.then) q.then(function () { hum.ok = true; if (E.muted) { E.pause(); } }, function () {}); }
    var p = P.play(); if (p && p.catch) p.catch(function (e) { log('tap sound: ' + e.name); if (hum.id !== id || tap !== 1) return; tap = 0; hum.no = true; if (document.querySelector('#work .wave')) work(true); }); sway();
  }
  /* now: stop this second (sound off, start over, page hidden). Otherwise wait for the quiet moment before the next beat, at most .6 seconds. */
  function still(good, now) {
    if (tap === 2 && now) { clearTimeout(timer); E.pause(); P.pause(); tap = 0; return; } if (tap !== 1) return; hum.id = 0; if (now || P.paused || !P.currentTime) { P.pause(); tap = 0; return; }
    tap = 2; var t = P.currentTime + .04, n = Math.max(head ? 0 : 1, Math.ceil((t - head + UP) / BEAT)), at = head + n * BEAT - UP, k = head ? (n < 2 ? n : 2 + (n - 2) % 4) : n % 4 < 2 ? n % 4 + 4 : n % 4; clearTimeout(timer);
    if (good && !mute) { E.pause(); E.src = outs[k] || 'voice/ht7-out' + k + '.mp3?v=1'; E.muted = false; try { E.load(); } catch (e) {} }
    timer = setTimeout(function () { if (tap !== 2) return; if (!good || mute) { P.pause(); tap = 0; return; } var p = E.play(), done = function () { P.pause(); }; if (p && p.then) p.then(done, function () { if (tap !== 2) return; P.src = E.src; P.play().catch(function () {}); }); else done(); }, Math.max(0, (at - P.currentTime) * 1000));
  }
  /* The bars on the screen move with the sound: how loud it is, 25 times a second, for the opening and then one turn of the pulse. It spreads out from the middle. */
  var OPEN = '004554433345544333279987766666655654444555444333333344333222221233265544333222222243333322221233255', TURN = '765443221232155434332110233298765433211222154434322110233298', going = 0;
  function beat(t) { var i = Math.floor(t * 25); return i < 0 ? 0 : +(tap === 1 && !head ? TURN[i % TURN.length] : i < OPEN.length ? OPEN[i] : TURN[(i - OPEN.length) % TURN.length]) / 9; }
  function sway() {
    if (going || (window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches)) return;
    going = requestAnimationFrame(function step() {
      var w = document.querySelector('#work .wave'), t = tap === 1 ? P.currentTime : bed && C && C.state === 'running' ? C.currentTime - bed.t : -1; if (!w || (tap !== 1 && !bed)) { going = 0; if (w) { w.classList.remove('live'); } return; }
      if (t > .02) { w.classList.add('live'); var b = w.children, m = (b.length - 1) / 2; for (var i = 0; i < b.length; i++) { var d = Math.abs(i - m), at = t - d * .016, k = Math.floor(at * 25) / 25, f = (at - k) * 25; b[i].style.transform = 'scaleY(' + (.14 + .86 * (beat(at) * (1 - f) + beat(at + .04) * f)).toFixed(3) + ')'; } }
      going = requestAnimationFrame(step);
    });
  }
  function work(on, good) {
    if (on && tap === 1) { sway(); return; } if (on && !T.on && !bed && !mute && !hum.no) return hum(); if (!on) still(good, on === null);
    if (on) { if (bed || mute) return; loud(); wake(); if (!C) return; var b = bed = { g: C.createGain(), s: [], t: C.currentTime + .03 }, t = b.t; sway(); b.g.gain.value = busy ? .3 : T.on ? 1 : .7; b.g.connect(C.destination); var add = function (s) { if (bed === b) b.s.push(s); else try { s.stop(); } catch (e) {} };
      once('ht7-sting', b.g, t).then(add).catch(function () {}); buffer('ht7-work').then(function (x) { if (bed !== b) return; var s = C.createBufferSource(); s.buffer = x; s.loop = true; s.loopStart = .06; s.loopEnd = 2.46; s.connect(b.g); s.start(Math.max(C.currentTime, t + 1.55), .06); add(s); }).catch(function () {}); return; }
    if (!bed || !C) { bed = null; return; } var o = bed, now = C.currentTime, x = good ? o.t + 1.55 - UP + BEAT * Math.max(0, Math.ceil((now + .03 - o.t - 1.55 + UP) / BEAT)) : now; bed = null; off = Date.now(); if (good && !mute) { var h = C.createGain(); h.gain.value = T.on ? .8 : .6; h.connect(C.destination); once('ht7-land', h, x + .02).catch(function () {}); }
    o.g.gain.cancelScheduledValues(now); o.g.gain.setTargetAtTime(0, x + .02, good ? .085 : .15); setTimeout(function () { o.s.forEach(function (s) { try { s.stop(); } catch (e) {} }); o.g.disconnect(); }, (x - now) * 1000 + 900); return x - now;
  }
  A.preload = 'auto'; var url = function (k) { return got[k] || 'voice/' + k + '.mp3?v=3'; };
  /* Common lines are fetched as soon as someone talks, so there is no gap. */
  function warm(a) { if (C) { a.forEach(function (k) { if (X.lines[k] || /^ht7-/.test(k)) buffer(k).catch(function () {}); }); return; } a.forEach(function (k) { if (got[k] || !X.lines[k]) return; fetch(url(k)).then(function (r) { return r.ok ? r.blob() : null; }).then(function (b) { if (b) got[k] = URL.createObjectURL(b); }).catch(function () {}); }); }
  /* On an iPhone this sends the sound to the loud speaker, even with the ringer off. */
  function speaker(on) { if (OWN) return; try { if (navigator.audioSession) navigator.audioSession.type = on ? 'playback' : 'auto'; } catch (e) {} }
  function state(s) { D.className = s + (F.hidden ? '' : ' typing'); B.textContent = s === 'speaking' ? 'Stop' : 'Talk'; B.setAttribute('aria-pressed', 'false'); }
  function quiet() { me++; clearTimeout(late); busy = false; A.onended = A.onerror = null; A.pause(); cut(); deaf(); V.hush(); state(''); }
  function play(a, end) {
    var id = me, i = 0; a = a.filter(function (k) { return X.lines[k]; }); if (!a.length) return end(); busy = true; state('speaking'); speaker(true); duck();
    (function next() { if (id !== me) return; if (i === a.length) { busy = false; duck(); state(''); return end(); } var k = a[i++], done = false; N.textContent = said = X.lines[k]; log('says: ' + k); var go = function () { if (done) return; done = true; clearTimeout(late); next(); }; var el = function () { if (done || id !== me) return; A.onended = A.onerror = go; A.src = url(k); var p = A.play(); if (p && p.catch) p.catch(function () { setTimeout(go, 600); }); }; late = setTimeout(go, 3000 + X.lines[k].length * 110); wake(); if (!C) return el(); buffer(k).then(function (b) { if (done || id !== me) return; if (C.state !== 'running') return el(); cut(); src = C.createBufferSource(); src.buffer = b; src.connect(C.destination); src.onended = function () { src = null; go(); }; src.start(0); }, el); })();
  }
  /* Listening. Phones put the microphone to sleep without saying so, so this notices, tries again by itself, and asks for a tap only when it has to. */
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition, ear = null, said = '', heardOnce = false, L = /[?&]debug/.test(location.search) ? document.body.appendChild(document.createElement('pre')) : null; if (L) L.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:9;margin:0;padding:6px;background:#000c;font:12px monospace;color:#8f8;max-height:34vh;overflow:auto;white-space:pre-wrap';
  var t0 = Date.now(), log = function (m) { if (L) L.textContent = ((Date.now() - t0) / 1000).toFixed(1) + ' ' + m + '\n' + L.textContent; };
  function deaf() { if (ear) { var x = ear; ear = null; x.off(); } }
  function box(on) { F.hidden = !on; D.classList.toggle('typing', on); document.body.classList.toggle('typed', on); if (!on) I.value = ''; }
  function listen(tries) { if (!T.on || !then || document.activeElement === I) return; deaf(); if (OWN) return own(); speaker(false); D.className = 'listening' + (F.hidden ? '' : ' typing'); B.textContent = 'Listening'; var id = me; prime(function () { if (id === me && T.on && then && document.activeElement !== I) hear(tries); }); }
  /* Our own ears. The microphone is already open, so this only starts paying attention. */
  function own() {
    var id = me, late = false; D.className = 'listening' + (F.hidden ? '' : ' typing'); B.textContent = 'Listening'; B.setAttribute('aria-pressed', 'true');
    ear = { off: function () { Q.onpct = null; Q.stop(); D.style.removeProperty('--v'); }, done: Q.finish };
    var hey = { level: function (v) { D.style.setProperty('--v', v.toFixed(2)); }, quiet: function (s) { if (s > 9 && !late) { late = true; log('ears: quiet'); box(true); D.classList.add('typing'); } if (s > 30) { deaf(); state(''); N.textContent = 'I can\'t hear you. Type your answer, or tap to talk again.'; D.className = 'tap typing'; B.textContent = 'Tap to talk'; } },
      think: function () { log('ears: thinking'); B.textContent = 'One moment'; if (!Q.ready) { var p = function () { N.textContent = 'Getting my ears ready. First time only. ' + Q.pct + '%'; }; p(); Q.onpct = p; } },
      text: function (t) { if (id !== me) return; log('ears: "' + t + '"'); Q.onpct = null; if (!t) { N.textContent = 'Sorry, say that one more time.'; B.textContent = 'Listening'; Q.start(hey); return; } deaf(); state(''); box(false); N.textContent = '\u201c' + t + '\u201d'; var f = then; if (f) f(t); },
      broke: function (e) { if (id !== me) return; log('ears: failed ' + e); deaf(); Q.close(); OWN = false; if (!SR) { state(''); box(true); N.textContent = 'I can\'t listen on this phone. Type your answer.'; return; } N.textContent = 'Say that one more time.'; listen(); } };
    Q.mic(C).then(function () { if (id === me && ear) Q.start(hey); }, function (e) { if (id !== me) return; log('mic: ' + e.name); deaf(); state(''); box(true); N.textContent = 'I can\'t use the microphone. Allow it for this site, or type your answer.'; });
  }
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
    on: false, can: V.can || OWN, gap: 0, work: function (on, good) { var g = work(on, good); if (!on) T.gap = T.on && good && g || 0; },
    /* Sound on or off. This phone or computer remembers it. The agent's voice has its own Stop. */
    muted: function () { return mute; }, mute: function (m) { mute = m; try { localStorage.setItem('ht7-sound', m ? 'off' : 'on'); } catch (e) {} if (m) work(null); },
    /* Starts from a tap, which is what lets a phone play sound. */
    start: function (heard) { still(false, true); T.on = true; wake(); box(false); if (!C) OWN = false; if (IOS && !OWN) prime(function () {}); D.hidden = false; document.body.classList.add('talking'); warm(['ht7-sting', 'ht7-work', 'ht7-land', 'hi', 'kids', 'size', 'people', 'most', 'mostall', 'look', 'still', 'one', 'two', 'three', 'plan', 'want', 'wantall', 'tap', 'second', 'huh', 'again', 'cheap', 'swap', 'out']);
      if (!OWN) { T.ask(['hi'], heard); return; }
      /* Microphone first, then the hello, so the sound doesn't change halfway through a word. */
      quiet(); try { if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'; } catch (e) {} N.textContent = 'Allow the microphone, and we can talk.'; Q.load().catch(function (e) { log('ears: ' + e.message); }); var id = me, go = function () { if (id === me && T.on) { wake(); T.ask(['hi'], heard); } }; Q.mic(C).then(go, go); },
    /* Says it, then listens for the answer. */
    ask: function (a, heard) { if (!T.on) return; quiet(); then = heard; var id = me, wait = bed ? work(false) && 0 : Date.now() - off < 400 ? T.gap : 0; T.gap = 0; if (!wait || !C || mute) return play(a, listen); /* the chime lands first, then the voice */ setTimeout(function () { if (id === me) play(a, listen); }, wait * 1000 + 560); },
    /* Says it and doesn't listen. */
    say: function (a) { if (!T.on) return; quiet(); then = null; play(a, function () {}); },
    also: function (a) { if (!T.on || busy) return; play(a, function () {}); },
    note: function (t) { if (T.on) { N.textContent = t; said = t; } }, warm: warm, about: X.about,
    end: function () { opened = false; work(null); quiet(); if (Q) Q.close(); box(false); then = null; T.on = false; D.hidden = true; document.body.classList.remove('talking'); }
  };
  /* Typing answers the same question a voice would. The next line is still spoken. */
  I.onfocus = function () { if (ear) deaf(); if (!busy) state(''); };
  F.onsubmit = function (e) { e.preventDefault(); var v = I.value.trim(), f = then; if (!v || !f) return; wake(); quiet(); I.blur(); box(false); N.textContent = '\u201c' + v + '\u201d'; f(v); };
  B.onclick = function () { wake(); if (busy) { quiet(); if (then) listen(); return; } if (ear) { ear.done(); return; } if (then) { quiet(); listen(); } };
  $('hang').onclick = T.end; document.addEventListener('visibilitychange', function () { if (!document.hidden) return; work(null); /* iPhones can come back from a locked screen with a player that says it's running and isn't, so the next tap gets a new one */ if (!T.on && C) { var old = C; C = null; setTimeout(function () { old.close().catch(function () {}); }, 800); } if (T.on) { quiet(); if (OWN) Q.close(); } });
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
