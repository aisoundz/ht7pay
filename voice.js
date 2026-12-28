/* Talk instead of typing. Uses the browser's own speech tool, so HT7 Pay never gets or keeps the sound, only the words.
   If they talk, it asks its questions out loud and listens for the answers.
   A voice can ask. It can't say yes: a TV, a video or someone else in the room could say it too. Yes stays a tap. */
(function (root) {
  var ONES = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
  var W = '(?:' + Object.keys(ONES).join('|') + '|hundred|thousand|and|a)', RUN = new RegExp('\\b((?:' + W + '[\\s-]+)*' + W + ')\\s+(dollars?|bucks)\\b', 'gi');
  function count(s) { var all = 0, n = 0, any = false; s.toLowerCase().split(/[\s-]+/).forEach(function (w) { if (w in ONES) { n += ONES[w]; any = true; } else if (w === 'hundred') { n = (n || 1) * 100; any = true; } else if (w === 'thousand') { all += (n || 1) * 1000; n = 0; any = true; } }); return any ? all + n : null; }
  /* "a bluetooth speaker, sixty dollars max" becomes what to buy and the most they'll pay. */
  function split(t) {
    t = String(t || '').replace(/\s+/g, ' ').trim().replace(RUN, function (m, w) { var lead = /^(?:and|a)\s+(?!hundred|thousand)/i.exec(w), n = count(w); return n == null ? m : (lead ? lead[0] : '') + '$' + n; });
    var all = [], re = /\$\s?(\d[\d,]*(?:\.\d{1,2})?)|(\d[\d,]*(?:\.\d{1,2})?)\s*(?:dollars?|bucks)\b/gi, m; while ((m = re.exec(t))) all.push(m);
    if (!all.length && (m = /\b(?:under|below|up to|max(?:imum)?(?: of)?|less than|no more than|at most)\s+(\d[\d,]*(?:\.\d{1,2})?)(?=$|[\s.,!?])/i.exec(t))) all.push(m);
    var max = null, item = t; if (all.length) { m = all[all.length - 1]; max = Number((m[1] || m[2]).replace(/,/g, '')); item = t.slice(0, m.index) + ' ' + t.slice(m.index + m[0].length); }
    item = item.replace(/\b(?:and )?(?:i(?:'ll| will) (?:pay|spend)|my (?:limit|max|budget) is|with a (?:limit|max|budget) of)\b/gi, ' ').replace(/[\s,]*\b(?:for )?(?:under|below|up to|less than|no more than|at most|for|max(?:imum)?|tops|or less|limit)\b(?=[\s.,!?]*$)/gi, '').replace(/[\s,]*\b(?:for|under|up to|max(?:imum)?)\b(?=[\s.,!?]*$)/gi, '');
    item = item.replace(/^[\s,]*(?:(?:hey|ok|okay|please|can you|could you|i|we|need|want|would like|i'd like|to|find|get|buy|order|me|us|use ht7 pay|and)\b[\s,.]*)+/i, '').replace(/\s+([,.!?])/g, '$1').replace(/^[\s,.!?]+|[\s,.!?]+$/g, '').replace(/\s+/g, ' ');
    return { item: item.slice(0, 120), max: max > 0 ? max : null };
  }
  /* "about four hundred", "$400" or "400 bucks" becomes 400. */
  function money(t) { var v = split(t).max; if (v) return v; var m = /\d[\d,]*(?:\.\d{1,2})?/.exec(String(t)); if (m) return Number(m[0].replace(/,/g, '')) || null; var n = count(String(t).replace(/[^a-z\s-]/gi, ' ')); return n > 1 ? n : null; }
  var SR = root.SpeechRecognition || root.webkitSpeechRecognition, TTS = root.speechSynthesis, r = null, turn = 0;
  /* Says it out loud, then goes on. If the browser can't speak, or never says it's done, it goes on anyway. */
  function say(text, then) {
    var me = ++turn, over = false, go = function () { if (over) return; over = true; if (me === turn && then) setTimeout(function () { if (me === turn) then(); }, 250); };
    if (V.quiet || !TTS || !root.SpeechSynthesisUtterance) return go(); TTS.cancel(); var u = new root.SpeechSynthesisUtterance(text); u.lang = 'en-US'; u.rate = 1.05; u.onend = go; u.onerror = go; V.last = u; TTS.speak(u); setTimeout(go, 2500 + text.length * 95);
  }
  function hush() { turn++; if (TTS) TTS.cancel(); if (r) { var x = r; r = null; x.quit(); } }
  /* Listens once. The button shows it, and stops it. */
  function hear(btn, note, heard, ended) {
    if (r) { var old = r; r = null; old.quit(); } var x = new SR(), got = '', rest = 0, idle = btn.getAttribute('data-idle') || btn.textContent, over = false; r = x; btn.setAttribute('data-idle', idle);
    var done = function (msg) { if (over) return; over = true; if (r === x) r = null; btn.textContent = idle; btn.setAttribute('aria-pressed', 'false'); if (msg || !ended) note.textContent = msg || ''; clearTimeout(rest); if (ended) ended(); };
    x.quit = function () { done(''); got = ''; try { x.abort(); } catch (e) {} }; x.lang = 'en-US'; x.interimResults = true; x.continuous = false; btn.textContent = btn.getAttribute('data-live') || 'Listening. Tap to stop'; btn.setAttribute('aria-pressed', 'true');
    x.onresult = function (e) { got = [].map.call(e.results, function (y) { return y[0].transcript; }).join(' ').trim(); if (over) return; note.textContent = got; clearTimeout(rest); rest = setTimeout(function () { try { x.stop(); } catch (e) {} setTimeout(function () { if (!over) x.onend(); }, 700); }, 1700); /* some phones never say you've finished */ };
    x.onerror = function (e) { if (e.error === 'no-speech' || e.error === 'aborted') return; got = ''; done(/not-allowed|service/.test(e.error) ? (V.heard ? 'Tap Talk to answer.' : 'Your browser blocked the microphone. Allow it for this site, or type instead.') : 'I couldn\'t hear that. Try again, or type it.'); };
    x.onend = function () { if (over) return; done(got ? '' : 'I didn\'t hear anything. Tap to try again.'); if (got) { V.heard = true; heard(got); } };
    try { x.start(); } catch (e) { done('Tap Talk to answer.'); }
  }
  /* Puts a Talk button to work. Stays hidden where the browser can't listen. Once someone talks, HT7 Pay talks back until they type. */
  function talk(btn, note, heard) {
    if (!SR || !btn) return; btn.hidden = false;
    btn.onclick = function () { if (r) { r.stop(); return; } hush(); V.on = true; if (!V.quiet && TTS && root.SpeechSynthesisUtterance) TTS.speak(new root.SpeechSynthesisUtterance('')); hear(btn, note, heard); if (r) note.textContent = 'Say what you want and the most you\'ll pay.'; };
  }
  /* Asks a question out loud and listens for the answer. The box to type in stays there. */
  function ask(text, box, heard) {
    if (!V.on || !SR) return; var b = document.createElement('button'), p = document.createElement('p'); b.type = 'button'; b.className = 'talk'; b.textContent = 'Talk'; p.className = 'small'; p.setAttribute('role', 'status'); box.appendChild(b); box.appendChild(p);
    var go = function () { hear(b, p, heard); }; b.onclick = function () { if (r) { r.stop(); return; } hush(); V.on = true; go(); };
    box.addEventListener('keydown', function (e) { if (e.target.tagName === 'INPUT') { V.on = false; hush(); } }); say(text, function () { if (V.on && box.isConnected) go(); });
  }
  var V = { on: false, quiet: true, /* the browser's own voice sounds like a robot, so questions stay on the screen */ split: split, money: money, talk: talk, ask: ask, say: function (t, f) { if (V.on) say(t, f); }, hush: hush, hear: hear, stop: function () { if (r) r.stop(); }, can: !!SR }; if (typeof module === 'object' && module.exports) module.exports = V; else root.HT7VOICE = V;
})(typeof window === 'object' ? window : this);
