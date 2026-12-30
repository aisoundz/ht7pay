/* Things a store can't ship: event tickets, flights, restaurants and rides. HT7 Pay can't book or pay for these.
   It works out what the person wants and hands them the right place with the search filled in. They book there, with real money, on their own.
   Links go only to the four places below, and only with words the person said. */
const text = (s, n) => String(s == null ? '' : s).replace(/\s*\u2014\s*/g, ', ').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n), day = (s) => (/^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(s || '') && !Number.isNaN(Date.parse(s)) ? s : ''), Q = encodeURIComponent;
const said = (d, t) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' });
const WHAT = ['tickets', 'flight', 'restaurant', 'ride'];
/* Checked Dec 30, 2026: the Ticketmaster, Google Flights and Google Maps links open filled in. Uber's only fills in through its phone app, so the page says so. */
/* What the agent understood, cleaned up. Returns null if the one fact each needs is missing. */
function clean(a) {
  if (!a || !WHAT.includes(a.what)) return null; const o = { what: a.what, name: text(a.name, 80), place: text(a.place, 80), state: /^[A-Z]{2}$/.test(a.state || '') ? a.state : '', from: text(a.from, 80), to: text(a.to, 120), date: day(a.date), end: day(a.end), count: Math.min(20, Math.max(1, Math.round(Number(a.count)) || 1)) };
  if (o.state) o.place = o.place.replace(new RegExp('[\\s,]+' + o.state + '$', 'i'), '');   // "Anaheim, CA" and CA is said once
  if (o.end && o.date && o.end < o.date) o.end = ''; return (o.what === 'tickets' ? o.name || o.place : o.what === 'restaurant' ? true : o.to) ? o : null;
}
function card(o) {
  const when = o.date ? said(o.date) + (o.end ? ' to ' + said(o.end) : '') : '', rows = (a) => a.filter((r) => r[1]).map(([k, v]) => [k, v]), near = [o.place, o.state].filter(Boolean).join(', '), n = (w) => `${o.count} ${w}${o.count > 1 ? 's' : ''}`;
  if (o.what === 'tickets') return { kind: 'away', what: o.what, title: 'Here\'s where to get tickets.', rows: rows([['Event', o.name], ['Where', near], ['When', when], ['Tickets', String(o.count)]]), site: 'Ticketmaster', url: 'https://www.ticketmaster.com/search?q=' + Q([o.name, o.name ? '' : near].filter(Boolean).join(' ')) };
  if (o.what === 'flight') return { kind: 'away', what: o.what, title: 'Here\'s your flight search.', rows: rows([['From', o.from], ['To', o.to], ['When', when], ['Travelers', String(o.count)]]), site: 'Google Flights', url: 'https://www.google.com/travel/flights?q=' + Q(`Flights${o.from ? ' from ' + o.from : ''} to ${o.to}${o.date ? ' on ' + o.date : ''}${o.end ? ' through ' + o.end : o.date ? ' one way' : ''}${o.count > 1 ? ` for ${o.count} adults` : ''}`) };
  if (o.what === 'restaurant') return { kind: 'away', what: o.what, title: 'Here are places to eat.', rows: rows([['Looking for', o.name || 'Restaurants'], ['Where', near || 'Near you'], ['When', when], ['Table for', o.count > 1 ? n('person').replace('persons', 'people') : '']]), site: 'Google Maps', url: 'https://www.google.com/maps/search/?api=1&query=' + Q(`${/restaurant|food|cafe|coffee|diner|bar|grill/i.test(o.name) ? o.name : (o.name + ' restaurants').trim()}${near ? ' in ' + near : ' near me'}`) };
  return { kind: 'away', what: 'ride', title: 'Let\'s get you a ride.', rows: rows([['Pick up', o.from || 'Where you are'], ['Drop off', o.to], ['When', when]]), site: 'Uber', url: `https://m.uber.com/ul/?action=setPickup&${o.from ? 'pickup[formatted_address]=' + Q(o.from) : 'pickup=my_location'}&dropoff[formatted_address]=${Q(o.to)}` };
}
/* Without the AI: the plain words still get people to the right place. */
function plain(t) {
  const s = text(t, 200), to = (/\bto (?:the )?(.+?)(?:[.,!?]|\bfrom\b|\bon\b|$)/i.exec(s) || [])[1] || '', from = (/\bfrom (?:the )?(.+?)(?:[.,!?]|\bto\b|\bon\b|$)/i.exec(s) || [])[1] || '', num = Number((/\b(\d{1,2})\b(?= )/.exec(s.replace(/\$\s?[\d,.]+/g, '')) || [])[1]) || 1;
  if (/\btickets?\b/i.test(s) && !/\b(flight|plane|airline|parking|traffic)\b/i.test(s)) { const name = s.replace(/\$\s?[\d,.]+/g, ' ').replace(/\b(i|we|want|need|get|find|buy|me|us|please|can you|some|a|an|the|to|for|two|three|four|\d+|tickets?|under|up to|max|dollars|game)\b/gi, ' ').replace(/[^\p{L}\p{N}' &-]/gu, ' ').replace(/\s+/g, ' ').trim(); return clean({ what: 'tickets', name, count: num }); }
  if (/\b(flights?|fly|plane ticket)\b/i.test(s)) return clean({ what: 'flight', to, from }); if (/\b(uber|lyft|taxi|cab|a ride)\b/i.test(s)) return clean({ what: 'ride', to, from });
  if (/\b(restaurants?|table for|dinner reservation|somewhere to eat|place to eat)\b/i.test(s)) return clean({ what: 'restaurant', name: '', place: (/\bin ([A-Z][\w .'-]+)/.exec(s) || [])[1] || '', count: num }); return null;
}
const ABOUT = /\b(tickets?|flights?|fly|uber|lyft|taxi|cab|a ride|restaurants?|table for|reservation|(?:somewhere|place) to eat)\b/i;
module.exports = { clean, card, plain, ABOUT, WHAT };
