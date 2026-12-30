/* HT7 Pay's own ears. Turns speech into words right on the phone, so the sound never leaves it.
   Model: Moonshine tiny, English (MIT). Runs with ONNX Runtime. Licenses are in LICENSE.txt. */
import * as ort from './ort.js';
const KEEP = 'ht7-ears-1', SIZE = { 'encoder.onnx': 7937661, 'decoder.onnx': 20243286, 'ort.wasm': 14848852, 'words.json': 400000 }, ALL = Object.values(SIZE).reduce((a, b) => a + b, 0), had = {};
let enc, dec, words, ready;
/* Downloads once, then keeps it on the phone. */
async function get(name) {
  const url = new URL(name, import.meta.url).href; let box = null; try { box = await caches.open(KEEP); const hit = await box.match(url); if (hit) { had[name] = SIZE[name]; return new Uint8Array(await hit.arrayBuffer()); } } catch { box = null; }
  const r = await fetch(url); if (!r.ok || !r.body) throw new Error(name + ' ' + r.status); const parts = [], rd = r.body.getReader(); let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; had[name] = Math.min(n, SIZE[name]); postMessage({ pct: Math.min(99, Math.floor(Object.values(had).reduce((a, b) => a + b, 0) / ALL * 100)) }); }
  const out = new Uint8Array(n); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } if (box) try { await box.put(url, new Response(out)); } catch { /* no room: it downloads again next time */ } return out;
}
async function load() {
  const [e, d, w, l] = await Promise.all(['encoder.onnx', 'decoder.onnx', 'ort.wasm', 'words.json'].map(get)); words = JSON.parse(new TextDecoder().decode(l));
  ort.env.wasm.numThreads = 1; ort.env.wasm.wasmBinary = w.buffer; const o = { executionProviders: ['wasm'] }; enc = await ort.InferenceSession.create(e, o); dec = await ort.InferenceSession.create(d, o);
}
/* Where the talking starts and ends. The model goes blank on short answers with a lot of quiet around them, so the quiet is cut. */
function trim(a, before, after, peak) {
  const f = 320, E = []; for (let i = 0; i + f <= a.length; i += f) { let s = 0; for (let j = 0; j < f; j++) s += a[i + j] ** 2; E.push(Math.sqrt(s / f)); } if (!E.length) return a;
  const top = E.reduce((m, x) => Math.max(m, x), 0), low = [...E].sort((x, y) => x - y)[E.length >> 3], line = Math.min(top * .5, Math.max(low * 2.5, top * .06)); let s = 0, e = E.length - 1; while (s < e && E[s] <= line) s++; while (e > s && E[e] <= line) e--;
  const x = a.slice(Math.max(0, s * f - before), Math.min(a.length, (e + 1) * f + after)); let m = 1e-6; for (const v of x) m = Math.max(m, Math.abs(v)); return x.map((v) => v * peak / m);
}
const text = (ids) => { const bytes = []; for (const i of ids) { const w = words[i]; if (!w || i < 3) continue; const h = /^<0x([0-9A-F]{2})>$/.exec(w); if (h) bytes.push(parseInt(h[1], 16)); else bytes.push(...new TextEncoder().encode(w.replace(/\u2581/g, ' '))); } return new TextDecoder().decode(new Uint8Array(bytes)).replace(/\s+/g, ' ').trim(); };
async function read(a) {
  const e = (await enc.run({ input_values: new ort.Tensor('float32', a, [1, a.length]) })).last_hidden_state, past = {}, out = []; for (let i = 0; i < 6; i++) for (const x of ['decoder', 'encoder']) for (const y of ['key', 'value']) past[`past_key_values.${i}.${x}.${y}`] = new ort.Tensor('float32', new Float32Array(0), [0, 8, 1, 36]);
  let id = 1; const max = Math.max(8, Math.trunc(a.length / 16000 * 6.5)); for (let i = 0; i < max; i++) {
    const r = await dec.run({ input_ids: new ort.Tensor('int64', BigInt64Array.of(BigInt(id)), [1, 1]), encoder_hidden_states: e, use_cache_branch: new ort.Tensor('bool', [i > 0]), ...past }), l = r.logits.data; let b = 0; for (let j = 1; j < l.length; j++) if (l[j] > l[b]) b = j; if (b === 2) break; out.push(b); id = b;
    for (const k in past) if (!i || k.includes('.decoder.')) past[k] = r[k.replace('past_key_values', 'present')];
  } return text(out);
}
async function hear(a) {
  let t = await read(trim(a, 3200, 4800, .3)); if (!/[a-z0-9]/i.test(t)) t = await read(trim(a, 1600, 1600, .8)); if (!/[a-z0-9]/i.test(t)) return '';
  return t.replace(/^([a-z]+)(?:[\s,.!]+\1\b)+[.!?]?$/i, '$1').replace(/[,\s]+$/, '');
}
let line = Promise.resolve();
onmessage = (m) => { const d = m.data; if (d.load) { ready = ready || load(); ready.then(() => postMessage({ ready: true }), (e) => { ready = null; postMessage({ failed: String(e && e.message || e).slice(0, 200) }); }); return; }
  line = line.then(async () => { try { await ready; postMessage({ id: d.id, text: await hear(d.sound) }); } catch (e) { postMessage({ id: d.id, error: String(e && e.message || e).slice(0, 200) }); } }); };
