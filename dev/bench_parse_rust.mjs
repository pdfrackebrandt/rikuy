// Benchmark: parseJS vs C++ core (rikuy-core.wasm) vs Rust full vs Rust incremental splice (B2b)
// Node 24 medians, Wasm crossing + JS AST construction included.
import fs from 'fs';
import path from 'path';
import { performance } from 'perf_hooks';
import { parseJS, scanUserSigs } from '../src/parser.js';
import { loadCore, nativeParse } from '../src/native.js';
import { loadParse, nativeParseRust, resetParseSlots, parseStats } from '../src/parsenative.js';

const root = new URL('..', import.meta.url).pathname;

await loadCore(fs.readFileSync(path.join(root, 'tex/vendor/core/rikuy-core.wasm')));
const rustWasm = Buffer.from(fs.readFileSync(path.join(root, 'tex/vendor/parse/rikuy-parse.wasm.b64'), 'utf8'), 'base64');
await loadParse(rustWasm);

function median(fn, warmup = 5, runs = 25) {
  for (let i = 0; i < warmup; i++) fn();
  const times = [];
  for (let i = 0; i < runs; i++) {
    const t0 = performance.now();
    fn();
    times.push(performance.now() - t0);
  }
  times.sort((a, b) => a - b);
  return times[times.length >> 1];
}

// 141 KB paper: dev/bench/long/main.tex
const paper141 = fs.readFileSync(path.join(root, 'dev/bench/long/main.tex'), 'utf8');

// 330 KB doc: 2.3x paper141 body
const docStart = paper141.indexOf('\\begin{document}') + 16;
const docEnd = paper141.lastIndexOf('\\end{document}');
const body = paper141.slice(docStart, docEnd);
const doc330 = paper141.slice(0, docStart) + body + '\n\n' + body + '\n\n' + body.slice(0, Math.floor(body.length * 0.35)) + paper141.slice(docEnd);

for (const [label, src] of [
  ['141 KB paper (dev/bench/long/main.tex)', paper141],
  ['330 KB doc', doc330],
]) {
  const sigs = scanUserSigs(src, {});
  const jsMs = median(() => parseJS(src, sigs));
  const cppMs = median(() => nativeParse(src, sigs, true));
  const rustFullMs = median(() => {
    resetParseSlots();
    nativeParseRust(src, sigs, true, false);
  });

  // Incremental splice at middle (50%)
  resetParseSlots();
  let curMid = src;
  nativeParseRust(curMid, sigs, true, true);
  let posMid = Math.floor(src.length * 0.5);
  let toggleMid = 0;
  const incrBeforeMid = parseStats.incr;
  const rustIncrMidMs = median(() => {
    const ch = (toggleMid++ & 1) ? 'a' : 'b';
    curMid = curMid.slice(0, posMid) + ch + curMid.slice(posMid);
    posMid++;
    nativeParseRust(curMid, sigs, true, true);
  }, 5, 31);
  const midHits = parseStats.incr - incrBeforeMid;

  // Incremental splice near end (95%)
  resetParseSlots();
  let curEnd = src;
  nativeParseRust(curEnd, sigs, true, true);
  let posEnd = Math.floor(src.length * 0.95);
  let toggleEnd = 0;
  const incrBeforeEnd = parseStats.incr;
  const rustIncrEndMs = median(() => {
    const ch = (toggleEnd++ & 1) ? 'a' : 'b';
    curEnd = curEnd.slice(0, posEnd) + ch + curEnd.slice(posEnd);
    posEnd++;
    nativeParseRust(curEnd, sigs, true, true);
  }, 5, 31);
  const endHits = parseStats.incr - incrBeforeEnd;

  console.log('\n=== ' + label + ' (' + src.length + ' code units) ===');
  console.log('  parseJS:                 ' + jsMs.toFixed(2) + ' ms');
  console.log('  C++ core (rikuy-core):   ' + cppMs.toFixed(2) + ' ms (' + (jsMs / cppMs).toFixed(2) + 'x vs JS)');
  console.log('  Rust full (rust/parse):  ' + rustFullMs.toFixed(2) + ' ms (' + (jsMs / rustFullMs).toFixed(2) + 'x vs JS)');
  console.log('  Rust incr (50% mid):     ' + rustIncrMidMs.toFixed(2) + ' ms (' + (jsMs / rustIncrMidMs).toFixed(2) + 'x vs JS, ' + (cppMs / rustIncrMidMs).toFixed(2) + 'x vs C++, hits=' + midHits + ')');
  console.log('  Rust incr (95% end):     ' + rustIncrEndMs.toFixed(2) + ' ms (' + (jsMs / rustIncrEndMs).toFixed(2) + 'x vs JS, ' + (cppMs / rustIncrEndMs).toFixed(2) + 'x vs C++, hits=' + endHits + ')');
}
