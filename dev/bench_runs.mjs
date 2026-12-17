// The model's text runs, before and after RUST-PLAN B3: dev/bench/long (main.tex and refs.bib)
// built whole, the page's full build after a key (one Builder pass, the last model as the hint, the
// fast path off) and the first build (no hint, two passes), each with a text the last build has not
// seen (a word typed longer, so no cache answers). Three ways: the JavaScript; the Rust text runs;
// the Rust text runs and word counts. The text runs alone: every text node of one build made again
// into fresh segments both ways, their texts read once (as the builder's patterns read them), and
// the word counts of those segments.
//   node dev/bench_runs.mjs [rounds]
import fs from 'fs';
import path from 'path';
const root = new URL('..', import.meta.url).pathname;
const rounds = +process.argv[2] || 15;
const model = await import('../src/model.js');
const nat = await import('../src/runsnative.js');
const wasm = Buffer.from(fs.readFileSync(path.join(root, 'tex/vendor/runs/rikuy-runs.wasm.b64'), 'utf8'), 'base64');
if (!(await nat.loadRuns(wasm))) throw new Error('the module did not load');
const dir = path.join(root, 'dev/bench/long');
const main = fs.readFileSync(path.join(dir, 'main.tex'), 'utf8'), bib = fs.readFileSync(path.join(dir, 'refs.bib'), 'utf8');
const W = 'reports the estimates';
if (!main.includes(W)) throw new Error('no word to type in');
let n = 0;
const next = () => { n++; return new Map([['main.tex', main.replace(W, W + 's'.repeat(n))], ['refs.bib', bib]]); };
const med = (a) => a.slice().sort((p, q) => p - q)[a.length >> 1];
const ways = {
  js: () => model.setNativeRuns(null, Infinity),
  runs: () => model.setNativeRuns(nat.nativeRuns, Infinity),
  'runs+words': () => model.setNativeRuns(nat.nativeRuns, 0),
};
model.INCR.on = false;
const res = {};
const texts = {};
for (let pass = 0; pass < 2; pass++) {
  for (const [way, set] of Object.entries(ways)) {
    set();
    const first = [], full = [];
    let prev = model.buildModel({ files: next(), main: 'main.tex' });
    for (let r = 0; r < rounds; r++) {
      let t0 = performance.now();
      const m1 = model.buildModel({ files: next(), main: 'main.tex' });
      first.push(performance.now() - t0);
      t0 = performance.now();
      prev = model.buildModel({ files: next(), main: 'main.tex' }, prev);
      full.push(performance.now() - t0);
    }
    if (pass === 1) { res[way] = { first: med(first), full: med(full) }; texts[way] = model.modelText(model.buildModel({ files: new Map([['main.tex', main], ['refs.bib', bib]]), main: 'main.tex' })); }
  }
}
// the text runs alone: every text node of one full build, as the builder asked them, made again
// into fresh segments, the JavaScript and the Rust, and the word counts of the segments it made
const calls = [];
model.setNativeRuns({ text(src, s, e, de) { calls.push([src, s, e, de]); return false; }, words: () => -1 }, Infinity);
model.buildModel({ files: next(), main: 'main.tex' });
model.setNativeRuns(null, Infinity);
const replay = (native) => {
  const out = [];
  const t0 = performance.now();
  for (const [src, s, e, de] of calls) { const acc = new model.Acc(out, { f: 'main.tex', src }); if (!native || !nat.nativeText(src, s, e, de, acc)) model.textRun(src, s, e, de, acc); acc.flush(); }
  // (the segments' texts read once, as the builder's patterns read them: a text made a character at
  // a time is joined here, not later)
  let z = 0; for (const x of out) z += x.t.charCodeAt(x.t.length >> 1) | 0;
  return [performance.now() - t0, out, z];
};
const segs = replay(false)[1].map((x) => x.t);
const RE = /[\p{L}\p{N}][\p{L}\p{N}\p{M}\u200C\u200D'’-]*/gu;
const countJS = () => { const t0 = performance.now(); let w = 0; for (const t of segs) w += (t.match(RE) || []).length; return [performance.now() - t0, w]; };
const countRS = () => { const t0 = performance.now(); let w = 0; for (const t of segs) w += nat.nativeWords(t); return [performance.now() - t0, w]; };
const rj = [], rr = [], wj = [], wr = [];
let sameRuns = true, sameWords = true;
for (let r = 0; r < rounds * 3; r++) {
  const a = replay(false), b = replay(true); rj.push(a[0]); rr.push(b[0]);
  if (r === 0) sameRuns = JSON.stringify(a[1]) === JSON.stringify(b[1]);
  const c = countJS(), d = countRS(); wj.push(c[0]); wr.push(d[0]); if (c[1] !== d[1]) sameWords = false;
}
const f = (v) => v.toFixed(2);
console.log('node ' + process.version + ', ' + rounds + ' rounds, median ms (dev/bench/long, ' + main.length + ' units)');
for (const [way, r] of Object.entries(res)) console.log(way.padEnd(11), 'first build', f(r.first), ' full build after a key', f(r.full));
console.log('text nodes of one build', calls.length, ': JavaScript', f(med(rj)), 'ms, Rust', f(med(rr)), 'ms; the same', sameRuns);
console.log('word counts of its', segs.length, 'segments: pattern', f(med(wj)), 'ms, Rust', f(med(wr)), 'ms; the same', sameWords);
console.log('models the same three ways:', texts.js === texts.runs && texts.js === texts['runs+words']);
console.log('module bytes', wasm.length, 'stats', JSON.stringify(nat.runsStats));
