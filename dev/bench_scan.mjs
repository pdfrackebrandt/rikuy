// The scanner's keystroke, before and after RUST-PLAN B2: a text of 188,000 code units (dev/bench/long/main.tex
// repeated), typed into at random places; after each key the text's comments made spaces and its
// preamble's end, as the page's readers ask (src/scan.js). Three ways: the JavaScript, the Rust
// with the whole text copied in and out each time (B1), and the Rust with the text kept and the
// key sent as a splice (B2). Each answer is read once (a regular expression over it), as a
// reader does, so a string still made of pieces is joined inside the timing.
// node dev/bench_scan.mjs [keys] [rounds] [noread]  (noread: the answers are not read, the scanner alone)
import fs from 'fs';
import path from 'path';
const root = new URL('..', import.meta.url).pathname;
const keys = +process.argv[2] || 40, rounds = +process.argv[3] || 7;
const src = fs.readFileSync(path.join(root, 'dev/bench/long/main.tex'), 'utf8');
let base = '';
while (base.length < 188000) base += src;
base = base.slice(0, 188000);
const scan = await import('../src/scan.js');
const nat = await import('../src/scannative.js');
const wasm = Buffer.from(fs.readFileSync(path.join(root, 'tex/vendor/scan/rikuy-scan.wasm.b64'), 'utf8'), 'base64');
let seed = 7;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
function stream() {
  seed = 7;
  const out = [];
  let t = base;
  for (let k = 0; k < keys; k++) { const p = Math.floor(rnd() * t.length); t = t.slice(0, p) + 'abc %\\'[k % 6] + t.slice(p); out.push(t); }
  return out;
}
const noread = process.argv[4] === 'noread';
const read = (s) => (noread ? s.length > 0 : /\\end\{document\}/.test(s));
function run(texts) {
  const t0 = performance.now();
  let x = 0;
  for (const t of texts) { if (read(scan.commentsBlanked(t, t.length))) x++; x += scan.preambleEnd(t); }
  return [(performance.now() - t0) / texts.length, x];
}
const med = (a) => a.slice().sort((p, q) => p - q)[a.length >> 1];
const res = {};
const ans = {};
for (const way of ['js', 'b1', 'b2']) {
  const times = [];
  for (let r = 0; r < rounds; r++) {
    if (way === 'js') { /* the module not loaded */ } else { await nat.loadScan(wasm); nat.setScanSmall(way === 'b1' ? Infinity : 4096); }
    // (the text before the first key is put once, outside the timing: the page already read it)
    scan.commentsBlanked(base, base.length); scan.preambleEnd(base);
    const texts = stream();
    const [ms, x] = run(texts);
    times.push(ms);
    ans[way] = x;
  }
  res[way] = { median: +med(times).toFixed(3), min: +Math.min(...times).toFixed(3), max: +Math.max(...times).toFixed(3) };
}
console.log(JSON.stringify({ node: process.version, units: base.length, keys, rounds, wasmBytes: wasm.length, msPerKey: res, sameAnswers: ans.js === ans.b1 && ans.b1 === ans.b2, splices: nat.scanStats.splices, whole: nat.scanStats.whole }, null, 1));
