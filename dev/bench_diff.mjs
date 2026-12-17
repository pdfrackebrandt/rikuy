// The diff and the three way merge, before and after RUST-PLAN B4: the JavaScript's Myers (src/diff.js
// myers and backtrack) against the Rust's (rust/diff through src/diffnative.js), each case run both
// ways in every round, one after the other, and the answers compared. The cases: Review's changes()
// on dev/bench/long (36 changes) and on a generated document of 3000 paragraphs (443 changes, as
// PLAN.md task 52 measured them); merge3 with 1 % of the lines changed on each side, on both, and
// with 1648 lines changed on each side of the generated one; diffSeq on the paper's lines shuffled
// (past MAXD: the whole replacement); one word diff of a rewrite of 160,000 tokens; and a short
// line's words (20 tokens), the size where the crossing costs most.
//   node dev/bench_diff.mjs [rounds]   (median of the rounds, in ms)
import fs from 'fs';
import path from 'path';
import { changes, diffSeq, wordDiff, setNativeDiff } from '../src/diff.js';
import { merge3 } from '../src/share.js';
import { loadDiff, nativeDiff } from '../src/diffnative.js';
const root = new URL('..', import.meta.url).pathname;
const rounds = +process.argv[2] || 15;
const wasm = Buffer.from(fs.readFileSync(path.join(root, 'tex/vendor/diff/rikuy-diff.wasm.b64'), 'utf8'), 'base64');
if (!(await loadDiff(wasm))) throw new Error('the module did not load');

let s = 7;
const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const WORDS = 'the model of capital and trade is identified from a shock to demand when commitment absent regulator estimator regions price index transition coalition voter persistence baseline sample'.split(' ');
function generated(paras = 3000) {
  const out = ['\\documentclass[11pt]{article}', '\\begin{document}', ''];
  for (let p = 0; p < paras; p++) {
    if (p % 60 === 0) out.push('\\section{Part ' + (p / 60 + 1) + '}', '');
    const w = [];
    for (let k = 0, n = 12 + Math.floor(rnd() * 8); k < n; k++) w.push(rnd() < 0.05 ? '\\emph{' + pick(WORDS) + '}' : pick(WORDS));
    out.push(w.join(' ') + '.', '');
  }
  out.push('\\end{document}', '');
  return out.join('\n');
}
// k words of t replaced, each in a different line, the lines chosen from those with words
function edit(t, k, avoid) {
  const L = t.split('\n');
  const prose = [];
  // (lines of prose: four words or more, not a command's or a comment's)
  for (let i = 0; i < L.length; i++) if (/^\s*[A-Za-z]/.test(L[i]) && L[i].split(' ').length >= 4 && !(avoid && avoid.has(i))) prose.push(i);
  const used = new Set();
  for (let q = 0; q < k && prose.length; q++) {
    const i = prose.splice(Math.floor(rnd() * prose.length), 1)[0];
    used.add(i);
    const w = L[i].split(' '), j = Math.floor(rnd() * w.length);
    w[j] = pick(WORDS) + 'x';
    L[i] = w.join(' ');
  }
  return [L.join('\n'), used];
}
const paper = fs.readFileSync(path.join(root, 'dev/bench/long/main.tex'), 'utf8');
const gen = generated();
const lines = (t) => t.match(/[^\n]*\n|[^\n]+$/g) || [];
const nLines = (t) => lines(t).length;
const shuffled = lines(paper).sort(() => rnd() - 0.5);
const tok = (t) => t.match(/\s+|[A-Za-zÀ-ɏ0-9]+|\\[A-Za-z]+|./g) || [];
const longA = Array.from({ length: 16000 }, () => pick(WORDS)).join(' ');
const longB = Array.from({ length: 16000 }, () => pick(WORDS)).join(' ');
const shortA = 'the model of capital and trade is identified', shortB = 'the model of labour and trade was identified';

const [pRev] = edit(paper, 36), [gRev] = edit(gen, 443);
const pk = Math.max(1, Math.round(nLines(paper) * 0.01)), gk = Math.max(1, Math.round(nLines(gen) * 0.01));
const [pMine, pu] = edit(paper, pk), [pTheirs] = edit(paper, pk, pu);
const [gMine, gu] = edit(gen, gk), [gTheirs] = edit(gen, gk, gu);
const [wMine, wu] = edit(gen, 1648), [wTheirs] = edit(gen, 1648, wu);
const cases = [
  ['changes(): the paper, 36 changes', () => changes(paper, pRev, 'main.tex'), (r) => r.length],
  ['changes(): generated, 443 changes', () => changes(gen, gRev, 'main.tex'), (r) => r.length],
  ['merge3: the paper, ' + pk + ' lines a side (1 %)', () => merge3(paper, pMine, pTheirs), (r) => r.clean],
  ['merge3: generated, ' + gk + ' lines a side (1 %)', () => merge3(gen, gMine, gTheirs), (r) => r.clean],
  ['merge3: generated, 1648 lines a side', () => merge3(gen, wMine, wTheirs), (r) => r.clean],
  ['diffSeq: the paper\'s ' + shuffled.length + ' lines shuffled (past MAXD)', () => diffSeq(lines(paper), shuffled), (r) => r.length],
  ['wordDiff: a rewrite of ' + (tok(longA).length + tok(longB).length) + ' tokens', () => wordDiff(longA, longB), (r) => r.length],
  ['wordDiff: one short line (' + (tok(shortA).length + tok(shortB).length) + ' tokens) x 1000', () => { let r; for (let i = 0; i < 1000; i++) r = wordDiff(shortA, shortB); return r; }, (r) => r.length],
];
const med = (a) => a.slice().sort((p, q) => p - q)[a.length >> 1];
const K = process.env.DIFF_JS === undefined ? undefined : +process.env.DIFF_JS, MIN = process.env.DIFF_MIN === undefined ? undefined : +process.env.DIFF_MIN;
const JS = () => setNativeDiff(null), RS = () => setNativeDiff(nativeDiff, MIN, K);
console.log('node ' + process.versions.node + ', ' + rounds + ' rounds, median ms');
for (const [name, f, show] of cases) {
  JS(); const a = JSON.stringify(f()); RS(); const b = JSON.stringify(f());
  if (a !== b) throw new Error(name + ': the Rust answered differently');
  const tj = [], tr = [];
  for (let r = 0; r < rounds; r++) {
    JS(); let t0 = performance.now(); f(); tj.push(performance.now() - t0);
    RS(); t0 = performance.now(); f(); tr.push(performance.now() - t0);
  }
  JS(); const v = show(f());
  console.log(name.padEnd(56), 'JS', med(tj).toFixed(2).padStart(8), ' Rust', med(tr).toFixed(2).padStart(8), '  (' + v + ')');
}
setNativeDiff(null);
