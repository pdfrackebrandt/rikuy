// Rikuy's TeX engine worker: TeX Live 2026's pdfTeX, XeTeX (+ xdvipdfmx) and LuaHBTeX (the
// BusyTeX WebAssembly build) running over a TeX tree that is fetched in packs only when a file
// is first read, with shell escape answered by shell.js and the programs in tools.js.
//
// Files this worker expects next to it (see build_tree.py):
//   busytex.js, shell.js, tools.js, fflate.js, and the tools' own scripts (gs.js, gnuplot.js, pyodide.js)
//   tree.wasm   the index: { v, wasm: [chunk...], packs: [{f, z, n, h}], files: [[path, size, pack, off, zlen?, kind?]],
//               provides: {package: [packs]}, biber, tools }
//   w-*.wasm    the engine, gzipped and cut under the artifact's per-file limit
//   p-*.wasm    packs: gzip of the concatenated files (Type 1 fonts stored decrypted, kind 1)
//   b-*, t-*    biber and the shell's programs, fetched on first use
// Every file travels as a WebAssembly module with one custom section (see unwrap()).
// Messages in:  {init, base, mirror, env}, {compile: {id, project, files, main, engine, shellEscape, untrusted, clean, bibSig}},
//               {prefetch: [packs]}, {keep: {folders}} (packs kept for offline use, not unpacked),
//               {exec: {args, files, read, list}} (build scripts and tests), {shell} (one program
//               through the shell, for tests)
// Messages out: {status}, {ready}, {result}, {kept}, {execResult}, {shellResult}, {error}
//               ({status: 'format', note}: a preamble's format was made or refused, see PRE)

/* global busytex, fflate */
// The page starts this worker from a small blob script (blob workers take the page's own
// security policy, which allows WebAssembly) and tells it where its files live.
const HERE = self.__galleyBase || new URL('.', self.location.href).href;
importScripts(HERE + 'busytex.js', HERE + 'fflate.js', HERE + 'shell.js', HERE + 'tools.js');

const PROJECT = '/home/web_user/project';
const FMT = {
  pdflatex: '/texlive/texmf-dist/texmf-var/web2c/pdftex/pdflatex.fmt',
  xelatex: '/texlive/texmf-dist/texmf-var/web2c/xetex/xelatex.fmt',
  lualatex: '/texlive/texmf-dist/texmf-var/web2c/luahbtex/luahblatex.fmt'
};
// every directory of the tree gets this mtime, so caches made at build time (fontconfig's)
// match what the worker's file system reports
const TREE_MTIME = 1700000000000;
const ENV = {
  TEXMFDIST: '/texlive/texmf-dist:/texmf/texmf-dist',
  TEXMFVAR: '/texlive/texmf-dist/texmf-var',
  TEXMFCACHE: '/texlive/texmf-dist/texmf-var',
  TEXMFCNF: '/texlive/texmf-dist/web2c',
  FONTCONFIG_PATH: '/texlive',
  FONTCONFIG_FILE: '/texlive/fonts.conf',
  ICU_DATA: '/texlive/',
  TEXLIVE_REMOTE_ENDPOINT: '',
  // TeX Live's list of programs restricted shell escape may run, and xindy: here it reads and
  // writes the project's files only, as makeindex does
  shell_escape_commands: 'bibtex,bibtex8,extractbb,gregorio,kpsewhich,l3sys-query,latexminted,makeindex,memoize-extract.pl,memoize-extract.py,repstopdf,r-mpost,texindy,texosquery-jre8,xindy'
};
const MEM_HEADER = 2 ** 26;
// intermediate files kept between compiles, so an edit usually needs one pass, not three
const KEEP = /\.(aux|bbl|blg|toc|lof|lot|out|nav|snm|vrb|bcf|run\.xml|idx|ind|ilg|glo|gls|glg|acn|acr|alg|nlo|nls|loa|thm|brf|fls|synctex\.gz|mw|pygtex|pygstyle|minted|table|gnuplot)$/i;

const post = (m, t) => postMessage(m, t || []);
const status = (s, extra) => { if (!QUIET) post({ status: s, ...(extra || {}) }); };

let INDEX = null;
let INDEX_PATHS = new Set();
let BASE = HERE;
let M = null; // the TeX instance running now (MAIN, or a second one while TeX runs TeX)
let MAIN = null; // the first: the one whose file system holds the tree and the projects
const packs = new Map(); // pack number -> Uint8Array (decompressed)
const pending = new Map(); // pack number -> Promise
let readLog = null; // Set of paths read during the current compile (for diagnostics)
const usedPacks = new Set();
let netBytes = 0;

// ---- cache (IndexedDB), so a second session starts without the network ----------------
let dbp = null;
function db() {
  if (dbp) return dbp;
  dbp = new Promise((resolve) => {
    let r;
    try { r = indexedDB.open('galley-tex', 1); } catch (e) { resolve(null); return; }
    r.onupgradeneeded = () => { r.result.createObjectStore('blobs'); };
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => resolve(null);
    r.onblocked = () => resolve(null);
  });
  return dbp;
}
async function cacheGet(key) {
  const d = await db();
  if (!d) return null;
  return new Promise((resolve) => {
    try {
      const q = d.transaction('blobs', 'readonly').objectStore('blobs').get(key);
      q.onsuccess = () => resolve(q.result || null);
      q.onerror = () => resolve(null);
    } catch (e) { resolve(null); }
  });
}
// resolves true once the value is written, false when the browser refused it (quota, storage off)
async function cachePut(key, val) {
  const d = await db();
  if (!d) return false;
  return new Promise((resolve) => {
    try {
      const t = d.transaction('blobs', 'readwrite');
      t.oncomplete = () => resolve(true);
      t.onerror = t.onabort = () => resolve(false);
      t.objectStore('blobs').put(val, key);
    } catch (e) { resolve(false); } // quota: fine
  });
}
async function cacheHas(key) {
  const d = await db();
  if (!d) return false;
  return new Promise((resolve) => {
    try {
      const q = d.transaction('blobs', 'readonly').objectStore('blobs').count(key);
      q.onsuccess = () => resolve(q.result > 0);
      q.onerror = () => resolve(false);
    } catch (e) { resolve(false); }
  });
}

// SHA-256, synchronous: mirror packs are read from inside TeX, which cannot wait for
// crypto.subtle. A pack's name in its index is the first 16 hex digits of the hash of its bytes
// (build_tree.py sha()), and the cache keeps packs under that name for every page of the site,
// so a mirror pack is checked against it before it is kept and again when it is read back: bytes
// from another mirror cannot be kept, and later used, under the name of a real pack.
const SHA_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]);
// Rust byte work (rust/bytes, RUST-PLAN B6): SHA-256, synchronous gunzip, and Type 1 ciphers.
// build.mjs stamps BYTES_INFO in dist/tex/engine.js; boot() fetches core/rikuy-bytes-<hash>.wasm,
// checks its SHA-256, and turns it on. A trap turns it off for the session and the JS runs.
const BYTES_INFO = /* __RIKUY_BYTES__ */ null;
let BYTES_WASM = null;
const bytesStats = { sha: 0, gz: 0, t1: 0, traps: 0 };
const bytesOff = () => { BYTES_WASM = null; bytesStats.traps++; };
const ASCII_DEC = new TextDecoder('ascii');

async function loadBytes(bytes, o) {
  try {
    const { instance } = await WebAssembly.instantiate(bytes, {});
    const e = o && o.exports ? o.exports : instance.exports;
    for (const f of ['prep', 'out', 'sha256', 'gunzip', 't1x_restore']) {
      if (typeof e[f] !== 'function') return false;
    }
    if (!(e.memory instanceof WebAssembly.Memory)) return false;
    BYTES_WASM = e;
    return true;
  } catch (err) {
    BYTES_WASM = null;
    return false;
  }
}
function unloadBytes() { BYTES_WASM = null; }

async function loadBytesLater() {
  if (BYTES_WASM || !BYTES_INFO || !BYTES_INFO.file || !BYTES_INFO.sha256) return !!BYTES_WASM;
  try {
    const url = new URL('../' + BYTES_INFO.file, HERE).href;
    const r = await fetch(url, { credentials: 'same-origin' });
    if (!r.ok) return false;
    const bytes = new Uint8Array(await r.arrayBuffer());
    let h;
    if (self.crypto && self.crypto.subtle) {
      h = [...new Uint8Array(await self.crypto.subtle.digest('SHA-256', bytes))].map((b) => b.toString(16).padStart(2, '0')).join('');
    } else {
      h = sha256hexJS(bytes);
    }
    if (h !== BYTES_INFO.sha256) return false;
    return await loadBytes(bytes);
  } catch (e) { return false; }
}

function sha256hexJS(bytes) {
  const n = bytes.length, total = Math.ceil((n + 9) / 64) * 64;
  const m = new Uint8Array(total);
  m.set(bytes);
  m[n] = 0x80;
  const dv = new DataView(m.buffer);
  dv.setUint32(total - 8, Math.floor(n / 0x20000000)); // the length in bits, big-endian
  dv.setUint32(total - 4, (n << 3) >>> 0);
  const H = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
  const W = new Uint32Array(64);
  for (let o = 0; o < total; o += 64) {
    for (let i = 0; i < 16; i++) W[i] = dv.getUint32(o + i * 4);
    for (let i = 16; i < 64; i++) {
      const x = W[i - 15], y = W[i - 2];
      W[i] = W[i - 16] + (((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3)) + W[i - 7] + (((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10));
    }
    let a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
    for (let i = 0; i < 64; i++) {
      const t1 = (h + (((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7))) + ((e & f) ^ (~e & g)) + SHA_K[i] + W[i]) | 0;
      const t2 = ((((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10))) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    H[0] += a; H[1] += b; H[2] += c; H[3] += d; H[4] += e; H[5] += f; H[6] += g; H[7] += h;
  }
  return Array.from(H, (x) => x.toString(16).padStart(8, '0')).join('');
}
function sha256hex(bytes) {
  if (BYTES_WASM && ArrayBuffer.isView(bytes) && bytes.BYTES_PER_ELEMENT === 1) {
    const n = bytes.length;
    try {
      const p = BYTES_WASM.prep(n);
      if (p) {
        if (n > 0) new Uint8Array(BYTES_WASM.memory.buffer, p, n).set(bytes);
        if (BYTES_WASM.sha256(n) === 64) {
          bytesStats.sha++;
          return ASCII_DEC.decode(new Uint8Array(BYTES_WASM.memory.buffer, BYTES_WASM.out(), 64));
        }
      }
    } catch (err) { bytesOff(); }
  }
  return sha256hexJS(bytes);
}
const packOk = (z, h) => typeof h === 'string' && sha256hex(z).slice(0, 16) === h;

function gunzipSync(bytes) {
  if (BYTES_WASM && ArrayBuffer.isView(bytes) && bytes.BYTES_PER_ELEMENT === 1) {
    const n = bytes.length;
    let len = -1;
    try {
      const p = BYTES_WASM.prep(n);
      if (p) {
        if (n > 0) new Uint8Array(BYTES_WASM.memory.buffer, p, n).set(bytes);
        len = BYTES_WASM.gunzip(n);
      }
    } catch (err) { bytesOff(); len = -1; }
    if (len === -2) throw new Error('invalid gzip');
    if (len >= 0) {
      const out = new Uint8Array(len);
      if (len > 0) out.set(new Uint8Array(BYTES_WASM.memory.buffer, BYTES_WASM.out(), len));
      bytesStats.gz++;
      return out;
    }
  }
  return fflate.gunzipSync(bytes);
}

async function gunzip(bytes) {
  if (typeof DecompressionStream !== 'undefined') {
    const s = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Uint8Array(await new Response(s).arrayBuffer());
  }
  return gunzipSync(bytes);
}

// Packs travel wrapped as WebAssembly modules (a header and one custom section); this returns
// the bytes inside.
function unwrap(b) {
  if (!(b[0] === 0 && b[1] === 0x61 && b[2] === 0x73 && b[3] === 0x6d)) return b;
  let i = 9; // magic, version, section id
  const leb = () => { let n = 0, shift = 0, x; do { x = b[i++]; n += (x & 0x7f) * 2 ** shift; shift += 7; } while (x & 0x80); return n; };
  leb(); // section size
  const nameLen = leb();
  i += nameLen;
  return b.subarray(i);
}

async function fetchBytes(url, onProgress) {
  const r = await fetch(url);
  if (!r.ok) throw new Error('Could not load ' + url + ' (HTTP ' + r.status + ')');
  if (!onProgress || !r.body) { const b = new Uint8Array(await r.arrayBuffer()); netBytes += b.length; return unwrap(b); }
  const reader = r.body.getReader();
  const parts = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value); got += value.length; netBytes += value.length;
    onProgress(got);
  }
  const out = new Uint8Array(got);
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return unwrap(out);
}

// ---- packs ---------------------------------------------------------------------------
function packInfo(n) { return INDEX.packs[n]; }

async function loadPackAsync(n) {
  if (packs.has(n)) return packs.get(n);
  if (pending.has(n)) return pending.get(n);
  const P = packInfo(n);
  const job = (async () => {
    let z = await cacheGet('p:' + P.h);
    if (!z) { z = await fetchBytes(P.f); cachePut('p:' + P.h, z); }
    const raw = await gunzip(z);
    packs.set(n, raw);
    pending.delete(n);
    return raw;
  })();
  pending.set(n, job);
  return job;
}

// The packs "Make available offline" keeps (src/pwa.js): the core packs and every pack holding a
// file under one of the given folders of texmf-dist. A folder is a path inside the tree, never
// outside it; the result is pack numbers of this index, so a page cannot name other files.
// An entry ending in * names the files of a folder that start so (cm-super is 29 MB, and a
// paper reads a few of its families): folder/sfrm* is sfrm0500.pfb to sfrm3583.pfb.
function keepPlan(folders) {
  const pre = [];
  for (const f of folders || []) {
    const some = /[^/*]\*$/.test(String(f));
    const p = String(f).replace(/\*$/, '').replace(/^\/+|\/+$/g, '');
    if (p && !p.split('/').some((x) => x === '..' || x === '.' || x === '' || x.includes('*'))) pre.push('/texlive/texmf-dist/' + p + (some ? '' : '/'));
  }
  // (and ICU's data, which XeTeX reads as it starts: every start fetched it before XeTeX was
  // warmed only when it runs, so a copy kept for offline use had it)
  const want = new Set(INDEX.core || []);
  if (icuPack() != null) want.add(icuPack());
  for (const f of INDEX.files) if (pre.some((p) => f[0].startsWith(p))) want.add(f[2]);
  return [...want].sort((a, b) => a - b);
}
// Fetches the planned packs this browser does not keep yet into the cache, as they come, without
// unpacking them (a compile unpacks what it reads); a second session, or the service worker
// answering TeX's synchronous reads while offline, finds them there.
async function keep(folders) {
  const plan = keepPlan(folders);
  const total = plan.reduce((s, n) => s + INDEX.packs[n].z, 0);
  let got = 0, fetched = 0;
  const todo = [];
  for (const n of plan) { if (await cacheHas('p:' + INDEX.packs[n].h)) got += INDEX.packs[n].z; else todo.push(n); }
  status('keep', { got, total });
  let i = 0;
  const lane = async () => {
    while (i < todo.length) {
      const P = INDEX.packs[todo[i++]];
      const z = await fetchBytes(P.f);
      if (!(await cachePut('p:' + P.h, z))) throw new Error('this browser has no room left to keep them');
      got += P.z; fetched += z.length;
      status('keep', { got, total });
    }
  };
  await Promise.all([lane(), lane(), lane(), lane()]);
  return { packs: plan.length, total, fetched, plan };
}

// What one compile read and could not load, by pack number (compile() empties both).
const jobPacks = new Set();
const packMissed = new Set();
// whether the job's own files have Chinese, Arabic or other such text or name those fonts and
// packages, or name one of the large font families that share their packs (build_tree.py
// LARGE_ONLY): where a copy lacks those packs, such a job is told so (unkeptScripts), not that a
// file is missing
let jobScripts = false;
const SCRIPTS_RE = /[\u0590-\u05FF\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\u0900-\u0DFF\u0E00-\u0E7F\u1100-\u11FF\u2E80-\u2FDF\u3040-\u30FF\u3130-\u318F\u3400-\u4DBF\u4E00-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF\uFB1D-\uFDFF\uFE70-\uFEFF]|ctex|xeCJK|CJK|[Aa]miri|[Ff]andol|arphic|\b(?:gbsn|gkai|bsmi|bkai)\b|zhnumber|xpinyin|Noto ?(?:Serif|Sans|Nastaliq)|Harano ?Aji|Nanum|kotex|oblivoir|pmhanguljamo|[Ll]ibertinus|\b[Dd]roid ?(?:[Ss]ans|[Ss]erif|[Mm]ono)?|\bfbb\b|frcursive|[Bb]askervald|FdSymbol|utfsym/;
// The folder of the tree a pack holds, as build_tree.py grouped the files ('core' for the packs
// loaded at start): what the page shows for a pack, and what src/pwa.js lists.
function packFolder(n) {
  if ((INDEX.core || []).includes(n)) return 'core';
  const f = INDEX.files.find((x) => x[2] === n);
  if (!f) return 'pack ' + n;
  const t = f[0].replace(/^\/texlive\/texmf-dist\//, '').replace(/^\//, '').split('/');
  return t.slice(0, Math.max(1, Math.min(t.length - 1, t[0] === 'fonts' ? 4 : t[0] === 'tex' ? 3 : 2))).join('/');
}

// (a large folder is cut into several packs: the first file's name tells them apart)
function packFirst(n) {
  const f = INDEX.files.find((x) => x[2] === n);
  return f ? f[0].slice(f[0].lastIndexOf('/') + 1) : '';
}

// Called from inside TeX (synchronously) when it opens a file whose pack is not here yet.
function loadPackSync(n) {
  if (packs.has(n)) return packs.get(n);
  const P = packInfo(n);
  status('fetch', { pack: n, bytes: P.z });
  const x = new XMLHttpRequest();
  x.open('GET', P.f, false);
  x.responseType = 'arraybuffer';
  // Without a network (and the pack not kept) send() throws. TeX stops there, in the middle of
  // a page; the compile says which folders were missing rather than hand over half a PDF.
  // The same for bytes that do not unpack (a transfer cut short): they are not kept either.
  let failed = '', z = null, raw = null;
  try { x.send(); if (x.status !== 200) failed = 'HTTP ' + x.status; } catch (e) { failed = 'no network'; }
  if (!failed) {
    try { z = unwrap(new Uint8Array(x.response)); raw = gunzipSync(z); } catch (e) { failed = 'does not unpack'; }
  }
  if (failed) { packMissed.add(n); throw new Error('pack ' + P.f + ' ' + failed); }
  // a later pass of the same compile that gets the pack after all has what it needs
  packMissed.delete(n);
  netBytes += z.length;
  cachePut('p:' + P.h, z);
  packs.set(n, raw);
  return raw;
}

// Type 1 fonts travel decrypted (encrypted bytes do not compress); this puts both ciphers
// back, giving the original .pfb byte for byte. Layout: "T1X1", segment count, then per
// segment its type, length, the glyph programs' positions and the bytes (see build_tree.py).
function t1xRestoreJS(x) {
  let i = 4;
  const uv = () => { let n = 0, sh = 0, c; do { c = x[i++]; n += (c & 0x7f) * 2 ** sh; sh += 7; } while (c & 0x80); return n; };
  const enc = (buf, a, n, r) => {
    for (let k = a, e = a + n; k < e; k++) { const c = buf[k] ^ (r >> 8); buf[k] = c; r = ((c + r) * 52845 + 22719) & 0xffff; }
  };
  const segs = [];
  let total = 0;
  for (let s = uv(); s > 0; s--) {
    const t = x[i++], n = uv(), nr = uv();
    const ranges = [];
    let prev = 0;
    for (let k = 0; k < nr; k++) { const a = prev + uv(), len = uv(); ranges.push(a, len); prev = a + len; }
    segs.push({ t, d: x.subarray(i, i + n), ranges });
    i += n;
    total += t === 3 ? 2 : 6 + n;
  }
  const out = new Uint8Array(total);
  let o = 0;
  for (const { t, d, ranges } of segs) {
    out[o] = 0x80; out[o + 1] = t;
    if (t === 3) { o += 2; continue; }
    const n = d.length;
    out[o + 2] = n & 255; out[o + 3] = (n >>> 8) & 255; out[o + 4] = (n >>> 16) & 255; out[o + 5] = (n >>> 24) & 255;
    o += 6;
    out.set(d, o);
    if (t === 2) {
      for (let k = 0; k < ranges.length; k += 2) enc(out, o + ranges[k], ranges[k + 1], 4330);
      enc(out, o, n, 55665);
    }
    o += n;
  }
  return out;
}

function t1xRestore(x) {
  if (BYTES_WASM && ArrayBuffer.isView(x) && x.BYTES_PER_ELEMENT === 1) {
    const n = x.length;
    let len = -1;
    try {
      const p = BYTES_WASM.prep(n);
      if (p) {
        if (n > 0) new Uint8Array(BYTES_WASM.memory.buffer, p, n).set(x);
        len = BYTES_WASM.t1x_restore(n);
      }
    } catch (err) { bytesOff(); len = -1; }
    if (len === -2) throw new Error('invalid T1X1');
    if (len >= 0) {
      const out = new Uint8Array(len);
      if (len > 0) out.set(new Uint8Array(BYTES_WASM.memory.buffer, BYTES_WASM.out(), len));
      bytesStats.t1++;
      return out;
    }
  }
  return t1xRestoreJS(x);
}

// ---- the TeX tree as lazy MEMFS files ------------------------------------------------
function populate(Module) {
  const FS = Module.FS;
  // FS.createFile and FS.mkdir resolve the whole path again for every name and, to learn that
  // the name is free, have the lookup fail, which builds an error with its stack: 1.4 s of a
  // session's start for the tree. The file system's own createNode, given the folder's node,
  // makes the same nodes (a folder with mode 0777 as mkdir gives it, a regular file with 0777
  // as createFile(.., true, true) does).
  const MEMFS = FS.root && FS.root.mount && FS.root.mount.type;
  const direct = !!(MEMFS && typeof MEMFS.createNode === 'function' && FS.root.contents);
  const has = Object.prototype.hasOwnProperty;
  const dirs = new Map([['/', FS.root]]); // folder -> its node
  const dirNode = (d) => {
    let n = dirs.get(d);
    if (n !== undefined) return n;
    const cut = d.lastIndexOf('/');
    const parent = dirNode(d.slice(0, cut) || '/'), name = d.slice(cut + 1);
    if (direct && cut >= 0 && parent && !parent.mounted) {
      n = has.call(parent.contents, name) ? parent.contents[name] : MEMFS.createNode(parent, name, 16895, 0);
      if (!FS.isDir(n.mode)) n = null; // a file of that name: nothing goes under it
    } else {
      try { FS.mkdir(d); } catch (e) { /* exists */ }
      try { n = FS.lookupPath(d).node; } catch (e) { n = null; }
    }
    dirs.set(d, n);
    return n;
  };
  for (const [path, size, pack, off, zlen, kind] of INDEX.files) {
    const cut = path.lastIndexOf('/');
    const dir = path.slice(0, cut) || '/';
    const parent = dirNode(dir);
    let node;
    if (direct && cut >= 0 && parent && !parent.mounted) {
      const name = path.slice(cut + 1);
      if (!name || has.call(parent.contents, name)) continue; // there already
      node = MEMFS.createNode(parent, name, 33279, 0);
    } else {
      try { node = FS.createFile(dir, path.slice(cut + 1), {}, true, true); } catch (e) { continue; }
    }
    node.atime = node.mtime = node.ctime = TREE_MTIME; // stable across sessions, so caches keyed on it stay valid
    let data = null;
    Object.defineProperty(node, 'contents', {
      configurable: true,
      enumerable: true,
      get() {
        if (data === null) {
          let raw;
          try { raw = loadPackSync(pack); } catch (e) {
            // A Chinese or Arabic pack this copy does not carry (x: the artifact has no room),
            // asked for by a document with no such text: XeTeX goes through every font of the
            // tree when a font name is unknown. The file is not there, as before those fonts
            // were added, and TeX goes on to say which name it did not find.
            if (packInfo(pack).x && !jobScripts) { packMissed.delete(pack); throw new FS.ErrnoError(44); }
            throw e;
          }
          data = kind === 1 ? t1xRestore(raw.subarray(off, off + zlen)) : raw.subarray(off, off + size);
          usedPacks.add(pack);
        }
        if (readLog) readLog.add(path);
        jobPacks.add(pack);
        return data;
      },
      set(v) { data = v; }
    });
    Object.defineProperty(node, 'usedBytes', {
      configurable: true,
      enumerable: true,
      get() { return data === null ? size : data.length; },
      set(v) { /* a lazy file is never resized */ }
    });
  }
  for (const n of dirs.values()) if (n) { n.atime = n.mtime = n.ctime = TREE_MTIME; n.timestamp = TREE_MTIME; }
  FS.mkdirTree(PROJECT);
  try { FS.mkdirTree('/texlive/fontconfig-cache'); } catch (e) { /* exists */ }
  if (MIRROR) mirrorPopulate(Module);
}

// ---- TeX instances ---------------------------------------------------------------------
// The first instance holds the TeX tree and the projects. TeX can run TeX (\write18{pdflatex
// ...}: TikZ's externalization, auto-pst-pdf, standalone's conversion, Asymptote's labels);
// the instance running then cannot start again, so a second one (a third for TeX run from that)
// is made from the same compiled engine and sees the same files through proxy mounts. M is
// whichever instance is running, so everything that reads TeX's memory or files follows it.
let engineModule = null;
const texPool = []; // by depth: texPool[0] = MAIN
let texDepth = 0;
async function newTeX(primary) {
  const out = { stdout: '', stderr: '' };
  const Module = {
    thisProgram: '/bin/busytex',
    noInitialRun: true,
    preRun: [() => {
      Object.assign(Module.ENV, ENV);
      if (primary) populate(Module);
      else { mountTeX(Module.FS); Module.FS.mkdirTree('/bin'); Module.FS.writeFile('/bin/busytex', ''); } // kpathsea starts from the program's own folder
    }],
    instantiateWasm(imports, ok) {
      // TeX's \write18, xdvipdfmx's calls to Ghostscript and every popen() arrive here
      imports.env.shell_escape_dispatch_js = (a, b) => (b < 0 ? pipeHook(a, b) : SHELL.dispatch(cstr(a), b > 1 ? cstr(b) : M.FS.cwd()));
      // kpathsea asks here for a file it did not find in the tree: the full TeX Live mirror
      imports.env.kpse_remote_fetch_js = (namePtr, format) => mirrorFetch(cstr(namePtr), format);
      WebAssembly.instantiate(engineModule, imports).then((inst) => {
        Module._galleyMalloc = inst.exports.malloc;
        Module._galleyStack = [inst.exports.emscripten_stack_get_current, inst.exports._emscripten_stack_restore];
        ok(inst);
      });
      return {};
    },
    print(...a) { out.stdout += a.join(' ') + '\n'; },
    printErr(...a) { out.stderr += a.join(' ') + '\n'; }
  };
  const T = await busytex(Module);
  T._out = out;
  T._galleyMalloc = Module._galleyMalloc;
  T._pipes = new Map();
  // The first runs set up state the C library keeps for good (stdio buffers, environment);
  // the heap is snapshotted after them and restored after every TeX run, as BusyTeX does.
  // XeTeX's is not among them: it is warmed the first time this instance runs XeTeX (xeWarm).
  const prev = M;
  M = T;
  try {
    warmRun(T, []);
    for (const a of ['pdftex', 'luahbtex', 'xdvipdfmx', 'bibtex8', 'kpsewhich']) warmRun(T, [a, '--version']); // not makeindex: it would read stdin
  } finally { M = prev; }
  keepHeap(T);
  const [spGet, spSet] = Module._galleyStack;
  if (typeof spGet !== 'function' || typeof spSet !== 'function') throw new Error('the TeX engine exports no stack pointer functions');
  T._sp0 = spGet(); T._spGet = spGet; T._stackRestore = spSet;
  return T;
}
// (true when the program ended as a program does: returned, or exit() thrown as ExitStatus; not
// when something it read threw, a pack that could not be loaded among them)
function warmRun(T, args) {
  let ok = true;
  try { T.callMain([...args]); } catch (e) { ok = typeof e === 'number' || !!(e && (e.name === 'ExitStatus' || e.status != null)); }
  try { T._flush_streams && T._flush_streams(); } catch (e) { /* ignore */ }
  return ok;
}
function keepHeap(T) {
  T._memHeader = Uint8Array.from(T.HEAPU8.subarray(0, MEM_HEADER));
  T.HEAPU8.fill(0, MEM_HEADER);
}
// XeTeX's warm run reads ICU's data (/texlive/icudt78l.dat, 5 MB, in a pack of 2.75 MB with
// fontconfig's caches): made at every start, it fetched that pack for documents that never run
// XeTeX. So XeTeX is warmed the first time an instance runs it, on top of the heap kept then, and
// the heap is kept again after it, as at the start: every later run starts from that heap.
const XETEX = /^xe(la)?tex(-dev)?$/;
// A warm run stopped short (ICU's pack not loaded: offline, its prefetch failed) is not kept: the
// heap goes back to the one kept before it and the next XeTeX run warms again; kept, it would be
// every later run's start, a XeTeX stopped in the middle of reading ICU's data.
function xeWarm() {
  if (M._xe) return;
  M._stackRestore(M._sp0);
  const icu = icuPack();
  const ok = warmRun(M, ['xetex', '--version']) && !(icu != null && packMissed.has(icu));
  for (const st of M.FS.streams || []) if (st && st.fd > 2) { try { M.FS.close(st); } catch (e) { /* already closed */ } }
  if (!ok) { M.HEAPU8.fill(0); M.HEAPU8.set(M._memHeader); M._stackRestore(M._sp0); return; }
  M._xe = true;
  keepHeap(M);
  M._sp0 = M._spGet();
}
// the pack holding ICU's data, fetched with a compile's packs when it runs XeTeX
function icuPack() {
  const f = INDEX.files.find((x) => /^\/texlive\/icudt\d+l\.dat$/.test(x[0]));
  return f ? f[2] : null;
}
// one more instance, for TeX run from the deepest one now (made between passes)
async function addTeXInstance() {
  if (texPool.length > 2) throw new Error('TeX runs TeX runs TeX: not deeper than that');
  status('tool-fetch', { tool: 'a second TeX' });
  texPool.push(await newTeX(false));
}
// TeX started from TeX's shell: the command line becomes the engine's, and the run happens on
// the instance one level down, in the folder it was started from
const TEX_PROGRAMS = {
  pdflatex: { prog: 'pdflatex', fmt: 'pdflatex' }, 'pdflatex-dev': { prog: 'pdflatex', fmt: 'pdflatex' },
  latex: { prog: 'pdflatex', fmt: 'pdflatex', dvi: true }, 'latex-dev': { prog: 'pdflatex', fmt: 'pdflatex', dvi: true },
  xelatex: { prog: 'xelatex', fmt: 'xelatex', xdv: true }, 'xelatex-dev': { prog: 'xelatex', fmt: 'xelatex', xdv: true },
  lualatex: { prog: 'luahblatex', fmt: 'lualatex', lua: true }, 'lualatex-dev': { prog: 'luahblatex', fmt: 'lualatex', lua: true },
  luahblatex: { prog: 'luahblatex', fmt: 'lualatex', lua: true }
};
function nestedTeX(argv, io, opts) {
  const name = argv[0].replace(/^.*\//, '');
  const P = TEX_PROGRAMS[name];
  if (!P) { io.err('rikuy: ' + name + ' (plain TeX) is not in this TeX tree\n'); SHELL.state.missing.add(name); return 127; }
  const depth = texDepth + 1;
  const T = texPool[depth];
  if (!T) { SHELL.state.need.add('tex'); io.err('rikuy: starting a second TeX, the pass runs again\n'); return 1; }
  const args = [P.prog];
  let pdfAfter = false;
  for (const a of argv.slice(1)) {
    if (/^--?(fmt|ini)\b/.test(a)) continue; // the format is ours
    if (/^--?output-format=pdf$/.test(a) && P.dvi) continue;
    if (/^--?no-pdf$/.test(a)) { pdfAfter = false; continue; }
    args.push(a);
  }
  if (P.dvi && !argv.some((a) => /^--?output-format=pdf$/.test(a))) args.splice(1, 0, '-output-format=dvi');
  if (P.xdv) { pdfAfter = !argv.some((a) => /^--?no-pdf$/.test(a)); args.splice(1, 0, '-no-pdf'); }
  if (P.lua) args.splice(1, 0, '--nosocket');
  args.splice(1, 0, '--fmt', FMT[P.fmt]);
  // kpathsea's search path by TeX Live's name for the program (see ENGINES), never a -dev one:
  // the format is the release kernel's
  if (!argv.some((a) => /^--?progname=/.test(a))) args.splice(1, 0, '-progname=' + name.replace(/-dev$/, '').replace(/^luahblatex$/, 'lualatex'));
  // shell escape as asked, else as this compile has it
  if (!argv.some((a) => /^--?(no-)?shell-(escape|restricted)$|^--?(dis|en)able-write18$/.test(a))) args.splice(1, 0, KPSE_VARS.shell_escape === 't' ? '-shell-escape' : '-shell-restricted');
  const jobname = (argv.find((a) => /^--?jobname=/.test(a)) || '').replace(/^--?jobname=/, '').replace(/^"|"$/g, '');
  const prev = M;
  let r;
  status('tool', { tool: name });
  M = T; texDepth = depth;
  const piped = opts && opts.stdin != null;
  // (XeTeX's warm run prints its version: here, on the terminal, before a pipe takes its output;
  // warmed by run() inside the pipe, the banner went to the reader ahead of TeX's answer)
  if (!T._xe && XETEX.test(P.prog)) xeWarm();
  flushProxyCache(T.FS);
  try {
    T.FS.chdir(io.env.cwd);
    if (piped) {
      // its terminal: what the caller wrote, then a line marking the end; its output: a file,
      // byte for byte as a pipe would carry it
      const FS = T.FS;
      FS.writeFile('/tmp/galley-stdin', opts.stdin + (!opts.stdin || opts.stdin.endsWith('\n') ? '' : '\n') + '\\immediate\\write16{' + PIPE_END + '}\n');
      FS.writeFile('/tmp/galley-stdout', '');
      FS.close(FS.streams[0]); FS.close(FS.streams[1]);
      FS.open('/tmp/galley-stdin', 'r'); FS.open('/tmp/galley-stdout', 'w');
      try { r = run(args, null, false); } finally {
        for (const fd of [0, 1]) { try { FS.close(FS.streams[fd]); } catch (e) { /* closed */ } }
        FS.open('/dev/stdin', 'r'); FS.open('/dev/stdout', 'w');
      }
      const all = new TextDecoder().decode(FS.readFile('/tmp/galley-stdout'));
      const k = all.indexOf(PIPE_END);
      r.stdout = k < 0 ? all : all.slice(0, all[k - 1] === '\n' ? k - 1 : k);
    } else r = run(args);
    // XeTeX's own call of xdvipdfmx (through a pipe): done here, as xelatex does it
    if (pdfAfter && r.code === 0) {
      const xdv = jobname ? jobname + '.xdv' : newestWith('.xdv', io.env.cwd);
      if (xdv && exists(io.env.cwd + '/' + xdv)) run(['xdvipdfmx', '-q', '-o', xdv.replace(/\.xdv$/, '.pdf'), xdv]);
    }
  } catch (e) {
    io.err(String((e && e.message) || e) + '\n'); r = { code: 1, stdout: '', stderr: '' };
  } finally { M = prev; texDepth = depth - 1; }
  if (r.stdout) io.out(r.stdout);
  if (r.code && r.stderr) io.err(r.stderr.slice(-2000));
  return r.code;
}
const PIPE_END = 'GALLEY-PIPE-END';
// a program asy keeps open (its LaTeX for label sizes, Ghostscript for texpath): run on all
// that was written to it so far (see native/patch_asy.py)
// Each run of the same session starts from the files there were when it opened (asy has already
// removed the .aux): what a run of TeX wrote is removed before the next, so all runs read the
// same. Only what TeX wrote: asy makes files between the runs (slidedemo's figures, each drawn
// by asy() and renamed to Pythagoras.pdf ...), and those were removed too, so the slides missed
// them.
const pipeSessions = new Map(); // command and folder -> names the session's runs of TeX made
// The same input gives the same output (asy asks for the same label in many pictures, and each
// figure starts from the same preamble), so answers are kept for the compile (pipeCache.clear()).
const pipeCache = new Map();
let pipeCacheSize = 0;
const PIPE_CACHE_MAX = 32 << 20; // characters
const pipeKey = (argv, cwd, input) => argv.join('\0') + '\0' + cwd + '\0' + input;
function pipeKeep(ck, out) {
  pipeCache.set(ck, out);
  pipeCacheSize += ck.length + out.length;
  for (const [k, v] of pipeCache) {
    if (pipeCacheSize <= PIPE_CACHE_MAX) break;
    pipeCache.delete(k); pipeCacheSize -= k.length + v.length;
  }
}
function texPipe(argv, input, cwd) {
  const key = argv.join('\0') + '\0' + cwd;
  const list = () => { try { return M.FS.readdir(cwd).filter((n) => n !== '.' && n !== '..'); } catch (e) { return []; } };
  if (!input || !pipeSessions.has(key)) pipeSessions.set(key, new Set());
  else for (const n of pipeSessions.get(key)) { try { M.FS.unlink(cwd + '/' + n); } catch (e) { /* gone, or a folder */ } }
  const before = new Set(list());
  let out = '';
  nestedTeX(argv, { env: { cwd }, out: (t) => { out += t; }, err: () => {} }, { stdin: input });
  const made = pipeSessions.get(key);
  for (const n of list()) if (!before.has(n)) made.add(n);
  return out;
}
function pipeProgram(argv, input, cwd) {
  const name = argv[0].replace(/^.*\//, '');
  const ck = pipeKey(argv, cwd, input);
  const hit = pipeCache.get(ck);
  if (hit !== undefined) { pipeCache.delete(ck); pipeCache.set(ck, hit); return hit; }
  // TeX's answer is kept only when it really ran: while anything is still to be loaded (a TeX
  // instance) the run is repeated after, and an empty answer kept would fail that rerun too
  if (TEX_PROGRAMS[name]) {
    const q = asyQuestion(input);
    if (asyRehearsal && q) { asyRehearsal.push({ argv, cwd, input, ...q }); return asyGuess(q.q); }
    const out = texPipe(argv, input, cwd);
    if (!SHELL.state.need.size) pipeKeep(ck, out);
    return out;
  }
  // not kept: what a program other than TeX prints depends on files the key does not hold
  // (texpath runs Ghostscript on <job>_.ps, one name for every label: kept, the second label got
  // the first one's outlines, fequlogo's formulas swapped places)
  return SHELL.run(argv, cwd, input).out;
}

// Asymptote asks its LaTeX for each label's size, one at a time, and each answer costs a run of
// TeX on all asy wrote before. So asy first runs as a rehearsal: questions not answered yet are
// written down and get a rough guess, and nothing is drawn (galleySystem fails). Then one run of
// TeX answers all of them, each in its place in what was written, and the real run of asy finds
// its answers ready. Labels that only the real sizes bring up are asked as before.
let asyRehearsal = null;
const Q_OPEN = '\\immediate\\write16{>galleyq<}\n', Q_CLOSE = '\\immediate\\write16{>galleyend<}\n';
function asyQuestion(input) {
  const a = input.lastIndexOf(Q_OPEN);
  if (a < 0 || !input.endsWith(Q_CLOSE)) return null;
  return { t: input.slice(0, a), q: input.slice(a + Q_OPEN.length, input.length - Q_CLOSE.length) };
}
function asyGuess(q) {
  let out = '>galleyq<\n';
  for (const m of q.matchAll(/\\setbox\\ASYbox=\\hbox\{([^\n]*)\}\n/g)) {
    const w = Math.max(1, m[1].replace(/\\[a-zA-Z]+|[{}$^_\s]/g, '').length) * 6;
    out += '>dim(' + w + '.0pt)dim\n>dim(8.0pt)dim\n>dim(2.0pt)dim\n';
  }
  return out + '>galleyend<\n';
}
function asyAnswerAll(asked) {
  // one run for each line of what was written: questions of one figure share it, each new
  // question comes after the last's (asy only adds to what it writes)
  const runs = [];
  for (const x of asked) {
    const r = runs[runs.length - 1];
    if (r && r.argv.join('\0') === x.argv.join('\0') && r.cwd === x.cwd && x.t.startsWith(r.t)) { r.items.push(x); r.t = x.t; }
    else runs.push({ argv: x.argv, cwd: x.cwd, t: x.t, items: [x] });
  }
  for (const r of runs) {
    let input = '', at = '';
    r.items.forEach((x, i) => {
      input += x.t.slice(at.length) + '\\immediate\\write16{>galleyq:' + i + '<}\n\\begingroup\n' + x.q + '\\endgroup\n\\immediate\\write16{>galleyend:' + i + '<}\n';
      at = x.t;
    });
    const out = texPipe(r.argv, input, r.cwd);
    r.items.forEach((x, i) => {
      const b = out.indexOf('>galleyq:' + i + '<'), e = out.indexOf('>galleyend:' + i + '<');
      if (b < 0 || e < b) return;
      const answer = out.slice(b + ('>galleyq:' + i + '<').length, e);
      if (/^! /m.test(answer)) return; // an error: asked on its own in the real run
      pipeKeep(pipeKey(x.argv, x.cwd, x.input), '>galleyq<' + answer + '>galleyend<\n');
    });
  }
}
function newestWith(ext, dir) {
  let best = null, t = -1;
  try { for (const n of M.FS.readdir(dir)) if (n.endsWith(ext)) { const m = M.FS.stat(dir + '/' + n).mtime; if (+m > t) { t = +m; best = n; } } } catch (e) { /* none */ }
  return best;
}

// ---- the full TeX Live mirror (Rikuy on its own site; see build_tree.py mirror) -----------
let MIRROR_URL = null;
let MIRROR = null;
let mirrorError = null;
const mirrorPacks = new Map();
async function loadMirror(url) {
  try {
    const raw = await gunzip(await fetchBytes(new URL('index.wasm', url).href));
    const index = JSON.parse(new TextDecoder().decode(raw));
    const byName = new Map();
    for (const f of index.files) { const b = f[0].slice(f[0].lastIndexOf('/') + 1); if (!byName.has(b)) byName.set(b, f); }
    MIRROR = { url, index, byName, hits: new Map() };
  } catch (e) { mirrorError = String(e.message || e); MIRROR = null; }
}
// the mirror's whole pdftex.map replaces the trimmed one, so its fonts are found by pdfTeX and
// xdvipdfmx like the local ones
function mirrorPopulate(Module) {
  const f = MIRROR.index.files.find((x) => x[0] === MIRROR.index.map);
  if (!f) return;
  const map = '/texlive/texmf-dist/texmf-var/fonts/map/pdftex/updmap/pdftex.map';
  try {
    const bytes = mirrorBytes(f);
    Module.FS.unlink(map); // a lazy node; replace it with a plain file
    Module.FS.writeFile(map, bytes);
  } catch (e) { mirrorError = 'full font map: ' + e.message; }
}
function mirrorPackSync(n) {
  if (mirrorPacks.has(n)) return mirrorPacks.get(n);
  const P = MIRROR.index.packs[n];
  status('fetch', { pack: 'mirror ' + n, bytes: P.z });
  const x = new XMLHttpRequest();
  x.open('GET', new URL(P.f, MIRROR.url).href, false);
  x.responseType = 'arraybuffer';
  x.send();
  if (x.status !== 200) throw new Error('mirror pack ' + P.f + ' HTTP ' + x.status);
  const z = unwrap(new Uint8Array(x.response));
  netBytes += z.length;
  if (!packOk(z, P.h)) throw new Error('mirror pack ' + P.f + ' does not match its hash');
  cachePut('m:' + P.h, z);
  const raw = gunzipSync(z);
  mirrorPacks.set(n, raw);
  return raw;
}
async function mirrorPackAsync(n) {
  if (mirrorPacks.has(n)) return;
  const P = MIRROR.index.packs[n];
  let z = await cacheGet('m:' + P.h);
  // what the cache holds is checked too: it may have been kept before packs were checked
  if (z && !packOk(z, P.h)) z = null;
  if (!z) {
    z = await fetchBytes(new URL(P.f, MIRROR.url).href);
    if (!packOk(z, P.h)) throw new Error('mirror pack ' + P.f + ' does not match its hash');
    cachePut('m:' + P.h, z);
  }
  mirrorPacks.set(n, await gunzip(z));
}
function mirrorBytes(f) {
  const [, size, pack, off, zlen, kind] = f;
  const raw = mirrorPackSync(pack);
  return kind === 1 ? t1xRestore(raw.subarray(off, off + zlen)) : raw.subarray(off, off + size).slice();
}
// kpathsea file formats (kpathsea/types.h) and the suffixes a bare name may need
const KPSE_SUFFIX = { 3: ['.tfm'], 4: ['.afm'], 6: ['.bib'], 7: ['.bst'], 11: ['.map'], 20: ['.ofm'], 23: ['.ovf'], 26: ['.tex', '.sty', '.cls'], 32: ['.pfb', '.pfa'],
  33: ['.vf'], 35: ['.ist'], 36: ['.ttf', '.ttc'], 44: ['.enc'], 45: [''], 47: ['.otf'], 51: ['.lua', '.luc'], 52: ['.fea'] };
function mirrorFetch(name, format) {
  if (preAsked && name) preAsked.add(name.slice(name.lastIndexOf('/') + 1));
  if (!MIRROR || !name || name.length > 255) return 0;
  const key = format + '/' + name;
  let path = MIRROR.hits.get(key);
  if (path === undefined) {
    path = null;
    const base = name.slice(name.lastIndexOf('/') + 1);
    for (const c of [base, ...(KPSE_SUFFIX[format] || []).map((e) => base + e)]) {
      const f = MIRROR.byName.get(c);
      if (!f) continue;
      try {
        const bytes = mirrorBytes(f);
        const p = f[0];
        MAIN.FS.mkdirTree(p.slice(0, p.lastIndexOf('/')));
        MAIN.FS.writeFile(p, bytes);
        // keep the tree's directory times, which font caches are keyed on
        for (let d = p.slice(0, p.lastIndexOf('/')); d.length > 1; d = d.slice(0, d.lastIndexOf('/'))) {
          try { const nd = MAIN.FS.lookupPath(d).node; nd.mtime = nd.atime = nd.ctime = TREE_MTIME; } catch (e) { break; }
        }
        path = p;
        if (readLog) readLog.add(p);
      } catch (e) {
        // say why in TeX's output: without it a pack refused for its hash looked like a missing file
        path = null;
        try { M._out.stdout += 'Rikuy: ' + c + ' was not loaded from the TeX Live mirror: ' + String((e && e.message) || e) + '\n'; } catch (e2) { }
      }
      break;
    }
    MIRROR.hits.set(key, path);
  }
  if (!path || !M._galleyMalloc) return 0;
  const b = new TextEncoder().encode(path);
  const ptr = M._galleyMalloc(b.length + 1);
  M.HEAPU8.set(b, ptr);
  M.HEAPU8[ptr + b.length] = 0;
  return ptr;
}

async function boot(base) {
  BASE = base;
  status('index');
  const bytesP = loadBytesLater();
  // a build of the page alone (npm run build without tex/build_tree.py) has the worker's scripts
  // but no TeX tree: say that, not "Failed to fetch"
  let tree;
  try { tree = await fetchBytes(HERE + 'tree.wasm'); } catch (e) { throw new Error('The TeX tree is not next to this page (tex/tree.wasm: ' + e.message + '). A copy built from source needs tex/build_tree.py first; README.md, Running it'); }
  await bytesP;
  const idx = await gunzip(tree);
  INDEX = JSON.parse(new TextDecoder().decode(idx));
  INDEX_PATHS = new Set(INDEX.files.map((f) => f[0]));
  if (MIRROR_URL) await loadMirror(MIRROR_URL);
  INDEX.packs.forEach((p) => { p.f = new URL(p.f, base).href; });

  // the engine itself (about 13 MB to download, once)
  let wasm = await cacheGet('w:' + INDEX.wasmHash);
  if (!wasm) {
    const total = INDEX.wasm.reduce((s, c) => s + c.z, 0);
    const parts = [];
    let done = 0;
    for (const c of INDEX.wasm) {
      const b = await fetchBytes(new URL(c.f, base).href, (got) => status('engine', { got: done + got, total }));
      done += b.length;
      parts.push(b);
    }
    const z = new Uint8Array(done);
    let o = 0;
    for (const p of parts) { z.set(p, o); o += p.length; }
    wasm = await gunzip(z);
    cachePut('w:' + INDEX.wasmHash, wasm);
  }
  status('compile-engine');
  const wasmModule = await WebAssembly.compile(wasm);
  wasm = null;

  // the core pack: what nearly every document reads
  status('core');
  await Promise.all((INDEX.core || []).map((n) => loadPackAsync(n)));

  engineModule = wasmModule;
  M = MAIN = await newTeX(true);
  texPool[0] = MAIN;
  await restoreFontCaches();
}

// LuaTeX's font loader (luaotfload) turns each OpenType font into a Lua table the first time it
// is used, which takes a second or two per font; the tables it writes are kept in IndexedDB and
// put back at the next start, as they would stay on a disk.
const LUACACHE = '/texlive/texmf-dist/texmf-var/luatex-cache/generic/fonts/otl';
let savedLuc = new Set();
async function restoreFontCaches() {
  const saved = await cacheGet('luacache');
  if (!saved) return;
  mkdirp(LUACACHE);
  for (const [name, bytes] of Object.entries(saved)) {
    try { if (!exists(LUACACHE + '/' + name)) M.FS.writeFile(LUACACHE + '/' + name, bytes); savedLuc.add(name); } catch (e) { /* skip */ }
  }
}
async function saveFontCaches() {
  let names;
  try { names = M.FS.readdir(LUACACHE).filter((n) => n.endsWith('.luc')); } catch (e) { return; }
  const fresh = names.filter((n) => !savedLuc.has(n) && !INDEX_PATHS.has(LUACACHE + '/' + n));
  if (!fresh.length) return;
  const saved = (await cacheGet('luacache')) || {};
  let total = Object.values(saved).reduce((a, b) => a + b.length, 0);
  for (const n of fresh) {
    const b = readBytes(LUACACHE + '/' + n);
    if (!b || total + b.length > 40e6) continue;
    saved[n] = b.slice(); total += b.length; savedLuc.add(n);
  }
  await cachePut('luacache', saved);
}

// a C string in TeX's memory
// Pipes: the binary's popen() and pclose() come here (patch_wasm.py), for TeX's \\input|"cmd"
// and \\openout to |"cmd", Lua's io.popen and xdvipdfmx asking Ghostscript where PSTricks labels
// go. A read pipe runs the command at once and its FILE reads a file holding what it printed; a
// write pipe's FILE writes a file that becomes the command's input when the pipe is closed.
// (TeX checks restricted shell escape before it opens one.) Names come from TeX's own malloc:
// the heap is put back after every run, which frees them.
let pipeSeq = 0, pipeOpening = null; // each instance keeps its open pipes in M._pipes: FILE* -> { cmd, path, write, code }
function pipeHook(a, op) {
  if (op === -1 || op === -2) {
    const cmd = cstr(a), write = op === -2;
    const path = '/tmp/galley-pipe-' + (++pipeSeq);
    let code = 0;
    if (write) M.FS.writeFile(path, '');
    else { const r = SHELL.pipe(cmd, M.FS.cwd()); code = r.code; M.FS.writeFile(path, r.out); }
    pipeOpening = { cmd, path, write, code };
    const name = new TextEncoder().encode(path + '\0');
    const p = M._galleyMalloc(name.length);
    M.HEAPU8.set(name, p);
    return p;
  }
  if (op === -3) { if (a && pipeOpening) M._pipes.set(a, pipeOpening); pipeOpening = null; return 0; }
  if (op === -4) {
    const p = M._pipes.get(a);
    if (!p) return -1;
    M._pipes.delete(a);
    let code = p.code;
    if (p.write) code = SHELL.pipe(p.cmd, M.FS.cwd(), new TextDecoder().decode(M.FS.readFile(p.path))).code;
    try { M.FS.unlink(p.path); } catch (e) { /* gone */ }
    return (code & 255) << 8; // a wait() status, as pclose returns
  }
  return -1;
}

function cstr(ptr) {
  const H = M.HEAPU8;
  let e = ptr;
  while (H[e]) e++;
  return new TextDecoder().decode(H.subarray(ptr, e));
}

// files of the TeX tree by name, for kpsewhich asked through the shell
let BYNAME = null;
function treeLookup(name) {
  if (!BYNAME) {
    BYNAME = new Map();
    for (const f of INDEX.files) { const b = f[0].slice(f[0].lastIndexOf('/') + 1); if (!BYNAME.has(b)) BYNAME.set(b, f[0]); }
  }
  const n = name.replace(/^.*\//, '');
  return BYNAME.get(n) || BYNAME.get(n + '.tex') || null;
}
const KPSE_VARS = {
  TEXMFOUTPUT: '', TEXMFHOME: '', TEXMFDIST: '/texlive/texmf-dist', TEXMFVAR: '/texlive/texmf-dist/texmf-var', TEXMFSYSVAR: '/texlive/texmf-dist/texmf-var',
  TEXMFCONFIG: '/texlive/texmf-dist/texmf-config', TEXMFLOCAL: '', TEXMFCACHE: '/texlive/texmf-dist/texmf-var', openout_any: 'p', openin_any: 'a',
  shell_escape: 'p', shell_escape_commands: ENV.shell_escape_commands,
  max_print_line: '79', TEXMF_OUTPUT_DIRECTORY: '', TEXMFROOT: '/texlive', SELFAUTOPARENT: '/texlive', SELFAUTOLOC: '/texlive/bin'
};
const TOOLS = { gs: null, gnuplot: null, python: null, dvips: null, asy: null, tex: { run: (argv, io) => nestedTeX(argv, io) }, pdfcrop: { run: (argv, io, h) => pdfcrop(argv, io, h) } };
const SHELL = self.GalleyShell({ FS: () => M.FS, treeLookup, tools: TOOLS, vars: KPSE_VARS });

function run(args, beforeRestore, warm = true) {
  const FS = M.FS;
  if (warm && !M._xe && XETEX.test(args[0])) xeWarm();
  M._out.stdout = ''; M._out.stderr = '';
  M._pipes = new Map(); pipeOpening = null;
  // The stack pointer is a WebAssembly global, outside the memory restored after each run:
  // callMain puts argv on the stack and never takes it back, and a program that exits from
  // deep inside leaves it lower still. Run after run it would sink into the heap (a 64 KB
  // stack, Ghostscript's, did after about 25 of asy's runs). Every run starts where the first did.
  if (M._sp0 != null) M._stackRestore(M._sp0);
  let code;
  // callMain prepends argv[0] to the array it is given, so it gets a copy
  try { code = M.callMain([...args]); } catch (e) {
    code = typeof e === 'number' ? e : (e && e.status != null ? e.status : 1);
    if (!(e && (e.name === 'ExitStatus' || e.status != null) || typeof e === 'number')) M._out.stderr += '\n[crash] ' + ((e && e.stack) || e);
  }
  try { M._flush_streams && M._flush_streams(); } catch (e) { /* ignore */ }
  // a program that exits does not close what it opened; without this, every run leaks
  // descriptors until opening files fails
  for (const st of FS.streams || []) if (st && st.fd > 2) { try { FS.close(st); } catch (e) { /* already closed */ } }
  if (beforeRestore) beforeRestore();
  M.HEAPU8.fill(0);
  M.HEAPU8.set(M._memHeader);
  return { code, stdout: M._out.stdout, stderr: M._out.stderr };
}

const exists = (p) => { try { M.FS.stat(p); return true; } catch (e) { return false; } };
const readText = (p) => (exists(p) ? M.FS.readFile(p, { encoding: 'utf8' }) : '');
const readBytes = (p) => (exists(p) ? M.FS.readFile(p) : null);

function rmTree(dir, keep) {
  const FS = M.FS;
  for (const name of FS.readdir(dir)) {
    if (name === '.' || name === '..') continue;
    const p = dir + '/' + name;
    const st = FS.stat(p);
    if (FS.isDir(st.mode)) { rmTree(p, keep); try { FS.rmdir(p); } catch (e) { /* not empty */ } }
    else if (!keep || !keep(p)) FS.unlink(p);
  }
}
function mkdirp(d) {
  const parts = d.split('/').filter(Boolean);
  let cur = '';
  for (const p of parts) { cur += '/' + p; if (!exists(cur)) M.FS.mkdir(cur); }
}

// ---- biber -------------------------------------------------------------------------
// biblatex's default backend is biber, a Perl program; BusyTeX ships Perl and biber as their
// own WebAssembly module. It is fetched the first time a document needs it, and each run
// gets a fresh instance (Perl tears itself down on exit).
let biberP = null;
function biberAssets() {
  if (!biberP) {
    biberP = (async () => {
      const B = INDEX.biber;
      status('biber-fetch');
      const get = async (x) => {
        let z = await cacheGet('b:' + x.h);
        if (!z) { z = await fetchBytes(new URL(x.f, BASE).href); cachePut('b:' + x.h, z); }
        return gunzip(z);
      };
      importScripts(HERE + 'biber.js');
      const [wasm, data] = await Promise.all([get(B.wasm), get(B.data)]);
      const mod = await WebAssembly.compile(wasm);
      const dataUrl = URL.createObjectURL(new Blob([data]));
      return { mod, dataUrl };
    })();
    biberP.catch(() => { biberP = null; });
  }
  return biberP;
}
// BusyTeX's XML::LibXML was built without Perl's UTF-8 support (HAVE_UTF8): every string it
// gives back holds UTF-8 bytes that Perl reads as Latin-1 letters. biber reads its table of LaTeX
// accents (recode_data.xml) and the .bcf through it, so {\'e} in a .bib came out as e and the
// two bytes of U+0301 written again as UTF-8, which pdfLaTeX refuses ("Unicode character U+0081").
// This module, loaded before biber, decodes what those methods return, as a desktop's does.
const BIBER_UTF8 = `package RikuyUTF8;
use strict;
use warnings;
require XML::LibXML;
no strict 'refs';
no warnings 'redefine';
for my $m (qw(Node::textContent Node::findvalue Node::nodeName Node::nodeValue Node::to_literal
              Node::string_value Text::data Attr::value Attr::getValue Element::getAttribute
              Element::getAttributeNS Literal::value)) {
  my $name = 'XML::LibXML::' . $m;
  next unless defined &{$name};
  my $orig = \\&{$name};
  *{$name} = sub {
    my @r = wantarray ? $orig->(@_) : (scalar $orig->(@_));
    for (@r) { utf8::decode($_) if defined $_ && !ref $_ && !utf8::is_utf8($_) }
    return wantarray ? @r : $r[0];
  };
}
1;
`;
async function runBiber(cwd, base, files, sub) {
  let log = '';
  try {
    const { mod, dataUrl } = await biberAssets();
    const Module = {
      noInitialRun: true,
      locateFile: (p) => (p.endsWith('.data') ? dataUrl : p),
      instantiateWasm(imports, ok) { WebAssembly.instantiate(mod, imports).then((inst) => ok(inst)); return {}; },
      print: (t) => { log += t + '\n'; },
      printErr: (t) => { log += t + '\n'; }
    };
    const B = await self.biber(Module);
    const work = '/home/web_user/biber';
    const mk = (d) => { const parts = d.split('/').filter(Boolean); let c = ''; for (const x of parts) { c += '/' + x; try { B.FS.mkdir(c); } catch (e) { /* exists */ } } };
    // biber looks for data files relative to the document's folder: the project's files are laid
    // out as they are, and biber runs in the document's folder, so a talk/slides.tex reading
    // ../refs.bib finds it (review N5: from a folder of their own, the files beside it were not)
    const dir = sub ? work + '/' + projectPath(sub) : work;
    mk(dir);
    B.FS.chdir(dir);
    // the control file, and the bibliography files as the .bcf names them (paths relative to the document)
    B.FS.writeFile(dir + '/' + base + '.bcf', M.FS.readFile(cwd + '/' + base + '.bcf'));
    const put = (p, data) => { mk(p.slice(0, p.lastIndexOf('/'))); B.FS.writeFile(p, data); };
    const data = files.filter((f) => /\.(bib|bibtex|ris|xml|dbx|bbx|cbx|lbx)$/i.test(f.path));
    for (const f of data) put(work + '/' + projectPath(f.path), f.data);
    // (and, as before, a file of the project's root named as if beside the document, where no
    // file of that name is: \addbibresource{refs.bib} in talk/ with refs.bib at the root)
    if (sub) for (const f of data) { const p = dir + '/' + projectPath(f.path); if (!f.path.startsWith(sub + '/') && !B.FS.analyzePath(p).exists) put(p, f.data); }
    let code = 0;
    mk('/home/web_user/rikuy-perl');
    B.FS.writeFile('/home/web_user/rikuy-perl/RikuyUTF8.pm', BIBER_UTF8);
    try { code = B.callMain(['-I/home/web_user/rikuy-perl', '-MRikuyUTF8', '/opt/perl-wasm/bin/biber', '--output-format=bbl', '--outfile=' + base + '.bbl', '--nolog', base + '.bcf']); }
    catch (e) { code = e && typeof e.status === 'number' ? e.status : 1; }
    const out = dir + '/' + base + '.bbl';
    let bbl = null;
    try { bbl = B.FS.readFile(out); } catch (e) { bbl = null; }
    return { code: bbl ? code : (code || 1), log, bbl };
  } catch (e) {
    return { code: 1, log: log + '\nbiber could not run: ' + ((e && e.message) || e), bbl: null };
  }
}

// Projects keep their intermediate files (aux, bbl, toc) between compiles under their own dir;
// the few most recent projects stay, older ones are dropped.
function projectDir(id) {
  const name = String(id || 'doc').replace(/[^\w.-]+/g, '_');
  // "." or ".." would be the projects' folder or its parent, which a clean build empties
  return PROJECT + '/' + (/^\.+$/.test(name) ? '_' + name : name);
}
// A project's file name, as the worker writes it under the project's folder. The page sends only
// names it has cleaned (share.js cleanPath); the worker refuses any other on its own, so a compile
// (and a shell job's files) cannot write into the tree or another project with ../, or cut a name
// short with a NUL. The build scripts' and tests' own messages still reach any path on purpose:
// execJob writes absolute paths (formats, caches) and a shell job's read list reads any file.
function projectPath(p) {
  const rel = String(p ?? '').replace(/^\/+/, '');
  if (rel.includes('\0') || rel.split('/').includes('..')) throw new Error('A file name leaves the project: ' + JSON.stringify(String(p)).slice(0, 200));
  return rel;
}
const recent = [];
const bibSigs = new Map(); // project dir -> signature of its .bib files when bibtex/biber last ran
// project dir -> the text of the project's own .bbl that a .bbl bibtex or biber made has replaced:
// while the project's file is unchanged it is not written again over the made one, which the
// next run keeps (KEEP), so a citation added after bibtex ran stays resolved
const madeBbl = new Map();
function touchProject(dir) {
  const i = recent.indexOf(dir);
  if (i >= 0) recent.splice(i, 1);
  recent.unshift(dir);
  while (recent.length > 3) {
    const old = recent.pop();
    try { rmTree(old, null); M.FS.rmdir(old); } catch (e) { /* gone */ }
    bibSigs.delete(old);
    madeBbl.delete(old);
  }
}

// Whether a .bib file the .aux names (\bibdata) is neither in the project nor in the TeX tree.
function bibMissing(aux) {
  const names = [...aux.matchAll(/\\bibdata\{([^}]*)\}/g)].flatMap((m) => m[1].split(',')).map((n) => n.trim()).filter(Boolean);
  return names.some((n) => { const f = /\.bib$/i.test(n) ? n : n + '.bib'; return !exists(f) && !treeLookup(f); });
}

// Of the project's own .bbl and the one bibtex or biber just made, the one that resolves more of
// the document's citations; on a tie the own one when ownOnTie (a project's first run, where
// latexmk keeps the .bbl it finds and arXiv never runs bibtex at all), else the made one, so an
// edit of the .bib shows. arXiv's sources ship the .bbl a paper was built with, often beside a
// .bib that lacks some of its entries or writes accents as combining characters pdfLaTeX cannot
// set: in run 44077385415, 31 papers printed [?] and 6 mangled names where latexmk did not.
// A biblatex .bbl is the own one only when biber writes the same format version: an older one
// is read as text (the desktop printed "author2hash=..." for 6 papers there; Rikuy, with biber's,
// printed their references).
function betterBbl(own, made, aux, ownOnTie) {
  const version = (t) => (/biblatex bbl format version ([\d.]+)/.exec(t.slice(0, 400)) || [])[1] || '';
  if (version(own) !== version(made)) return made;
  const cited = new Set();
  for (const m of aux.matchAll(/\\citation\{([^}]*)\}|\\abx@aux@cite\{[^}]*\}\{([^}]*)\}/g)) {
    for (const k of (m[1] ?? m[2]).split(',')) if (k.trim() && k.trim() !== '*') cited.add(k.trim());
  }
  const resolved = (bbl) => { let n = 0; for (const k of cited) if (bbl.includes('{' + k + '}')) n++; return n; };
  const o = resolved(own), m = resolved(made);
  return o > m || (ownOnTie && o === m) ? own : made;
}

// Citations recorded by a run: the main .aux and the .aux files it pulls in (\include).
// The bibliography's style and files as the .aux names them (\bibstyle, \bibdata): a style changed
// (References > Style, plainnat to abbrv) with the same citations and .bib files is a .bbl to make
// again. bibtex was not run, and the PDF kept the old style's list.
function bibSetupIn(auxPath) {
  return (readText(auxPath).match(/\\(?:bibstyle|bibdata)\{[^}]*\}/g) || []).join();
}
function citesIn(auxPath, seen = new Set()) {
  if (seen.has(auxPath)) return '';
  seen.add(auxPath);
  const t = readText(auxPath);
  let out = (t.match(/\\(?:citation|abx@aux@cite)\{[^}]*\}(?:\{[^}]*\})?/g) || []).join();
  const dir = auxPath.includes('/') ? auxPath.slice(0, auxPath.lastIndexOf('/') + 1) : '';
  for (const m of t.matchAll(/\\@input\{([^}]*)\}/g)) out += '|' + citesIn(dir + m[1], seen);
  return out;
}

// only what asks for another pass: a reference that is simply undefined stays undefined
const RERUN = /Rerun to get|rerun LaTeX|Label\(s\) may have changed|run LaTeX again/i;
// biblatex's "Please (re)run Biber ... and rerun LaTeX afterwards" asks for biber, not TeX:
// when biber could not help, another TeX pass changes nothing
const needsRerun = (log) => RERUN.test(log) && !/Please \(re\)run Biber/.test(log);

// latexmk's other reason for a pass: TeX read a file it then wrote with other content, or looked
// for one it then made. LaTeX itself warns only when labels change, so without this a table of
// contents or a list of figures keeps the page numbers of the pass before (the corpus's
// Analysis-I.tex: "Vorwort 3" here, 4 in TeX Live's latexmk). TeX's recorder (-recorder, the
// .fls) lists what a pass read and wrote, in order; a file written before it was read (the .aux
// LaTeX checks at \end{document}) was not an input.
const NOT_REREAD = /\.(log|pdf|xdv|dvi|fls|synctex|synctex\.gz)$/i;
const TRIVIAL_AUX = '\\relax \n\\gdef \\@abspage@last{1}\n';
function flsFiles(fls) {
  const pwd = (fls.match(/^PWD (.*)$/m) || [])[1] || '';
  const abs = (p) => (p.startsWith('/') ? p : pwd + '/' + p.replace(/^\.\//, ''));
  const first = new Map();
  const written = new Set();
  for (const m of fls.matchAll(/^(INPUT|OUTPUT) (.*)$/gm)) {
    const p = abs(m[2]);
    if (!first.has(p)) first.set(p, m[1]);
    if (m[1] === 'OUTPUT' && !NOT_REREAD.test(p)) written.add(p);
  }
  return { abs, first, written };
}
// the contents of what the last pass wrote, as the next pass will find them
function rereadState(fls) {
  const s = new Map();
  if (fls) for (const p of flsFiles(fls).written) if (exists(p)) s.set(p, readText(p));
  return s;
}
function rewrote(fls, log, before) {
  if (!fls) return false;
  const { abs, first, written } = flsFiles(fls);
  for (const p of written) if (first.get(p) === 'INPUT' && before.get(p) !== readText(p)) return true;
  for (const m of log.matchAll(/^No file (.+)\.$/gm)) if (written.has(abs(m[1]))) return true;
  return false;
}

// ---- engines -------------------------------------------------------------------------
// pdfLaTeX writes PDF itself; XeLaTeX writes XDV, which xdvipdfmx turns into PDF; LuaLaTeX
// (LuaHBTeX, as in TeX Live) writes PDF itself.
// -progname: kpathsea picks its search path by the program's name (texmf.cnf's TEXINPUTS.xelatex
// is tex/{xelatex,latex,xetex,generic,}//). Run as an applet of BusyTeX's one binary, the name
// would be "busytex", whose default path puts tex/generic first: XeLaTeX then read PSTricks'
// generic pstricks.con instead of tex/xelatex's, wrote ps: specials xdvipdfmx cannot draw, and
// every PSTricks figure came out blank. The names are TeX Live's own.
const ENGINES = {
  pdflatex: { label: 'pdfLaTeX', out: 'pdf', cmd: (b, se) => ['pdflatex', '-progname=pdflatex', '-synctex=1', '-recorder', se, '--interaction=nonstopmode', '--file-line-error', '--fmt', FMT.pdflatex, b + '.tex'] },
  xelatex: { label: 'XeLaTeX', out: 'xdv', cmd: (b, se) => ['xelatex', '-progname=xelatex', '-synctex=1', '-recorder', se, '--interaction=nonstopmode', '--file-line-error', '-no-pdf', '--fmt', FMT.xelatex, b + '.tex'] },
  lualatex: { label: 'LuaLaTeX', out: 'pdf', cmd: (b, se) => ['luahblatex', '--progname=lualatex', '-synctex=1', '-recorder', se, '--interaction=nonstopmode', '--file-line-error', '--nosocket', '--fmt', FMT.lualatex, b + '.tex'] },
  // LaTeX writing DVI, then dvips and ps2pdf: the classic route, PSTricks' own
  latex: { label: 'LaTeX (dvips)', out: 'dvi', cmd: (b, se) => ['pdflatex', '-progname=latex', '-synctex=1', '-recorder', se, '--interaction=nonstopmode', '--file-line-error', '-output-format=dvi', '--fmt', FMT.pdflatex, b + '.tex'] }
};
const ENGINE_NAMES = { pdflatex: 'pdflatex', pdftex: 'pdflatex', latex: 'latex', dvips: 'latex', 'latex-dvips': 'latex', xelatex: 'xelatex', xetex: 'xelatex', lualatex: 'lualatex', luatex: 'lualatex', luahblatex: 'lualatex', luahbtex: 'lualatex' };

const stripComments = (t) => t.replace(/(^|[^\\])%.*$/gm, '$1');
// The engine a document asks for: a magic comment ("% !TeX program = xelatex") wins; otherwise
// what the preamble loads decides. Packages that only run on one engine pick it; fontspec and
// the other Unicode font packages need XeTeX or LuaTeX (XeTeX: the faster of the two); PSTricks
// needs a driver that understands PostScript, which xdvipdfmx is (it hands it to Ghostscript).
function pickEngine(job, mainText, allText) {
  const asked = ENGINE_NAMES[String(job.engine || '').toLowerCase()];
  if (asked) return { engine: asked, why: 'chosen' };
  const magic = /^[ \t]*%+[ \t]*!\s*TEX\s+(?:TS-)?program\s*=\s*([\w-]+)/im.exec(mainText.slice(0, 8000));
  if (magic && ENGINE_NAMES[magic[1].toLowerCase()]) return { engine: ENGINE_NAMES[magic[1].toLowerCase()], why: 'magic comment' };
  const t = stripComments(allText);
  const pkgs = new Set();
  for (const m of t.matchAll(/\\(?:usepackage|RequirePackage)\s*(?:\[[^\]]*\])?\s*\{([^}]*)\}/g)) for (const x of m[1].split(',')) pkgs.add(x.trim());
  const cls = (/\\documentclass\s*(?:\[[^\]]*\])?\s*\{([^}]*)\}/.exec(t) || [])[1] || '';
  const has = (...names) => names.some((n) => pkgs.has(n));
  if (has('luacode', 'luatexbase', 'luaotfload', 'luatexja', 'luatexja-fontspec', 'luatexja-preset', 'lua-ul', 'luamplib', 'lua-visual-debug', 'luacolor', 'selnolig', 'chickenize', 'lualatex-math', 'luatextra', 'luaxml', 'lua-widow-control', 'emoji', 'ctable-lua') ||
      /^(ltj|lua)/.test(cls) || /\\(directlua|luaexec|luadirect)\b/.test(t)) return { engine: 'lualatex', why: 'LuaTeX packages' };
  // babel's bidi=basic (the Unicode bidirectional algorithm, for Arabic and Hebrew) and its
  // onchar (a language and font switched by the script of each character) exist on LuaTeX only
  const babelOpt = (/\\usepackage\s*\[([^\]]{0,2000})\]\s*\{babel\}/.exec(t) || [])[1] || '';
  if (/\bbidi\s*=\s*basic\b/.test(babelOpt) || /\\babelprovide\s*\[[^\]]{0,2000}?\bonchar\s*=/.test(t)) return { engine: 'lualatex', why: 'babel bidi' };
  if (has('xeCJK', 'xltxtra', 'xunicode', 'mathspec', 'xetexko', 'bidi', 'xepersian', 'xgreek', 'zhspacing', 'xeindex', 'arabxetex', 'ucharclasses') ||
      /^(xe|ctex|ctexart|ctexrep|ctexbook)/i.test(cls) || has('ctex') || /\\XeTeX\w+/.test(t)) return { engine: 'xelatex', why: 'XeTeX packages' };
  if (has('fontspec', 'unicode-math', 'polyglossia', 'fontsetup', 'realscripts', 'newunicodechar-fontspec') || /\\(setmainfont|setsansfont|setmonofont|newfontfamily|setmathfont)\b/.test(t))
    return { engine: 'xelatex', why: 'fontspec' };
  const pst = [...pkgs].some((x) => /^(pstricks|pstcol)$|^pst(ricks)?-/.test(x)) && !has('pst-pdf', 'auto-pst-pdf', 'pdftricks', 'pdftricks2');
  if (pst) return { engine: 'xelatex', why: 'PSTricks' };
  return { engine: 'pdflatex', why: 'default' };
}

// Programs TeX asked for whose output it reads on its next pass (makeindex, bibtex through the
// shell), and the indexes latexmk would make: run now, in the folder TeX ran them from. True
// when a file in that folder changed. xindy goes through the shell (tools.js); a glossary's
// call (retry) is retried as makeglossaries does.
function runPrograms(jobs, runs) {
  let changed = false;
  for (const j of jobs) {
    const before = folderSig(j.cwd);
    try { M.FS.chdir(j.cwd); } catch (e) { continue; }
    status('tool', { tool: j.argv[0] });
    if (XINDY_PROGS.test(j.argv[0])) {
      let argv = j.argv, x = SHELL.run(argv, j.cwd);
      if (j.retry) {
        const said = () => x.out + x.err;
        if (x.code && /Cannot locate xindy module for language \S+ in codepage/.test(said())) x = SHELL.run(argv = dropOption(argv, '-C'), j.cwd);
        const m = /Cannot locate xindy module for language (\S+?)\.?\s/.exec(said());
        if (x.code && m && m[1] !== 'general') x = SHELL.run(argv = [...dropOption(dropOption(argv, '-C'), '-L'), '-L', 'general'], j.cwd);
      }
      runs.push({ cmd: j.argv[0], code: x.code, log: (x.out + x.err).slice(-3000) });
    } else {
      const r = run(j.argv);
      runs.push({ cmd: j.argv[0], code: r.code, log: (r.stdout + r.stderr).slice(-3000) });
    }
    if (folderSig(j.cwd) !== before) changed = true;
  }
  return changed;
}
const XINDY_PROGS = /^(xindy|texindy)$/;
function dropOption(argv, opt) {
  const out = [];
  for (let i = 0; i < argv.length; i++) { if (argv[i] === opt) { i++; continue; } out.push(argv[i]); }
  return out;
}
function folderSig(d) {
  let sig = '';
  try {
    for (const n of M.FS.readdir(d).sort()) {
      if (n === '.' || n === '..' || /\.(log|pdf|xdv|synctex\.gz)$/.test(n)) continue;
      const st = M.FS.stat(d + '/' + n);
      if (M.FS.isFile(st.mode)) sig += n + ':' + st.size + ':' + quickHash(M.FS.readFile(d + '/' + n)) + ';';
    }
  } catch (e) { /* gone */ }
  return sig;
}
function quickHash(b) { let h = 2166136261; for (let i = 0; i < b.length; i++) h = Math.imul(h ^ b[i], 16777619); return (h >>> 0).toString(36); }

// What latexmk does for indexes: makeindex for \makeindex (.idx), each glossary the .aux
// declares (\@newglossary, with the style \@istfilename names: xindy for an .xdy, called as
// makeglossaries calls it), and nomencl (.nlo). imakeidx names in the log each index it could not
// make itself (no shell escape for its program): that command runs. A program runs when its
// input changed since it last ran; true when its output changed.
const indexSigs = new Map(); // project dir -> {input file: hash it was run on}
// makeindex run through the shell (imakeidx) counts as having processed its input
function noteIndexInputs(jobs, dir) {
  const seen = indexSigs.get(dir) || {};
  indexSigs.set(dir, seen);
  for (const j of jobs) {
    if (j.argv[0] !== 'makeindex') continue;
    let inp = j.argv.slice(1).filter((x, i, a) => !x.startsWith('-') && !(i > 0 && /^-[sotp]$/.test(a[i - 1]))).pop();
    if (!inp) continue;
    if (!/\.[^./]+$/.test(inp)) inp += '.idx';
    const p = inp.startsWith('/') ? inp : j.cwd + '/' + inp;
    if (exists(p)) seen[p.slice(p.lastIndexOf('/') + 1)] = quickHash(M.FS.readFile(p));
  }
}
// so does xindy, wherever it ran from (tools.js)
function noteIndexed(path) {
  const dir = path.slice(0, path.lastIndexOf('/')) || '/';
  const seen = indexSigs.get(dir) || {};
  indexSigs.set(dir, seen);
  try { seen[path.slice(path.lastIndexOf('/') + 1)] = quickHash(MAIN.FS.readFile(path)); } catch (e) { /* gone */ }
}
// a log's lines as TeX wrote them before it broke them at max_print_line (79)
function unwrapLog(log) {
  return log.split('\n').reduce((acc, line) => {
    if (acc.length && acc[acc.length - 1].length === 79) acc[acc.length - 1] += line; else acc.push(line);
    return acc;
  }, []).join('\n');
}
// makeglossaries' names for babel's languages, and its codepages for languages xindy only
// has some for
const XDY_LANG = { american: 'english', austrian: 'german', brazil: 'portuguese', brazilian: 'portuguese', british: 'english', canadian: 'english', canadien: 'french',
  francais: 'french', frenchb: 'french', germanb: 'german', lsorbian: 'lower-sorbian', magyar: 'hungarian', naustrian: 'german', ngermanb: 'german', ngerman: 'german',
  norsk: 'norwegian', portuges: 'portuguese', russianb: 'russian', slovene: 'slovenian', UKenglish: 'english', USenglish: 'english', ukraineb: 'ukrainian', usorbian: 'upper-sorbian' };
const XDY_CODEPAGE = { dutch: 'ij-as-ij', german: 'din5007', gypsy: 'northrussian', mongolian: 'cyrillic', slovak: 'small', spanish: 'modern', vietnamese: 'utf8' };
function glossaryXindy(ist, lang, cp, log, out, inp) {
  lang = XDY_LANG[lang] || lang || '';
  cp = cp || '';
  if (cp === '' || /^utf8|latin\d+|cp\d+$/.test(cp)) {
    if (XDY_CODEPAGE[lang]) cp = cp ? XDY_CODEPAGE[lang] + '-' + cp : XDY_CODEPAGE[lang];
    else if (!cp && ['hausa', 'klingon', 'latin'].includes(lang)) cp = 'utf8';
  } else if (lang === 'german' && !/din5007|duden|braille/.test(cp)) cp = 'din5007-' + cp;
  return ['xindy', ...(lang ? ['-L', lang] : []), ...(cp ? ['-C', cp] : []), '-I', 'xindy', '-M', ist.replace(/\.xdy$/, ''), '-t', log, '-o', out, inp];
}
async function indexTools(base, dir, runs) {
  const seen = indexSigs.get(dir) || {};
  indexSigs.set(dir, seen);
  const jobs = [];
  const add = (input, argv, more) => {
    if (!exists(input)) return;
    const h = quickHash(M.FS.readFile(input));
    if (seen[input] === h) return;
    seen[input] = h;
    jobs.push(Object.assign({ argv }, more));
  };
  // imakeidx: "Remember to run pdflatex again after calling `texindy -L german main.idx'"
  const named = new Set();
  for (const m of unwrapLog(readText(base + '.log')).matchAll(/Package imakeidx Warning: Remember to run \S+ again after calling\s*\n\(imakeidx\)\s*`([^']+)'/g)) {
    const argv = m[1].trim().split(/\s+/);
    const inp = argv[argv.length - 1];
    if (!/^(makeindex|xindy|texindy)$/.test(argv[0]) || !/\.idx$/.test(inp)) continue;
    named.add(inp);
    add(inp, argv);
  }
  if (!named.has(base + '.idx')) add(base + '.idx', ['makeindex', '-o', base + '.ind', base + '.idx']);
  add(base + '.nlo', ['makeindex', base + '.nlo', '-s', 'nomencl.ist', '-o', base + '.nls']);
  const aux = readText(base + '.aux');
  const ist = (/\\@istfilename\{([^}]*)\}/.exec(aux) || [])[1];
  const letter = /\\@glsorder\{letter\}/.test(aux);
  const of = (cs) => { const o = {}; for (const m of aux.matchAll(new RegExp('\\\\' + cs + '\\s*\\{([^}]+)\\}\\{([^}]*)\\}', 'g'))) o[m[1]] = m[2]; return o; };
  const langs = of('@xdylanguage'), cps = of('@gls@codepage');
  for (const m of aux.matchAll(/\\@newglossary\{([^}]*)\}\{([^}]*)\}\{([^}]*)\}\{([^}]*)\}/g)) {
    const [, type, lg, out, inp] = m;
    if (ist && /\.xdy$/.test(ist)) add(base + '.' + inp, glossaryXindy(ist.replace(/^"(.*)"\.xdy$/, '$1.xdy'), langs[type], cps[type], base + '.' + lg, base + '.' + out, base + '.' + inp), { retry: true });
    else add(base + '.' + inp, ['makeindex', ...(ist ? ['-s', ist] : []), ...(letter ? ['-l'] : []), '-t', base + '.' + lg, '-o', base + '.' + out, base + '.' + inp]);
  }
  if (!jobs.length) return false;
  if (jobs.some((j) => XINDY_PROGS.test(j.argv[0])) && !TOOLS.xindy) {
    status('tool-fetch', { tool: TOOL_NAMES.xindy });
    await loadTool('xindy').catch((e) => runs.push({ cmd: 'xindy', code: 1, log: 'could not load: ' + e.message }));
  }
  const cwd = M.FS.cwd();
  return runPrograms(jobs.map((j) => Object.assign({ cwd }, j)), runs);
}

// Asymptote: asymptote.sty writes each figure as <job>-<n>.asy, which asy draws (a .pdf, or with
// inline labels a .tex and its _0.pdf) for the next pass, as latexmk's asy rule runs it. A figure
// is drawn again only when its .asy changed.
const asySigs = new Map(); // project dir -> {file: hash of the .asy it was drawn from}
const ASY_OUT = /-\d+(_\d+)?\.(asy|pdf|eps|tex|pre)$/;
// asy with its labels answered ahead: rehearsals until no new label is asked (see
// asyRehearsal), three at most, then the real run. A program it started that was not loaded yet
// (dvips for texpath and 3D labels, a second TeX) is loaded and the drawing made again.
async function asyRun(argv, cwd, stdin) {
  for (let k = 0; k < 3; k++) {
    const asked = asyRehearsal = [];
    try { SHELL.run(argv, cwd, stdin); } finally { asyRehearsal = null; }
    if (!asked.length) break;
    asyAnswerAll(asked);
  }
  let r = SHELL.run(argv, cwd, stdin);
  for (let k = 0; k < 2 && r.code && SHELL.state.need.size; k++) {
    const want = [...SHELL.state.need];
    SHELL.state.need.clear();
    for (const t of want) {
      status('tool-fetch', { tool: TOOL_NAMES[t] || t });
      await (t === 'tex' ? addTeXInstance() : loadTool(t)).catch(() => {});
    }
    r = SHELL.run(argv, cwd, stdin);
  }
  return r;
}
async function asyFigures(base, dir, runs) {
  let names;
  try { names = M.FS.readdir('.'); } catch (e) { return false; }
  const re = new RegExp('^' + base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '-\\d+\\.asy$');
  const seen = asySigs.get(dir) || {};
  asySigs.set(dir, seen);
  const todo = [];
  for (const n of names) {
    if (!re.test(n)) continue;
    const h = quickHash(M.FS.readFile(n));
    const b = n.slice(0, -4);
    const drawn = exists(b + '.pdf') || exists(b + '.eps') || exists(b + '.tex');
    if (seen[n] === h && drawn) continue;
    todo.push([n, h]);
  }
  if (!todo.length) return false;
  // texpath and 3D labels go through latex, dvips and Ghostscript
  const paths = todo.some(([n]) => /\btexpath\b|\bimport\s+(three|graph3|solids|tube|surface|contour3|smoothcontour3|obj)\b/.test(readText(n)));
  for (const k of paths ? ['asy', 'gs', 'dvips'] : ['asy', 'gs']) if (!TOOLS[k]) { status('tool-fetch', { tool: TOOL_NAMES[k] }); await loadTool(k).catch(() => {}); }
  if (texPool.length < 2) await addTeXInstance().catch(() => {});
  if (!TOOLS.asy) { SHELL.state.missing.add('asy'); return false; }
  const cwd = M.FS.cwd();
  for (const [n, h] of todo) {
    status('tool', { tool: 'asy' });
    const r = await asyRun(['asy', n], cwd);
    runs.push({ cmd: 'asy', code: r.code, log: (r.out + r.err).slice(-3000) });
    if (!r.code) seen[n] = h;
  }
  return true;
}

// ---- a compiled preamble (pdfLaTeX) ---------------------------------------------------
// Most of a pass is the preamble: the class and the packages read and run again, the same
// every time (1.1 s of 1.3 s for a TikZ, pgfplots and hyperref preamble; half of a plain
// paper's). Once a document has compiled twice with one preamble, TeX's state at
// \begin{document} is dumped as a format (INITEX, \dump: mylatexformat's method) while the
// worker has nothing to do, and later passes start from it and read only the body.
//
// What makes that the same pass, and what is done where it is not:
// - A format holds TeX's memory, not everything a preamble can leave behind. What it lacks
//   is looked for in the dump run itself, with TeX's own eyes (PRE_FIN): nodes waiting on the
//   main vertical list (\showlists: article's \clearpage leaves an empty \write there, xcolor
//   a colour push; those two kinds, \prevdepth and \deadcycles are put back at the start of
//   every pass, anything else rules the preamble out), colour stacks made (\pdfcolorstackinit
//   answers with the next number), read streams left open (\ifeof), an open group or \if,
//   files written (the recorder), programs run (the shell's log).
// - Then one pass is made from the format on the files the last ordinary pass left, in a copy
//   of the project's folder, and compared with that pass: the PDF byte for byte but for its
//   dates and ID, every file written (.aux, .toc, .out ..) byte for byte, SyncTeX record for
//   record, the log's errors and warnings. Only a format that passed is used. \pdfinfo,
//   \pdfcatalog and the like given in a preamble are lost by a dump and always show in the
//   PDF, so they fail here.
// - A pass from the format that ends with an error, or during which the shell ran, is thrown
//   away with what it wrote and made again the ordinary way; if the error was the format's
//   alone, that format is never used again (PRE.bad).
// - The format is found by an exact key (preKey): the preamble's bytes, the folder, the main
//   file, the shell escape mode, whether the document is a stranger's, the names of all files
//   of the project (a file a package looks for may appear), and the bytes of every file of
//   the project the preamble read (SHA-256 each). It never leaves this worker's memory, so
//   the tree and the engine are the session's. A project's format is used for that project
//   only, under the mode it was dumped in.
// - The user's file is read from its first line as always (the preamble's text is skipped by
//   a macro that takes everything up to \begin{document} as characters), so lines in errors
//   and in SyncTeX are the file's.
// - TeX cannot be asked whether a preamble kept a clock value or a random number in a macro, so
//   the files it read are (PRE_CLOCK), and a format is used on the day it was made only.
const PRE = { ready: new Map(), bad: new Set(), seen: new Map(), hold: new Set(), bytes: 0, pending: null, half: null, timer: 0, notes: new Map(), why: '' };
const PRE_MAX_BYTES = 48 << 20, PRE_MAX_FORMATS = 4, PRE_MAX_PREAMBLE = 256 << 10, PRE_MAX_PROJECT = 64 << 20;
// (the check of a format is one more pass, made while a compile may be waiting: only where a
// pass is short; the page gives a step three times that before it lets the worker go)
const PRE_MAX_PASS = 10000;
const PRE_DIR = '/home/web_user/rikuy-fmt', PRE_KEEP = '/home/web_user/rikuy-keep';
let BUSY = 0, QUIET = false;
// catcodes the lines below are written in, whatever the preamble left ({ } # space @ return % \)
const PRE_NORM = '\\catcode123=1\\catcode125=2\\catcode35=6\\catcode32=10\\catcode64=11\\catcode13=5\\catcode37=14\\catcode92=0 ';
// pgf seeds its random numbers from the clock when it is loaded (pgfmathfunctions.random.code.tex:
// \time times \year, 1 at midnight). t: the seed is still that one, and every pass sets it again
// by pgf's own lines (PRE_RESEED); s: the document set its own, which stays; n: no pgf.
const PRE_SEED = '\\ifdefined\\pgfmath@rnd@z\\ifnum\\pgfmath@rnd@z=\\numexpr\\ifnum\\numexpr\\time*\\year\\relax=0 1\\else\\time*\\year\\fi\\relax t\\else s\\fi\\else n\\fi';
const PRE_RESEED = '\\begingroup\\c@pgfmath@counta=\\time\\multiply\\c@pgfmath@counta by\\year\\ifnum\\c@pgfmath@counta=0 \\c@pgfmath@counta=1 \\fi\\xdef\\pgfmath@rnd@z{\\the\\c@pgfmath@counta}\\endgroup ';
// A clock value or a random number a preamble keeps in a macro would stay the dump's. TeX cannot
// be asked for that, so the files the preamble read are: one that names the clock or TeX's random
// numbers rules the preamble out, but for the files read here line by line and found to use them
// only when a macro runs later (PRE_CLOCK_OK; pgf's seed is the one put back, above). Also
// ruled out: font map lines and \pdftrailerid given in a preamble, which a format does not hold
// and which do not always show in the PDF.
const PRE_CLOCK = /\\(?:time|pdfcreationdate|pdfelapsedtime|pdfresettimer|pdfuniformdeviate|pdfnormaldeviate|pdfrandomseed|pdfsetrandomseed|currenttime|pdfmapfile|pdfmapline|pdftrailerid)(?![A-Za-z@])|\\c_sys_(?:minute|hour|timestamp)_|\\tex_(?:time|creationdate|elapsedtime|uniformdeviate|randomseed|normaldeviate|setrandomseed|resettimer|mapfile|mapline|trailerid):D|\\(?:int|fp)_g?(?:set_)?rand|\\sys_gset_rand_seed/;
// The same for what a format would freeze and the tree's packages name without using it while
// they load (graphics and hyperref do), so looked for in the preamble's own text and the
// project's files only: a file's date, size or checksum (the dump's moment, and the preamble
// alone as the main file there), and random numbers and the timer asked of l3fp or l3sys by
// name, whose code is in the format and so in no file read.
const PRE_OWN = /\\(?:pdffilemoddate|pdffilesize|pdfmdfivesum|pdffiledump)(?![A-Za-z@])|\\tex_(?:filemoddate|filesize|mdfivesum|filedump):D|\\sys_(?:rand_seed:|timer:)|\\file_(?:get_)?(?:timestamp|size|mdfive_hash|hex_dump)|\b(?:rand|randint)\s*\(/;
const PRE_CLOCK_OK = /\/(?:pgfmathfunctions\.random\.code\.tex|pdftexcmds\.sty|tabu\.sty|xintkernel\.sty|memoir\.cls|zref-clever\.sty|scrtime\.sty|luatex85\.sty)$/; // (luatex85 ends at its top under pdfTeX)
const preDay = () => { const d = new Date(); return d.toDateString() + '|' + d.toISOString().slice(0, 10); };
// \everyjob's tokens are run by a format at the start of every pass (a class that sets it in
// its preamble has them run twice then, and they are no part of what one pass's check sees): the
// dump run writes them out before the preamble and after it, and they must be the same.
const PRE_EJ = (x) => '\\immediate\\write-1{RIKUY-EJ' + x + ':\\detokenize\\expandafter{\\the\\everyjob}:EJ' + x + '}';
const PRE_FIN = '\\begingroup' + PRE_NORM + '\\immediate\\write-1{RIKUY-PROBE group=\\the\\currentgrouplevel\\space if=\\the\\currentiflevel\\space dead=\\the\\deadcycles\\space stacks=\\pdfcolorstackinit page direct{}\\space seed=' + PRE_SEED + '\\space open=' +
  Array.from({ length: 16 }, (x, k) => '\\ifeof' + k + ' \\else' + k + ',\\fi').join('') + '.}' + PRE_EJ('B') + '\\showboxbreadth=10000 \\showboxdepth=10000 \\tracingonline=0 \\showlists\\endgroup\\dump';
const BEGIN_DOC = new TextEncoder().encode('\\begin{document}');
const ERR_LINE = /^(?:! |[^\s:()][^:()\n]*:\d+: )/m;
const sameBytes = (a, b) => { if (!a || !b || a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; };
const latin1 = (b) => new TextDecoder('latin1').decode(b);
// A log's lines as the page joins them (src/tex.js parseTeXLog: a line of 79 characters goes on
// in the next), each with where its pieces start in the log.
function pageLines(log) {
  const raw = log.split('\n'), out = [];
  for (let i = 0, at = 0; i < raw.length; i++) {
    const line = { t: raw[i], at: [at] };
    at += raw[i].length + 1;
    while (raw[i].length === 79 && i + 1 < raw.length) { i++; line.at.push(at); line.t += raw[i]; at += raw[i].length + 1; }
    out.push(line);
  }
  return out;
}
// errors, warnings and bad boxes of a log, in order: what the page lists as problems
function logSig(log) {
  return pageLines(log).map((l) => l.t).filter((l) => /^(?:! |[^\s:()][^:()]*:\d+: |(?:LaTeX|Package|Class|pdfTeX) .*?(?:Warning|Error|warning|error)|\(\S+\)\s|Overfull|Underfull|Missing character)/.test(l)).join('\n');
}
// a PDF without what differs between two runs of one document: its dates and its ID
const pdfCore = (b) => latin1(b).replace(/\/(CreationDate|ModDate) ?\(D:[^)]*\)/g, '/$1 ()').replace(/\/ID ?\[ ?<[0-9A-Fa-f]*> ?<[0-9A-Fa-f]*> ?\]/, '/ID []');
// SyncTeX with each record's file by name (a pass from the format numbers the files otherwise)
function synctexCore(gz) {
  const tags = new Map(), out = [];
  for (const l of latin1(gunzipSync(gz)).split('\n')) {
    const m = /^Input:(\d+):(.*)$/.exec(l);
    if (m) { tags.set(m[1], m[2]); continue; }
    if (/^(?:!|Count:|Postamble:|Post scriptum:)/.test(l)) continue;
    out.push(l.replace(/^([[(hvxkgr$])(\d+),/, (a, c, t) => c + (tags.get(t) || t) + ','));
  }
  return out.join('\n');
}
function listFiles(dir, out = [], rel = '') {
  for (const n of M.FS.readdir(dir)) {
    if (n === '.' || n === '..') continue;
    const st = M.FS.stat(dir + '/' + n);
    if (M.FS.isDir(st.mode)) listFiles(dir + '/' + n, out, rel + n + '/'); else out.push(rel + n);
  }
  return out;
}
// Where the preamble ends: the first \begin{document} of the main file, not after a % on its line.
function preSplit(bytes) {
  let at = -1;
  outer: for (let i = bytes.indexOf(92); i >= 0 && i + BEGIN_DOC.length <= bytes.length; i = bytes.indexOf(92, i + 1)) {
    for (let k = 1; k < BEGIN_DOC.length; k++) if (bytes[i + k] !== BEGIN_DOC[k]) continue outer;
    at = i; break;
  }
  if (at < 1 || at > PRE_MAX_PREAMBLE) return -1;
  for (let i = at - 1; i >= 0 && bytes[i] !== 10; i--) if (bytes[i] === 37) return -1;
  return at;
}
// What a pass of this job could start from: null when the document is not one for a format.
function preContext(job, o) {
  // (not for a stranger's document: its preamble can tell the dump run from a pass, by the
  // folder's path or its own file's size, and loop there, where no pass and no clock is)
  if (job.preamble === false || job.untrusted || !/^[A-Za-z0-9_.-]+$/.test(o.base) || o.mainName !== o.base + '.tex' || !o.mainFile) return null;
  const d = o.mainFile.data, bytes = typeof d === 'string' ? new TextEncoder().encode(d) : d;
  const at = preSplit(bytes);
  if (at < 0) return null;
  const head = bytes.subarray(0, at);
  if (!latin1(head).includes('\\documentclass')) return null;
  const c = { dir: o.dir, cwd: o.cwd, base: o.base, mainName: o.mainName, se: o.se, untrusted: !!job.untrusted, head, tex: o.tex, files: new Set(job.files.map((f) => o.dir + '/' + projectPath(f.path))) };
  c.pre = sha256hex(new TextEncoder().encode(JSON.stringify([1, c.dir, c.cwd, c.mainName, c.se, c.untrusted, sha256hex(head)])));
  return c;
}
// The files a preamble can find when a pass starts, by name. Not the PDF, the log and the
// recorder's file of the document itself: TeX makes the last two before the preamble runs,
// and the PDF is there from a compile's second pass on (a preamble that asks whether its own
// PDF exists is the one thing this key does not tell apart). next: as the next compile's first
// pass will find the folder, which a compile's start clears of all but KEEP's kinds.
const preStays = (c, p) => c.files.has(p) || ((KEEP.test(p) || ASY_OUT.test(p)) && p !== c.cwd + '/' + c.base + '.bcf'); // (the kept .bcf goes too)
function preKey(c, next) {
  const own = new Set(['.pdf', '.log', '.fls'].map((x) => c.cwd + '/' + c.base + x));
  const names = listFiles(c.dir).filter((rel) => !own.has(c.dir + '/' + rel) && (!next || preStays(c, c.dir + '/' + rel)));
  return sha256hex(new TextEncoder().encode(c.pre + '\n' + names.sort().join('\n')));
}
// how the last try to make or use a key's format ended, for the result (tests read it)
function preNote(key, text) {
  PRE.notes.delete(key); PRE.notes.set(key, text);
  if (PRE.notes.size > 200) PRE.notes.delete(PRE.notes.keys().next().value);
}
function preBad(key, why) {
  preNote(key, 'refused: ' + (why || 'the pass from it could not stand'));
  const e = PRE.ready.get(key);
  if (e) { PRE.ready.delete(key); PRE.bytes -= e.fmt.length; }
  PRE.bad.add(key);
  if (PRE.bad.size > 500) PRE.bad.delete(PRE.bad.values().next().value);
}
// The format for the pass about to start, when one passed its check and the files of the
// project the preamble read are byte for byte the ones it was dumped with.
function preLookup(c) {
  if (PRE.hold.has(c.dir)) return null;
  const key = preKey(c), e = PRE.ready.get(key);
  if (!e) return null;
  // (a date a preamble kept is the dump's: a format is for the day it was made on)
  if (e.day !== preDay()) { PRE.ready.delete(key); PRE.bytes -= e.fmt.length; return null; }
  for (const [p, h] of e.inputs) { const b = readBytes(p); if (!b || sha256hex(b) !== h) return null; }
  PRE.ready.delete(key); PRE.ready.set(key, e); // the one used last is dropped last
  return e;
}
// Everything a pass can change in the project's folder, to put back if the pass is thrown away.
function snapFolder(dir) {
  const snap = new Map();
  for (const rel of listFiles(dir)) { const n = M.FS.lookupPath(dir + '/' + rel).node; snap.set(rel, { b: n.usedBytes > (4 << 20) ? n.contents.subarray(0, n.usedBytes) : M.FS.readFile(dir + '/' + rel), t: n.mtime }); }
  return snap;
}
function restoreFolder(dir, snap) {
  for (const rel of listFiles(dir)) if (!snap.has(rel)) { try { M.FS.unlink(dir + '/' + rel); } catch (e) { /* gone */ } }
  for (const [rel, { b, t }] of snap) {
    const p = dir + '/' + rel, now = readBytes(p);
    if (now && sameBytes(now, b)) continue;
    mkdirp(p.slice(0, p.lastIndexOf('/')));
    M.FS.writeFile(p, b);
    M.FS.lookupPath(p).node.mtime = t;
  }
}
const preArgs = (c, e) => ['pdflatex', '-jobname=' + c.base, ...c.tex.slice(1, -3), '--fmt', PRE_DIR + '/' + e.n + '.fmt', e.line];
// One pass from the format. Its log and recorder file are made the ordinary pass's: the
// preamble's part of each comes from the dump run. Null when the pass cannot stand (the
// folder is then as it was before it), and the caller makes the ordinary pass.
function preRun(c, e) {
  // (a program an earlier pass of this compile missed or put off stays noted for the compile: a
  // pass from the format could not tell its own, so this pass is an ordinary one)
  if (SHELL.state.deferred.length || SHELL.state.need.size || SHELL.state.missing.size || SHELL.state.rerun) return null;
  const snap = snapFolder(c.dir), shell0 = SHELL.state.log.length;
  mkdirp(PRE_DIR);
  M.FS.writeFile(PRE_DIR + '/' + e.n + '.fmt', e.fmt, { canOwn: true });
  const r = run(preArgs(c, e));
  try { M.FS.unlink(PRE_DIR + '/' + e.n + '.fmt'); } catch (err) { /* gone */ } // (in the worker's files only while TeX reads it)
  const log = readText(c.base + '.log'), fls = readText(c.base + '.fls');
  const shell = SHELL.state.log.length !== shell0 || SHELL.state.deferred.length || SHELL.state.need.size || SHELL.state.missing.size || SHELL.state.rerun;
  if (r.code || ERR_LINE.test(log) || shell || packMissed.size) {
    restoreFolder(c.dir, snap);
    if (shell) { SHELL.state.log.length = shell0; SHELL.state.deferred = []; SHELL.state.need.clear(); SHELL.state.missing.clear(); SHELL.state.rerun = false; preBad(e.key); return null; }
    // an error: the ordinary pass says whether it is the document's (then the format stays)
    PRE.hold.add(c.dir);
    e.doubt = logSig(preSplice(c, e, log, fls).log);
    return null;
  }
  const out = preSplice(c, e, log, fls);
  M.FS.writeFile(c.base + '.log', out.log);
  M.FS.writeFile(c.base + '.fls', out.fls);
  return { code: r.code, stdout: r.stdout, stderr: r.stderr, log: out.log, fls: out.fls };
}
function preSplice(c, e, log, fls) {
  const open = '(./' + c.mainName;
  const h = log.indexOf('\n**'), o = log.indexOf(open, h);
  let outLog = log;
  if (h >= 0 && o >= 0) {
    const b = log.lastIndexOf('\nLaTeX2e <', o);
    const banner = b > h ? log.slice(b + 1, o).replace(/\s+$/, '') + '\n' : '';
    const rest = log.slice(o + open.length).replace(/^[ \t]*\n?/, '');
    outLog = log.slice(0, h + 1).replace(/\(preloaded format=[^)]*\)/, e.ident) + '**' + c.mainName + '\n' + open + '\n' + banner + e.log + (e.log.endsWith('\n') ? '' : '\n') + rest;
  }
  const lines = fls.split('\n').filter((l) => !l.startsWith('INPUT ' + PRE_DIR + '/'));
  return { log: outLog, fls: [lines[0], ...e.read, ...lines.slice(1)].join('\n') };
}
// The preamble's part of the dump run's log without the ")" that closed the main file there
// (in a pass the body follows): the first ")" that closes no file opened after it, counted
// as the page counts a log's files (words in parentheses left out). The text stays as TeX
// broke it into lines, so the page reads it as it reads the log of an ordinary pass.
function preLogPart(part) {
  let depth = 0;
  for (const line of pageLines(part)) {
    const t = line.t.replace(/\((?!\.{0,2}\/)[^()]*\)/g, (m) => ' '.repeat(m.length));
    const re = /\((?=\.{0,2}\/)|\)/g;
    for (let m; (m = re.exec(t));) {
      if (m[0] === '(') { depth++; continue; }
      if (depth-- > 0) continue;
      // where that character is in the text: the pieces of a joined line have no "\n" between them
      let k = 0, left = m.index;
      const piece = part.slice(line.at[0]).split('\n');
      while (k < line.at.length - 1 && left >= piece[k].length) left -= piece[k++].length;
      const i = line.at[k] + left;
      return part.slice(0, i) + part.slice(i + 1);
    }
  }
  return null;
}
function copyTree(from, to, budget) {
  mkdirp(to);
  for (const n of M.FS.readdir(from)) {
    if (n === '.' || n === '..') continue;
    const st = M.FS.stat(from + '/' + n);
    if (M.FS.isDir(st.mode)) { copyTree(from + '/' + n, to + '/' + n, budget); continue; }
    if ((budget.left -= st.size) < 0) throw new Error('too large a project for a copy');
    M.FS.writeFile(to + '/' + n, M.FS.readFile(from + '/' + n));
    M.FS.lookupPath(to + '/' + n).node.mtime = M.FS.lookupPath(from + '/' + n).node.mtime;
  }
}
// fn runs in a copy of the project's folder under the folder's own path; the folder itself
// waits elsewhere and comes back untouched, whatever fn's TeX wrote or removed.
function inCopy(c, fn) {
  const FS = M.FS, keep = PRE_KEEP + '/k';
  mkdirp(PRE_KEEP);
  FS.chdir('/'); // (a folder that is the working directory cannot be moved)
  try { rmTree(keep, null); FS.rmdir(keep); } catch (e) { /* none left */ }
  FS.rename(c.dir, keep);
  try {
    copyTree(keep, c.dir, { left: PRE_MAX_PROJECT });
    rmTree(c.dir, (p) => preStays(c, p)); // what a compile's start removes
    FS.chdir(c.cwd);
    return fn(keep);
  } finally {
    try { FS.chdir('/'); rmTree(c.dir, null); FS.rmdir(c.dir); } catch (e) { /* as far as it went */ }
    FS.rename(keep, c.dir);
  }
}
// The dump: the preamble alone, read as the main file, in INITEX on top of pdflatex.fmt.
function preDump(c, key) {
  let why = '';
  const no = (w) => { why = w; return null; };
  const e = inCopy(c, () => {
    M.FS.writeFile(c.mainName, c.head);
    for (const x of ['.fmt', '.log', '.fls']) { try { M.FS.unlink(c.base + x); } catch (err) { /* none */ } }
    preAsked = new Set();
    const r = run(['pdflatex', '-ini', '-jobname=' + c.base, ...c.tex.slice(1, -3).filter((a) => !/^-synctex/.test(a)), '&pdflatex', PRE_EJ('A') + '\\csname @@input\\endcsname ' + c.mainName + ' ' + PRE_FIN]);
    const asked = preAsked; preAsked = null;
    const fmt = readBytes(c.base + '.fmt'), log = readText(c.base + '.log'), fls = readText(c.base + '.fls');
    // (the one file of the project the key does not tell: there from a compile's second pass on)
    if (asked.has(c.base + '.pdf')) return no('the preamble looks for the document\'s own PDF');
    if (!fmt || !fmt.length || fmt.length > PRE_MAX_BYTES / 2 || SHELL.state.log.length || SHELL.state.deferred.length || SHELL.state.need.size || SHELL.state.missing.size || packMissed.size) return no(fmt ? 'a program ran in the preamble, or a file could not be loaded' : 'no format was written: ' + (log.match(/^(?:! .*|.*:\d+: .*)$/m) || [''])[0].slice(0, 120));
    // no error but \showlists' own "! OK.", nothing written but the format and the log
    if ((log.match(/^! .*$/gm) || []).join() !== '! OK.' || /^[^\s:()][^:()\n]*:\d+: /m.test(log)) return no('an error in the preamble');
    const { abs } = flsFiles(fls);
    for (const m of fls.matchAll(/^OUTPUT (.*)$/gm)) if (abs(m[1]) !== abs(c.base + '.log') && abs(m[1]) !== abs(c.base + '.fmt')) return no('the preamble writes ' + m[1]);
    // (the first is written before TeX has a log, so to the terminal; the log's first line shows
    // the command with these words in it, so the second is the last there)
    const ejA = [...(r.stdout || '').replace(/\n/g, '').matchAll(/RIKUY-EJA:(.*?):EJA/g)].pop(), ejB = [...log.replace(/\n/g, '').matchAll(/RIKUY-EJB:(.*?):EJB/g)].pop();
    if (!ejA || !ejB || ejA[1] !== ejB[1]) return no('the preamble sets \\everyjob');
    const probe = /RIKUY-PROBE group=(\d+) if=(\d+) dead=(\d+) stacks=(\d+) seed=([tsn]) open=([\d,]*)\./.exec(log.replace(/\n/g, ''));
    if (!probe || probe[1] !== '1' || probe[2] !== '0' || probe[4] !== '1' || probe[6] !== '') return no(!probe ? 'no answer from the dump run' : probe[4] !== '1' ? 'the preamble makes a colour stack' : probe[6] ? 'the preamble leaves a file open for reading' : 'the preamble ends inside a group or a conditional');
    // the lists: only an outer vertical list, on it only what can be put back as it was
    const a = log.indexOf('\n### '), z = log.indexOf('\n! OK.');
    if (a < 0 || z < a) return no('no lists in the dump run');
    const lists = log.slice(a + 1, z).split('\n');
    if (lists.shift() !== '### vertical mode entered at line 0') return no('the preamble ends inside a box or a paragraph');
    let replay = '';
    for (const l of lists) {
      let m;
      if (!l.trim() || l === '### current page:' || l === '### recent contributions:') continue;
      if (l === '\\write-{}') replay += '\\write-1{}';
      else if ((m = /^\\pdfcolorstack (\d+) push \{([0-9a-zA-Z. ]*)\}$/.exec(l))) replay += '\\pdfcolorstack ' + m[1] + ' push{' + m[2] + '}';
      else if ((m = /^prevdepth (ignored|-?\d+\.\d+)$/.exec(l))) replay += m[1] === 'ignored' ? '' : '\\prevdepth=' + m[1] + 'pt ';
      else return no('the preamble leaves on the page: ' + l.slice(0, 80));
    }
    if (probe[3] !== '0') replay += '\\deadcycles=' + probe[3] + ' ';
    if (probe[5] === 't') replay += PRE_RESEED;
    // the preamble's part of the log: after the main file's "(", up to the ")" at its end
    const open = '(./' + c.mainName, o = log.indexOf(open), end = log.search(/^RIKUY-PROBE group=\d/m);
    const part = o < 0 || end < o ? null : preLogPart(log.slice(o + open.length, end));
    if (part == null) return no('the dump run did not read the main file to its end');
    if (PRE_CLOCK.test(latin1(c.head)) || PRE_OWN.test(latin1(c.head))) return no('the preamble uses the clock, random numbers, a file\'s date or size, or a font map');
    const inputs = [], read = [], scanned = new Set();
    for (const m of fls.matchAll(/^INPUT (.*)$/gm)) {
      const p = abs(m[1]);
      if (/\.fmt$/.test(p)) continue;
      read.push(m[0]);
      if (p !== abs(c.mainName) && !scanned.has(p) && !/\.(?:tfm|vf|pfb|enc|map)$/.test(p)) {
        scanned.add(p);
        const b = readBytes(p);
        if (b && !p.startsWith('/texlive/') && PRE_OWN.test(latin1(b))) return no('a file of the project the preamble reads uses a file\'s date or size, or random numbers: ' + p.slice(p.lastIndexOf('/') + 1));
        if (b && !(p.startsWith('/texlive/') && PRE_CLOCK_OK.test(p)) && PRE_CLOCK.test(latin1(b))) return no('the preamble reads a file that uses the clock, random numbers or a font map: ' + p.slice(p.lastIndexOf('/') + 1));
      }
      if (!p.startsWith('/texlive/') && p !== abs(c.mainName) && !inputs.some((x) => x[0] === p)) { const b = readBytes(p); if (!b) return no('a file the preamble read is gone'); inputs.push([p, sha256hex(b)]); }
    }
    // the pass's first line: what the format cannot hold put back, then the file from its
    // first line, its preamble taken as characters up to \begin{document} and dropped
    const line = '\\begingroup' + PRE_NORM + replay + '\\edef\\rikuy@g{\\def\\noexpand\\rikuy@g##1\\string\\begin\\string{\\detokenize{document}\\string}{\\endgroup\\noexpand\\begin{document}}}\\rikuy@g' +
      '\\def\\rikuy@i{\\count@=0 \\loop\\catcode\\count@=12 \\advance\\count@ 1 \\ifnum\\count@<256 \\repeat\\expandafter\\rikuy@g\\@@input ' + c.mainName + ' }\\rikuy@i';
    return { key, n: ++preSeq, fmt: fmt.slice(), line, inputs, read, log: part.replace(/^[ \t]*\n?/, ''), ident: '', day: preDay() };
  });
  if (!e) PRE.why = why;
  return e;
}
let preSeq = 0;
// names TeX looked for and did not find during a dump run (kpathsea asks the mirror for them)
let preAsked = null;
// The format a job before this one dumped and had no time to check, when it is still this
// preamble's: someone who goes on typing has a compile every other second, and each one
// drops the job that was waiting. Without this the dump was made again after every compile,
// each time in the next compile's way, and no format was ever ready.
function preHalf(key) {
  const h = PRE.half;
  if (!h || h.key !== key || h.e.day !== preDay()) return null;
  for (const [p, hash] of h.e.inputs) { const b = readBytes(p); if (!b || sha256hex(b) !== hash) return null; }
  return h.e;
}
// One pass from the format on the files the last ordinary pass left, against that pass.
function preVerify(c, e, normal) {
  return inCopy(c, (keep) => {
    const r = preRun(c, e);
    if (!r) { PRE.why = 'the pass from it ended with an error, or ran a program'; return false; }
    const own = (x) => c.cwd + '/' + c.base + x;
    const wrote = flsFiles(normal.fls).written;
    const real = (p) => readBytes(keep + p.slice(c.dir.length));
    const now = new Set(listFiles(c.dir).map((rel) => c.dir + '/' + rel));
    // what that pass wrote, this one wrote too
    for (const p of [...wrote, own('.pdf'), own('.synctex.gz')]) if (p.startsWith(c.dir + '/') && real(p) && !now.has(p)) { PRE.why = 'not written: ' + p.slice(c.dir.length + 1); return false; }
    for (const p of now) {
      const a = real(p), b = M.FS.readFile(p);
      if (!a) { PRE.why = 'written only from the format: ' + p.slice(c.dir.length + 1); return false; }
      if (p === own('.log') || p === own('.fls')) continue;
      if (p === own('.pdf')) { if (pdfCore(a) !== pdfCore(b)) { PRE.why = 'the PDF differs'; return false; } continue; }
      if (p === own('.synctex.gz')) { if (synctexCore(a) !== synctexCore(b)) { PRE.why = 'SyncTeX differs'; return false; } continue; }
      if (!sameBytes(a, b)) { PRE.why = 'differs: ' + p.slice(c.dir.length + 1); return false; }
    }
    const w = (fls) => [...flsFiles(fls).written].sort().join('\n');
    if (logSig(r.log) !== logSig(normal.log)) { PRE.why = 'the log\'s errors and warnings differ'; return false; }
    if (w(r.fls) !== w(normal.fls)) { PRE.why = 'other files written'; return false; }
    return true;
  });
}
// After a compile, when nothing else is asked of the worker: the dump, then (the worker let
// go in between, so a compile that came meanwhile runs first) the check.
function preStep() {
  PRE.timer = 0;
  const job = PRE.pending;
  if (!job || BUSY) return;
  PRE.why = '';
  const c = job.c;
  post({ status: 'format-work' }); // (the page lets a worker go that does not come back from this: src/tex.js)
  QUIET = true;
  SHELL.reset();
  KPSE_VARS.shell_escape = c.se === '-shell-escape' ? 't' : 'p';
  let again = false;
  try {
    if (!job.e) {
      job.e = preDump(c, job.key);
      if (job.e) { job.e.ident = (/\(preloaded format=[^)]*\)/.exec(job.normal.log) || [''])[0]; again = !!job.e.ident; }
      if (!again) preBad(job.key, PRE.why || 'no format');
      // (kept until its check is done: a compile that comes before the check starts a new
      // job, which takes this format up instead of dumping the preamble again; see preHalf)
      else {
        PRE.half = { key: job.key, e: job.e };
        // (it is memory as the ready ones are: they make room for it)
        while (PRE.ready.size && PRE.bytes + job.e.fmt.length > PRE_MAX_BYTES) { const [k, old] = PRE.ready.entries().next().value; PRE.ready.delete(k); PRE.bytes -= old.fmt.length; }
      }
    } else if ((PRE.half = null, preVerify(c, job.e, job.normal))) {
      PRE.ready.set(job.key, job.e);
      PRE.bytes += job.e.fmt.length;
      while (PRE.ready.size > PRE_MAX_FORMATS || PRE.bytes > PRE_MAX_BYTES) { const [k, old] = PRE.ready.entries().next().value; PRE.ready.delete(k); PRE.bytes -= old.fmt.length; }
      preNote(job.key, 'ready');
    } else preBad(job.key, PRE.why || 'a pass from it differs from the ordinary pass');
  } catch (err) { preBad(job.key, String((err && err.message) || err)); } finally {
    QUIET = false;
    SHELL.reset();
    packMissed.clear();
    PRE.hold.delete(c.dir);
    try { M.FS.unlink(PRE_DIR + '/' + (job.e ? job.e.n : 0) + '.fmt'); } catch (err) { /* none */ }
    // (the page is told that the step is over, whichever way: it times each one)
    if (again) { post({ status: 'format-rest' }); PRE.timer = setTimeout(preStep, 0); } else { PRE.pending = null; status('format', { note: PRE.notes.get(job.key) || '' }); }
  }
}

async function compile(job) {
  // every name is checked before anything is written or cleaned
  for (const f of job.files) projectPath(f.path);
  projectPath(job.main);
  const t0 = performance.now();
  readLog = new Set();
  jobPacks.clear(); packMissed.clear();
  jobScripts = false;
  netBytes = 0;
  pipeCache.clear(); pipeCacheSize = 0; pipeSessions.clear();
  const dir = projectDir(job.project || job.id); // stable per project, so its .aux and .bbl carry over
  mkdirp(dir);
  touchProject(dir);
  // keep last run's intermediates unless a clean build was asked for; drop everything else
  rmTree(dir, job.clean ? null : (p) => KEEP.test(p) || ASY_OUT.test(p));
  if (job.clean) { asySigs.delete(dir); madeBbl.delete(dir); }
  const ownBblPath = projectPath(job.main).replace(/\.tex$/i, '') + '.bbl';
  for (const f of job.files) {
    if (projectPath(f.path) === ownBblPath && madeBbl.has(dir)) {
      if (madeBbl.get(dir) === (typeof f.data === 'string' ? f.data : new TextDecoder().decode(f.data))) continue;
      madeBbl.delete(dir); // the project's .bbl itself changed: it is the one to use again
    }
    const p = dir + '/' + projectPath(f.path);
    mkdirp(p.slice(0, p.lastIndexOf('/')));
    M.FS.writeFile(p, f.data);
  }
  const dec = new TextDecoder();
  const textOf = (f) => (typeof f.data === 'string' ? f.data : dec.decode(f.data));
  const texFiles = job.files.filter((f) => /\.(tex|sty|cls|ltx)$/i.test(f.path));
  const mainFile = job.files.find((f) => f.path.replace(/^\/+/, '') === job.main);
  const mainText = mainFile ? textOf(mainFile) : '';
  const allText = texFiles.map(textOf).join('\n');
  jobScripts = SCRIPTS_RE.test(allText);
  const { engine, why } = pickEngine(job, mainText, allText);
  const E = ENGINES[engine];
  // the packs holding the packages and class this document names: fetched together up front,
  // not one by one from inside TeX
  const want = new Set(job.prefetch || []);
  // (XeTeX reads ICU's data as it starts: that pack with the others, not from inside TeX)
  if (engine === 'xelatex' && icuPack() != null) want.add(icuPack());
  for (const f of texFiles) {
    const t = textOf(f);
    const re = /\\(usepackage|RequirePackage|documentclass|LoadClass|use(|color|font|inner|outer)theme)\s*(?:\[[^\]]*\])?\s*\{([^}]*)\}/g;
    let m;
    while ((m = re.exec(t))) {
      for (let name of m[3].split(',')) {
        name = name.trim();
        if (m[2] !== undefined) name = 'beamer' + m[2] + 'theme' + name; // \usecolortheme{x} loads beamercolorthemex.sty
        for (const n of INDEX.provides[name] || []) want.add(n);
      }
    }
  }
  if (MIRROR) {
    const mw = new Set();
    for (const f of texFiles) for (const m of textOf(f).matchAll(/\\(?:usepackage|RequirePackage|documentclass)\s*(?:\[[^\]]*\])?\s*\{([^}]*)\}/g)) for (const n of m[1].split(',')) {
      if (INDEX.provides[n.trim()]) continue;
      for (const k of MIRROR.index.provides[n.trim()] || []) mw.add(k);
    }
    if (mw.size) { status('fetch', { packs: mw.size }); await Promise.all([...mw].map((k) => mirrorPackAsync(k).catch(() => null))); }
  }
  for (const n of [...want]) if (packs.has(n)) want.delete(n);
  if (want.size) { status('fetch', { packs: want.size }); await Promise.all([...want].map((n) => loadPackAsync(n).catch(() => null))); }
  const mainPath = job.main;
  const sub = mainPath.includes('/') ? mainPath.slice(0, mainPath.lastIndexOf('/')) : '';
  const cwd = sub ? dir + '/' + sub : dir;
  M.FS.chdir(cwd);
  const base = mainPath.slice(mainPath.lastIndexOf('/') + 1).replace(/\.tex$/i, '');
  // Shell escape on: -shell-escape, as Overleaf runs it (the programs are emulated in this
  // worker, so nothing reaches the computer). Off: TeX Live's default, restricted to its list of
  // safe programs (makeindex, bibtex, repstopdf, kpsewhich, latexminted, ...).
  const unrestricted = job.shellEscape !== false;
  KPSE_VARS.shell_escape = unrestricted ? 't' : 'p';
  const tex = E.cmd(base, unrestricted ? '-shell-escape' : '-shell-restricted');
  SHELL.reset();
  await preloadTools(texFiles, job.files, engine);
  if (E.out === 'dvi') for (const k of ['dvips', 'gs']) if (!TOOLS[k]) { status('tool-fetch', { tool: TOOL_NAMES[k] }); await loadTool(k).catch(() => {}); }
  const runs = [];
  let reread = rereadState(readText(base + '.fls'));
  // a pass of pdfLaTeX starts from this preamble's format when there is one (see PRE)
  PRE.pending = null;
  const pre = engine === 'pdflatex' ? preContext(job, { dir, cwd, base, mainName: mainPath.slice(mainPath.lastIndexOf('/') + 1), mainFile, se: tex[4], tex }) : null;
  let fromFormat = 0, lastFls = '', lastMs = 0;
  const texRun = () => {
    status('pass', { n: runs.filter((x) => x.cmd === 'tex').length + 1, engine });
    const before = reread;
    const e = pre ? preLookup(pre) : null;
    let r = e ? preRun(pre, e) : null;
    const quick = !!r;
    if (!r) { const t = performance.now(); r = run(tex); lastMs = performance.now() - t; }
    const log = quick ? r.log : readText(base + '.log');
    const fls = quick ? r.fls : readText(base + '.fls');
    if (quick) fromFormat++;
    else if (pre) {
      // the pass from the format ended with an error: the document's own if this pass has it too
      if (e && e.doubt != null) { if (e.doubt !== logSig(log)) preBad(e.key); e.doubt = null; }
      if (!r.code && !ERR_LINE.test(log)) PRE.hold.delete(dir);
    }
    lastFls = fls;
    reread = rereadState(fls);
    runs.push({ cmd: 'tex', engine, code: r.code, log, err: (r.stderr || '').slice(-3000), rewrote: rewrote(fls, log, before), quick });
    return runs[runs.length - 1];
  };
  const texPasses = () => runs.filter((x) => x.cmd === 'tex').length;
  let pendingRerun = false;
  let toolLoads = 0;
  // one TeX pass, then what it asked for: a program module it needed (loaded, and the pass run
  // again), and the programs whose output TeX reads on the next pass (makeindex, bibtex)
  const pass = async () => {
    let x = texRun();
    while (SHELL.state.need.size && toolLoads < 3) {
      const need = [...SHELL.state.need];
      SHELL.state.need.clear(); SHELL.state.deferred = [];
      toolLoads++;
      for (const k of need) {
        if (k === 'tex') { await addTeXInstance().catch((e) => SHELL.state.log.push({ cmd: 'tex', code: 1, err: e.message })); continue; }
        status('tool-fetch', { tool: TOOL_NAMES[k] || k }); await loadTool(k).catch((e) => SHELL.state.log.push({ cmd: k, code: 1, err: 'could not load: ' + e.message }));
      }
      runs.pop();
      x = texRun();
    }
    if (SHELL.state.rerun) { SHELL.state.rerun = false; pendingRerun = true; }
    if (x.rewrote) pendingRerun = true;
    if (SHELL.state.deferred.length) {
      const jobs = SHELL.state.deferred; SHELL.state.deferred = [];
      if (runPrograms(jobs, runs)) pendingRerun = true;
      noteIndexInputs(jobs, dir);
    }
    return x;
  };

  const citesBefore = citesIn(base + '.aux'), setupBefore = bibSetupIn(base + '.aux');
  job.lastBcf = readText(base + '.bcf');
  // a kept .bcf would make the next run look like biblatex even after the document left it,
  // and a kept .bbl written for the other bibliography system would break the first pass
  if (exists(base + '.bcf')) M.FS.unlink(base + '.bcf');
  const usesBiblatex = texFiles.some((f) => /\.(tex|ltx)$/i.test(f.path) && /\\usepackage\s*(\[[^\]]*\])?\s*\{biblatex\}/.test(textOf(f)));
  if (exists(base + '.bbl') && /\\refsection|\\datalist|\\abx@/.test(readText(base + '.bbl').slice(0, 4000)) !== usesBiblatex) M.FS.unlink(base + '.bbl');
  // the .aux of another engine can hold what this one cannot read (font commands, \pdf...)
  if (lastEngine.get(dir) && lastEngine.get(dir) !== engine) for (const x of ['.aux', '.toc', '.lof', '.lot', '.out', '.nav', '.snm']) if (exists(base + x)) M.FS.unlink(base + x);
  lastEngine.set(dir, engine);
  const bibStale = (job.bibSig || '') !== (bibSigs.get(dir) || '');
  // A first run starts from the .aux a one page document without references writes, as latexmk
  // does (its set_trivial_aux_fdb): such a document then needs one pass, not two (a 3D pgfplots
  // figure: a minute less). Any other document rewrites it and gets its second pass as before.
  if (!exists(base + '.aux')) {
    M.FS.writeFile(base + '.aux', TRIVIAL_AUX);
    reread.set(M.FS.cwd().replace(/\/$/, '') + '/' + base + '.aux', TRIVIAL_AUX);
  }
  // latexmk's rule ($bibtex_use = 1): when a .bib the document names is missing and the project
  // brings its own .bbl, bibtex is not run. It would fail and write an empty .bbl over the one
  // the document came with: arXiv's sources carry the .bbl and seldom the .bib, and in run
  // 43936586314 183 papers printed [?] where TeX Live's latexmk printed the numbers.
  const ownBbl = job.files.some((f) => projectPath(f.path) === (sub ? sub + '/' : '') + base + '.bbl');
  // the project's own .bbl as this run wrote it, while no made one stands in for it
  const ownText = ownBbl && !madeBbl.has(dir) && exists(base + '.bbl') ? readText(base + '.bbl') : null;
  let r = await pass();
  const fatal = (x) => /Emergency stop|Fatal error occurred|==> Fatal error|No pages of output/.test(x.log) && !exists(base + '.' + E.out);
  // A .bbl the document came with that this biblatex cannot read (its macros change between
  // versions, and arXiv papers keep the .bbl of the one they were written with: two papers of run
  // 43936586314) stops the first pass at 100 errors. latexmk -f goes on to biber, which writes it
  // again; so does this loop, after one pass without it.
  if (ownBbl && fatal(r) && r.log.includes('./' + base + '.bbl:')) { M.FS.unlink(base + '.bbl'); r = await pass(); }
  // bibliography
  const aux = readText(base + '.aux');
  const wantsBib = /\\bibdata\{|\\abx@aux@/.test(aux) || exists(base + '.bcf');
  if (!fatal(r) && wantsBib) {
    const bcf = exists(base + '.bcf') && /backend=biber|<bcf:controlfile/.test(readText(base + '.bcf'));
    const citesNow = citesIn(base + '.aux');
    const changed = bibStale || citesNow !== citesBefore || bibSetupIn(base + '.aux') !== setupBefore || !exists(base + '.bbl');
    if (bcf) {
      if (changed || readText(base + '.bcf') !== job.lastBcf) {
        status('biber');
        const b = await runBiber(cwd, base, job.files, sub);
        runs.push({ cmd: 'biber', code: b.code, log: b.log });
        if (b.bbl != null && ownText != null && exists(base + '.bbl') && betterBbl(ownText, b.bbl, readText(base + '.aux'), false) === ownText) {
          runs.push({ cmd: 'biber', code: 0, log: 'Kept the project\'s own .bbl: it resolves more of the citations than biber\'s from the .bib files.' });
        } else if (b.bbl != null) {
          M.FS.writeFile(base + '.bbl', b.bbl); bibSigs.set(dir, job.bibSig || '');
          if (ownText != null) madeBbl.set(dir, ownText);
          r = await pass();
        }
      }
    } else if (changed && !(ownBbl && bibMissing(aux))) {
      status('bibtex');
      const b = run(['bibtex8', '--8bit', base + '.aux']);
      runs.push({ cmd: 'bibtex', code: b.code, log: readText(base + '.blg') || b.stdout });
      if (ownText != null && exists(base + '.bbl') && betterBbl(ownText, readText(base + '.bbl'), readText(base + '.aux'), citesBefore === '') === ownText) {
        M.FS.writeFile(base + '.bbl', ownText);
        runs.push({ cmd: 'bibtex', code: 0, log: 'Kept the project\'s own .bbl: it resolves more of the citations than bibtex\'s from the .bib files.' });
      } else if (ownText != null && exists(base + '.bbl')) madeBbl.set(dir, ownText);
      if (exists(base + '.bbl')) bibSigs.set(dir, job.bibSig || '');
      r = await pass();
    }
  }
  // indexes, glossaries and nomenclatures, as latexmk runs them
  if (!fatal(r) && await indexTools(base, dir, runs)) r = await pass();
  // (a document of figures alone has no pages until they are drawn)
  if (!/Emergency stop|Fatal error occurred|==> Fatal error/.test(r.log) && await asyFigures(base, dir, runs)) r = await pass();
  // reruns until references settle, five TeX passes in all at most (bibliography and index passes count)
  while (!fatal(r) && (needsRerun(r.log) || pendingRerun) && texPasses() < 5) { pendingRerun = false; r = await pass(); if (await indexTools(base, dir, runs)) pendingRerun = true; }
  let log = r.log;
  // XeTeX's output goes through xdvipdfmx, as xelatex does it on a desktop
  if (E.out === 'xdv' && exists(base + '.xdv')) {
    status('driver');
    const d = run(['xdvipdfmx', '-o', base + '.pdf', base + '.xdv']);
    const dlog = (d.stderr + '\n' + d.stdout).trim();
    runs.push({ cmd: 'xdvipdfmx', code: d.code, log: dlog });
    if (dlog && (d.code || !exists(base + '.pdf') || /warning|error|fatal/i.test(dlog))) log += '\n\n[xdvipdfmx]\n' + dlog + '\n';
  }

  // DVI: dvips makes PostScript, Ghostscript (ps2pdf) the PDF, as latex + dvips + ps2pdf does
  if (E.out === 'dvi' && exists(base + '.dvi')) {
    status('driver', { tool: 'dvips' });
    for (const cmd of ['dvips -o "' + base + '.ps" "' + base + '.dvi"', 'ps2pdf "' + base + '.ps" "' + base + '.pdf"']) {
      const n = SHELL.state.log.length;
      const code = SHELL.dispatch(cmd, cwd);
      const err = SHELL.state.log.slice(n).map((x) => x.err).join('').trim();
      runs.push({ cmd: cmd.split(' ')[0], code, log: err });
      if (err && (code || !exists(base + '.pdf'))) log += '\n\n[' + cmd.split(' ')[0] + ']\n' + err + '\n';
      if (code) break;
    }
  }
  // a document from a link may have written into the cache folder itself (Lua can write
  // anywhere), and what is kept is loaded by every later LuaLaTeX run: keep nothing of its runs
  if (engine === 'lualatex' && !job.untrusted) saveFontCaches().catch(() => {});
  // A preamble compiled twice gets its format, made once the result is out (preStep): when
  // this compile ended settled and clean with an ordinary pass, and no program ran in it.
  if (pre) {
    const n = (PRE.seen.get(pre.pre) || 0) + 1;
    PRE.seen.delete(pre.pre); PRE.seen.set(pre.pre, n);
    if (PRE.seen.size > 64) PRE.seen.delete(PRE.seen.keys().next().value);
    const last = runs.filter((x) => x.cmd === 'tex').pop();
    const key = preKey(pre, true);
    if (n >= 2 && last === r && !r.quick && lastMs < PRE_MAX_PASS && !r.code && !ERR_LINE.test(r.log) && !needsRerun(r.log) && !pendingRerun && !SHELL.state.log.length && !SHELL.state.missing.size &&
        !packMissed.size && exists(base + '.pdf') && !PRE.ready.has(key) && !PRE.bad.has(key)) PRE.pending = { c: pre, key, e: preHalf(key), normal: { log: r.log, fls: lastFls } };
  }
  // pdfTeX leaves an empty .pdf behind when a run had "No pages of output": that is no PDF
  const pdfFile = readBytes(base + '.pdf');
  // (nor is what TeX had written when a file it needed could not be loaded)
  const pdf = pdfFile && pdfFile.length && !packMissed.size ? pdfFile : null;
  const synctex = readBytes(base + '.synctex.gz');
  const out = {
    id: job.id,
    ok: !!pdf,
    engine,
    engineLabel: E.label,
    engineWhy: why,
    pdf: pdf ? pdf.slice().buffer : null,
    synctex: synctex ? synctex.slice().buffer : null,
    log,
    runs: runs.map((x) => ({ cmd: x.cmd, code: x.code, log: x.cmd === 'tex' ? (x.code && !/\(see the transcript file/.test(x.log) ? x.err : '') : x.log })),
    passes: texPasses(),
    // how many of them started from the preamble's format, and how the last try to make one ended
    fromFormat,
    formatNote: pre ? PRE.notes.get(preKey(pre, true)) || '' : '',
    shell: SHELL.state.log.slice(0, 200),
    missing: [...SHELL.state.missing],
    // the packs this compile read, [number, folder], and the folders of those it could not load
    read: [...jobPacks].sort((x, y) => x - y).map((n) => [n, packFolder(n), packFirst(n)]),
    unkept: [...new Set([...packMissed].map(packFolder))],
    // true when every pack that failed is one of the Chinese and Arabic ones (x in the index),
    // which the artifact on claude.ai has no room for: the page then names the hosted Rikuy
    unkeptScripts: packMissed.size > 0 && [...packMissed].every((n) => !!(INDEX.packs[n] && INDEX.packs[n].x)),
    ms: Math.round(performance.now() - t0),
    net: netBytes,
    reads: job.trace ? [...readLog] : undefined,
    files: job.read ? Object.fromEntries(job.read.filter((p) => exists(p)).map((p) => [p, readBytes(p).slice()])) : undefined, // tests
    packs: [...usedPacks]
  };
  readLog = null;
  return out;
}
const lastEngine = new Map(); // project dir -> engine of its last compile

// Build-time and test use: run one program of the binary in a scratch folder and hand back
// the files asked for (formats, font caches).
function execJob(job) {
  const work = '/home/web_user/exec';
  try { rmTree(work, null); } catch (e) { /* new */ }
  mkdirp(work);
  for (const f of job.files || []) { const p = f.path.startsWith('/') ? f.path : work + '/' + f.path; mkdirp(p.slice(0, p.lastIndexOf('/'))); try { M.FS.unlink(p); } catch (e) { /* new */ } M.FS.writeFile(p, f.data); }
  M.FS.chdir(work);
  readLog = new Set();
  const fc = {};
  const r = run(job.args, job.fcdump ? () => dumpFcCaches(fc) : null);
  const files = {};
  for (const p of job.read || []) { const q = p.startsWith('/') ? p : work + '/' + p; if (exists(q)) files[p] = readBytes(q).slice(); }
  const listed = {};
  for (const d of job.list || []) { try { listed[d] = M.FS.readdir(d).filter((x) => x !== '.' && x !== '..'); } catch (e) { listed[d] = null; } }
  const reads = [...readLog];
  readLog = null;
  return { code: r.code, stdout: r.stdout, stderr: r.stderr, files, listed, reads, fc };
}

// fontconfig cannot write its caches here (it locks with link(), which the binary lacks), but it
// builds each directory's cache as one block in memory, laid out exactly as the file it would
// write (fcint.h: magic, version, size, offset of the directory name, ...). After a run that made
// it scan, those blocks are copied out of the heap; the file name is md5(dir)-le32d8.cache-8.
function dumpFcCaches(out) {
  const H = M.HEAPU8, dv = new DataView(H.buffer);
  for (let i = 0; i + 32 < H.length; i += 4) {
    if (H[i] !== 0x05 || H[i + 1] !== 0xfc || H[i + 2] !== 0x02 || H[i + 3] !== 0xfc) continue;
    const version = dv.getInt32(i + 4, true), size = dv.getInt32(i + 8, true), dirOff = dv.getInt32(i + 12, true);
    if (version !== 8 || size < 40 || size > 64e6 || dirOff < 32 || dirOff >= size || i + size > H.length) continue;
    let e = i + dirOff;
    while (e < i + size && H[e]) e++;
    const dir = new TextDecoder().decode(H.subarray(i + dirOff, e));
    if (!dir.startsWith('/texlive/')) continue;
    const blob = H.slice(i, i + size);
    blob[0] = 0x04; // FC_CACHE_MAGIC_MMAP, as fontconfig writes it
    out[dir] = blob;
  }
}

let booting = null;
onmessage = async ({ data }) => {
  BUSY++;
  try {
    if (data.init) {
      // tests fix the clock (SOURCE_DATE_EPOCH, FORCE_SOURCE_DATE) so a PDF can be compared with a
      // desktop TeX Live's; the editor never sends env, so \today stays today for its users
      if (data.env && !booting) Object.assign(ENV, data.env);
      if (data.mirror && !booting) MIRROR_URL = new URL(data.mirror, data.base || self.location.href).href;
      booting = booting || boot(data.base || self.location.href);
      await booting;
      post({ ready: true, packs: INDEX.packs.length, files: INDEX.files.length, v: INDEX.v, bytes: { on: !!BYTES_WASM, stats: bytesStats }, mirror: MIRROR ? { files: MIRROR.index.files.length, error: null } : (MIRROR_URL ? { error: mirrorError } : null) });
    } else if (data.prefetch) {
      await booting;
      await Promise.all(data.prefetch.map((n) => loadPackAsync(n).catch(() => null)));
    } else if (data.keep) {
      try {
        if (!booting) throw new Error('the engine has not started');
        await booting;
        post({ kept: await keep(data.keep.folders) });
      } catch (e) { post({ kept: { error: String((e && e.message) || e) } }); }
    } else if (data.compile) {
      await booting;
      const res = await compile(data.compile);
      post({ result: res }, [res.pdf, res.synctex].filter(Boolean));
      if (PRE.pending && !PRE.timer) PRE.timer = setTimeout(preStep, 150);
    } else if (data.exec) {
      await booting;
      if (data.exec.packs) await Promise.all(data.exec.packs.map((n) => loadPackAsync(n)));
      post({ execResult: execJob(data.exec) });
    } else if (data.shell) {
      // a program run through the shell in a folder of the given files (tests, tools)
      await booting;
      const j = data.shell;
      for (const k of j.tools || []) await loadTool(k);
      const dir = projectDir('shell-' + (j.id || 'x'));
      mkdirp(dir);
      for (const f of j.files || []) { const p = dir + '/' + projectPath(f.path); mkdirp(p.slice(0, p.lastIndexOf('/'))); M.FS.writeFile(p, f.data); }
      SHELL.reset();
      // asy as asymptote.sty's figures run it: a second TeX for its labels, answered ahead
      if (j.argv[0] === 'asy' && texPool.length < 2) await addTeXInstance().catch(() => {});
      let r = j.argv[0] === 'asy' ? await asyRun(j.argv, dir, j.stdin) : SHELL.run(j.argv, dir, j.stdin);
      // what the program found missing (a TeX instance for asy's labels, a program it started):
      // made or loaded, and the program run again, as a compile's pass does
      for (let k = 0; k < 2 && SHELL.state.need.size; k++) {
        const need = [...SHELL.state.need];
        SHELL.state.need.clear();
        for (const t of need) await (t === 'tex' ? addTeXInstance() : loadTool(t));
        r = SHELL.run(j.argv, dir, j.stdin);
      }
      const files = {};
      for (const n of j.read || []) if (exists(dir + '/' + n)) files[n] = M.FS.readFile(dir + '/' + n);
      post({ shellResult: Object.assign(r, { files }) });
    }
  } catch (e) {
    post({ error: String((e && e.message) || e), stack: e && e.stack, id: data.compile && data.compile.id });
  } finally {
    BUSY--;
    // (a format's step that found the worker busy waits for it here)
    if (!BUSY && PRE.pending && !PRE.timer) PRE.timer = setTimeout(preStep, 150);
  }
};
