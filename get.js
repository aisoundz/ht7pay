/* Puts HT7 Pay on a phone's Home Screen. Works out which phone this is and shows only its steps. Same flow as the AnisBuilds Teleprompter. */
(function () {
  var $ = function (i) { return document.getElementById(i); }, U = navigator.userAgent, offer = null;
  var app = /Instagram|FBAN|FBAV|FB_IAB|TikTok|musical_ly|Bytedance|Snapchat|LinkedInApp/i.test(U), ios = /iPhone|iPad|iPod/.test(U) || (/Macintosh/.test(U) && navigator.maxTouchPoints > 1), android = /Android/i.test(U);
  if (navigator.standalone || matchMedia('(display-mode: standalone)').matches) { location.replace('./'); return; }
  addEventListener('beforeinstallprompt', function (e) { if (!android) return; e.preventDefault(); offer = e; });
  var SHOW = { app: 'howApp', ios: 'howIos', android: 'howAnd', pc: 'howPc', done: 'howOk' }, SAY = { app: 'First, open it in your browser.', ios: 'Three taps and it\u2019s yours.', android: 'Three taps and it\u2019s yours.', pc: 'Get it on your phone.', done: 'You\u2019re set.' };
  function show(k) { $('pitch').hidden = true; $('how').hidden = false; $('go').hidden = true; $('try').textContent = 'Open HT7 Pay'; for (var i in SHOW) $(SHOW[i]).hidden = i !== k; $('howT').textContent = SAY[k]; scrollTo(0, 0); $('howT').focus({ preventScroll: true }); }
  $('go').onclick = function () {
    if (app) return show('app'); if (!offer) return show(ios ? 'ios' : android ? 'android' : 'pc');
    var o = offer; offer = null; o.prompt(); o.userChoice.then(function (c) { show(c && c.outcome === 'accepted' ? 'done' : 'android'); }, function () { show('android'); });
  };
  $('copy').onclick = function () { var b = this, u = 'https://ht7pay.com/get', no = function () { b.textContent = 'ht7pay.com/get'; }; if (!navigator.clipboard) return no(); navigator.clipboard.writeText(u).then(function () { b.textContent = 'Copied'; }, no); };
})();
