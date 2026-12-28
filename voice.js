/* Talk instead of typing. Uses the browser's own speech tool, so HT7 Pay never gets or keeps the sound, only the words.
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
  /* Puts a Talk button to work. Stays hidden where the browser can't listen. */
  function talk(btn, note, heard) {
    var SR = root.SpeechRecognition || root.webkitSpeechRecognition; if (!SR || !btn) return; var r = null, got = '', idle = btn.textContent; btn.hidden = false;
    var done = function (msg) { r = null; btn.textContent = idle; btn.setAttribute('aria-pressed', 'false'); note.textContent = msg || ''; };
    btn.onclick = function () {
      if (r) { r.stop(); return; } got = ''; r = new SR(); r.lang = 'en-US'; r.interimResults = true; r.continuous = false; btn.textContent = 'Listening. Tap to stop'; btn.setAttribute('aria-pressed', 'true'); note.textContent = 'Say what you want and the most you\'ll pay.';
      r.onresult = function (e) { got = [].map.call(e.results, function (x) { return x[0].transcript; }).join(' ').trim(); note.textContent = got; };
      r.onerror = function (e) { if (e.error === 'no-speech' || e.error === 'aborted') return; var bad = /not-allowed|service/.test(e.error); done(bad ? 'Your browser blocked the microphone. Allow it for this site, or type instead.' : 'I couldn\'t hear that. Try again, or type it.'); got = ''; };
      r.onend = function () { if (!r) return; done(got ? '' : 'I didn\'t hear anything. Try again.'); if (got) heard(got); };
      try { r.start(); } catch (e) { done('I couldn\'t start listening. Type it instead.'); }
    };
  }
  var V = { split: split, talk: talk }; if (typeof module === 'object' && module.exports) module.exports = V; else root.HT7VOICE = V;
})(typeof window === 'object' ? window : this);
