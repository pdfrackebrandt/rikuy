// Benchmark JS vs Rust (rust/bytes, RUST-PLAN B6) for SHA-256, synchronous gunzip, and Type 1
// cipher restoration (t1xRestore). Reports median ms across multiple rounds.
import fs from 'node:fs';
import vm from 'node:vm';
import zlib from 'node:zlib';
import { performance } from 'node:perf_hooks';
import { loadBytes, nativeSha256hex, nativeGunzipSync, nativeT1xRestore } from '../src/bytesnative.js';

const root = new URL('..', import.meta.url).pathname;
const wasmBytes = new Uint8Array(
  Buffer.from(fs.readFileSync(root + 'tex/vendor/bytes/rikuy-bytes.wasm.b64', 'utf8'), 'base64')
);
await loadBytes(wasmBytes);

// Load tex/engine.js JS reference implementations + fflate
const ctx = {
  console, URL, TextEncoder, TextDecoder, performance, setTimeout,
  Blob, Response, DecompressionStream, WebAssembly,
  XMLHttpRequest: class {}, fetch: async () => ({ ok: false }), indexedDB: { open: () => ({}) },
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

const median = (arr) => {
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};

function bench(name, jsFn, rsFn, warmup = 3, rounds = 11) {
  for (let i = 0; i < warmup; i++) { jsFn(); rsFn(); }
  const jsT = [], rsT = [];
  for (let i = 0; i < rounds; i++) {
    // Alternate order to avoid bias
    if (i % 2 === 0) {
      let t0 = performance.now(); jsFn(); jsT.push(performance.now() - t0);
      t0 = performance.now(); rsFn(); rsT.push(performance.now() - t0);
    } else {
      let t0 = performance.now(); rsFn(); rsT.push(performance.now() - t0);
      t0 = performance.now(); jsFn(); jsT.push(performance.now() - t0);
    }
  }
  const jm = median(jsT), rm = median(rsT);
  console.log(`${name.padEnd(36)} JS: ${jm.toFixed(2).padStart(7)} ms   Rust: ${rm.toFixed(2).padStart(7)} ms   (${(jm / rm).toFixed(2)}x)`);
}

// Fixtures
const sha1M = new Uint8Array(1024 * 1024);
for (let i = 0; i < sha1M.length; i++) sha1M[i] = (i * 31 + 17) & 0xff;
const sha8M = new Uint8Array(8 * 1024 * 1024);
for (let i = 0; i < sha8M.length; i++) sha8M[i] = (i * 131 + 7) & 0xff;

const gzReal = new Uint8Array(fs.readFileSync(root + 'inputs/generated.tar.gz')); // ~7.0 MB gz
const gzPack = new Uint8Array(zlib.gzipSync(
  new TextEncoder().encode('\\newcommand{\\foo}[1]{\\textbf{#1}} Some LaTeX package source text.\n'.repeat(12000))
));

function uvar(n) {
  const out = [];
  do { let c = n & 0x7f; n = Math.floor(n / 128); if (n > 0) c |= 0x80; out.push(c); } while (n > 0);
  return out;
}
function makeT1X1(segLen, nGlyphs) {
  const parts = [0x54, 0x31, 0x58, 0x31, ...uvar(3)];
  const hdr = new TextEncoder().encode('%!PS-AdobeFont-1.0: Bench\ncurrentfile eexec\n');
  parts.push(1, ...uvar(hdr.length), ...uvar(0), ...hdr);
  const ranges = [];
  const step = Math.floor((segLen - 64) / nGlyphs);
  for (let g = 0; g < nGlyphs; g++) ranges.push([32 + g * step, Math.max(10, step - 8)]);
  parts.push(2, ...uvar(segLen), ...uvar(ranges.length));
  let prev = 0;
  for (const [a, l] of ranges) { parts.push(...uvar(a - prev), ...uvar(l)); prev = a + l; }
  for (let i = 0; i < segLen; i++) parts.push((i * 73 + 11) & 0xff);
  parts.push(3, 0, 0);
  return new Uint8Array(parts);
}
const t1Med = makeT1X1(64 * 1024, 256);   // typical ~64 KB Type 1 font
const t1Big = makeT1X1(512 * 1024, 1024); // large ~512 KB Type 1 font (e.g. cm-super)

console.log('=== B6 Rust bytes benchmark (median ms, 11 rounds) ===');
bench('SHA-256 (1 MiB)', () => ctx.sha256hexJS(sha1M), () => nativeSha256hex(sha1M));
bench('SHA-256 (8 MiB)', () => ctx.sha256hexJS(sha8M), () => nativeSha256hex(sha8M), 2, 7);
bench('gunzipSync (LaTeX pack ~840 KB)', () => ctx.fflate.gunzipSync(gzPack), () => nativeGunzipSync(gzPack));
bench('gunzipSync (generated.tar.gz 7 MB)', () => ctx.fflate.gunzipSync(gzReal), () => nativeGunzipSync(gzReal), 2, 7);
bench('t1xRestore (64 KB font, 256 gl)', () => ctx.t1xRestoreJS(t1Med), () => nativeT1xRestore(t1Med));
bench('t1xRestore (512 KB font, 1024 gl)', () => ctx.t1xRestoreJS(t1Big), () => nativeT1xRestore(t1Big));
