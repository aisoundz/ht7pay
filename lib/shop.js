/* Looks at a store link the agent found, before the person sees it. The agent's word isn't trusted: a tricked agent can hand over a fake store.
   This check only reads the address (lib/photo.js opens the page later, just for its picture), so it can't promise a store is good, and the words here must never say "safe".
   Result: { ok, site, url, title, text }. url is there only when the address fits the store's name. */
const BRANDS = { 'Best Buy': 'bestbuy.com', Amazon: 'amazon.com', Walmart: 'walmart.com', Target: 'target.com', Costco: 'costco.com', "Sam's Club": 'samsclub.com', 'Home Depot': 'homedepot.com', "Lowe's": 'lowes.com', Apple: 'apple.com', eBay: 'ebay.com', Etsy: 'etsy.com', Newegg: 'newegg.com', 'B&H': 'bhphotovideo.com', 'B&H Photo': 'bhphotovideo.com', 'B&H Photo Video': 'bhphotovideo.com', 'Micro Center': 'microcenter.com', Staples: 'staples.com', 'Office Depot': 'officedepot.com', IKEA: 'ikea.com', Wayfair: 'wayfair.com', Nike: 'nike.com', Adidas: 'adidas.com', "Macy's": 'macys.com', "Kohl's": 'kohls.com', Nordstrom: 'nordstrom.com', GameStop: 'gamestop.com', Walgreens: 'walgreens.com', CVS: 'cvs.com', Samsung: 'samsung.com', Microsoft: 'microsoft.com', Dell: 'dell.com', HP: 'hp.com', Lenovo: 'lenovo.com', AutoZone: 'autozone.com', Ticketmaster: 'ticketmaster.com', Sephora: 'sephora.com', Chewy: 'chewy.com', PetSmart: 'petsmart.com', REI: 'rei.com', Bose: 'bose.com', Sony: 'sony.com', JBL: 'jbl.com', Dyson: 'dyson.com', LEGO: 'lego.com', Nintendo: 'nintendo.com', Logitech: 'logitech.com', Anker: 'anker.com', Crocs: 'crocs.com', "Levi's": 'levi.com', 'Under Armour': 'underarmour.com', 'New Balance': 'newbalance.com', Lululemon: 'lululemon.com', Patagonia: 'patagonia.com', 'North Face': 'thenorthface.com', Ulta: 'ulta.com' };
/* Anyone can open a page on these, under any name. */
const SHARED = ['myshopify.com', 'wixsite.com', 'square.site', 'weebly.com', 'wordpress.com', 'blogspot.com', 'webflow.io', 'github.io', 'vercel.app', 'netlify.app', 'pages.dev', 'web.app', 'firebaseapp.com', 'godaddysites.com', 'big.cartel.com', 'bigcartel.com'];
/* These hide where the link really goes. */
const SHORT = ['bit.ly', 't.co', 'tinyurl.com', 'goo.gl', 'lnkd.in', 'amzn.to', 'a.co', 'ow.ly', 'is.gd', 'rb.gy', 'cutt.ly', 'shorturl.at', 'buff.ly', 't.ly'];
const flat = (s) => String(s).toLowerCase().normalize('NFKD').replace(/&/g, 'and').replace(/[^a-z0-9]/g, '');
const FILL = /\b(the|inc|llc|co|corp|company|store|shop|online|official|us|usa|com)\b/g, name = (s) => flat(String(s).toLowerCase().replace(/['’]/g, '').replace(FILL, ' '));
const looks = (s) => s.replace(/0/g, 'o').replace(/1/g, 'l').replace(/3/g, 'e').replace(/4/g, 'a').replace(/5/g, 's').replace(/rn/g, 'm').replace(/vv/g, 'w');
const under = (host, list) => list.some((d) => host === d || host.endsWith('.' + d));
const KNOWN = Object.entries(BRANDS).map(([b, d]) => ({ brand: b, site: d, key: name(b) }));
/* The part of the address somebody had to buy: "bestbuy.com.deals.shop" is really deals.shop. */
const owned = (host) => { const p = host.split('.'); return p.slice(p.length > 2 && p[p.length - 1].length === 2 && /^(co|com|org|net|gov|ac|edu|gob|or|ne)$/.test(p[p.length - 2]) ? -3 : -2).join('.'); };

function tidy(link) {      // a plain https web address, or nothing
  if (typeof link !== 'string' || link.length > 2000 || /[\s<>"'\\\u0000-\u001f\u007f-\uffff]/.test(link.trim())) return '';
  let u; try { u = new URL(link.trim()); } catch { return ''; }
  if (u.protocol !== 'https:' || u.username || u.password || u.port || !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(u.hostname) || !/\.[a-z]{2,}$/.test(u.hostname) || u.hostname.includes('xn--')) return '';
  u.hash = ''; for (const k of [...u.searchParams.keys()]) if (/^(utm_|gclid|fbclid)/.test(k)) u.searchParams.delete(k);
  return u.href.length <= 400 ? u.href : '';
}
function check(store, link) {
  const none = { ok: false, title: 'We couldn\'t check this store.', text: 'There\'s no store address we can show you. Find the store yourself before you ever pay for real.' }, url = tidy(link); if (!url) return none;
  const host = new URL(url).hostname, site = host.replace(/^www\./, ''), base = owned(host), label = base.split('.')[0], want = name(String(store).replace(/^.*\b(?:on|via)\s+/i, '')) || name(store);
  if (under(host, SHORT)) return { ...none, text: 'The link is a short link, so it hides the real address. Find the store yourself before you ever pay for real.' };
  const bad = (text, soft) => ({ ok: false, site, bad: true, ...(soft ? { soft } : {}), title: 'Check this address.', text });
  const real = KNOWN.find((k) => k.key === want);
  if (real) return base === real.site ? good() : bad(`It says ${real.brand}, but the address is ${site}. ${real.brand}'s own site is ${real.site}.`);
  const parts = label.split('-').map(looks), whole = looks(flat(label)), copy = KNOWN.find((k) => base !== k.site && (whole === k.key || parts.includes(k.key) || (k.key.length >= 6 && whole.startsWith(k.key))));
  if (copy) return bad(`The address ${site} looks like ${copy.brand}, but ${copy.brand}'s own site is ${copy.site}.`);
  if (under(host, SHARED)) return bad(`${site} is on a service where anyone can open a page. We can't tell if it's really ${store}.`, true);
  if (want && name(label.replace(/-/g, ' ')) === want || want && flat(label) === flat(store) || want.length >= 4 && [want, 'shop' + want, 'the' + want, want + 'shop', want + 'store', want + 'usa', 'get' + want].includes(flat(label))) return good();
  return bad(`The store is called ${store}, but the address is ${site}. Those names don't match.`, true);
  function good() { return { ok: true, site, url, title: '', text: 'The address fits the store\'s name. We haven\'t checked the store itself.' }; }
}

/* A listing that came straight from a store service (lib/find.js), not from the agent. The service names the seller, so a shop whose name and address
   differ is fine. An address dressed up as a big brand still isn't. The link stays exactly as the service gave it. */
function listed(store, link, src) {
  let u; try { u = new URL(link); } catch { return check(store, ''); } if (u.protocol !== 'https:' || u.username || u.password || u.port || String(link).length > 900 || /[\s<>"'\\]/.test(link)) return check(store, '');
  const c = check(store, u.origin + u.pathname.slice(0, 200)); if (!c.ok && !c.soft) return c;
  return { ok: true, site: c.site, url: link, title: '', text: `${src} lists this store. We haven't checked the store itself.` };
}
const of = (o) => (!o.real ? null : o.src ? listed(o.store, o.link, o.src) : check(o.store, o.link));

/* What the store says about the thing itself. It comes from the agent, so it's never shown as checked, and a gap says "Not listed". */
const COND = { new: 'New', used: 'Used', refurbished: 'Refurbished', open_box: 'Open box' }, NO = 'Not listed';
const cut = (s, n) => { const t = String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n); return /^(n\/?a|none|unknown|not[ _](listed|sure|known|specified|available)|null|undefined)\.?$/i.test(t) ? '' : t; };
const facts = (a) => ({ product: cut(a.product, 90), cond: COND[a.condition] ? a.condition : '', by: cut(a.sold_by, 50), from: cut(a.ships_from, 40), abroad: a.from_outside_us === 'yes', arrives: cut(a.arrives, 40), returns: cut(a.returns, 60) });
function about(f, store, real) {
  if (!f || (!real && !f.by && !f.from && !f.arrives && !f.returns && !f.cond)) return null;
  const site = String(store).replace(/^.*\b(?:on|via)\s+/i, ''), by = f.by.replace(/,?\s+(?:on|via)\s+.*$/i, ''), notes = [];
  if (by && name(by) !== name(site)) notes.push({ title: `${site} isn't the seller.`, text: `${by} is. Check who handles returns and problems.` });
  if (f.odd) notes.unshift({ title: 'The size doesn\'t match.', text: `The title says ${f.odd[0]}", but this price is for the ${f.odd[1]}". Check the store's page before you say yes.` });
  if (f.abroad) notes.push({ title: 'This ships from outside the US.', text: 'It may take longer, cost more to return, or add import fees.' });
  if (f.cond && f.cond !== 'new') notes.push({ title: 'This isn\'t new.', text: `It's listed as ${COND[f.cond].toLowerCase()}.` });
  const v = (x) => x || NO;
  return { says: real ? 'The store says' : 'Made up for practice', rows: [['Sold by', v(f.by)], ['Ships from', v(f.from)]], more: [['Condition', COND[f.cond] || NO], ['Arrives', v(f.arrives)], ['Returns', v(f.returns)]], notes };
}
/* Big stores most people would know, by the address somebody had to buy. It only breaks close calls in lib/rank.js. It isn't a promise that a store is good,
   and a store that isn't here isn't bad: we just don't know it. */
const ALSO = 'toysrus.com dickssportinggoods.com academy.com footlocker.com finishline.com jdsports.com champssports.com hibbett.com shopwss.com fanatics.com nba.com wilson.com spalding.com puma.com reebok.com asics.com converse.com vans.com columbia.com llbean.com zappos.com dsw.com famousfootwear.com oldnavy.com gap.com bananarepublic.com jcrew.com hm.com uniqlo.com ae.com abercrombie.com jcpenney.com bloomingdales.com saksfifthavenue.com tjmaxx.com marshalls.com rossstores.com burlington.com bjs.com kroger.com wholefoodsmarket.com traderjoes.com instacart.com riteaid.com acehardware.com truevalue.com harborfreight.com menards.com crateandbarrel.com cb2.com westelm.com potterybarn.com williams-sonoma.com surlatable.com containerstore.com overstock.com bedbathandbeyond.com petco.com advanceautoparts.com oreillyauto.com napaonline.com barnesandnoble.com bookshop.org michaels.com joann.com hobbylobby.com partycity.com guitarcenter.com sweetwater.com musiciansfriend.com adorama.com crutchfield.com google.com garmin.com fitbit.com gopro.com canon.com nikon.com epson.com brother-usa.com asus.com acer.com razer.com corsair.com bathandbodyworks.com colourpop.com fentybeauty.com kyliecosmetics.com gymshark.com allbirds.com brooklinen.com ruggable.com casper.com yeti.com stanley1913.com hydroflask.com mattel.com hasbro.com buildabear.com disneystore.com 1800flowers.com ftd.com'.split(' ');
const BIG = new Set([...Object.values(BRANDS), ...ALSO]), big = (link) => { try { return BIG.has(owned(new URL(link).hostname)); } catch { return false; } };
module.exports = { big, check, listed, of, tidy, owned, facts, about };
