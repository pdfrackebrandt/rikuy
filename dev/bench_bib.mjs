// Rust bibliography reader (rust/bib, RUST-PLAN B5) against the JavaScript (src/bib.js parseBibJS):
// repo dev/bench/long/refs.bib (~10 KB), a 2 MB synthetic .bib (unique keys), a macro-heavy .bib
// (@string + # joining), and the LaTeX-examples corpus .bib files where present.
//   node dev/bench_bib.mjs [CORPUS_DIR]
import fs from 'fs';
import path from 'path';
import { performance } from 'perf_hooks';
import { parseBibJS } from '../src/bib.js';
import { loadBib, nativeParseBib } from '../src/bibnative.js';

const root = new URL('..', import.meta.url).pathname;
const wasm = Buffer.from(fs.readFileSync(path.join(root, 'tex/vendor/bib/rikuy-bib.wasm.b64'), 'utf8'), 'base64');
if (!(await loadBib(wasm))) throw new Error('module did not load');

const base = fs.readFileSync(path.join(root, 'dev/bench/long/refs.bib'), 'utf8');
const chunks = [];
let idx = 0;
while (chunks.join('').length < 2_000_000) {
  chunks.push(base.replace(/@(\w+)\{([^,\s]+),/g, (_, t, k) => '@' + t + '{' + k + '_' + (idx++) + ','));
}
const big = chunks.join('\n');

const macParts = [
  '@string{j1 = "Journal of Very Long Mathematical Typography"}',
  '@string{p1 = {Addison-Wesley}}',
  '@string{prefix = "Vol. "}',
];
for (let k = 0; k < 1200; k++) {
  macParts.push('@article{m' + k + ', author = "Knuth, Donald E. and Lamport, Leslie", title = {Paper ' + k + ': {\\LaTeX} and {\\TeX}}, journal = j1, publisher = p1, volume = prefix # "' + k + '", month = jan # "~15", year = ' + (1980 + (k % 45)) + ', pages = "1--' + (10 + (k % 90)) + '"}');
}
const macroBib = macParts.join('\n\n');

const corpusDir = process.argv[2] || (fs.existsSync('/tmp/le') ? '/tmp/le' : null);
const corpusFiles = [];
if (corpusDir) {
  const walk = (d) => {
    for (const ent of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, ent.name);
      if (ent.isDirectory()) walk(p);
      else if (ent.name.endsWith('.bib')) corpusFiles.push([p, fs.readFileSync(p, 'utf8')]);
    }
  };
  walk(corpusDir);
}

const bench = (label, fnJS, fnRust, rounds) => {
  for (let w = 0; w < 3; w++) { fnJS(); fnRust(); }
  const jt = [], rt = [];
  for (let r = 0; r < rounds; r++) {
    let t0 = performance.now(); fnJS(); jt.push(performance.now() - t0);
    t0 = performance.now(); fnRust(); rt.push(performance.now() - t0);
  }
  jt.sort((a, b) => a - b); rt.sort((a, b) => a - b);
  const jm = jt[rounds >> 1], rm = rt[rounds >> 1];
  console.log(label.padEnd(44) + ' JS=' + jm.toFixed(3) + 'ms  Rust=' + rm.toFixed(3) + 'ms  (' + (jm / rm).toFixed(2) + 'x)');
};

console.log('rikuy-bib.wasm:', wasm.length, 'bytes');
bench('dev/bench/long/refs.bib (10 KB)', () => parseBibJS(base, 'refs.bib'), () => nativeParseBib(base, 'refs.bib'), 101);
bench('macro-heavy .bib (250 KB, 1,200 ents)', () => parseBibJS(macroBib, 'm.bib'), () => nativeParseBib(macroBib, 'm.bib'), 31);
bench('synthetic 2 MB .bib (7,872 ents)', () => parseBibJS(big, 'big.bib'), () => nativeParseBib(big, 'big.bib'), 15);
if (corpusFiles.length) {
  const tot = corpusFiles.reduce((a, [, s]) => a + s.length, 0);
  bench('corpus ' + corpusFiles.length + ' .bib files (' + Math.round(tot / 1024) + ' KB)', () => { for (const [f, s] of corpusFiles) parseBibJS(s, f); }, () => { for (const [f, s] of corpusFiles) nativeParseBib(s, f); }, 31);
}
