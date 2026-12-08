// The Rust source scanner (rust/scan, built to tex/vendor/scan/rikuy-scan.wasm). WebAssembly
// reaches no page. Until the module is loaded, or where it fails, src/scan.js runs the
// JavaScript, which is also what the tests hold the Rust to.

let api = null;

export function scanOn() { return !!api; }

function textOf(buf, ptr, n) {
  const u = new Uint16Array(buf, ptr, n);
  let out = '';
  for (let k = 0; k < u.length; k += 4096) out += String.fromCharCode.apply(null, u.subarray(k, k + 4096));
  return out;
}

function put(x, s) {
  const p = x.scan_in(s.length);
  if (!p && s.length) return false;
  const u = new Uint16Array(x.memory.buffer, p, s.length);
  for (let k = 0; k < s.length; k++) u[k] = s.charCodeAt(k);
  return true;
}

// bytes: the module. Resolves to true when it runs.
export async function loadScan(bytes) {
  try {
    const { instance } = await WebAssembly.instantiate(bytes, {});
    const x = instance.exports;
    if (typeof x.scan_blank !== 'function' || typeof x.scan_preamble_end !== 'function') return false;
    api = {
      blank(s, n) {
        if (!put(x, s)) return null;
        const len = x.scan_blank(n >>> 0);
        if (len === 0xffffffff) return null;
        return textOf(x.memory.buffer, x.scan_out(), len);
      },
      end(s) {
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
  return api ? api.blank(t, n) : null;
}

export function nativePreambleEnd(t) {
  return api ? api.end(t) : null;
}
