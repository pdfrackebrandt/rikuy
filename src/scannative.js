// The Rust source scanner (rust/scan, built to tex/vendor/scan/rikuy-scan.wasm.b64, base64 text). WebAssembly
// reaches no page. Until the module is loaded, or where it fails, src/scan.js runs the
// JavaScript, which is also what the tests hold the Rust to.
//
// B2 (docs/handoff/RUST-PLAN.md): the module keeps the last few texts, each in a slot with its
// comments already made spaces, and this side keeps the same text and answer as strings. A text
// that is a slot's text with one stretch changed (a keystroke, a paste, an undo) is sent as that
// splice: the units before and after it are compared here, natively and 4096 at a time, and only
// what the edit put in crosses into the module; only the lines it touched come back, spliced into
// the answer already held. A new text crosses once. A trap turns the module off for the session
// (its memory may be half written), and the JavaScript answers from then on.

let api = null;

export function scanOn() { return !!api; }

function textOf(buf, ptr, n) {
  const u = new Uint16Array(buf, ptr, n);
  let out = '';
  for (let k = 0; k < u.length; k += 4096) out += String.fromCharCode.apply(null, u.subarray(k, k + 4096));
  return out;
}

function write(x, p, s, from, n) {
  const u = new Uint16Array(x.memory.buffer, p, n);
  for (let k = 0; k < n; k++) u[k] = s.charCodeAt(from + k);
}

function put(x, s) {
  const p = x.scan_in(s.length);
  if (!p && s.length) return false;
  write(x, p, s, 0, s.length);
  return true;
}

// Texts shorter than this go whole, as in B1: cheaper than a slot (the tests set it lower).
let SMALL = 4096;
const SLOTS = 8;
// an edit larger than this share of the text sends the text again
const SHARE = 8;
let held = [];       // { id, text, blank, used }
let clock = 0;
// how texts reached the module, for the tests and the benchmark
export const scanStats = { whole: 0, splices: 0, kept: 0, traps: 0 };
export function setScanSmall(n) { SMALL = n; }

function off() { api = null; held = []; scanStats.traps++; }

// the edit that makes a from b: [p, a.length - q) of a became [p, b.length - q) of b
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

function whole(x, t) {
  // the slot that has gone longest unused
  let id = held.length;
  if (held.length >= SLOTS) {
    let k = 0;
    for (let j = 1; j < held.length; j++) if (held[j].used < held[k].used) k = j;
    id = held[k].id;
    held.splice(k, 1);
  }
  const p = x.slot_text(id, t.length);
  if (!p && t.length) return null;
  write(x, p, t, 0, t.length);
  if (x.slot_set(id) !== 0) return null;
  const h = { id, text: t, blank: textOf(x.memory.buffer, x.slot_blank(id), t.length), used: ++clock };
  held.push(h);
  scanStats.whole++;
  return h;
}

function splice(x, h, t, p, del, ins) {
  const q = x.scan_in(ins);
  if (!q && ins) return false;
  write(x, q, t, p, ins);
  const a = x.slot_splice(h.id, p, del, ins);
  if (a < 0) return false;
  const b = x.slot_region_end() >>> 0, d = t.length - h.text.length;
  if (!(a <= p && b >= p + ins && b <= t.length)) return false;
  const mid = textOf(x.memory.buffer, x.slot_blank(h.id) + 2 * a, b - a);
  h.blank = h.blank.slice(0, a) + mid + h.blank.slice(b - d);
  h.text = t;
  scanStats.splices++;
  return true;
}

// The slot that holds t, put there whole or by a splice; null when the module cannot answer.
function hold(x, t) {
  for (const h of held) if (h.text === t) { h.used = ++clock; scanStats.kept++; return h; }
  // the slots most recently used first: the first whose text this is with one stretch changed
  // (an unrelated text differs in its first and last units, and is passed over at once)
  const room = Math.max(8192, t.length / SHARE);
  for (const best of held.slice().sort((a, b) => b.used - a.used)) {
    if (Math.abs(best.text.length - t.length) > room) continue;
    const [p, del, ins] = diff(best.text, t);
    if (del + ins > room) continue;
    best.used = ++clock;
    if (splice(x, best, t, p, del, ins)) return best;
    // (the slot is dropped in the module: it is put whole below)
    held = held.filter((h) => h !== best);
    x.slot_drop(best.id);
    break;
  }
  return whole(x, t);
}

// bytes: the module. Resolves to true when it runs.
// (o.exports: the tests' hook, a module's exports with a call swapped to trap)
export async function loadScan(bytes, o) {
  try {
    const { instance } = await WebAssembly.instantiate(bytes, {});
    const x = o && o.exports ? o.exports : instance.exports;
    if (typeof x.scan_blank !== 'function' || typeof x.scan_preamble_end !== 'function') return false;
    const slots = typeof x.slot_splice === 'function' && typeof x.slot_cut === 'function' && typeof x.slot_end === 'function';
    held = [];
    api = {
      blank(s, n) {
        if (slots && s.length >= SMALL && Number.isInteger(n) && n >= 0 && n <= s.length) {
          const h = hold(x, s);
          if (h) {
            if (n === s.length) return h.blank;
            const e = x.slot_cut(h.id, n);
            if (e >= n && e <= s.length) return h.blank.slice(0, e);
          }
        }
        if (!put(x, s)) return null;
        const len = x.scan_blank(n >>> 0);
        if (len === 0xffffffff) return null;
        return textOf(x.memory.buffer, x.scan_out(), len);
      },
      end(s) {
        if (slots && s.length >= SMALL) {
          const h = hold(x, s);
          if (h) { const r = x.slot_end(h.id); if (r >= -1) return r; }
        }
        if (!put(x, s)) return null;
        const r = x.scan_preamble_end();
        return r < -1 ? null : r;
      },
    };
    return true;
  } catch (e) {
    api = null;
    return false;
  }
}

export function nativeBlank(t, n) {
  if (!api) return null;
  try { return api.blank(t, n); } catch (e) { off(); return null; }
}

export function nativePreambleEnd(t) {
  if (!api) return null;
  try { return api.end(t); } catch (e) { off(); return null; }
}
