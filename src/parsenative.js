// Rikuy's incremental LaTeX parser in Rust (rust/parse, RUST-PLAN B2b).
//
// Full parseJS parity plus 8 persistent spliced slots: on an edit inside the document
// environment, only the inserted UTF-16 code units cross into Wasm, Rust re-parses only the
// touched top-level document children, and only those newly parsed children cross back.
// Downstream children are cloned with shifted offsets (keeping previously returned trees
// immutable). Until loaded, or on hash failure / Wasm trap, falls back to C++/parseJS.
import { PARSE_TABLES, setRustParse } from './parser.js';

let X = null;
let lastUser = null;
let held = []; // MRU list of { id, text, userStr, tree }

export const PARSE_MIN = 600;
export const SLOT_MIN = 4096;
const NUM_SLOTS = 8;

export const parseStats = { parsed: 0, incr: 0, full: 0, whole: 0, fellBack: 0, traps: 0 };

export function parseOn() { return !!X; }

export function resetParseSlots() {
  if (X) for (const h of held) { try { X.slot_drop(h.id); } catch (e) {} }
  held = [];
}

function off() {
  X = null;
  lastUser = null;
  held = [];
  setRustParse(null);
  parseStats.traps++;
  parseStats.fellBack++;
}

const ENC = typeof TextEncoder === 'function' ? new TextEncoder() : null;
function put(s) {
  const n = s.length;
  if (ENC && n > 64 && typeof s.isWellFormed === 'function' && s.isWellFormed()) {
    const p8 = X.parse_text8(3 * n);
    if (p8) {
      const r = ENC.encodeInto(s, new Uint8Array(X.memory.buffer, p8, 3 * n));
      if (r.read === n && X.parse_utf8(r.written, n) === n) return true;
    }
  }
  const p = X.parse_text(n);
  if (!p && n) return false;
  const u = new Uint16Array(X.memory.buffer, p, n);
  for (let k = 0; k < n; k++) u[k] = s.charCodeAt(k);
  return true;
}

// Test helper: round-trip a string through put() and back from Wasm memory
export function parseTextRust(s) {
  if (!X || !put(s)) return null;
  const u = new Uint16Array(X.memory.buffer, X.parse_text(s.length), s.length);
  let out = '';
  for (let k = 0; k < u.length; k += 4096) out += String.fromCharCode.apply(null, u.subarray(k, k + 4096));
  return out;
}

function sendTables() {
  const T = PARSE_TABLES;
  const obj = (o) => Object.keys(o).map((k) => k + '\u0002' + o[k]).join('\u0001');
  const set = (s) => [...s].join('\u0001');
  const keys = (o) => Object.keys(o).join('\u0001');
  const text = [
    obj(T.SIG), keys(T.CHARS), keys(T.ACCENTS), obj(T.ENV_SIG),
    set(T.MATH_ENVS), set(T.RAW_ENVS), set(T.DEF_CMDS), set(T.ENV_DEF),
    set(T.DIM_CMDS), set(T.PLAIN_ENVS),
  ].join('\u0003');
  return put(text) && X.parse_tables(text.length) === 1;
}

function sendUserSigs(sigs) {
  let s = '';
  if (sigs) {
    for (const k in sigs) {
      if (Object.prototype.hasOwnProperty.call(sigs, k)) s += k + '\u0002' + sigs[k] + '\u0001';
    }
  }
  if (s === lastUser) return true;
  lastUser = null;
  if (!put(s) || X.parse_user(s.length) !== 1) return false;
  lastUser = s;
  return true;
}

// Load the Rust parser Wasm module. o.exports is an optional test hook.
export async function loadParse(bytes, o) {
  lastUser = null;
  held = [];
  try {
    const { instance } = await WebAssembly.instantiate(bytes, {});
    const x = o && o.exports ? o.exports : instance.exports;
    if (typeof x.parse_whole !== 'function' || typeof x.slot_splice !== 'function') return false;
    X = x;
    if (!sendTables()) { X = null; return false; }
    setRustParse(nativeParseRust);
    return true;
  } catch (e) {
    X = null;
    return false;
  }
}

// Find a single-stretch edit turning old into now: [p, p + del) -> [p, p + ins).
// Uses 4096-unit chunk comparison (same as src/scannative.js and src/model.js).
function findEdit(old, now) {
  const ol = old.length, nl = now.length;
  const m = ol < nl ? ol : nl;
  const C = 4096;
  let p = 0;
  while (p + C <= m && old.slice(p, p + C) === now.slice(p, p + C)) p += C;
  while (p < m && old.charCodeAt(p) === now.charCodeAt(p)) p++;
  let q = 0;
  const rem = m - p;
  while (q + C <= rem && old.slice(ol - q - C, ol - q) === now.slice(nl - q - C, nl - q)) q += C;
  while (q < rem && old.charCodeAt(ol - 1 - q) === now.charCodeAt(nl - 1 - q)) q++;
  return { p, del: ol - q - p, ins: nl - q - p };
}

function allocSlot() {
  if (held.length < NUM_SLOTS) {
    const used = new Set(held.map((h) => h.id));
    for (let id = 0; id < NUM_SLOTS; id++) if (!used.has(id)) return id;
  }
  const victim = held.pop();
  X.slot_drop(victim.id);
  return victim.id;
}

function touch(h) {
  const idx = held.indexOf(h);
  if (idx > 0) { held.splice(idx, 1); held.unshift(h); }
  else if (idx < 0) held.unshift(h);
}

// Immutable clone-and-shift for downstream AST nodes after an incremental splice
function cloneShiftList(list, d) {
  const n = list.length, out = new Array(n);
  for (let k = 0; k < n; k++) out[k] = cloneShift(list[k], d);
  return out;
}

function cloneShiftArgs(list, d) {
  const n = list.length, out = new Array(n);
  for (let k = 0; k < n; k++) {
    const a = list[k];
    if (!a) { out[k] = null; continue; }
    if (a.o) out[k] = { o: true, s: a.s + d, e: a.e + d, is: a.is + d, ie: a.ie + d, nodes: cloneShiftList(a.nodes, d) };
    else if (a.raw) out[k] = { o: false, s: a.s + d, e: a.e + d, is: a.is + d, ie: a.ie + d, nodes: [], raw: true };
    else if (a.single) out[k] = { o: false, s: a.s + d, e: a.e + d, is: a.is + d, ie: a.ie + d, nodes: [cloneShift(a.nodes[0], d)], single: true };
    else out[k] = { o: false, s: a.s + d, e: a.e + d, is: a.is + d, ie: a.ie + d, nodes: cloneShiftList(a.nodes, d) };
  }
  return out;
}

function cloneShift(n, d) {
  switch (n.t) {
    case 'text': return { t: 'text', s: n.s + d, e: n.e + d };
    case 'special': return n.err ? { t: 'special', ch: n.ch, s: n.s + d, e: n.e + d, err: true } : { t: 'special', ch: n.ch, s: n.s + d, e: n.e + d };
    case 'comment': return { t: 'comment', s: n.s + d, e: n.e + d };
    case 'par': return { t: 'par', s: n.s + d, e: n.e + d, nl: n.nl };
    case 'group': return { t: 'group', s: n.s + d, e: n.e + d, is: n.is + d, ie: n.ie + d, nodes: cloneShiftList(n.nodes, d) };
    case 'math': return { t: 'math', s: n.s + d, e: n.e + d, is: n.is + d, ie: n.ie + d, display: n.display, delim: n.delim };
    case 'cmd': {
      const out = { t: 'cmd', name: n.name, s: n.s + d, e: n.e + d, ne: n.ne + d, star: n.star, args: cloneShiftArgs(n.args, d) };
      if (n.unknown) out.unknown = true;
      else if (n.accent) out.accent = true;
      else if (n.def) {
        if (n.def.kind === 'cmd') {
          out.def = {
            kind: 'cmd', name: n.def.name, nargs: n.def.nargs, dflt: n.def.dflt, body: n.def.body,
            bs: n.def.bs >= 0 ? n.def.bs + d : -1,
            be: n.def.be >= 0 ? n.def.be + d : -1,
          };
        } else {
          out.def = n.def;
        }
      }
      return out;
    }
    case 'stray': return n.err ? { t: 'stray', name: n.name, s: n.s + d, e: n.e + d, err: true } : { t: 'stray', name: n.name, s: n.s + d, e: n.e + d };
    case 'verb': return { t: 'verb', s: n.s + d, e: n.e + d, is: n.is + d, ie: n.ie + d };
    case 'env':
      if (n.raw) return { t: 'env', name: n.name, s: n.s + d, e: n.e + d, bs: n.bs + d, be: n.be + d, es: n.es + d, args: cloneShiftArgs(n.args, d), raw: true, math: n.math, nameEnd: n.nameEnd + d };
      return { t: 'env', name: n.name, s: n.s + d, e: n.e + d, bs: n.bs + d, be: n.be + d, es: n.es + d, args: cloneShiftArgs(n.args, d), nodes: cloneShiftList(n.nodes, d), nameEnd: n.nameEnd + d };
  }
  throw new Error('rust parse: unknown node type ' + n.t);
}

const SPECIAL_CH = { 65536: '$$', 65537: '\\(', 65538: '\\[' };
const DELIM = ['$', '$$', '\\(', '\\['];

function readList(src, B, startPos) {
  let p = startPos;
  const list = () => {
    const n = B[p++], out = new Array(n);
    for (let k = 0; k < n; k++) out[k] = node();
    return out;
  };
  const arg = () => {
    const tag = B[p++];
    if (tag === 0) return null;
    const s = B[p++], e = B[p++], is = B[p++], ie = B[p++];
    if (tag === 1) return { o: true, s, e, is, ie, nodes: list() };
    if (tag === 2) return { o: false, s, e, is, ie, nodes: [], raw: true };
    if (tag === 3) return { o: false, s, e, is, ie, nodes: list() };
    return { o: false, s, e, is, ie, nodes: [node()], single: true };
  };
  const args = () => {
    const n = B[p++], out = new Array(n);
    for (let k = 0; k < n; k++) out[k] = arg();
    return out;
  };
  const nargs = (mode, a, b) => (mode ? parseInt(src.slice(a, b), 10) || 0 : a);
  const def = () => {
    const k = B[p++];
    if (k === 1) { const a = B[p++], b = B[p++], c = B[p++], d = B[p++]; return { kind: 'let', name: src.slice(a, b), body: src.slice(c, d) }; }
    if (k === 2) return { kind: 'op' };
    const a = B[p++], b = B[p++], mode = B[p++], na = B[p++], nb = B[p++], c = B[p++], d = B[p++], f = B[p++], g = B[p++];
    if (k === 3) return { kind: 'cmd', name: src.slice(a, b), nargs: nargs(mode, na, nb), dflt: c >= 0 ? src.slice(c, d) : null, body: f >= 0 ? src.slice(f, g) : '', bs: f, be: g };
    return { kind: 'env', name: src.slice(a, b), nargs: nargs(mode, na, nb), begin: c >= 0 ? src.slice(c, d) : '', end: f >= 0 ? src.slice(f, g) : '' };
  };
  const node = () => {
    switch (B[p++]) {
      case 1: { const s = B[p++], e = B[p++]; return { t: 'text', s, e }; }
      case 2: {
        const c = B[p++], s = B[p++], e = B[p++], err = B[p++];
        const ch = c > 65535 ? SPECIAL_CH[c] : String.fromCharCode(c);
        return err ? { t: 'special', ch, s, e, err: true } : { t: 'special', ch, s, e };
      }
      case 3: { const s = B[p++], e = B[p++]; return { t: 'comment', s, e }; }
      case 4: { const s = B[p++], e = B[p++], nl = B[p++]; return { t: 'par', s, e, nl }; }
      case 5: { const s = B[p++], e = B[p++], is = B[p++], ie = B[p++]; return { t: 'group', s, e, is, ie, nodes: list() }; }
      case 6: { const s = B[p++], e = B[p++], is = B[p++], ie = B[p++], display = B[p++] === 1, delim = DELIM[B[p++]]; return { t: 'math', s, e, is, ie, display, delim }; }
      case 7: {
        const a = B[p++], b = B[p++], s = B[p++], e = B[p++], ne = B[p++], star = B[p++] === 1, x = B[p++];
        const nd = { t: 'cmd', name: src.slice(a, b), s, e, ne, star, args: args() };
        if (x === 1) nd.unknown = true;
        else if (x === 2) nd.accent = true;
        else if (x === 3) nd.def = def();
        return nd;
      }
      case 8: {
        const mode = B[p++], a = B[p++], b = B[p++], s = B[p++], e = B[p++], err = B[p++];
        const name = mode === 0 ? src.slice(a, b) : mode === 1 ? 'begin{' + src.slice(a, b) + '}' : mode === 2 ? 'begin' : '';
        return err ? { t: 'stray', name, s, e, err: true } : { t: 'stray', name, s, e };
      }
      case 9: { const s = B[p++], e = B[p++], is = B[p++], ie = B[p++]; return { t: 'verb', s, e, is, ie }; }
      case 10: {
        const a = B[p++], b = B[p++], s = B[p++], e = B[p++], bs = B[p++], be = B[p++], es = B[p++], nameEnd = B[p++], raw = B[p++] === 1, math = B[p++] === 1;
        const name = src.slice(a, b), as = args();
        if (raw) return { t: 'env', name, s, e, bs, be, es, args: as, raw: true, math, nameEnd };
        return { t: 'env', name, s, e, bs, be, es, args: as, nodes: list(), nameEnd };
      }
    }
    throw new Error('rust parse: unknown node kind at ' + (p - 1));
  };
  return list();
}

function applyIncr(src, oldTree, B) {
  const docIdx = B[1], lo = B[2], hi = B[3], delta = B[4], newDocEs = B[5], newDocE = B[6];
  const newNodes = readList(src, B, 7);
  const oldDoc = oldTree[docIdx];
  const oldKids = oldDoc.nodes;
  const suffixLen = oldKids.length - hi;
  const merged = new Array(lo + newNodes.length + suffixLen);
  for (let k = 0; k < lo; k++) merged[k] = oldKids[k];
  let w = lo;
  for (let k = 0; k < newNodes.length; k++) merged[w++] = newNodes[k];
  if (delta === 0) {
    for (let k = hi; k < oldKids.length; k++) merged[w++] = oldKids[k];
  } else {
    for (let k = hi; k < oldKids.length; k++) merged[w++] = cloneShift(oldKids[k], delta);
  }
  const newDoc = {
    t: 'env', name: oldDoc.name, s: oldDoc.s, e: newDocE,
    bs: oldDoc.bs, be: oldDoc.be, es: newDocEs,
    args: oldDoc.args, nodes: merged, nameEnd: oldDoc.nameEnd,
  };
  const top = new Array(oldTree.length);
  for (let k = 0; k < docIdx; k++) top[k] = oldTree[k];
  top[docIdx] = newDoc;
  if (delta === 0) {
    for (let k = docIdx + 1; k < oldTree.length; k++) top[k] = oldTree[k];
  } else {
    for (let k = docIdx + 1; k < oldTree.length; k++) top[k] = cloneShift(oldTree[k], delta);
  }
  return top;
}

// Parse through Rust Wasm.
// force: bypass PARSE_MIN (used by tests/benchmarks).
// useSlot: force slot mode even for short texts (used by incremental oracle tests).
export function nativeParseRust(src, sigs, force, useSlot) {
  if (!X || (!force && src.length < PARSE_MIN)) return null;
  try {
    if (!sendUserSigs(sigs)) { parseStats.fellBack++; return null; }

    if (useSlot || src.length >= SLOT_MIN) {
      // 1. Exact hit in held slots
      for (let k = 0; k < held.length; k++) {
        const h = held[k];
        if (h.text === src) {
          if (h.userStr === lastUser) {
            touch(h);
            parseStats.parsed++;
            parseStats.incr++;
            return h.tree;
          }
          // Same text, different userSigs: re-parse in-place without re-copying text
          const len = X.slot_splice(h.id, 0, 0, 0);
          if (len < 1) { parseStats.fellBack++; return null; }
          const B = new Int32Array(X.memory.buffer, X.parse_out(), len);
          const tree = readList(src, B, 1);
          h.userStr = lastUser;
          h.tree = tree;
          touch(h);
          parseStats.parsed++;
          parseStats.full++;
          return tree;
        }
      }

      // 2. Single-stretch edit of a held slot
      const maxIns = Math.max(8192, src.length >> 3);
      for (let k = 0; k < held.length; k++) {
        const h = held[k];
        const ed = findEdit(h.text, src);
        const maxDel = Math.max(8192, h.text.length >> 2);
        if (ed.ins <= maxIns && ed.del <= maxDel) {
          const insStr = ed.ins > 0 ? src.slice(ed.p, ed.p + ed.ins) : '';
          if (ed.ins > 0 && !put(insStr)) { parseStats.fellBack++; return null; }
          const len = X.slot_splice(h.id, ed.p >>> 0, ed.del >>> 0, ed.ins >>> 0);
          if (len < 1) {
            // Slot bailed (e.g. depth > 200): drop slot and fall back
            held.splice(k, 1);
            X.slot_drop(h.id);
            parseStats.fellBack++;
            return null;
          }
          const B = new Int32Array(X.memory.buffer, X.parse_out(), len);
          const tree = B[0] === 1 ? applyIncr(src, h.tree, B) : readList(src, B, 1);
          h.text = src;
          h.userStr = lastUser;
          h.tree = tree;
          touch(h);
          parseStats.parsed++;
          if (B[0] === 1) parseStats.incr++; else parseStats.full++;
          return tree;
        }
      }

      // 3. New document into a slot
      if (!put(src)) { parseStats.fellBack++; return null; }
      const id = allocSlot();
      const len = X.slot_set(id, src.length >>> 0);
      if (len < 1) {
        X.slot_drop(id);
        parseStats.fellBack++;
        return null;
      }
      const B = new Int32Array(X.memory.buffer, X.parse_out(), len);
      const tree = readList(src, B, 1);
      const h = { id, text: src, userStr: lastUser, tree };
      held.unshift(h);
      parseStats.parsed++;
      parseStats.full++;
      return tree;
    }

    // Stateless whole-document parse for short texts
    if (!put(src)) { parseStats.fellBack++; return null; }
    const len = X.parse_whole(src.length >>> 0);
    if (len < 0) { parseStats.fellBack++; return null; }
    const B = new Int32Array(X.memory.buffer, X.parse_out(), len);
    parseStats.parsed++;
    parseStats.whole++;
    return readList(src, B, 0);
  } catch (e) {
    off();
    return null;
  }
}
