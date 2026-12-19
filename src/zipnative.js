// Hardened zip and XML core in Rust (rust/zip, built to tex/vendor/zip/rikuy-zip.wasm.b64,
// base64 text; RUST-PLAN B7). Used by src/docx.js (in the Word worker and node tests) and by
// src/app.js (project .zip import and export, without fetching JSZip from a CDN).
//
// Until the module is loaded, or where it fails or traps, the JavaScript fallback runs
// (unzipJS/zipJS/parseXmlJS in src/docx.js; JSZip fallback in src/app.js). A WebAssembly trap
// turns the module off for the session (zipStats.traps) and never breaks a caller. Structured
// errors on hostile or malformed zip/XML inputs return negative error codes and throw cleanly
// without disabling the module.

const decUtf8 = new TextDecoder('utf-8', { fatal: false });
const encUtf8 = new TextEncoder();

let x = null;
export const zipStats = { calls: 0, traps: 0, zipReads: 0, zipWrites: 0, xmlParses: 0, bytesIn: 0, bytesOut: 0 };
export const zipOn = () => !!x;
export const zipOff = () => { x = null; };

const off = () => { x = null; zipStats.traps++; };

export class ZipError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'ZipError';
    this.code = code;
  }
}

const ZIP_ERRS = {
  [-2]: ['CORRUPT', 'invalid or corrupted zip archive'],
  [-3]: ['BAD_ZIP64', 'a ZIP64 size with no ZIP64 field'],
  [-4]: ['TOO_MANY_ENTRIES', 'too many entries'],
  [-5]: ['TOO_LARGE_TOTAL', 'uncompressed size exceeds limit'],
  [-6]: ['UNSUPPORTED_METHOD', 'unsupported compression method'],
  [-7]: ['ENCRYPTED', 'encrypted zip entry'],
};

function dosTimeDate(d) {
  const dt = d instanceof Date ? d : new Date(Date.UTC(2000, 0, 1));
  const yr = Math.max(1980, Math.min(2107, dt.getUTCFullYear()));
  const dosTime = ((dt.getUTCHours() & 0x1f) << 11) | ((dt.getUTCMinutes() & 0x3f) << 5) | ((dt.getUTCSeconds() >> 1) & 0x1f);
  const dosDate = (((yr - 1980) & 0x7f) << 9) | (((dt.getUTCMonth() + 1) & 0x0f) << 5) | (dt.getUTCDate() & 0x1f);
  return [dosTime, dosDate];
}

function u16ToString(arr, off, len) {
  if (len === 0) return '';
  if (len <= 4096) return String.fromCharCode.apply(null, arr.subarray(off, off + len));
  let s = '';
  for (let i = 0; i < len; i += 4096) {
    s += String.fromCharCode.apply(null, arr.subarray(off + i, off + Math.min(len, i + 4096)));
  }
  return s;
}

export function nativeCrc32(bytes) {
  if (!x) return null;
  if (!(bytes instanceof Uint8Array)) bytes = new Uint8Array(bytes);
  const n = bytes.length;
  try {
    const p = x.prep(n);
    if (!p) return null;
    if (n > 0) new Uint8Array(x.memory.buffer, p, n).set(bytes);
    return x.crc32_buf(n) >>> 0;
  } catch (e) { off(); return null; }
}

// Read any zip archive into [{ name, dir, data }]. Throws ZipError on hostile/corrupt zip;
// returns null if the Wasm module is off, OOM, or trapped (caller falls back to JS).
export function nativeUnzipRaw(bytes, lim = {}) {
  if (!x) return null;
  if (!(bytes instanceof Uint8Array)) bytes = new Uint8Array(bytes);
  const n = bytes.length;
  const maxEntries = lim.maxEntries != null ? (lim.maxEntries >>> 0) : 50000;
  const maxTotal = lim.maxTotal != null ? lim.maxTotal : 1.5e9;
  const maxTotalLo = (maxTotal >>> 0);
  const maxTotalHi = Math.floor(maxTotal / 0x100000000) >>> 0;
  let rc;
  try {
    const p = x.prep(n);
    if (!p) return null;
    if (n > 0) new Uint8Array(x.memory.buffer, p, n).set(bytes);
    rc = x.zip_read(n, maxEntries, maxTotalLo, maxTotalHi, lim.partial ? 1 : 0);
  } catch (e) { off(); return null; }
  if (rc === -1) return null;
  if (rc < 0) {
    const info = ZIP_ERRS[rc] || ['CORRUPT', 'invalid zip archive'];
    throw new ZipError(info[0], info[1]);
  }
  const partial = (rc & 0x40000000) !== 0;
  const count = rc & 0x3fffffff;
  const mem = x.memory.buffer;
  const inPtr = x.prep(0); // IN_BASE (unchanged since cap >= n)
  const outPtr = x.out();
  const auxPtr = x.aux();
  const idx = new Uint32Array(mem, auxPtr, count * 5);
  const entries = new Array(count);
  let totalOut = 0;
  for (let i = 0; i < count; i++) {
    const b = i * 5;
    const nameOff = idx[b], nameLen = idx[b + 1];
    const dataOff = idx[b + 2], dataLen = idx[b + 3];
    const flags = idx[b + 4];
    const name = decUtf8.decode(new Uint8Array(mem, inPtr + nameOff, nameLen));
    const data = dataLen > 0 ? new Uint8Array(mem, outPtr + dataOff, dataLen).slice() : new Uint8Array(0);
    entries[i] = { name, dir: (flags & 1) !== 0, data };
    totalOut += dataLen;
  }
  zipStats.calls++;
  zipStats.zipReads++;
  zipStats.bytesIn += n;
  zipStats.bytesOut += totalOut;
  if (partial) entries.partial = true;
  return entries;
}

// Write a zip archive from [{ name, data, level }]. Returns Uint8Array, or null if off/OOM/trapped.
export function nativeZipRaw(entries, opts = {}) {
  if (!x) return null;
  const count = entries.length;
  if (count > 65535) return null;
  const encNames = new Array(count);
  const rawDatas = new Array(count);
  let totalIn = 4;
  for (let i = 0; i < count; i++) {
    const e = entries[i];
    const nb = encUtf8.encode(e.name);
    if (nb.length > 65535) return null;
    const db = e.data instanceof Uint8Array ? e.data : (typeof e.data === 'string' ? encUtf8.encode(e.data) : new Uint8Array(e.data));
    encNames[i] = nb;
    rawDatas[i] = db;
    totalIn += 12 + nb.length + db.length;
  }
  const [dosTime, dosDate] = dosTimeDate(opts.mtime);
  let rc;
  try {
    const p = x.prep(totalIn);
    if (!p) return null;
    const mem = new Uint8Array(x.memory.buffer, p, totalIn);
    const dv = new DataView(x.memory.buffer, p, totalIn);
    dv.setUint32(0, count, true);
    let pos = 4;
    for (let i = 0; i < count; i++) {
      const nb = encNames[i], db = rawDatas[i];
      const level = entries[i].level != null ? (entries[i].level >>> 0) : 6;
      dv.setUint32(pos, nb.length, true);
      dv.setUint32(pos + 4, db.length, true);
      dv.setUint32(pos + 8, level, true);
      pos += 12;
      mem.set(nb, pos); pos += nb.length;
      mem.set(db, pos); pos += db.length;
    }
    rc = x.zip_write(totalIn, dosTime, dosDate);
  } catch (e) { off(); return null; }
  if (rc < 0) return null;
  const out = new Uint8Array(x.memory.buffer, x.out(), rc).slice();
  zipStats.calls++;
  zipStats.zipWrites++;
  zipStats.bytesIn += totalIn;
  zipStats.bytesOut += rc;
  return out;
}

// Parse XML into { n, a, c } matching src/docx.js parseXmlJS identically.
export function nativeParseXml(src, lim, strict = false) {
  if (!x || typeof src !== 'string') return null;
  const maxXml = lim && lim.xml != null ? lim.xml : 64e6;
  const maxDepth = lim && lim.depth != null ? lim.depth : 400;
  if (src.length > maxXml) throw new Error('A part of the file is too large.');
  const n = src.length;
  let rc;
  try {
    const p = x.prep(n * 2);
    if (!p) return null;
    if (n > 0) {
      const buf = new Uint16Array(x.memory.buffer, p, n);
      for (let i = 0; i < n; i++) buf[i] = src.charCodeAt(i);
    }
    rc = x.xml_parse(n, maxXml >>> 0, maxDepth >>> 0, strict ? 1 : 0);
  } catch (e) { off(); return null; }
  if (rc === -1) return null;
  if (rc === -3) throw new Error('A part of the file is too large.');
  if (rc === -4) throw new Error('The file declares a DTD, which a Word file never needs; it is refused.');
  if (rc === -5) throw new Error('The file nests its parts too deeply.');
  if (rc === -6) throw new Error('A part of the file is not well formed XML.');
  if (rc < 0) return null;

  const mem = x.memory.buffer;
  const ops = new Int32Array(mem, x.out(), rc);
  const auxLen = x.aux_len();
  const aux = auxLen > 0 ? new Uint16Array(mem, x.aux(), auxLen) : null;

  const root = { n: '#doc', a: {}, c: [] };
  const stack = [root];
  let q = 0;
  while (q < rc) {
    const op = ops[q++];
    if (op === 1 || op === 2) { // OP_OPEN or OP_SELF
      const ns = ops[q++], ne = ops[q++], na = ops[q++];
      const a = {};
      for (let k = 0; k < na; k++) {
        const ans = ops[q++], ane = ops[q++], avs = ops[q++], ave = ops[q++];
        a[src.slice(ans, ane)] = avs < 0 ? u16ToString(aux, -1 - avs, ave) : src.slice(avs, ave);
      }
      const el = { n: src.slice(ns, ne), a, c: [] };
      stack[stack.length - 1].c.push(el);
      if (op === 1) stack.push(el);
    } else if (op === 3) { // OP_CLOSE
      stack.pop();
    } else if (op === 4) { // OP_TEXT
      const ts = ops[q++], te = ops[q++];
      stack[stack.length - 1].c.push(ts < 0 ? u16ToString(aux, -1 - ts, te) : src.slice(ts, te));
    }
  }

  zipStats.calls++;
  zipStats.xmlParses++;
  zipStats.bytesIn += n * 2;
  return root;
}

// bytes: the module. Resolves to true when it runs.
// (o.exports: the tests' hook, a module's exports with a call swapped to trap)
export async function loadZip(bytes, o) {
  try {
    const { instance } = await WebAssembly.instantiate(bytes, {});
    const e = o && o.exports ? o.exports : instance.exports;
    for (const f of ['prep', 'out', 'aux', 'aux_len', 'zip_read', 'zip_write', 'xml_parse', 'crc32_buf']) {
      if (typeof e[f] !== 'function') return false;
    }
    if (!(e.memory instanceof WebAssembly.Memory)) return false;
    x = e;
    return true;
  } catch (e) { return false; }
}
