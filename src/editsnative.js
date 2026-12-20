// Pure preamble and source readers in Rust (rust/edits, built to tex/vendor/edits/rikuy-edits.wasm.b64,
// base64 text; RUST-PLAN B9 Phase 1):
// - src/preamble.js: packages, parseKV, docClass, lastCall, defines
// - src/pagesrc.js:  geometryPlaces (and geometryKeys)
// - src/looks.js:    titleLines, readFormat (and readHeadLooks)
// - src/styles.js:   thmMakersIn
// - src/lists.js:    listSetup
// - src/refsrc.js:   cmdCalls (accelerates refsSetup, bibSetup, bodyCalls, etc.)
//
// Until the module is loaded, or where it fails, each module runs its JavaScript implementation,
// which is also what test/edits_rust.test.mjs holds the Rust to. A WebAssembly trap turns the
// module off for the session (editsStats.traps) and JavaScript answers from then on.

let x = null;
let lastSrc = null;
export const editsStats = {
  calls: 0, traps: 0, chars: 0,
  packages: 0, kv: 0, docClass: 0, lastCall: 0, defines: 0,
  geometry: 0, titleLines: 0, format: 0, thmMakers: 0, listSetup: 0, cmdCalls: 0,
};
export const editsOn = () => !!x;

const off = () => { x = null; lastSrc = null; editsStats.traps++; };

const HEAD_CMDS = ['part', 'chapter', 'section', 'subsection', 'subsubsection', 'paragraph', 'subparagraph'];
const SIZES = ['tiny', 'scriptsize', 'footnotesize', 'small', 'normalsize', 'large', 'Large', 'LARGE', 'huge', 'Huge'];
const ALIGNS = ['left', 'center', 'right'];
const NEWLIST_KINDS = ['itemize', 'enumerate', 'description'];
const LABEL_KINDS = ['labelitem', 'labelenum', 'theenum'];
const DEFINES_KIND = { command: 0, environment: 1, color: 2, counter: 3, length: 4 };

function copyIn(src) {
  const n = src.length;
  if (src === lastSrc && typeof x.reuse === 'function') {
    x.reuse();
    return n;
  }
  const p = x.prep(n);
  if (!p) { lastSrc = null; return -1; }
  const buf = new Uint16Array(x.memory.buffer, p, n);
  for (let i = 0; i < n; i++) buf[i] = src.charCodeAt(i);
  lastSrc = src;
  return n;
}

function copyAux(s) {
  const n = s.length;
  const p = x.prep_aux(n);
  if (!p) return -1;
  const buf = new Uint16Array(x.memory.buffer, p, n);
  for (let i = 0; i < n; i++) buf[i] = s.charCodeAt(i);
  return n;
}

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

function decodeKV(out, pool, q, count) {
  const items = new Array(count);
  for (let i = 0; i < count; i++, q += 6) {
    const vs = out[q + 4];
    items[i] = {
      key: readU16(pool, out[q + 2], out[q + 3]),
      value: vs < 0 ? null : readU16(pool, vs, out[q + 5]),
      s: out[q],
      e: out[q + 1],
    };
  }
  return items;
}

// ---- src/preamble.js ---------------------------------------------------------------------------
export function nativePackages(src, end) {
  if (!x || typeof src !== 'string') return null;
  try {
    const n = copyIn(src);
    if (n < 0) return null;
    const endArg = end == null ? -2 : end;
    const c = x.scan_packages(n, endArg);
    if (c < 0) return null;
    const out = new Int32Array(x.memory.buffer, x.out(), c);
    const slen = x.str_len();
    const pool = slen > 0 ? new Uint16Array(x.memory.buffer, x.str_out(), slen) : null;
    const res = [];
    let q = 0;
    while (q < c) {
      const cmd = out[q] === 0 ? 'usepackage' : 'RequirePackage';
      const s = out[q + 1], e = out[q + 2];
      const ls = out[q + 3], le = out[q + 4];
      const os = out[q + 5], oe = out[q + 6];
      const ns = out[q + 7], ne = out[q + 8];
      const ncount = out[q + 9];
      q += 10;
      const names = new Array(ncount);
      for (let i = 0; i < ncount; i++, q += 4) {
        names[i] = { name: readU16(pool, out[q + 2], out[q + 3]), s: out[q], e: out[q + 1] };
      }
      res.push({
        cmd,
        s,
        e,
        line: [ls, le],
        opts: os < 0 ? null : [os, oe],
        names,
        list: [ns, ne],
      });
    }
    editsStats.calls++;
    editsStats.chars += n;
    editsStats.packages++;
    return res;
  } catch (err) { off(); return null; }
}

export function nativeParseKV(t, s, e) {
  if (!x || typeof t !== 'string') return null;
  try {
    const slice = t.slice(s, e);
    const n = copyIn(slice);
    if (n < 0) return null;
    const c = x.scan_kv(n, s);
    if (c < 0) return null;
    const out = new Int32Array(x.memory.buffer, x.out(), c);
    const slen = x.str_len();
    const pool = slen > 0 ? new Uint16Array(x.memory.buffer, x.str_out(), slen) : null;
    const res = decodeKV(out, pool, 0, (c / 6) | 0);
    editsStats.calls++;
    editsStats.chars += n;
    editsStats.kv++;
    return res;
  } catch (err) { off(); return null; }
}

export function nativeDocClass(src) {
  if (!x || typeof src !== 'string') return undefined;
  try {
    const n = copyIn(src);
    if (n < 0) return undefined;
    const c = x.scan_doc_class(n);
    if (c < 0) return undefined;
    editsStats.calls++;
    editsStats.chars += n;
    editsStats.docClass++;
    if (c === 0) return null;
    const out = new Int32Array(x.memory.buffer, x.out(), c);
    const slen = x.str_len();
    const pool = slen > 0 ? new Uint16Array(x.memory.buffer, x.str_out(), slen) : null;
    const os = out[2], oe = out[3];
    const options = {};
    if (c > 8) {
      for (let q = 8; q < c; q += 6) {
        const key = readU16(pool, out[q + 2], out[q + 3]);
        const vs = out[q + 4];
        options[key] = vs < 0 ? true : readU16(pool, vs, out[q + 5]);
      }
    }
    return {
      name: readU16(pool, out[6], out[7]),
      s: out[0],
      e: out[1],
      opts: os < 0 ? null : [os, oe],
      nameAt: [out[4], out[5]],
      options,
    };
  } catch (err) { off(); return undefined; }
}

export function nativeLastCall(src, cmd, end) {
  if (!x || typeof src !== 'string' || typeof cmd !== 'string') return undefined;
  // Regex-special characters in cmd stay on JS (never happens for LaTeX command names, safety guard)
  if (!/^[A-Za-z@]+$/.test(cmd)) return undefined;
  try {
    const n = copyIn(src);
    if (n < 0) return undefined;
    const cl = copyAux(cmd);
    if (cl < 0) return undefined;
    const endArg = end == null ? -2 : end;
    const c = x.scan_last_call(n, cl, endArg);
    if (c < 0) return undefined;
    editsStats.calls++;
    editsStats.chars += n;
    editsStats.lastCall++;
    if (c === 0) return null;
    const out = new Int32Array(x.memory.buffer, x.out(), c);
    const os = out[2], oe = out[3];
    return {
      s: out[0],
      e: out[1],
      opt: os < 0 ? null : [os, oe],
      arg: [out[4], out[5]],
    };
  } catch (err) { off(); return undefined; }
}

export function nativeDefines(src, name, kind, end) {
  if (!x || typeof src !== 'string') return null;
  const kid = DEFINES_KIND[kind];
  if (kid === undefined) return null;
  try {
    const n = copyIn(src);
    if (n < 0) return null;
    const nm = String(name);
    const nl = copyAux(nm);
    if (nl < 0) return null;
    const endArg = end == null ? -2 : end;
    const r = x.scan_defines(n, nl, kid, endArg);
    editsStats.calls++;
    editsStats.chars += n;
    editsStats.defines++;
    return r !== 0;
  } catch (err) { off(); return null; }
}

// ---- src/pagesrc.js ----------------------------------------------------------------------------
export function nativeGeometryPlaces(src, end) {
  if (!x || typeof src !== 'string') return null;
  try {
    const n = copyIn(src);
    if (n < 0) return null;
    const endArg = end == null ? -2 : end;
    const c = x.scan_geometry_places(n, endArg);
    if (c < 0) return null;
    const out = new Int32Array(x.memory.buffer, x.out(), c);
    const slen = x.str_len();
    const pool = slen > 0 ? new Uint16Array(x.memory.buffer, x.str_out(), slen) : null;
    const res = [];
    let q = 0;
    while (q < c) {
      const kind = out[q] === 0 ? 'pkg' : 'call';
      const s = out[q + 1], e = out[q + 2];
      const ats = out[q + 3], ate = out[q + 4];
      const ls = out[q + 5], le = out[q + 6];
      const kvc = out[q + 7];
      q += 8;
      const keys = decodeKV(out, pool, q, kvc);
      q += kvc * 6;
      const item = { kind, s, e, at: ats < 0 ? null : [ats, ate], keys };
      if (kind === 'pkg') item.line = [ls, le];
      res.push(item);
    }
    editsStats.calls++;
    editsStats.chars += n;
    editsStats.geometry++;
    return res;
  } catch (err) { off(); return null; }
}

// ---- src/looks.js ------------------------------------------------------------------------------
function decodeArg(out, pool, q) {
  const s = out[q];
  if (s < 0) return null;
  return { s, e: out[q + 1], t: readU16(pool, out[q + 2], out[q + 3]) };
}

export function nativeTitleLines(src, end) {
  if (!x || typeof src !== 'string') return null;
  try {
    const n = copyIn(src);
    if (n < 0) return null;
    const endArg = end == null ? -2 : end;
    const c = x.scan_title_lines(n, endArg);
    if (c < 0) return null;
    const out = new Int32Array(x.memory.buffer, x.out(), c);
    const slen = x.str_len();
    const pool = slen > 0 ? new Uint16Array(x.memory.buffer, x.str_out(), slen) : null;
    const res = {};
    let q = 0;
    while (q < c) {
      const kind = out[q];
      const cmd = HEAD_CMDS[out[q + 1]];
      const s = out[q + 2], e = out[q + 3];
      const star = out[q + 4] !== 0;
      const head = out[q + 5];
      q += 6;
      const rec = res[cmd] || (res[cmd] = { fmts: [], spacings: [], all: [] });
      if (kind === 0) {
        rec.fmts.push({ s, e, star: true, head, args: { format: decodeArg(out, pool, q) } });
        q += 4;
      } else if (kind === 1) {
        rec.fmts.push({
          s, e, star: false, head,
          args: {
            shape: decodeArg(out, pool, q),
            format: decodeArg(out, pool, q + 4),
            label: decodeArg(out, pool, q + 8),
            sep: decodeArg(out, pool, q + 12),
            before: decodeArg(out, pool, q + 16),
            after: decodeArg(out, pool, q + 20),
          },
        });
        q += 24;
      } else {
        rec.spacings.push({
          s, e, star,
          args: {
            left: decodeArg(out, pool, q),
            before: decodeArg(out, pool, q + 4),
            after: decodeArg(out, pool, q + 8),
            right: decodeArg(out, pool, q + 12),
          },
        });
        q += 16;
      }
      rec.all.push({ s, e });
    }
    editsStats.calls++;
    editsStats.chars += n;
    editsStats.titleLines++;
    return res;
  } catch (err) { off(); return null; }
}

export function nativeReadFormat(fmt, base) {
  if (!x || typeof fmt !== 'string') return null;
  try {
    const n = copyIn(fmt);
    if (n < 0) return null;
    const c = x.scan_format(n);
    if (c < 12) return null;
    const out = new Int32Array(x.memory.buffer, x.out(), c);
    const slen = x.str_len();
    const pool = slen > 0 ? new Uint16Array(x.memory.buffer, x.str_out(), slen) : null;
    const L = { ...base, extra: '' };
    const mask = out[0];
    if (mask & 1) L.size = SIZES[out[1]];
    if (mask & 2) L.bf = out[2] !== 0;
    if (mask & 4) L.it = out[3] !== 0;
    if (mask & 8) L.sc = out[4] !== 0;
    if (mask & 16) L.sf = out[5] !== 0;
    if (mask & 32) L.tt = out[6] !== 0;
    if (mask & 64) L.align = ALIGNS[out[7]];
    if (mask & 128) L.color = readU16(pool, out[8], out[9]);
    if (out[10] >= 0) L.extra = readU16(pool, out[10], out[11]);
    if (!L.extra) delete L.extra;
    editsStats.calls++;
    editsStats.chars += n;
    editsStats.format++;
    return L;
  } catch (err) { off(); return null; }
}

// ---- src/styles.js -----------------------------------------------------------------------------
export function nativeThmMakersIn(text) {
  if (!x) return null;
  const src = String(text);
  try {
    const n = copyIn(src);
    if (n < 0) return null;
    const c = x.scan_thm_makers(n);
    if (c < 0) return null;
    const out = new Int32Array(x.memory.buffer, x.out(), c);
    const slen = x.str_len();
    const pool = slen > 0 ? new Uint16Array(x.memory.buffer, x.str_out(), slen) : null;
    const res = [];
    for (let q = 0; q < c; q += 9) {
      const sss = out[q + 5], stss = out[q + 7];
      res.push({
        name: readU16(pool, out[q], out[q + 1]),
        title: readU16(pool, out[q + 2], out[q + 3]),
        numbered: out[q + 4] !== 0,
        sibling: sss < 0 ? null : readU16(pool, sss, out[q + 6]),
        style: stss < 0 ? 'plain' : readU16(pool, stss, out[q + 8]),
      });
    }
    editsStats.calls++;
    editsStats.chars += n;
    editsStats.thmMakers++;
    return res;
  } catch (err) { off(); return null; }
}

// ---- src/lists.js ------------------------------------------------------------------------------
export function nativeListSetup(src, end) {
  if (!x || typeof src !== 'string') return null;
  try {
    const n = copyIn(src);
    if (n < 0) return null;
    const endArg = end == null ? -2 : end;
    const c = x.scan_list_setup(n, endArg);
    if (c < 0) return null;
    const out = new Int32Array(x.memory.buffer, x.out(), c);
    const slen = x.str_len();
    const pool = slen > 0 ? new Uint16Array(x.memory.buffer, x.str_out(), slen) : null;
    const res = {
      setlist: [],
      labelitem: {},
      labelenum: {},
      theenum: {},
      pos: { labelitem: {}, labelenum: {}, theenum: {} },
      newlist: Object.create(null),
      newlistDepth: Object.create(null),
    };
    let q = 0;
    while (q < c) {
      const tag = out[q++];
      if (tag === 0) {
        const nm = readU16(pool, out[q], out[q + 1]);
        res.newlist[nm] = NEWLIST_KINDS[out[q + 2]];
        res.newlistDepth[nm] = out[q + 3];
        q += 4;
      } else if (tag === 1) {
        const s = out[q], e = out[q + 1];
        const argS = out[q + 2], argE = out[q + 3];
        const ncount = out[q + 4], lmask = out[q + 5], kvc = out[q + 6];
        q += 7;
        let names = null;
        if (ncount > 0) {
          names = new Set();
          for (let i = 0; i < ncount; i++, q += 2) names.add(readU16(pool, out[q], out[q + 1]));
        }
        let levels = null;
        if (lmask !== 0) {
          levels = new Set();
          for (let d = 0; d < 10; d++) if (lmask & (1 << d)) levels.add(d);
        }
        const kv = decodeKV(out, pool, q, kvc);
        q += kvc * 6;
        res.setlist.push({ names, levels, kv, s, e, arg: [argS, argE] });
      } else {
        const which = LABEL_KINDS[out[q]];
        const lvl = out[q + 1];
        const val = readU16(pool, out[q + 2], out[q + 3]);
        const s = out[q + 4], e = out[q + 5], vs = out[q + 6], ve = out[q + 7];
        const ls = out[q + 8], le = out[q + 9];
        q += 10;
        res[which][lvl] = val;
        res.pos[which][lvl] = { s, e, vs, ve, line: ls < 0 ? null : [ls, le] };
      }
    }
    editsStats.calls++;
    editsStats.chars += n;
    editsStats.listSetup++;
    return res;
  } catch (err) { off(); return null; }
}

// ---- src/refsrc.js -----------------------------------------------------------------------------
export function nativeCmdCalls(t, name, argN, a, b, opt) {
  if (!x || typeof t !== 'string' || typeof name !== 'string') return null;
  if (!/^[A-Za-z@]+$/.test(name)) return null;
  try {
    const n = copyIn(t);
    if (n < 0) return null;
    const nl = copyAux(name);
    if (nl < 0) return null;
    const c = x.scan_cmd_calls(n, nl, argN, a, b, opt ? 1 : 0);
    if (c < 0) return null;
    const out = new Int32Array(x.memory.buffer, x.out(), c);
    const stride = 5 + argN * 2;
    const res = [];
    for (let q = 0; q < c; q += stride) {
      const os = out[q + 3], oe = out[q + 4];
      const args = new Array(argN);
      for (let j = 0; j < argN; j++) args[j] = [out[q + 5 + j * 2], out[q + 6 + j * 2]];
      res.push({
        s: out[q],
        e: out[q + 1],
        star: out[q + 2] !== 0,
        opt: os < 0 ? null : [os, oe],
        args,
      });
    }
    editsStats.calls++;
    editsStats.chars += n;
    editsStats.cmdCalls++;
    return res;
  } catch (err) { off(); return null; }
}

export async function loadEdits(bytes) {
  try {
    const { instance } = await WebAssembly.instantiate(bytes, {});
    const e = instance.exports;
    if (
      !e.memory ||
      typeof e.prep !== 'function' ||
      typeof e.prep_aux !== 'function' ||
      typeof e.out !== 'function' ||
      typeof e.str_out !== 'function' ||
      typeof e.str_len !== 'function' ||
      typeof e.scan_packages !== 'function' ||
      typeof e.scan_kv !== 'function' ||
      typeof e.scan_doc_class !== 'function' ||
      typeof e.scan_last_call !== 'function' ||
      typeof e.scan_defines !== 'function' ||
      typeof e.scan_geometry_places !== 'function' ||
      typeof e.scan_title_lines !== 'function' ||
      typeof e.scan_format !== 'function' ||
      typeof e.scan_thm_makers !== 'function' ||
      typeof e.scan_list_setup !== 'function' ||
      typeof e.scan_cmd_calls !== 'function'
    ) return false;
    x = e;
    lastSrc = null;
    return true;
  } catch (err) { return false; }
}

export function _dropEdits() { x = null; lastSrc = null; }
export function _setEditsExports(e) { x = e; lastSrc = null; }
