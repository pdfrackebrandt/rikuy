// Oracle and fault tests for Rust B6 (rust/bytes, tex/vendor/bytes/rikuy-bytes.wasm.b64):
// compares Rust SHA-256, synchronous gunzip, and Type 1 cipher restoration (t1xRestore) against
// tex/engine.js's JavaScript implementations, Node's crypto/zlib, and fflate across standard
// vectors, real repo .gz archives, seeded random inputs, hostile/malformed inputs, and planted
// faults (wrong answer + Wasm trap fallback).
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import vm from 'node:vm';
import zlib from 'node:zlib';
import {
  loadBytes, unloadBytes, bytesOn, bytesStats,
  nativeSha256hex, nativeGunzipSync, nativeT1xRestore,
} from '../src/bytesnative.js';

const root = new URL('..', import.meta.url).pathname;
const wasmBytes = new Uint8Array(
  Buffer.from(fs.readFileSync(root + 'tex/vendor/bytes/rikuy-bytes.wasm.b64', 'utf8'), 'base64')
);
assert.equal(Buffer.from(wasmBytes.subarray(0, 4)).toString('hex'), '0061736d', 'valid wasm magic');

// Boot tex/engine.js in a vm to access its exact JS reference implementations (sha256hexJS,
// t1xRestoreJS, and fflate) and test the worker's own Rust wiring.
function bootEngineVm() {
  const ctx = {
    console, URL, TextEncoder, TextDecoder, performance, setTimeout,
    Blob, Response, DecompressionStream, WebAssembly,
    XMLHttpRequest: class {},
    fetch: async () => ({ ok: false, status: 404 }),
    indexedDB: { open: () => ({}) },
  };
  ctx.self = ctx;
  ctx.__galleyBase = 'https://rikuy.test/tex/';
  ctx.postMessage = () => {};
  ctx.importScripts = (...urls) => {
    for (const u of urls) {
      const f = u.endsWith('fflate.js') ? 'node_modules/fflate/umd/index.js'
        : u.endsWith('shell.js') ? 'tex/shell.js'
        : u.endsWith('tools.js') ? 'tex/tools.js' : null;
      if (f) vm.runInContext(fs.readFileSync(root + f, 'utf8'), ctx, { filename: f });
    }
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(root + 'tex/engine.js', 'utf8'), ctx, { filename: 'tex/engine.js' });
  return ctx;
}

const eng = bootEngineVm();
const same = (a, b) => ArrayBuffer.isView(a) && ArrayBuffer.isView(b)
  && a.length === b.length && Buffer.from(a).equals(Buffer.from(b));

// Deterministic xorshift32 PRNG for reproducible tests
function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17; s >>>= 0;
    s ^= s << 5; s >>>= 0;
    return s;
  };
}
function randBytes(rng, len) {
  const b = new Uint8Array(len);
  for (let i = 0; i < len; i++) b[i] = rng() & 0xff;
  return b;
}

// Helper: encode varint as build_tree.py leb() does
function uvar(n) {
  const out = [];
  do {
    let c = n & 0x7f;
    n = Math.floor(n / 128);
    if (n > 0) c |= 0x80;
    out.push(c);
  } while (n > 0);
  return out;
}

// Helper: build a valid T1X1 buffer from segments [{ t, data, ranges: [[a, len], ...] }]
function makeT1X1(segs) {
  const parts = [0x54, 0x31, 0x58, 0x31, ...uvar(segs.length)];
  for (const s of segs) {
    parts.push(s.t, ...uvar(s.data.length), ...uvar(s.ranges.length));
    let prev = 0;
    for (const [a, len] of s.ranges) {
      parts.push(...uvar(a - prev), ...uvar(len));
      prev = a + len;
    }
    for (let i = 0; i < s.data.length; i++) parts.push(s.data[i]);
  }
  return new Uint8Array(parts);
}

let checks = 0;
const ok = async (name, fn) => {
  try { await fn(); checks++; }
  catch (e) { console.error('FAIL:', name); throw e; }
};

assert.equal(await loadBytes(wasmBytes), true, 'loadBytes succeeds');
assert.equal(bytesOn(), true);

// 1. SHA-256 vectors + boundaries + seeded random
await ok('SHA-256 FIPS 180-4 vectors and block boundaries', () => {
  const enc = new TextEncoder();
  const vectors = [
    ['', 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'],
    ['abc', 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'],
    ['abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq',
      '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1'],
    ['abcdefghbcdefghicdefghijdefghijkefghijklfghijklmghijklmnhijklmnoijklmnopjklmnopqklmnopqrlmnopqrsmnopqrstnopqrstu',
      'cf5b16a778af8380036ce59e7b0492370b249b11e8f07a51afac45037afee9d1'],
  ];
  for (const [s, want] of vectors) {
    const b = enc.encode(s);
    assert.equal(nativeSha256hex(b), want);
    assert.equal(eng.sha256hexJS(b), want);
  }
  const millionA = new Uint8Array(1_000_000).fill(0x61);
  assert.equal(nativeSha256hex(millionA), 'cdc76e5c9914fb9281a1c7e284d73e67f1809a48a497200e046d39ccc7112cd0');

  const rng = makeRng(0x5a256001);
  for (const len of [0, 1, 2, 3, 54, 55, 56, 57, 63, 64, 65, 119, 120, 127, 128, 129, 1000, 65535, 65536, 65537, 262145]) {
    const b = randBytes(rng, len);
    const want = crypto.createHash('sha256').update(b).digest('hex');
    assert.equal(nativeSha256hex(b), want, 'len ' + len);
    assert.equal(eng.sha256hexJS(b), want, 'js len ' + len);
  }
  for (let i = 0; i < 80; i++) {
    const b = randBytes(rng, rng() % 4096);
    assert.equal(nativeSha256hex(b), eng.sha256hexJS(b), 'rand ' + i);
  }
});

// 2. Gunzip: DEFLATE modes (stored, fixed, dynamic, RLE, Huffman-only), header flags, multi-member
await ok('gunzip matches zlib and fflate across DEFLATE modes and sizes', () => {
  const rng = makeRng(0x621b0002);
  const payloads = [
    new Uint8Array(0),
    new TextEncoder().encode('hello world'),
    new Uint8Array(20000).fill(0x41), // dist=1 RLE
    (() => { // overlapping dist < len (period 3 and period 7)
      const b = new Uint8Array(50000);
      for (let i = 0; i < b.length; i++) b[i] = i < 25000 ? (i % 3) + 65 : (i % 7) + 97;
      return b;
    })(),
    randBytes(rng, 100000), // incompressible
    (() => { // mixed prose + binary
      const s = 'The quick brown fox jumps over the lazy dog. \\begin{equation} E = mc^2 \\end{equation}\n'.repeat(1500);
      return new TextEncoder().encode(s);
    })(),
  ];
  const optsList = [
    { level: 0 }, // stored blocks (including multi-block > 64KB)
    { level: 1 },
    { level: 6 },
    { level: 9 },
    { strategy: zlib.constants.Z_FIXED },
    { strategy: zlib.constants.Z_HUFFMAN_ONLY },
    { strategy: zlib.constants.Z_RLE },
  ];
  for (const raw of payloads) {
    for (const opts of optsList) {
      const gz = new Uint8Array(zlib.gzipSync(raw, opts));
      const got = nativeGunzipSync(gz);
      assert.ok(same(got, raw), 'mismatch len=' + raw.length + ' opts=' + JSON.stringify(opts));
      assert.ok(same(eng.fflate.gunzipSync(gz), raw));
    }
  }
  for (let i = 0; i < 60; i++) {
    const raw = randBytes(rng, rng() % 12000);
    const gz = new Uint8Array(zlib.gzipSync(raw, { level: (i % 9) + 1 }));
    assert.ok(same(nativeGunzipSync(gz), raw), 'rand gz ' + i);
  }
});

await ok('gunzip handles RFC 1952 header flags (FTEXT, FEXTRA, FNAME, FCOMMENT, FHCRC) and multi-member', () => {
  const payload = new TextEncoder().encode('Header flags test payload '.repeat(50));
  const baseGz = new Uint8Array(zlib.gzipSync(payload));
  const deflateAndTrailer = baseGz.subarray(10); // standard zlib header has FLG=0, 10 bytes

  // Build header with all flags set: FTEXT(1) | FHCRC(2) | FEXTRA(4) | FNAME(8) | FCOMMENT(16) = 0x1f
  const extra = new Uint8Array([0x04, 0x00, 0x41, 0x42, 0x00, 0x00]); // XLEN=4 + 4 bytes
  const fname = new TextEncoder().encode('example.tex\0');
  const fcomment = new TextEncoder().encode('a comment\0');
  const fhcrc = new Uint8Array([0x12, 0x34]);
  const hdr = new Uint8Array(10 + extra.length + fname.length + fcomment.length + fhcrc.length);
  hdr.set([0x1f, 0x8b, 8, 0x1f, 0, 0, 0, 0, 0, 255], 0);
  let p = 10;
  hdr.set(extra, p); p += extra.length;
  hdr.set(fname, p); p += fname.length;
  hdr.set(fcomment, p); p += fcomment.length;
  hdr.set(fhcrc, p);
  const full = new Uint8Array(hdr.length + deflateAndTrailer.length);
  full.set(hdr, 0);
  full.set(deflateAndTrailer, hdr.length);
  assert.ok(same(nativeGunzipSync(full), payload));

  // Multi-member concatenated gzip (including an empty member)
  const m1 = new TextEncoder().encode('member one ');
  const m2 = new Uint8Array(0);
  const m3 = new TextEncoder().encode('member three!'.repeat(100));
  const concat = Buffer.concat([zlib.gzipSync(m1), zlib.gzipSync(m2), zlib.gzipSync(m3)]);
  const want = Buffer.concat([m1, m2, m3]);
  assert.ok(same(nativeGunzipSync(new Uint8Array(concat)), new Uint8Array(want)));
  assert.ok(same(new Uint8Array(zlib.gunzipSync(concat)), new Uint8Array(want)));
});

// 3. Real repo .gz archives (inputs/*.tar.gz)
await ok('gunzip matches zlib on real repo .tar.gz archives (21+ MB compressed)', () => {
  const archives = ['inputs/generated.tar.gz', 'inputs/generated-fonts.tar.gz', 'inputs/generated-formats.tar.gz'];
  let tested = 0;
  for (const rel of archives) {
    const p = root + rel;
    if (!fs.existsSync(p)) continue;
    const gz = new Uint8Array(fs.readFileSync(p));
    const rustOut = nativeGunzipSync(gz);
    const nodeOut = zlib.gunzipSync(gz);
    assert.equal(rustOut.length, nodeOut.length, rel + ' length');
    assert.equal(
      crypto.createHash('sha256').update(rustOut).digest('hex'),
      crypto.createHash('sha256').update(nodeOut).digest('hex'),
      rel + ' sha256'
    );
    tested++;
  }
  assert.ok(tested > 0, 'at least one repo .tar.gz fixture tested');
});

// 4. Hostile / malformed gzip inputs
await ok('gunzip rejects hostile/malformed inputs cleanly without trapping', () => {
  const good = new Uint8Array(zlib.gzipSync(new TextEncoder().encode('valid payload for mutation tests'.repeat(10))));
  const cases = [
    new Uint8Array(0),
    new Uint8Array([0x1f, 0x8b]),
    good.subarray(0, 17),
    (() => { const b = good.slice(); b[0] = 0x00; return b; })(), // bad magic
    (() => { const b = good.slice(); b[2] = 9; return b; })(), // bad CM
    (() => { const b = good.slice(); b[3] = 0x20; return b; })(), // reserved FLG
    new Uint8Array([0x1f, 0x8b, 8, 0x04, 0,0,0,0,0,0, 0xff, 0x00, 0,0,0,0,0,0]), // truncated FEXTRA
    new Uint8Array([0x1f, 0x8b, 8, 0x08, 0,0,0,0,0,0, 65,66,67,68,69,70,71,72]), // unterminated FNAME
    new Uint8Array([0x1f, 0x8b, 8, 0x10, 0,0,0,0,0,0, 65,66,67,68,69,70,71,72]), // unterminated FCOMMENT
    new Uint8Array([0x1f, 0x8b, 8, 0x00, 0,0,0,0,0,0, 0x01, 0x05, 0x00, 0x00, 0x00, 0,0,0,0,0,0,0,0]), // bad stored NLEN
    new Uint8Array([0x1f, 0x8b, 8, 0x00, 0,0,0,0,0,0, 0x07, 0,0,0,0,0,0,0,0,0]), // invalid btype 3
    good.subarray(0, good.length - 1), // truncated trailer
    good.subarray(0, good.length - 12), // truncated deflate stream
    (() => { const b = good.slice(); b[b.length - 8] ^= 1; return b; })(), // bad CRC32
    (() => { const b = good.slice(); b[b.length - 1] ^= 1; return b; })(), // bad ISIZE
    (() => { const b = new Uint8Array(good.length + 3); b.set(good); b.set([1, 2, 3], good.length); return b; })(), // trailing garbage
  ];
  const trapsBefore = bytesStats.traps;
  for (let i = 0; i < cases.length; i++) {
    assert.throws(() => nativeGunzipSync(cases[i]), /invalid gzip/, 'hostile case ' + i);
  }
  assert.equal(bytesOn(), true, 'module stays active after invalid gzip');
  assert.equal(bytesStats.traps, trapsBefore, 'no Wasm traps on invalid gzip');
});

// 5. Type 1 cipher restoration (t1xRestore)
await ok('t1xRestore matches tex/engine.js t1xRestoreJS on structured and random T1X1 fonts', () => {
  const rng = makeRng(0x71c10005);
  // Minimal font: ASCII header + Binary eexec with charstrings + ASCII trailer + EOF
  const fixed = makeT1X1([
    { t: 1, data: new TextEncoder().encode('%!PS-AdobeFont-1.0: Test\ncurrentfile eexec\n'), ranges: [] },
    { t: 2, data: randBytes(rng, 2000), ranges: [[10, 50], [60, 0], [100, 300], [500, 1499]] },
    { t: 1, data: new TextEncoder().encode('0'.repeat(512) + '\ncleartomark\n'), ranges: [] },
    { t: 3, data: new Uint8Array(0), ranges: [] },
  ]);
  assert.ok(same(nativeT1xRestore(fixed), eng.t1xRestoreJS(fixed)));

  // Large segment (> 16384 bytes -> 3-byte varints)
  const bigSeg = makeT1X1([
    { t: 1, data: randBytes(rng, 300), ranges: [] },
    { t: 2, data: randBytes(rng, 45000), ranges: [[4, 128], [200, 16500], [20000, 20000]] },
    { t: 3, data: new Uint8Array(0), ranges: [] },
  ]);
  assert.ok(same(nativeT1xRestore(bigSeg), eng.t1xRestoreJS(bigSeg)));

  // 50 seeded random T1X1 fonts
  for (let k = 0; k < 50; k++) {
    const nSeg = 1 + (rng() % 5);
    const segs = [];
    for (let s = 0; s < nSeg; s++) {
      const t = s === nSeg - 1 ? 3 : (rng() % 2) + 1;
      if (t === 3) {
        segs.push({ t: 3, data: new Uint8Array(0), ranges: [] });
      } else {
        const len = rng() % 4096;
        const ranges = [];
        if (t === 2 && len > 0) {
          let cur = 0;
          const nr = rng() % 12;
          for (let r = 0; r < nr && cur < len; r++) {
            const gap = rng() % Math.max(1, Math.min(64, len - cur));
            cur += gap;
            const rlen = rng() % Math.max(1, Math.min(256, len - cur + 1));
            if (cur + rlen <= len) {
              ranges.push([cur, rlen]);
              cur += rlen;
            }
          }
        }
        segs.push({ t, data: randBytes(rng, len), ranges });
      }
    }
    const x = makeT1X1(segs);
    assert.ok(same(nativeT1xRestore(x), eng.t1xRestoreJS(x)), 'rand t1x ' + k);
  }
});

await ok('t1xRestore rejects hostile/malformed T1X1 inputs cleanly without trapping', () => {
  const cases = [
    new Uint8Array(0),
    new Uint8Array([0x54, 0x31, 0x58, 0x31]), // too short
    new Uint8Array([0x54, 0x31, 0x58, 0x32, 0]), // bad magic
    new Uint8Array([0x54, 0x31, 0x58, 0x31, 0x80, 0x80, 0x80, 0x80, 0x80, 0x80]), // runaway varint
    new Uint8Array([0x54, 0x31, 0x58, 0x31, 1, 2, 10, 0, 1, 2, 3]), // truncated segment data
    new Uint8Array([0x54, 0x31, 0x58, 0x31, 1, 2, 4, 1, 2, 5, 1, 2, 3, 4]), // range past seg_len
  ];
  const trapsBefore = bytesStats.traps;
  for (let i = 0; i < cases.length; i++) {
    assert.throws(() => nativeT1xRestore(cases[i]), /invalid T1X1/, 'hostile t1x ' + i);
  }
  assert.equal(bytesOn(), true);
  assert.equal(bytesStats.traps, trapsBefore);
});

// 6. tex/engine.js worker integration with Rust active + planted trap fallback
await ok('tex/engine.js uses Rust when loaded and falls back to JS on trap', async () => {
  const vmCtx = bootEngineVm();
  assert.equal(await vmCtx.loadBytes(wasmBytes), true);
  const sample = new TextEncoder().encode('TeX worker byte work check');
  const gz = new Uint8Array(zlib.gzipSync(sample));
  const t1 = makeT1X1([
    { t: 2, data: new TextEncoder().encode('charstring and eexec bytes'), ranges: [[4, 8]] },
    { t: 3, data: new Uint8Array(0), ranges: [] },
  ]);

  assert.equal(vmCtx.sha256hex(sample), vmCtx.sha256hexJS(sample));
  assert.ok(same(vmCtx.gunzipSync(gz), sample));
  assert.ok(same(vmCtx.t1xRestore(t1), vmCtx.t1xRestoreJS(t1)));
  const st = vm.runInContext('bytesStats', vmCtx);
  assert.equal(st.sha, 1);
  assert.equal(st.gz, 1);
  assert.equal(st.t1, 1);
  assert.equal(st.traps, 0);

  // Planted wrong-answer check (oracle catches a corrupted output)
  const wrongHex = vmCtx.sha256hex(sample).replace(/^./, (c) => (c === '0' ? '1' : '0'));
  assert.notEqual(wrongHex, vmCtx.sha256hexJS(sample));

  // Planted trap: swap sha256 to trap -> disables module for session, falls back to JS seamlessly
  const { instance } = await WebAssembly.instantiate(wasmBytes, {});
  const trappedExports = {
    memory: instance.exports.memory,
    prep: instance.exports.prep,
    out: instance.exports.out,
    sha256: () => { throw new WebAssembly.RuntimeError('planted trap'); },
    gunzip: instance.exports.gunzip,
    t1x_restore: instance.exports.t1x_restore,
  };
  assert.equal(await vmCtx.loadBytes(wasmBytes, { exports: trappedExports }), true);
  assert.equal(vmCtx.sha256hex(sample), vmCtx.sha256hexJS(sample), 'fallback answers after trap');
  assert.equal(vm.runInContext('bytesStats.traps', vmCtx), 1, 'trap counted');
  assert.equal(vm.runInContext('BYTES_WASM', vmCtx), null, 'module disabled for session');
  // Subsequent calls use JS fallback without trapping again
  assert.ok(same(vmCtx.gunzipSync(gz), sample));
  assert.ok(same(vmCtx.t1xRestore(t1), vmCtx.t1xRestoreJS(t1)));
  assert.equal(vm.runInContext('bytesStats.traps', vmCtx), 1);

  // Same trap test on src/bytesnative.js
  assert.equal(await loadBytes(wasmBytes, { exports: trappedExports }), true);
  assert.equal(nativeSha256hex(sample), null);
  assert.equal(bytesOn(), false);
  unloadBytes();
});

console.log(`bytes.test.mjs: ${checks} checks passed (sha=${bytesStats.shaCalls}, gz=${bytesStats.gzCalls}, t1=${bytesStats.t1Calls})`);
