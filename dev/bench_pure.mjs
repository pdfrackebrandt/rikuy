// Benchmark for rust/pure (RUST-PLAN B8):
// Measures BOTH the 4 ported pure functions (JS vs Rust, crossing included) AND the B8 candidates
// kept in JS because crossing cost exceeds JS runtime.
// Run: node dev/bench_pure.mjs

import { performance } from 'node:perf_hooks';
import fs from 'node:fs';
import path from 'node:path';
import {
  loadPure, nativeScanProblems, nativeParseTeXLog, nativeWordsIn, nativeCountScripts,
} from '../src/purenative.js';
import { findProblems, findProblemsJS, setNativeProblems } from '../src/problems.js';
import { parseTeXLog, parseTeXLogJS, setNativeTeXLog } from '../src/tex.js';
import { wordsIn, wordsInJS, setNativeWords } from '../src/spell/words.js';
import { scriptsIn, scriptsInJS, setNativeScriptsIn } from '../src/scripts.js';
import { hashText } from '../src/widget.js';
import { textSig } from '../src/ui/dom.js';
import { Layout, hfRuns } from '../src/layout.js';
import { siTex } from '../src/siunitx.js';
import { fenceSource, unfence, tallTest } from '../src/fences.js';
import { resolve as bidiResolve } from '../src/wordbidi.js';

const ROOT = path.resolve(new URL('..', import.meta.url).pathname);
const WASM = Buffer.from(fs.readFileSync(path.join(ROOT, 'tex/vendor/pure/rikuy-pure.wasm.b64'), 'utf8'), 'base64');
await loadPure(WASM);
setNativeProblems(nativeScanProblems);
setNativeTeXLog(nativeParseTeXLog);
setNativeWords(nativeWordsIn);
setNativeScriptsIn(nativeCountScripts);

function med(fn, runs = 19) {
  fn(); fn();
  const ts = [];
  for (let i = 0; i < runs; i++) { const t0 = performance.now(); fn(); ts.push(performance.now() - t0); }
  ts.sort((a, b) => a - b);
  return ts[Math.floor(ts.length / 2)];
}

console.log('=== Ported to rust/pure (JS vs Rust, crossing included) ===');
function row(name, fnJs, fnRs) {
  const j = med(fnJs), r = med(fnRs);
  console.log(`${name.padEnd(40)} JS=${j.toFixed(3).padStart(7)} ms   RS=${r.toFixed(3).padStart(7)} ms   speedup=${(j / r).toFixed(2)}x`);
}

const bibKeys = new Set(['smith2020', 'jones2021']);
const paraClean = (i) => '\\label{p:' + i + '} In Section~\\ref{sec:intro}, we examine \\cite{smith2020,jones2021} and observe that $x^2 + y^2 = z^2$ holds for all \\textbf{rational} values % comment\nwith \\includegraphics{fig1.png} in the analysis.\n\n';
const docClean = '\\documentclass{article}\n\\usepackage{lastpage}\n\\begin{document}\n\\section{Intro}\\label{sec:intro}\n' +
  Array.from({ length: 1500 }, (_, i) => paraClean(i)).join('') + '\\end{document}\n';
const filesClean = new Map([['main.tex', docClean], ['refs.bib', '@article{smith2020, title={A}}'], ['fig1.png', '']]);
row('findProblems (330KB, 0 probs)', () => findProblemsJS({ files: filesClean, main: 'main.tex', bibKeys }), () => findProblems({ files: filesClean, main: 'main.tex', bibKeys }));

const doc20 = docClean + Array.from({ length: 20 }, (_, i) => '\\ref{missing:' + i + '} ').join('');
const files20 = new Map([['main.tex', doc20], ['refs.bib', '@article{smith2020, title={A}}'], ['fig1.png', '']]);
row('findProblems (330KB, 20 probs)', () => findProblemsJS({ files: files20, main: 'main.tex', bibKeys }), () => findProblems({ files: files20, main: 'main.tex', bibKeys }));

const paraDup = 'In Section~\\ref{sec:intro}, we examine \\cite{smith2020,jones2021} and \\label{eq:one} % comment\n\\includegraphics{fig1.png}\n\n';
const docDup = '\\documentclass{article}\n\\begin{document}\n' + paraDup.repeat(1500) + '\\end{document}\n';
const filesDup = new Map([['main.tex', docDup], ['refs.bib', '']]);
row('findProblems (180KB, 1500 probs)', () => findProblemsJS({ files: filesDup, main: 'main.tex', bibKeys }), () => findProblems({ files: filesDup, main: 'main.tex', bibKeys }));

const logChunk = '(./main.tex (/usr/share/texlive/texmf-dist/tex/latex/base/article.cls\n' +
  'Document Class: article 2023/05/17 v1.4n Standard LaTeX document class\n' +
  '(/usr/share/texlive/texmf-dist/tex/latex/base/size10.clo))\n' +
  'LaTeX Warning: Reference `sec:missing\' on page 1 undefined on input line 42.\n' +
  'Overfull \\hbox (12.34pt too wide) in paragraph at lines 50--55\n' +
  'Package hyperref Warning: Token not allowed in a PDF string (Unicode):\n' +
  '(hyperref)                removing `\\mathshift\' on input line 88.\n' +
  './main.tex:120: Undefined control sequence.\n' +
  'l.120 \\badcmd\n' +
  '              {arg}\n' +
  ')\n';
const bigLog = logChunk.repeat(400);
row('parseTeXLog (223KB log)', () => parseTeXLogJS(bigLog), () => parseTeXLog(bigLog));

row('wordsIn (330KB single call)', () => wordsInJS(docClean), () => wordsIn(docClean));
const para190 = 'In this section, we examine well-known properties of rational values, including don\'t and example.com/test, along with NASA and x2 in the analysis of economic equilibria across multiple regions.';
row('wordsIn (190-char para x1500)', () => { for (let i = 0; i < 1500; i++) wordsInJS(para190); }, () => { for (let i = 0; i < 1500; i++) wordsIn(para190); });

const mixed = ('Hello world العربية עברית 日本語 한국어 Ελληνικά Кириллица \\textbf{test} ').repeat(1000);
row('scriptsIn (72KB mixed scripts)', () => scriptsInJS(mixed), () => scriptsIn(mixed));

console.log('\n=== B8 candidates kept in JS (crossing exceeds JS cost) ===');
const lay = new Layout();
lay.g = { w: 612, h: 792, tw: 468, th: 648, top: 72, bot: 72, left: 72, right: 72, bs: 12, pt: 10, cols: 1, colSep: 10 };
lay.page = { style: 'plain' };
lay.px = 96 / 72;
lay.opts = { spread: 1 };
const items3k = Array.from({ length: 3000 }, (_, i) => ({
  kind: i % 20 === 0 ? 'h' : 'p', level: 1,
  h: 48, sb: i % 10 === 0 ? 18 : 6, sb0: i % 10 === 0 ? 18 : 6, padAfter: 0,
  keep: i % 20 === 0, lines: [{ t: 0 }, { t: 16 }, { t: 32 }],
  block: { fns: [] }, fnIdx: [], fnLine: [],
}));
const eq = 'f(x) = \\frac{1}{n} \\sum_{i=1}^{n} (x_i - \\bar{x})^2 + [a_i + (b_i / c_i)]';
const isTall = tallTest(true);
const eqFenced = fenceSource(eq, null, isTall);
const cls500 = Array.from({ length: 500 }, (_, i) => ['L', 'R', 'N', 'D', 'M'][i % 5]);

for (const [name, fn] of [
  ['Layout.plan (3000 items -> 194 pages)', () => lay.plan(items3k)],
  ['hashText (330KB)', () => hashText(docClean)],
  ['textSig (330KB)', () => textSig('main.tex', [['main.tex', docClean]])],
  ['siunitx siTex (x200)', () => { for (let i = 0; i < 200; i++) siTex('qty', { num: '1.23(4)e-5', unit: '\\kilo\\meter\\per\\second\\squared' }); }],
  ['fenceSource (75-char eq x100)', () => { for (let i = 0; i < 100; i++) fenceSource(eq, null, isTall); }],
  ['unfence (100-char eq x100)', () => { for (let i = 0; i < 100; i++) unfence(eqFenced, isTall); }],
  ['hfRuns (x100)', () => { for (let i = 0; i < 100; i++) hfRuns('\\textbf{Chapter \\thepage} -- \\textit{Rikuy} \\LaTeX', { page: 5, pages: 20 }); }],
  ['wordbidi.resolve (500 cls x100)', () => { for (let i = 0; i < 100; i++) bidiResolve(cls500, 'ltr'); }],
]) {
  console.log(`${name.padEnd(40)} JS=${med(fn).toFixed(3).padStart(7)} ms`);
}
