// The TeX worker's byte work in Rust (rust/bytes, built to tex/vendor/bytes/rikuy-bytes.wasm.b64,
// base64 text; RUST-PLAN B6): SHA-256, synchronous gunzip (RFC 1952 + RFC 1951), and Type 1 font
// cipher restoration (T1X1 -> .pfb).
//
// tex/engine.js is a classic worker script and carries a matching loader over the same exports;
// this ES module exposes the same wrapper for Node oracle tests (test/bytes.test.mjs) and
// benchmarks (dev/bench_bytes.mjs). A Wasm trap disables the module for the session so the
// JavaScript fallback answers from then on.

let x = null;
export const bytesStats = {
  shaCalls: 0, shaBytes: 0,
  gzCalls: 0, gzIn: 0, gzOut: 0,
  t1Calls: 0, t1In: 0, t1Out: 0,
  traps: 0,
};
export const bytesOn = () => !!x;

const off = () => { x = null; bytesStats.traps++; };
const DEC = new TextDecoder('ascii');

export function nativeSha256hex(bytes) {
  if (!x || !(ArrayBuffer.isView(bytes) && bytes.BYTES_PER_ELEMENT === 1)) return null;
  const n = bytes.length;
  try {
    const p = x.prep(n);
    if (!p) return null;
    if (n > 0) new Uint8Array(x.memory.buffer, p, n).set(bytes);
    const len = x.sha256(n);
    if (len !== 64) return null;
    const hex = DEC.decode(new Uint8Array(x.memory.buffer, x.out(), 64));
    bytesStats.shaCalls++;
    bytesStats.shaBytes += n;
    return hex;
  } catch (err) { off(); return null; }
}

// Returns a fresh Uint8Array on success, null when unavailable or OOM, or throws on invalid gzip.
export function nativeGunzipSync(bytes) {
  if (!x || !(ArrayBuffer.isView(bytes) && bytes.BYTES_PER_ELEMENT === 1)) return null;
  const n = bytes.length;
  let len;
  try {
    const p = x.prep(n);
    if (!p) return null;
    if (n > 0) new Uint8Array(x.memory.buffer, p, n).set(bytes);
    len = x.gunzip(n);
  } catch (err) { off(); return null; }
  if (len === -2) throw new Error('invalid gzip');
  if (len < 0) return null;
  const out = new Uint8Array(len);
  if (len > 0) out.set(new Uint8Array(x.memory.buffer, x.out(), len));
  bytesStats.gzCalls++;
  bytesStats.gzIn += n;
  bytesStats.gzOut += len;
  return out;
}

// Returns a fresh Uint8Array on success, null when unavailable or OOM, or throws on invalid T1X1.
export function nativeT1xRestore(bytes) {
  if (!x || !(ArrayBuffer.isView(bytes) && bytes.BYTES_PER_ELEMENT === 1)) return null;
  const n = bytes.length;
  let len;
  try {
    const p = x.prep(n);
    if (!p) return null;
    if (n > 0) new Uint8Array(x.memory.buffer, p, n).set(bytes);
    len = x.t1x_restore(n);
  } catch (err) { off(); return null; }
  if (len === -2) throw new Error('invalid T1X1');
  if (len < 0) return null;
  const out = new Uint8Array(len);
  if (len > 0) out.set(new Uint8Array(x.memory.buffer, x.out(), len));
  bytesStats.t1Calls++;
  bytesStats.t1In += n;
  bytesStats.t1Out += len;
  return out;
}

// bytes: the module. Resolves to true when it runs.
// (o.exports: the tests' hook, a module's exports with a call swapped to trap)
export async function loadBytes(bytes, o) {
  try {
    const { instance } = await WebAssembly.instantiate(bytes, {});
    const e = o && o.exports ? o.exports : instance.exports;
    for (const f of ['prep', 'out', 'sha256', 'gunzip', 't1x_restore']) {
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

export function unloadBytes() { x = null; }
