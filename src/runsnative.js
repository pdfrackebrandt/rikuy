// The model's text runs in Rust (rust/runs, built to tex/vendor/runs/rikuy-runs.wasm.b64, base64
// text; RUST-PLAN B3). Until the module is loaded, or where it fails, src/model.js runs the
// JavaScript (textRun and countWords's pattern), which is also what test/runs.test.mjs holds the
// Rust to.
//
// A source (ctx.src, a file's text) crosses into the module once and stays in a slot; a text node
// is then asked by its offsets, and its characters and their source ranges come back to be
// appended to the segment the builder is making. Short sources share one slot. A trap turns the
// module off for the session (its memory may be half written), and the JavaScript answers from
// then on. src/model.js never imports this file: the page hands these functions to
// setNativeRuns once the module is loaded and its hash checked (src/app.js loadRunsLater).
//
// RUST-PLAN B10a: a source the module does not hold, which is one it holds with one stretch
// changed (the file after a keystroke, a paste, an undo), goes as that splice: the units before
// and after it compared here, natively and 4096 at a time, and only what the edit put in crosses.
// Putting the whole of dev/bench/long's main file again was a fifth of a keystroke's model. And
// src/scripts.js textLang's count of a document's letters by script (nativeScripts), which a full
// build asks once: its pattern per character was a tenth of the build.

let x = null;
let buf = null, U16 = null, I32 = null;
// where the answers are (code units, 32-bit numbers); they move only when a source is put
let PT = 0, PM = 0;
// sources shorter than this share slot 0; longer ones are kept in slots 1 to 3
const SMALL = 512;
const SLOTS = 4;
let held = [];      // { id, src, used }, the longer sources
let small = null;   // the source slot 0 holds
let clock = 0;
// whether the module takes splices (src_splice) and counts scripts (scripts): B10a
let splices = false, scriptsOk = false;
// how the runs went, for the tests and the benchmark
export const runsStats = { puts: 0, splices: 0, runs: 0, words: 0, scripts: 0, traps: 0 };

export function runsOn() { return !!x; }

function off() { x = null; held = []; small = null; buf = U16 = I32 = null; runsStats.traps++; }

function views() {
  if (x.memory.buffer !== buf) { buf = x.memory.buffer; U16 = new Uint16Array(buf); I32 = new Int32Array(buf); }
}

function put(id, src) {
  const p = x.src_in(id, src.length);
  if (!p) return false;
  views();
  const u = U16, q = p >>> 1;
  for (let k = 0; k < src.length; k++) u[q + k] = src.charCodeAt(k);
  PT = x.out_t() >>> 1; PM = x.out_m() >>> 2;
  runsStats.puts++;
  return true;
}

// an edit larger than this share of a source sends the source again (as src/scannative.js)
const SHARE = 8;
// the edit that makes b from a: [p, p + del) of a became [p, p + ins) of b
function diff(a, b) {
  const m = Math.min(a.length, b.length), C = 4096;
  let p = 0;
  while (p + C <= m && a.slice(p, p + C) === b.slice(p, p + C)) p += C;
  while (p < m && a.charCodeAt(p) === b.charCodeAt(p)) p++;
  let q = 0;
  while (q + C <= m - p && a.slice(a.length - q - C, a.length - q) === b.slice(b.length - q - C, b.length - q)) q += C;
  while (q < m - p && a.charCodeAt(a.length - 1 - q) === b.charCodeAt(b.length - 1 - q)) q++;
  return [p, a.length - q - p, b.length - q - p];
}

// h's source made src by the splice; false when the module refused it (its slot is then empty)
function splice(h, src, p, del, ins) {
  const w = x.src_splice(h.id, p, del, ins);
  if (!w) return false;
  views();
  const u = U16, q = w >>> 1;
  for (let k = 0; k < ins; k++) u[q + k] = src.charCodeAt(p + k);
  PT = x.out_t() >>> 1; PM = x.out_m() >>> 2;
  h.src = src;
  runsStats.splices++;
  return true;
}

// the slot that holds src, put there if it is not; -1 when the module cannot take it
function hold(src) {
  if (src.length < SMALL) {
    if (small === src) return 0;
    small = null;
    if (!put(0, src)) return -1;
    small = src;
    return 0;
  }
  for (let k = 0; k < held.length; k++) {
    const h = held[k];
    if (h.src === src) { h.used = ++clock; if (k) { held.splice(k, 1); held.unshift(h); } return h.id; }
  }
  // (B10a) the slots most recently used first: the first whose source this is with one stretch
  // changed (an unrelated text differs at once, in its first or last units, or in its length)
  if (splices) {
    const room = Math.max(8192, src.length / SHARE);
    for (let k = 0; k < held.length; k++) {
      const h = held[k];
      if (Math.abs(h.src.length - src.length) > room) continue;
      const [p, del, ins] = diff(h.src, src);
      if (del + ins > room) continue;
      held.splice(k, 1);
      if (splice(h, src, p, del, ins)) { h.used = ++clock; held.unshift(h); return h.id; }
      // (its slot is empty in the module: it is put whole below)
      break;
    }
  }
  // a slot no source holds, else the one used longest ago
  let id = 1;
  while (id < SLOTS && held.some((h) => h.id === id)) id++;
  if (id >= SLOTS) { const h = held.pop(); id = h.id; }
  if (!put(id, src)) return -1;
  held.unshift({ id, src, used: ++clock });
  return id;
}

// The characters of [s, e) of src appended to acc (src/model.js Acc.add) as textRun appends them.
// False when the module cannot answer: nothing was appended, and the JavaScript runs.
export function nativeText(src, s, e, de, acc) {
  if (!x || typeof src !== 'string' || !Number.isInteger(s) || !Number.isInteger(e) || s < 0 || e > src.length) return false;
  try {
    const id = hold(src);
    if (id < 0) return false;
    const n = x.text_run(id, s, e, de ? 1 : 0);
    if (n < 0 || n > Math.max(0, e - s)) return false;
    runsStats.runs++;
    if (n === 0) return true;
    views();
    const pt = PT, pm = PM, u = U16;
    let t;
    if (n <= 8) { t = String.fromCharCode(u[pt]); for (let k = 1; k < n; k++) t += String.fromCharCode(u[pt + k]); }
    else if (n <= 4096) t = String.fromCharCode.apply(null, u.subarray(pt, pt + n));
    else { t = ''; for (let k = 0; k < n; k += 4096) t += String.fromCharCode.apply(null, u.subarray(pt + k, pt + Math.min(n, k + 4096))); }
    acc.add(t, I32, pm, n);
    return true;
  } catch (err) { off(); return false; }
}

// countWords's count of t, or -1 when the module cannot answer
export function nativeWords(t) {
  if (!x || typeof t !== 'string') return -1;
  try {
    const p = x.words_in(t.length);
    if (!p && t.length) return -1;
    views();
    const u = U16, q = p >>> 1;
    for (let k = 0; k < t.length; k++) u[q + k] = t.charCodeAt(k);
    const r = x.words();
    if (r < 0) return -1;
    runsStats.words++;
    return r;
  } catch (err) { off(); return -1; }
}

// src/scripts.js textLang's count of t: [letters, Han, kana, Hangul, Arabic, Hebrew], or null
// when the module cannot answer (the JavaScript then counts)
export function nativeScripts(t) {
  if (!x || !scriptsOk || typeof t !== 'string') return null;
  try {
    const p = x.words_in(t.length);
    if (!p && t.length) return null;
    views();
    const u = U16, q = p >>> 1;
    for (let k = 0; k < t.length; k++) u[q + k] = t.charCodeAt(k);
    const r = x.scripts();
    if (!r) return null;
    views();
    const i = r >>> 2, c = I32;
    runsStats.scripts++;
    return [c[i], c[i + 1], c[i + 2], c[i + 3], c[i + 4], c[i + 5]];
  } catch (err) { off(); return null; }
}

// bytes: the module. Resolves to true when it runs.
// (o.exports: the tests' hook, a module's exports with a call swapped to trap)
export async function loadRuns(bytes, o) {
  try {
    const { instance } = await WebAssembly.instantiate(bytes, {});
    const e = o && o.exports ? o.exports : instance.exports;
    for (const f of ['src_in', 'text_run', 'out_t', 'out_m', 'words_in', 'words']) if (typeof e[f] !== 'function') return false;
    if (!(e.memory instanceof WebAssembly.Memory)) return false;
    x = e; held = []; small = null; buf = U16 = I32 = null;
    // (B10a's two: a module without them runs as B3's did)
    splices = typeof e.src_splice === 'function';
    scriptsOk = typeof e.scripts === 'function';
    return true;
  } catch (err) {
    x = null;
    return false;
  }
}

// what src/model.js setNativeRuns takes
export const nativeRuns = { text: nativeText, words: nativeWords };
// (tests and the benchmark: B10a's splices off and on, to compare with B3's whole puts)
export function setRunsSplices(on) { if (x) splices = !!on && typeof x.src_splice === 'function'; }
