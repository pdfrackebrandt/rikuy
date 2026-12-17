// The bibliography's reader in Rust (rust/bib, built to tex/vendor/bib/rikuy-bib.wasm.b64, base64
// text; RUST-PLAN B5). Until the module is loaded, or where it fails, src/bib.js runs the
// JavaScript (parseBibJS), which is also what test/bib.test.mjs holds the Rust to.
//
// The text's UTF-16 units cross into the module; the Rust walks the .bib (entries, @comment,
// @preamble, @string, # joining, escapes, unclosed entries) and writes back a flat list of 32-bit
// offsets into src (and indices into CONSTS for the twelve months and Object.prototype's strings).
// Most values are a single stretch of src, so src.slice(s, e) copies nothing. The Map and plain
// objects are built here in the same assignment order as the JavaScript (duplicate keys, duplicate
// fields, numeric names, __proto__). A trap turns the module off for the session and the JavaScript
// answers from then on; nothing is kept between calls. src/bib.js never imports this file: the page
// hands nativeParseBib in (setNativeBib) once the module is loaded and its hash checked (src/app.js
// loadBibLater).

let x = null;
export const bibStats = { calls: 0, traps: 0, chars: 0, entries: 0 };
export const bibOn = () => !!x;

const off = () => { x = null; bibStats.traps++; };
const CONSTS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
  String(Object.prototype), String(Object),
];

// parseBib(src, file) backed by rust/bib, or null when the module cannot answer
export function nativeParseBib(src, file) {
  if (!x || typeof src !== 'string') return null;
  const n = src.length;
  try {
    const p = x.prep(n);
    if (!p) return null;
    const buf = new Uint16Array(x.memory.buffer, p, n);
    for (let i = 0; i < n; i++) buf[i] = src.charCodeAt(i);
    const c = x.run(n);
    if (c < 0) return null;
    const out = new Int32Array(x.memory.buffer, x.out(), c);
    const entries = new Map();
    let q = 0;
    while (q < c) {
      const s = out[q++], e = out[q++];
      const ks = out[q++], ke = out[q++];
      const ts = out[q++], te = out[q++];
      const nf = out[q++];
      const key = src.slice(ks, ke);
      const type = src.slice(ts, te).toLowerCase();
      const fields = {};
      for (let f = 0; f < nf; f++) {
        const fs = out[q++], fe = out[q++], np = out[q++];
        const name = src.slice(fs, fe).toLowerCase();
        let val = '';
        if (np === 1) {
          const a = out[q++], b = out[q++];
          val = a < 0 ? CONSTS[-1 - a] : src.slice(a, b);
        } else if (np > 1) {
          for (let k = 0; k < np; k++) {
            const a = out[q++], b = out[q++];
            val += a < 0 ? CONSTS[-1 - a] : src.slice(a, b);
          }
        }
        fields[name] = val;
      }
      entries.set(key, { key, type, fields, file, s, e });
    }
    bibStats.calls++;
    bibStats.chars += n;
    bibStats.entries += entries.size;
    return entries;
  } catch (err) { off(); return null; }
}

// bytes: the module. Resolves to true when it runs.
// (o.exports: the tests' hook, a module's exports with a call swapped to trap)
export async function loadBib(bytes, o) {
  try {
    const { instance } = await WebAssembly.instantiate(bytes, {});
    const e = o && o.exports ? o.exports : instance.exports;
    for (const f of ['prep', 'run', 'out']) if (typeof e[f] !== 'function') return false;
    if (!(e.memory instanceof WebAssembly.Memory)) return false;
    x = e;
    return true;
  } catch (err) {
    x = null;
    return false;
  }
}
// (the tests: the JavaScript alone again)
export function unloadBib() { x = null; }
