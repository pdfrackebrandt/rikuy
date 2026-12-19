// Small pure functions in Rust (rust/pure, built to tex/vendor/pure/rikuy-pure.wasm.b64,
// base64 text; RUST-PLAN B8):
// - src/problems.js (findProblems, missingFigures)
// - src/tex.js (parseTeXLog)
// - src/spell/words.js (wordsIn)
// - src/scripts.js (scriptsIn)
//
// Until the module is loaded, or where it fails, each module runs its JavaScript implementation,
// which is also what test/pure.test.mjs holds the Rust to. A WebAssembly trap turns the module
// off for the session (pureStats.traps) and JavaScript answers from then on.

let x = null;
export const pureStats = { calls: 0, traps: 0, chars: 0, problems: 0, texlog: 0, words: 0, scripts: 0 };
export const pureOn = () => !!x;

const off = () => { x = null; pureStats.traps++; };

const SEV = ['error', 'warn', 'info'];
const NEEDS_CASE_FLAG = 0x40000000;
const SCRIPT_KEYS = [
  'devanagari', 'bengali', 'gurmukhi', 'gujarati', 'odia', 'tamil', 'telugu', 'kannada', 'malayalam',
  'japanese', 'korean', 'hebrew', 'thai', 'sinhala',
];

function copyIn(src) {
  const n = src.length;
  const p = x.prep(n);
  if (!p) return -1;
  const buf = new Uint16Array(x.memory.buffer, p, n);
  for (let i = 0; i < n; i++) buf[i] = src.charCodeAt(i);
  return n;
}

// Decode a UTF-16 slice [s, e) from a Uint16Array view into a JS string.
function readU16(pool, s, e) {
  const len = e - s;
  if (len <= 0) return '';
  if (len <= 4096) return String.fromCharCode.apply(null, pool.subarray(s, e));
  let out = '';
  for (let i = s; i < e; i += 4096) {
    out += String.fromCharCode.apply(null, pool.subarray(i, Math.min(e, i + 4096)));
  }
  return out;
}

// Scan one .tex file for problems/figures: returns { flags, firstCiteAt, firstCiteLine, records }
// where records is an Int32Array copy (or view consumed before next prep), or null if unavailable.
export function nativeScanProblems(src) {
  if (!x || typeof src !== 'string') return null;
  try {
    const n = copyIn(src);
    if (n < 0) return null;
    const c = x.scan_problems(n);
    if (c < 3) return null;
    const view = new Int32Array(x.memory.buffer, x.out(), c);
    // Copy so multi-file findProblems can scan all files before cross-referencing
    const rec = new Int32Array(view);
    pureStats.calls++;
    pureStats.chars += n;
    pureStats.problems++;
    return rec;
  } catch (err) { off(); return null; }
}

// Parse a TeX compile log: returns raw issue array (before dedupe) or null.
export function nativeParseTeXLog(log) {
  if (!x || typeof log !== 'string') return null;
  if (!log) return [];
  try {
    const n = copyIn(log);
    if (n < 0) return null;
    const c = x.parse_tex_log(n);
    if (c < 0) return null;
    const out = new Int32Array(x.memory.buffer, x.out(), c);
    const slen = x.str_len();
    const pool = slen > 0 ? new Uint16Array(x.memory.buffer, x.str_out(), slen) : null;
    const res = [];
    for (let q = 0; q < c; q += 9) {
      const sev = SEV[out[q]];
      const fs = out[q + 1], fe = out[q + 2];
      const line = out[q + 3];
      const ms = out[q + 4], me = out[q + 5];
      const cs = out[q + 6], ce = out[q + 7];
      const hasRunaway = out[q + 8];
      const item = {
        sev,
        file: fs < 0 ? null : readU16(pool, fs, fe),
        line: line < 0 ? null : line,
        msg: ms < 0 ? '' : readU16(pool, ms, me),
      };
      if (cs >= 0) {
        const ctx = readU16(pool, cs, ce);
        item.ctx = ctx;
        if (hasRunaway) item.runaway = ctx;
      }
      res.push(item);
    }
    pureStats.calls++;
    pureStats.chars += n;
    pureStats.texlog++;
    return res;
  } catch (err) { off(); return null; }
}

// Extract spell-checkable words from a text run: returns [{i, j, w}] or null.
export function nativeWordsIn(text) {
  if (!x || typeof text !== 'string') return null;
  if (!text) return [];
  try {
    const n = copyIn(text);
    if (n < 0) return null;
    const c = x.scan_words(n);
    if (c < 0) return null;
    const out = new Int32Array(x.memory.buffer, x.out(), c);
    const res = [];
    for (let q = 0; q < c; q += 2) {
      const i = out[q];
      const rawJ = out[q + 1];
      const needsCase = (rawJ & NEEDS_CASE_FLAG) !== 0;
      const j = rawJ & ~NEEDS_CASE_FLAG;
      const w = text.slice(i, j);
      if (needsCase && w === w.toUpperCase() && w !== w.toLowerCase()) continue;
      res.push({ i, j, w });
    }
    pureStats.calls++;
    pureStats.chars += n;
    pureStats.words++;
    return res;
  } catch (err) { off(); return null; }
}

// Count scripts in a non-ASCII document (called after JS EITHER.test fast path):
// returns { chinese, arabic, letters, ...nonZeroScripts } or null.
export function nativeCountScripts(text) {
  if (!x || typeof text !== 'string') return null;
  try {
    const n = copyIn(text);
    if (n < 0) return null;
    const c = x.count_scripts(n);
    if (c < 4) return null;
    const out = new Int32Array(x.memory.buffer, x.out(), c);
    const res = { chinese: out[0], arabic: out[1], letters: out[2] };
    const m = out[3];
    for (let k = 0; k < m; k++) {
      res[SCRIPT_KEYS[out[4 + k * 2]]] = out[5 + k * 2];
    }
    pureStats.calls++;
    pureStats.chars += n;
    pureStats.scripts++;
    return res;
  } catch (err) { off(); return null; }
}

// bytes: the module. Resolves to true when it runs.
// (o.exports: the tests' hook, a module's exports with a call swapped to trap)
export async function loadPure(bytes, o) {
  try {
    const { instance } = await WebAssembly.instantiate(bytes, {});
    const e = o && o.exports ? o.exports : instance.exports;
    for (const f of ['prep', 'out', 'str_out', 'str_len', 'scan_problems', 'parse_tex_log', 'scan_words', 'count_scripts']) {
      if (typeof e[f] !== 'function') return false;
    }
    if (!(e.memory instanceof WebAssembly.Memory)) return false;
    x = e;
    return true;
  } catch (err) {
    x = null;
    return false;
  }
}

export function unloadPure() { x = null; }
