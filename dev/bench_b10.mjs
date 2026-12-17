// RUST-PLAN B10a's measure: the model built before and after, with the page's modules loaded as the
// page loads them (the C++ core's parse, the Rust text runs; from B10a the splices and the script
// count). Two documents: dev/bench/long (main.tex and refs.bib) and a generated one of 1,500
// paragraphs. Three builds, each of a text the last build has not seen (a word typed longer):
// the first build (no hint), the page's full build after a key (the last model as the hint, the
// fast path off), and the keystroke's build (the fast path on). Median ms of the rounds.
//   node dev/bench_b10.mjs [rounds] [root]   (root: another checkout, to compare)
import fs from 'fs';
import path from 'path';
const rounds = +process.argv[2] || 15;
const root = path.resolve(process.argv[3] || new URL('..', import.meta.url).pathname) + '/';
const model = await import(root + 'src/model.js');
const nat = await import(root + 'src/runsnative.js');
const core = await import(root + 'src/native.js');
const scripts = await import(root + 'src/scripts.js');
const wasm = Buffer.from(fs.readFileSync(root + 'tex/vendor/runs/rikuy-runs.wasm.b64', 'utf8'), 'base64');
if (!(await nat.loadRuns(wasm))) throw new Error('the runs did not load');
if (!(await core.loadCore(fs.readFileSync(root + 'tex/vendor/core/rikuy-core.wasm')))) throw new Error('the core did not load');
model.setNativeRuns(nat.nativeRuns, 0);
const b10 = typeof scripts.setNativeScripts === 'function' && typeof nat.nativeScripts === 'function';
if (b10) scripts.setNativeScripts(nat.nativeScripts);
const long = path.join(new URL('..', import.meta.url).pathname, 'dev/bench/long');
const main = fs.readFileSync(path.join(long, 'main.tex'), 'utf8'), bib = fs.readFileSync(path.join(long, 'refs.bib'), 'utf8');
// 1,500 paragraphs of plain text with emphasis and inline math, a section every 50
let gen = '\\documentclass{article}\n\\usepackage{amsmath}\n\\begin{document}\n';
for (let k = 0; k < 1500; k++) {
  if (k % 50 === 0) gen += '\\section{Part ' + (k / 50 + 1) + '}\n\n';
  gen += 'Paragraph ' + k + ' reports the estimates of a model with \\emph{several} terms, where $x_' + (k % 9) + ' + y = z$ holds -- and the ' + "\x60\x60" + 'quoted' + "''" + ' result follows from the data it reads. It goes on for a while, as a paragraph of a long report does, so that the line breaks.\n\n';
}
gen += '\\end{document}\n';
const DOCS = [['dev/bench/long', 'main.tex', main, [['refs.bib', bib]], 'reports the estimates'], ['1,500 paragraphs', 'main.tex', gen, [], 'Paragraph 750 reports']];
const med = (a) => a.slice().sort((p, q) => p - q)[a.length >> 1];
const f = (v) => v.toFixed(2);
console.log('node ' + process.version + ', ' + rounds + ' rounds, median ms; ' + root + (b10 ? ' (B10a)' : ' (B3)') + ', runs module ' + wasm.length + ' bytes');
for (const [name, mainName, text, rest, W] of DOCS) {
  if (!text.includes(W)) throw new Error('no word to type in');
  let n = 0;
  const next = () => { n++; return new Map([[mainName, text.replace(W, W + 's'.repeat(n))], ...rest]); };
  const first = [], full = [], key = [];
  for (let pass = 0; pass < 2; pass++) {
    model.INCR.on = false;
    let prev = model.buildModel({ files: next(), main: mainName });
    for (let r = 0; r < rounds; r++) {
      let t0 = performance.now();
      model.buildModel({ files: next(), main: mainName });
      const a = performance.now() - t0;
      t0 = performance.now();
      prev = model.buildModel({ files: next(), main: mainName }, prev);
      const b = performance.now() - t0;
      if (pass) { first.push(a); full.push(b); }
    }
    model.INCR.on = true;
    for (let r = 0; r < rounds * 4; r++) {
      const t0 = performance.now();
      prev = model.buildModel({ files: next(), main: mainName }, prev);
      if (pass) key.push(performance.now() - t0);
    }
  }
  console.log(name.padEnd(17), '(' + text.length + ' units)', 'first build', f(med(first)), ' full build after a key', f(med(full)), ' keystroke (fast path)', f(med(key)));
}
console.log('stats', JSON.stringify(nat.runsStats));
