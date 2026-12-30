/* Looks for real products at real stores. The facts come straight from the store's own listing, so an agent can't change a price.
   Shopify needs no key. Best Buy turns on when BESTBUY_KEY is in the host's private settings.
   Results are only for the purchase in hand: kept 30 minutes, never reused for another search, and photos load from the store's own address.
   Tax isn't known until checkout, so it's estimated on the high side. If a store doesn't list shipping, there is no total yet, and we say so. */
const SHOP = require('./shop.js');
const SHOPIFY = 'https://catalog.shopify.com/api/ucp/mcp', PROFILE = process.env.UCP_PROFILE || 'https://shopify.dev/ucp/agent-profiles/examples/2026-08-25/valid-with-capabilities.json', WAIT = 9000, TAX = 0.11;
const PICS = ['https://cdn.shopify.com', 'https://pisces.bbystatic.com', 'https://img.bbystatic.com', 'https://images.bestbuy.com'];
const whole = (v) => (Number.isInteger(v) && v >= 0 && v <= 1e8 ? v : null), text = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const pic = (u) => { try { const x = new URL(u); if (!PICS.includes(x.origin)) return ''; if (x.hostname === 'cdn.shopify.com') x.searchParams.set('width', '700'); return x.href.length <= 600 ? x.href : ''; } catch { return ''; } };
/* The store's title often leaves out the size or color this price is for. Adds it from the store's own options, up front enough that a long title can't cut it off. */
function named(title, v) {
  const t = text(title, 300).replace(/[\s\-|,]+$/, ''), flat = (w) => ` ${w.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `, size = (w) => (/^[\d.\s-]+(?:["\u201d\u2033]|''|in|inch|inches)\.?$/i.test(w) ? inches(w) : 0);
  /* Already in the title, or the same size written another way, like 40-Inch and 40 in. */
  const has = (w) => (size(w) ? size(w) === inches(t) : flat(t).includes(flat(w))), said = (Array.isArray(v.options) ? v.options : []).map((o) => text(o && (o.label || o.value), 300)).filter(Boolean);
  const add = (said.length ? said : [text(v.title, 300)]).filter((w) => w && !/^default( title)?$/i.test(w) && !has(w)).map((w) => w.slice(0, 30).trim()).join(', ').slice(0, 50);
  return add ? `${t.slice(0, 86 - add.length).trim()} (${add})` : t;
}
/* The one size in inches some words give, or 0 if there's none, a range, or more than one. "2 in 1" isn't a size. */
const NUM = '(\\d+(?:\\.\\d+)?)', INCH = '[\\s-]*(?:["\u201d\u2033]|\'\'|inch(?:es)?\\b|in\\b(?![\\s-]*\\d))', RANGE = new RegExp(`\\d(?:${INCH})?\\s*(?:-|\u2013|to|x|\u00d7)\\s*${NUM}${INCH}`, 'i');
function inches(s) { const t = String(s || '').slice(0, 300); if (RANGE.test(t)) return 0; const all = [...new Set([...t.matchAll(new RegExp(NUM + INCH, 'gi'))].map((m) => Number(m[1])))]; return all.length === 1 ? all[0] : 0; }
/* When the title says one size and the price is for another. An inch or less apart is just rounding, like 39.5 and 40. A cord's length or a stand's height isn't the size. */
function clash(title, v) {
  const o = Array.isArray(v.options) ? v.options.filter((x) => x && !/length|height|width|depth|cord|cable|stand/i.test(x.name || '')).map((x) => x.label || x.value).join(', ') : '', a = inches(title), b = inches(o || (Array.isArray(v.options) && v.options.length ? '' : v.title));
  return a && b && Math.abs(a - b) > 1 ? [a, b] : null;
}
/* One find in the shape the rest of HT7 Pay uses. All amounts are in cents. */
function make({ store, item, ship, link, product, cond, img, by, days, arrives, src, odd }) {
  const tax = Math.ceil((item + (ship || 0)) * TAX);
  return { store: text(store, 60), total: item + (ship || 0) + tax, pay_method: 'card', price_is_real: true, tax: 'included', shipping: ship == null ? 'not_sure' : ship ? 'included' : 'free', tax_c: tax, ship_c: ship, est: true, src, link, img: pic(img),
    info: { ...SHOP.facts({ product, condition: cond, sold_by: by, arrives }), ...(odd ? { odd } : {}) }, ...(days != null ? { days } : {}) };
}
const post = async (url, o) => { const r = await fetch(url, { ...o, signal: AbortSignal.timeout(WAIT) }); if (!r.ok) throw new Error('status ' + r.status); return r.json(); };
/* Sizes. "Youth Medium", "M" and "medium" are one size. So are "2Y" and "2". "2T" is a toddler size, so it stays apart. */
const sizes = (s) => { const t = String(s || '').toLowerCase().replace(/x-?\s?large/g, 'xl').replace(/x-?\s?small/g, 'xs').replace(/\blarge\b/g, 'l').replace(/\bmedium\b/g, 'm').replace(/\bsmall\b/g, 's'), out = new Set((t.match(/\d+(?:\.\d+)?t?|\bx{0,3}[sl]\b|\bm\b/g) || [])), r = /(\d+)\s*-\s*(\d+)/.exec(t); if (r && r[2] - r[1] > 0 && r[2] - r[1] < 5) for (let i = +r[1]; i <= +r[2]; i++) out.add(String(i)); return out; };
const fitsSize = (want, label) => { const w = [...sizes(want)], l = sizes(label); return w.length > 0 && w.some((x) => l.has(x)); };
const WORD = { xs: 'X-Small', s: 'Small', m: 'Medium', l: 'Large', xl: 'X-Large' };
const forms = (s) => [...new Set([s, ...[...sizes(s)].flatMap((x) => (/^[\d.]+$/.test(x) ? [x, x + 'Y', 'US ' + x] : WORD[x] ? [x.toUpperCase(), WORD[x], 'Youth ' + WORD[x]] : [x.toUpperCase()]))])].slice(0, 10);
async function shopify(ask) { const a = await search(ask); if (!ask.size || a.some((o) => o.info.sized)) return ask.size ? a.filter((o) => o.info.sized) : a; const b = await search({ ...ask, loose: true }), ok = b.filter((o) => o.info.sized); return ok.length ? ok : b; }
async function search({ q, max, zip, min, fresh, size, loose }) {
  const place = { country: 'US', ...(zip ? { postal_code: zip } : {}) };
  const j = await post(SHOPIFY, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'search_catalog', arguments: { meta: { 'ucp-agent': { profile: PROFILE } }, catalog: { query: q, filters: { available: true, price: { ...(min ? { min } : {}), max }, ships_to: place, ...(size && !loose ? { attributes: [{ name: 'Size', values: forms(size) }] } : {}) }, context: { address_country: 'US', currency: 'USD', ...(zip ? { postal_code: zip } : {}) }, pagination: { limit: 20 } } } } }) });
  if (j.error || (j.result || {}).isError) throw new Error('shopify said no');
  let d = (j.result || {}).structuredContent; if (!d) try { d = JSON.parse(j.result.content[0].text); } catch { throw new Error('shopify shape'); }
  return fromShopify(d, max, min, fresh, size);
}
/* Always new, unless the person asked for used. A listing that doesn't say is kept, and the home page says so. */
const WANTS = /\b(used|pre-?\s?owned|second-?\s?hand|refurb(?:ished)?|renewed|open[- ]box|vintage|antique|thrift(?:ed)?)\b(?!\s+(?:for|to|by|in|as|with|on)\b)/i, NOT = /\b(?:not|no|never|nothing|without|isn't|don't want)\s+(?:\w+\s+){0,2}?(?:used|pre-?\s?owned|second-?\s?hand|refurb\w*|renewed|open[- ]box|vintage|antique|thrift\w*)\b/i;
const wantsUsed = (s) => WANTS.test(s || '') && !NOT.test(s);
const OLD = /\b(used|pre-?\s?owned|second-?\s?hand|refurbished|renewed|open[- ]box)\b/i, /* Stores grade used golf balls Mint or AAA and still list them as new. Mint alone can be a color. */
  GRADED = (o) => /golf|dozen/i.test(o.info.product + ' ' + o.store) && /\b(near )?mint\b|\ba{3,5}\b/i.test(o.info.product), notNew = (o) => (!!o.info.cond && o.info.cond !== 'new') || OLD.test(o.info.product) || GRADED(o);
function fromShopify(d, max, min, fresh, size) {
  const out = []; for (const p of (d && d.products) || []) {
    const pics = (p.media || []).filter((m) => m && (!m.type || m.type === 'image')).map((m) => m.url), best = {};
    for (const v of p.variants || []) {
      const s = v.seller || {}, item = v.price && v.price.currency === 'USD' ? whole(v.price.amount) : null; if (!item || item > max || item < (min || 0) || !s.name || !v.url || (v.availability && v.availability.available === false)) continue;
      const ways = ((v.fulfillment || {}).methods || []).filter((m) => !m.type || m.type === 'shipping').flatMap((m) => m.options || []).map((o) => ({ c: o.total && o.total.currency === 'USD' ? whole(o.total.amount) : whole(o.total), t: Date.parse(o.latest_fulfillment_time || '') })).filter((o) => o.c != null).sort((a, b) => a.c - b.c), w = ways[0], away = w && w.t ? Math.ceil((w.t - Date.now()) / 864e5) : -1, cond = [].concat(v.condition || [])[0];
      const o = make({ store: s.name, item, ship: w ? w.c : null, link: v.url, product: named(p.title, v), odd: clash(p.title, v), cond: cond === 'new' ? 'new' : cond === 'secondhand' ? 'used' : '', img: pics[0], by: s.name, src: 'Shopify', ...(away >= 0 && away <= 90 ? { days: away, arrives: 'By ' + new Date(w.t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'America/Los_Angeles' }) } : {}) });
      if (GRADED(o)) o.info.cond = 'used'; if (fresh && notNew(o)) continue;
      if (size) { const own = (Array.isArray(v.options) ? v.options : []).filter((x) => x && /size/i.test(x.name || '')).map((x) => x.label || x.value); if (own.length) { if (!own.some((l) => fitsSize(size, l))) continue; o.info.sized = true; } } const k = s.domain || s.name, was = best[k], known = (x) => x.ship_c != null; if (!was || (known(o) && !known(was)) || (known(o) === known(was) && o.total < was.total)) best[k] = o;
    }
    out.push(...Object.values(best).sort((a, b) => a.total - b.total).slice(0, 3));
  } return out;
}
async function bestbuy({ q, max, min, fresh }) {
  const words = (q.match(/[a-z0-9]+/gi) || []).slice(0, 8).map((w) => 'search=' + w).join('&'); if (!words) return [];
  const j = await post(`https://api.bestbuy.com/v1/products(${words}&onlineAvailability=true&salePrice<=${(max / 100).toFixed(2)}${min ? `&salePrice>=${(min / 100).toFixed(2)}` : ''})?format=json&pageSize=10&show=name,salePrice,shippingCost,url,image,condition&apiKey=${encodeURIComponent(process.env.BESTBUY_KEY)}`);
  return fromBestBuy(j, max).filter((o) => !(fresh && notNew(o)));
}
const dollars = (v) => { const n = v === '' || v == null ? NaN : Math.round(Number(v) * 100); return whole(n); };
const fromBestBuy = (j, max) => ((j && j.products) || []).map((p) => { const item = dollars(p.salePrice); return item && item <= max && p.url ? make({ store: 'Best Buy', item, ship: dollars(p.shippingCost), link: p.url, product: p.name, cond: /new/i.test(p.condition) ? 'new' : /refurb/i.test(p.condition) ? 'refurbished' : p.condition ? 'used' : '', img: p.image, src: 'Best Buy' }) : null; }).filter(Boolean);
/* Asks every store at once. One that's down doesn't stop the others. Takes turns between them, so no source fills the list. */
async function find(ask) {
  ask = { ...ask, fresh: !(ask.used || wantsUsed(ask.q)) };
  const from = { Shopify: shopify, ...(process.env.BESTBUY_KEY ? { 'Best Buy': bestbuy } : {}) }, names = Object.keys(from), got = await Promise.allSettled(names.map((n) => from[n](ask)));
  got.forEach((g, i) => { if (g.status === 'rejected') console.error('find', names[i], g.reason && g.reason.message); });
  const lists = got.map((g) => (g.status === 'fulfilled' ? g.value : [])).map((l) => { const old = ask.fresh ? [] : l.filter(notNew); return old.length > 1 ? old : l; }), out = []; for (let i = 0; out.length < 16 && lists.some((l) => i < l.length); i++) for (const l of lists) if (i < l.length && out.length < 16) out.push(l[i]);
  return { found: out, down: names.filter((_, i) => got[i].status === 'rejected'), asked: names };
}
/* With no agent to judge, this drops things that only go with the item (a TV mount, a phone cable) and keeps the ones whose name matches. Words only, so the screen still tells people to check. */
const EXTRA = /\b(mount|bracket|case|cover|sleeve|skin|cable|cord|charger|adapter|strap|stand|holder|sticker|decal|replacement|remote|protector|filter|refill|parts?|kit|bag|manual|warranty|laces|insoles?)s?\b/i;
function fits(item, found) {
  const words = (item.toLowerCase().match(/[a-z0-9]+/g) || []).filter((w) => !/^(a|an|the|of|for|with|and|to|my|new|good|cheap|best|nice|some|pair|box|boxes|pack|packs|\d+)$/.test(w)).map((w) => (w.length > 3 ? w.replace(/([sxz]|ch|sh)es$/, '$1').replace(/([^s])s$/, '$1') : w)), names = (o) => ((o.info || {}).product || '').toLowerCase();
  const own = found.filter((o) => { const m = EXTRA.exec(names(o)); return !m || EXTRA.test(item); }), hit = (o) => words.filter((w) => names(o).includes(w)).length, most = Math.max(0, ...own.map(hit)); return most ? own.filter((o) => hit(o) === most).slice(0, 8) : own.slice(0, 6);
}
module.exports = { fits, wantsUsed, fitsSize, find, fromShopify, fromBestBuy, PICS };
