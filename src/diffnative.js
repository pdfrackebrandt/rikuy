// The diff in Rust (rust/diff, built to tex/vendor/diff/rikuy-diff.wasm.b64, base64 text; RUST-PLAN
// B4). Until the module is loaded, or where it fails, src/diff.js runs the JavaScript (myers and
// backtrack), which is also what test/diff.test.mjs holds the Rust to.
//
// diffSeq cuts its two sequences and takes off what they share at both ends; the middle comes here.
// Each item is given a number, one per distinct string (a Map: equal strings, one number, so the
// module's equality is the JavaScript's ===), the numbers cross, and the ops come back, one byte
// each (0 kept, 1 taken out of a, 2 put in from b), which this turns into diffSeq's [op, item].
// Items that are not all strings stay with the JavaScript. A trap turns the module off for the
// session (its memory may be half written), and the JavaScript answers from then on; nothing is
// kept between calls. src/diff.js never imports this file: the page hands nativeDiff in
// (setNativeDiff) once the module is loaded and its hash checked (src/app.js loadDiffLater).

let x = null;
export const diffStats = { calls: 0, traps: 0, items: 0 };
export const diffOn = () => !!x;

const off = () => { x = null; diffStats.traps++; };
const OPC = [' ', '-', '+'];

// The middle of diffSeq: a and b as [op, item] in order, or null when the module cannot answer
export function nativeDiff(a, b) {
  if (!x || !Array.isArray(a) || !Array.isArray(b)) return null;
  const n = a.length, m = b.length;
  try {
    const p = x.prep(n, m);
    if (!p) return null;
    const ids = new Int32Array(x.memory.buffer, p, n + m);
    const num = new Map();
    for (let i = 0; i < n; i++) {
      const v = a[i];
      if (typeof v !== 'string') return null;
      let k = num.get(v);
      if (k === undefined) { k = num.size; num.set(v, k); }
      ids[i] = k;
    }
    for (let j = 0; j < m; j++) {
      const v = b[j];
      if (typeof v !== 'string') return null;
      let k = num.get(v);
      // (an item only b has needs no entry: no item of a equals it, and b's items are never compared)
      if (k === undefined) k = -1 - j;
      ids[n + j] = k;
    }
    const c = x.run(n, m);
    if (c < 0 || c > n + m) return null;
    const ops = new Uint8Array(x.memory.buffer, x.ops(), c);
    const out = new Array(c);
    let i = 0, j = 0;
    for (let q = 0; q < c; q++) {
      const o = ops[q];
      if (o === 0) { out[q] = [' ', a[i]]; i++; j++; }
      else if (o === 1) { out[q] = ['-', a[i]]; i++; }
      else { out[q] = ['+', b[j]]; j++; }
    }
    // (every item used once, in order: anything else is no answer)
    if (i !== n || j !== m) return null;
    diffStats.calls++;
    diffStats.items += n + m;
    return out;
  } catch (err) { off(); return null; }
}

// bytes: the module. Resolves to true when it runs.
// (o.exports: the tests' hook, a module's exports with a call swapped to trap)
export async function loadDiff(bytes, o) {
  try {
    const { instance } = await WebAssembly.instantiate(bytes, {});
    const e = o && o.exports ? o.exports : instance.exports;
    for (const f of ['prep', 'run', 'ops']) if (typeof e[f] !== 'function') return false;
    if (!(e.memory instanceof WebAssembly.Memory)) return false;
    x = e;
    return true;
  } catch (err) {
    x = null;
    return false;
  }
}
// (the tests: the JavaScript alone again)
export function unloadDiff() { x = null; }
