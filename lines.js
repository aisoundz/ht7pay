/* Everything the agent can say out loud. Each line is a recording in /voice, made ahead with Kokoro (Apache 2.0), so talking costs nothing and starts right away.
   Change a line here, then run tools/voice.py to record it again. */
(function (root) {
  var L = {
    hi: 'Hey. What are we shopping for?', most: 'Nice. What\'s the most you want to pay?', mostall: 'Love it. What\'s the most you want to spend on everything?', num: 'Sorry, how much? Just say a dollar amount.',
    look: 'Got it. Give me a second to check the stores.', still: 'Still looking. Almost there.', again: 'Okay. Let me look again.', cheap: 'Okay, let me find something cheaper.',
    one: 'I found one that fits.', two: 'I found two good ones. The first one is my pick.', three: 'I found three good ones. The first one is my pick.', plan: 'Here\'s what I\'d get, and it all fits your limit.',
    want: 'Do you want it, or should I change something?', wantall: 'Want all of it, or should I change something?', else: 'Anything else?',
    first: 'Okay, back to the first one.', second: 'Okay, here\'s the second one.', third: 'Okay, here\'s the third one.', swap: 'Okay, I swapped it.', out: 'Done. I took it out.', back: 'Okay, I put it back.', only: 'That\'s the only good one I found.',
    tap: 'Great. Tap the red button and I\'ll check out.', over: 'That goes over your limit, so I can\'t. Want me to change something?', none: 'Nothing good fit that price. Want to go higher?', nocheap: 'I couldn\'t find a cheaper one. How much do you want to spend?',
    why: 'I rank by the full price, with shipping and tax. Then I look at returns, delivery, and who\'s selling it.', practice: 'This is practice, so nothing really gets bought.', answer: 'Here\'s what I can tell you.', tell: 'Tell me a little more.',
    paid: 'You said yes, so it\'s done. Here\'s your receipt.', next: 'What else do you need?', cant: 'I can\'t help with that one. What else do you need?', bills: 'That sounds like bills. I have a page just for that.', down: 'The stores aren\'t answering right now. Let\'s try again in a minute.', lost: 'I lost the connection. Let\'s try that again.', huh: 'Sorry, I didn\'t catch that. Say it one more time?', bye: 'Okay. I\'m here if you need me.'
  };
  var A = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' '), B = '  twenty thirty forty fifty sixty seventy eighty ninety'.split(' '), words = function (n) { return n < 20 ? A[n] : n < 100 ? B[Math.floor(n / 10)] + (n % 10 ? '-' + A[n % 10] : '') : n < 1000 ? A[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' ' + words(n % 100) : '') : 'a thousand'; };
  /* Money is said to the nearest dollar, then in bigger steps. The screen always shows the exact amount. */
  var step = function (n) { return n < 100 ? 1 : n < 200 ? 5 : n < 500 ? 10 : 50; }, about = function (cents) { var n = Math.max(1, cents / 100), s = step(n); n = Math.round(n / s) * s; return n > 1000 ? '' : 'd' + n; };
  for (var n = 2; n <= 1000; n += step(n)) L['d' + n] = 'It comes to about ' + words(n) + ' dollars, all in.'; L.d1 = 'It comes to about a dollar, all in.';
  var X = { lines: L, about: about }; if (typeof module === 'object' && module.exports) module.exports = X; else root.HT7LINES = X;
})(typeof window === 'object' ? window : this);
