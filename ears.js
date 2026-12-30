/* The microphone for HT7 Pay's own ears. Used where the browser's listening is broken or missing, like iPhones.
   The microphone opens once and stays open for the talk, because closing and opening it is what makes iPhones go deaf. It closes when the talk ends or the page is hidden.
   The sound goes to ears/worker.js on this device and nowhere else. */
(function () {
  var AC = window.AudioContext || window.webkitAudioContext, md = navigator.mediaDevices, W = null, stream = null, node = null, from = null, C = null, cb = null, n = 0, wait = {}, up = null, E;
  var kept = [], len = 0, pre = [], noise = .01, voiced = 0, still = 0, since = 0, open = false, FAR = 14;
  function load() {
    return up || (up = new Promise(function (y, no) {
      try { W = new Worker('ears/worker.js?v=1', { type: 'module' }); } catch (e) { return no(e); }
      W.onmessage = function (m) { var d = m.data; if (d.pct != null) { E.pct = d.pct; if (E.onpct) E.onpct(d.pct); } else if (d.ready) { E.ready = true; y(); } else if (d.failed) no(new Error(d.failed)); else if (wait[d.id]) { var f = wait[d.id]; delete wait[d.id]; f(d); } };
      W.onerror = function (e) { no(new Error(e.message || 'worker')); }; W.postMessage({ load: 1 });
    }).catch(function (e) { up = null; if (W) W.terminate(); W = null; throw e; }));
  }
  /* Down to 16,000 samples a second, which is what the model reads. */
  function small(list, total, rate) { var a = new Float32Array(total), at = 0; list.forEach(function (x) { a.set(x, at); at += x.length; }); var r = rate / 16000, out = new Float32Array(Math.floor(total / r)); for (var i = 0; i < out.length; i++) { var s = Math.floor(i * r), e = Math.max(s + 1, Math.floor((i + 1) * r)), v = 0; for (var j = s; j < e; j++) v += a[j]; out[i] = v / (e - s); } return out; }
  function chunk(a) {
    var s = 0, i, sec = a.length / C.sampleRate; for (i = 0; i < a.length; i++) s += a[i] * a[i]; s = Math.sqrt(s / a.length); if (!open) return; var loud = s > Math.max(noise * 3, .006); noise = s < noise ? noise * .6 + s * .4 : Math.min(.05, noise * (loud ? 1.002 : 1.02));
    if (cb && cb.level) cb.level(Math.min(1, s * 12)); since += sec; if (!voiced && !loud) { pre.push(a); if (pre.length > 8) pre.shift(); if (cb && cb.quiet) cb.quiet(since); return; }
    if (!kept.length) { kept = pre; len = kept.reduce(function (t, x) { return t + x.length; }, 0); pre = []; } kept.push(a); len += a.length; if (loud) { voiced += sec; still = 0; } else still += sec;
    if (still > .5 && voiced < .12) { clear(); return; } /* a click or a bump */ if ((still > .95) || len / C.sampleRate > FAR) finish();
  }
  function clear() { kept = []; pre = []; len = 0; voiced = 0; still = 0; }
  function finish() {
    if (!open) return; var had = voiced >= .08, a = had ? small(kept, len, C.sampleRate) : null, me = cb; open = false; clear(); if (!had) { if (me && me.text) me.text(''); return; } if (me && me.think) me.think(); var id = ++n;
    load().then(function () { wait[id] = function (d) { if (cb === me && me) { if (d.error) me.broke(d.error); else me.text(d.text); } }; W.postMessage({ id: id, sound: a }, [a.buffer]); }, function (e) { if (cb === me && me) me.broke(e.message); });
  }
  E = {
    can: !!(AC && md && md.getUserMedia && window.Worker && window.WebAssembly), ready: false, pct: 0, load: load,
    /* Asks for the microphone, once. */
    mic: function (ctx) {
      if (stream && ctx === C && stream.getAudioTracks().some(function (t) { return t.readyState === 'live'; })) return Promise.resolve(); E.close(); C = ctx;
      return md.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true, channelCount: 1 } }).then(function (s) { stream = s; from = C.createMediaStreamSource(s); node = C.createScriptProcessor(2048, 1, 1); node.onaudioprocess = function (e) { chunk(new Float32Array(e.inputBuffer.getChannelData(0))); }; from.connect(node); node.connect(C.destination); });
    },
    start: function (o) { clear(); since = 0; cb = o; open = true; }, stop: function () { open = false; cb = null; clear(); }, finish: finish,
    close: function () { E.stop(); if (from) { try { from.disconnect(); node.disconnect(); } catch (e) {} } if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); stream = from = node = null; }
  };
  window.HT7EARS = E;
})();
