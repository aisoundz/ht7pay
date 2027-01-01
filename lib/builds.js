/* The AnisBuilds connector (https://connect.anisbuilds.com/mcp). One connection for everything on anisbuilds.com: the lessons, the teleprompter, and every HT7 Pay practice tool.
   Same sign-in and practice account as /mcp. To add a tool later, add it to TOOLS and call() here. People who already connected don't need to connect again.
   Lessons come straight from anisbuilds.com/posts.js, so there is one place to write them. A lesson with a later 'from' time is never shown early. */
const HOME = 'https://anisbuilds.com', UI = 'ui://anisbuilds/script-1.html', CITY_UI = 'ui://anisbuilds/city-1.html', MAX = 6000;
const CITY = require('./city.js'), CITY_CARD = require('./citycard.js');

/* Reads the lesson list as plain data. It never runs the file: only quotes, numbers, lists and { name: value } are understood. */
function data(src, name) {
  let i = src.indexOf(`window.${name} = `); if (i < 0) throw new Error('no ' + name); i += name.length + 10;
  const bad = () => { throw new Error('can\'t read ' + name + ' at ' + i); };
  const gap = () => { for (;;) { while (/\s/.test(src[i] || '')) i++; if (src.startsWith('/*', i)) { const e = src.indexOf('*/', i); if (e < 0) bad(); i = e + 2; } else if (src.startsWith('//', i)) { const e = src.indexOf('\n', i); i = e < 0 ? src.length : e; } else return; } };
  const text = () => { const q = src[i++]; let s = ''; while (src[i] !== q) { if (i >= src.length || src[i] === '\n') bad(); if (src[i] === '\\') { i++; const c = src[i++]; if (c === 'u') { s += String.fromCharCode(parseInt(src.slice(i, i + 4), 16)); i += 4; } else s += c === 'n' ? '\n' : c; } else s += src[i++]; } i++; return s; };
  const list = (end, each) => { i++; for (;;) { gap(); if (src[i] === end) { i++; return; } each(); gap(); if (src[i] === ',') i++; else if (src[i] !== end) bad(); } };
  const value = () => { gap(); const c = src[i];
    if (c === '"' || c === "'") return text();
    if (c === '[') { const a = []; list(']', () => a.push(value())); return a; }
    if (c === '{') { const o = Object.create(null); list('}', () => { let k; if (src[i] === '"' || src[i] === "'") k = text(); else { const m = /^[\w$]+/.exec(src.slice(i, i + 40)); if (!m) bad(); k = m[0]; i += k.length; } gap(); if (src[i++] !== ':') bad(); o[k] = value(); }); return o; }
    const m = /^(-?\d+(\.\d+)?|true|false|null)/.exec(src.slice(i, i + 30)); if (!m) bad(); i += m[0].length; return JSON.parse(m[0]); };
  return value();
}
let kept = null, at = 0;
async function lessons() {
  if (!kept || Date.now() - at > 6e5) try {
    const r = await fetch(HOME + '/posts.js', { signal: AbortSignal.timeout(5000) }); if (!r.ok) throw new Error('site ' + r.status);
    kept = data(await r.text(), 'POSTS').filter((p) => p && p.id && p.title && Array.isArray(p.body)); at = Date.now();
  } catch (e) { console.error('lessons', e.message); if (!kept) throw e; }
  return kept.filter((p) => !p.from || new Date(p.from) <= new Date());
}
const SMALL = new Set('a an and are as at can do does explain for from give how i in is it lesson lessons me my of on or tell teach the to what when why with work works you your about anisbuilds'.split(' '));
const words = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w.length > 1 && !SMALL.has(w)).map((w) => (w.length > 3 ? w.replace(/(ies|es|s)$/, '') : w));
function match(all, q) {
  const want = [...new Set(words(q))]; if (!want.length) return [];
  return all.map((p) => { const t = words(p.title + ' ' + p.id.replace(/-/g, ' ')), b = words(p.topic + ' ' + p.body.join(' ')); return [want.reduce((n, w) => n + (t.includes(w) ? 4 : b.includes(w) ? 1 : 0), 0) / want.length, p]; }).filter((x) => x[0] >= .5).sort((x, y) => y[0] - x[0]).map((x) => x[1]);
}
const topic = (t) => (t === 'AI' ? 'AI & Agents' : t), page = (p) => `${HOME}/#${p.id}`;
const full = (p) => `${p.title} (${topic(p.topic)})\n\n${p.body.join('\n\n')}\n\nThe takeaway: ${p.lesson}\nSource: ${(p.src || []).map((s) => `${s[0]} ${s[1]}`).join(', ')}\nOn the site: ${page(p)}`;

const str = (d) => ({ type: 'string', description: d }), read = { readOnlyHint: true, destructiveHint: false, idempotentHint: true };
const TOOLS = [
  { name: 'find_lesson', title: 'Find a lesson', annotations: { ...read, openWorldHint: true }, description: 'Finds a one-minute AnisBuilds lesson on microchips, AI and agents, or payments, written in plain words by Anis Taylor. Use it when the person asks for AnisBuilds, or wants to learn how everyday tech works and AnisBuilds is connected. Returns the best match in full, with its sources, and the titles of others that fit. Leave about empty to list every lesson.',
    inputSchema: { type: 'object', properties: { about: str('What they want to learn, in a few words, like "why phones get hot"') }, additionalProperties: false } },
  { name: 'send_to_teleprompter', title: 'Send to the teleprompter', annotations: { ...read, openWorldHint: false }, description: `Puts a script in the free AnisBuilds Teleprompter. Shows the person a card with a button that opens the teleprompter with their script already in it, ready to read and film on their phone. Write the script with them first, and call this when they like it. Send only the words they will say out loud: no titles, no "Host:", no markdown. (PAUSE) and (SMILE) in capital letters are allowed as cues. Up to ${MAX} characters.`,
    inputSchema: { type: 'object', properties: { script: str('The full script, exactly as they will read it') }, required: ['script'], additionalProperties: false },
    _meta: { ui: { resourceUri: UI }, 'openai/outputTemplate': UI } },
  { name: 'my_city', title: 'Show my city', annotations: { ...read, openWorldHint: false }, description: 'Shows the person their AnisBuilds city as a picture. Every AnisBuilds app is a building, and each person lights one window in it by really using that app, so the city grows as more people build with it. Use it when they ask for their city, their lights, or what to do next with AnisBuilds. It says which lights are theirs, how many windows are lit in each building, and what lights the next one.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false }, _meta: { ui: { resourceUri: CITY_UI }, 'openai/outputTemplate': CITY_UI } }
];
/* What lights the next building, in the order that's easiest to do. */
const NEXT = [['tele', { button: 'Light the Teleprompter', say: 'Help me write a 30 second script, then send it to the AnisBuilds teleprompter.' }], ['pay', { button: 'Light HT7 Pay', say: 'Use HT7 Pay to practice buying something. Ask me what I want and my limit.' }]];
const PLACE = { connect: 'the AnisBuilds building', pay: 'the HT7 Pay building', tele: 'the Teleprompter building' }, lights = (n) => `${n} ${n === 1 ? 'window is' : 'windows are'} lit`;
const cityUrl = (m) => `${HOME}/city/${m.length ? '#on-' + m.join('+') : ''}`;
/* Turns on a light and says so once, the first time. The city is extra: if its records don't answer, the tool still works. */
async function lit(who, parts) {
  try { const fresh = []; for (const p of parts) if (await CITY.light(who, p)) fresh.push(p); if (!fresh.length) return '';
    return `\n\nThis just turned on their window in ${fresh.map((p) => PLACE[p]).join(' and ')} in the AnisBuilds city. Tell them in one short sentence, and that they can say "show me my city" to see it.`; } catch (e) { console.error('city', e.message); return ''; }
}
const say = (text, s, bad) => ({ content: [{ type: 'text', text }], ...(s ? { structuredContent: s } : {}), ...(bad ? { isError: true } : {}) });
async function call(name, a, ui, who) {
  if (name === 'my_city') {
    let mine, total; try { if (!CITY.on()) throw new Error('no store'); await CITY.light(who, 'connect'); [mine, total] = await Promise.all([CITY.mine(who), CITY.totals()]); } catch (e) { console.error('city', e.message); return say(`The city isn't answering right now. They can still walk around it at ${HOME}/city/.`, null, true); }
    const next = (NEXT.find(([p]) => !mine.includes(p)) || [])[1] || null, all = !next, title = all ? 'Your whole city is on.' : mine.length === 1 ? 'Your first light is on.' : `${mine.length} of ${CITY.PARTS.length} buildings lit.`, line = all ? 'Every building has a window that is yours. Come back when a new one goes up.' : 'Every app is a building. Use one and you light it up.', url = cityUrl(mine);
    return say(`${title} Theirs: ${mine.map((p) => PLACE[p]).join(', ')}. So far ${lights(total.connect)} in AnisBuilds, ${lights(total.pay)} in HT7 Pay and ${lights(total.tele)} in the Teleprompter, from everyone. Use these numbers exactly and never round them up. ${next ? `To light the next one, they can say: "${next.say}" ` : ''}${ui ? 'A card is showing with their city and a button that opens it.' : `Give them this link, copied exactly: ${url}`}`, { mine, total, title, line, url, ...(next ? { next } : {}) });
  }
  if (name === 'find_lesson') {
    let all; try { all = await lessons(); } catch { return say(`The lessons aren't loading right now. They're all at ${HOME}.`, null, true); }
    const list = (x) => x.map((p) => `- ${p.title} (${topic(p.topic)}): ${page(p)}`).join('\n'), q = String(a.about || '').slice(0, 200);
    if (!q.trim()) return say(`${all.length} AnisBuilds lessons, newest first:\n${list(all)}\nAsk which one they want, then call this again with its title.`);
    const m = match(all, q); if (!m.length) return say(`AnisBuilds has no lesson on that yet. Say so. You can still answer from what you know, but don't call it an AnisBuilds lesson. What's there now:\n${list(all)}`);
    return say(`${full(m[0])}${m.length > 1 ? `\n\nOthers that may fit:\n${list(m.slice(1, 4))}` : ''}\n\nTeach it in the same plain words, say it's from AnisBuilds, and give the link. Don't add facts to the lesson as if Anis said them.${await lit(who, ['connect'])}`);
  }
  if (name === 'send_to_teleprompter') {
    const script = String(a.script == null ? '' : a.script).replace(/\r/g, '').replace(/[\u0000-\u0009\u000b-\u001f]/g, ' ').trim(); if (!script) return say('I need the script first.', null, true);
    if (script.length > MAX) return say(`That's ${script.length} characters, and the most it can send is ${MAX}. Split it into parts, or have them copy it and paste it at ${HOME}/teleprompter/.`, null, true);
    const n = (script.match(/\S+/g) || []).length, secs = Math.max(1, Math.round(n / 140 * 60)), url = `${HOME}/teleprompter/#script=${encodeURIComponent(script).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase())}`;
    return say(`Ready: ${n} words, about ${secs < 60 ? secs + ' seconds' : Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0')} at a natural pace. ${ui ? 'A card is showing with a button that opens it. Tell them to tap it on the phone they film with.' : `Give them this link, copied exactly, and tell them to open it on the phone they film with:\n${url}`} AnisBuilds doesn't keep a copy of the script. Any script already in there is kept under Scripts.${await lit(who, ['connect', 'tele'])}`, { script, words: n, seconds: secs, url });
  }
  return null;
}
const CARD = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>AnisBuilds Teleprompter</title><style>
@font-face{font-family:Outfit;font-weight:100 900;font-display:swap;src:url(${HOME}/outfit.woff2) format("woff2")}
*{box-sizing:border-box}[hidden]{display:none!important}body{margin:0;background:#e4f3fc;color:#10223a;font:16px/1.5 Inter,system-ui,sans-serif;color-scheme:light}main{padding:20px 18px;display:grid;gap:12px;max-width:640px;margin:auto}
h1{font:600 26px/1.1 Outfit,system-ui,sans-serif;letter-spacing:-.01em;margin:0}p{margin:0}b{font:600 17px/1.2 Outfit,system-ui,sans-serif}#s{white-space:pre-wrap;overflow-wrap:anywhere;background:#10223a;color:#fff;border-radius:14px;padding:16px;font-size:19px;line-height:1.4;font-weight:600;max-height:220px;overflow:auto}
.go{display:flex;flex-wrap:wrap;gap:10px}button{flex:1 1 150px;min-height:52px;border-radius:26px;border:2px solid #10223a;font:600 17px/1.2 Outfit,system-ui,sans-serif;background:none;color:#10223a;cursor:pointer;padding:10px 18px}#open{background:#ff7a1a;border-color:#ff7a1a}:focus-visible{outline:3px solid #10223a;outline-offset:3px}
</style></head><body><main><b>AnisBuilds Teleprompter</b><h1 id="t">Getting your script ready</h1><div id="s" tabindex="0" role="region" aria-label="Your script" hidden></div><div class="go" id="g" hidden><button id="open">Open the teleprompter</button><button id="copy">Copy the script</button></div><p id="n" role="status"></p></main><script>
(function(){var $=function(i){return document.getElementById(i)},host=window.parent,n=0,wait={},d=null;
var post=function(m){m.jsonrpc='2.0';host.postMessage(m,'*')},ask=function(method,params){return new Promise(function(ok,no){var id=++n;wait[id]=[ok,no];post({id:id,method:method,params:params})})};
var size=function(){post({method:'ui/notifications/size-changed',params:{height:Math.ceil(document.querySelector('main').getBoundingClientRect().height)}})};
function draw(x){if(!x||!x.script)return;d=x;$('t').textContent=x.words+' words, about '+(x.seconds<60?x.seconds+' seconds':Math.floor(x.seconds/60)+':'+('0'+x.seconds%60).slice(-2));$('s').textContent=x.script;$('s').hidden=$('g').hidden=false;$('n').textContent='Open it on the phone you film with.';size()}
$('open').onclick=function(){if(!d)return;if(window.openai&&window.openai.openExternal)window.openai.openExternal({href:d.url});else ask('ui/open-link',{url:d.url}).then(function(r){if(r&&r.isError)throw 0}).catch(function(){$('n').textContent="Your app can't open links. Copy the script, then paste it at anisbuilds.com/teleprompter.";size()})};
$('copy').onclick=function(){var done=function(y){$('n').textContent=y?'Copied. Paste it at anisbuilds.com/teleprompter.':'Press and hold the script to copy it.';size()},old=function(){var t=document.createElement('textarea'),y=false;t.value=d.script;document.body.append(t);t.select();try{y=document.execCommand('copy')}catch(e){}t.remove();done(y)};if(navigator.clipboard)navigator.clipboard.writeText(d.script).then(function(){done(true)},old);else old()};
window.addEventListener('message',function(e){if(e.source!==host)return;var m=e.data||{};if(m.id&&wait[m.id]&&!m.method){var w=wait[m.id];delete wait[m.id];return m.error?w[1](m.error):w[0](m.result)}if(m.method==='ui/notifications/tool-result')draw((m.params||{}).structuredContent);else if(m.method==='ui/resource-teardown'&&m.id)post({id:m.id,result:{}})});
if(window.openai&&window.openai.toolOutput)draw(window.openai.toolOutput);window.addEventListener('openai:set_globals',function(){if(window.openai&&window.openai.toolOutput)draw(window.openai.toolOutput)});
ask('ui/initialize',{appInfo:{name:'AnisBuilds',version:'0.1.0'},appCapabilities:{},protocolVersion:'2026-01-26'}).then(function(){post({method:'ui/notifications/initialized'});size()}).catch(function(){});if(document.fonts)document.fonts.ready.then(size)})();
</script></body></html>`;
const INFO = { name: 'anisbuilds', title: 'AnisBuilds', version: '0.3.0', websiteUrl: HOME, icons: [{ src: 'https://connect.anisbuilds.com/anisbuilds-icon.png', mimeType: 'image/png', sizes: ['256x256'] }, { src: 'https://connect.anisbuilds.com/anisbuilds.svg', mimeType: 'image/svg+xml', sizes: ['any'] }] }, SAY = 'AnisBuilds by Anis Taylor: free tools and one-minute lessons on the tech behind everyday life. find_lesson teaches a topic. send_to_teleprompter puts a script in the free phone teleprompter. my_city shows the AnisBuilds city, where using an app lights a window in its building. The rest are HT7 Pay, for practicing agentic payments with no real money. ';
const about = { uri: UI, name: 'AnisBuilds Teleprompter card', mimeType: 'text/html;profile=mcp-app' };
const cityAbout = { uri: CITY_UI, name: 'AnisBuilds city card', mimeType: about.mimeType };
const resource = (uri) => (uri === CITY_UI ? { contents: [{ uri, mimeType: about.mimeType, text: CITY_CARD, _meta: { ui: { csp: { resourceDomains: [HOME] }, prefersBorder: false } } }] } : uri === UI ? { contents: [{ uri, mimeType: about.mimeType, text: CARD, _meta: { ui: { csp: { resourceDomains: [HOME] }, prefersBorder: false } } }] } : null);
module.exports = { TOOLS, call, resource, about: [about, cityAbout], INFO, SAY, data, match, CARD, names: TOOLS.map((t) => t.name) };
