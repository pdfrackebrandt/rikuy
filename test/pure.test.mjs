// Oracle tests for rust/pure (RUST-PLAN B8):
// holds Rust/Wasm (tex/vendor/pure/rikuy-pure.wasm.b64) byte-for-byte / JSON-for-JSON identical
// to JavaScript across repo documents, edge cases, hostile inputs, seeded random fuzzing,
// planted wrong answers, and planted Wasm traps.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  loadPure, unloadPure, pureOn, pureStats,
  nativeScanProblems, nativeParseTeXLog, nativeWordsIn, nativeCountScripts,
} from '../src/purenative.js';
import { findProblems, findProblemsJS, missingFigures, missingFiguresJS, setNativeProblems } from '../src/problems.js';
import { parseTeXLog, parseTeXLogJS, setNativeTeXLog } from '../src/tex.js';
import { wordsIn, wordsInJS, setNativeWords } from '../src/spell/words.js';
import { scriptsIn, scriptsInJS, setNativeScriptsIn } from '../src/scripts.js';

const ROOT = path.resolve(new URL('..', import.meta.url).pathname);
const WASM_B64 = path.join(ROOT, 'tex/vendor/pure/rikuy-pure.wasm.b64');
const WASM = Buffer.from(fs.readFileSync(WASM_B64, 'utf8'), 'base64');

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}
function pick(r, arr) { return arr[Math.floor(r() * arr.length)]; }

function walkTex(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walkTex(p, out);
    else if (/\.(tex|ltx)$/i.test(e.name)) out.push(p);
  }
  return out;
}

const ok = await loadPure(WASM);
assert.equal(ok, true, 'loadPure failed');
assert.equal(pureOn(), true);
setNativeProblems(nativeScanProblems);
setNativeTeXLog(nativeParseTeXLog);
setNativeWords(nativeWordsIn);
setNativeScriptsIn(nativeCountScripts);

let checks = 0;
function eq(a, b, label) {
  checks++;
  assert.deepStrictEqual(a, b, label);
  assert.equal(JSON.stringify(a), JSON.stringify(b), label + ' (key order)');
}

// 1. Repository .tex documents: findProblems, missingFigures, wordsIn, scriptsIn
const repoTex = walkTex(path.join(ROOT, 'sample'));
assert.ok(repoTex.length > 0, 'no sample .tex files found');
for (const file of repoTex) {
  const src = fs.readFileSync(file, 'utf8');
  const rel = path.relative(ROOT, file);
  const o = { files: new Map([['main.tex', src]]), main: 'main.tex', bibKeys: new Set(['test']) };
  eq(findProblems(o), findProblemsJS(o), 'findProblems repo ' + rel);
  eq(missingFigures(o), missingFiguresJS(o), 'missingFigures repo ' + rel);
  eq(wordsIn(src), wordsInJS(src), 'wordsIn repo ' + rel);
  eq(scriptsIn(src), scriptsInJS(src), 'scriptsIn repo ' + rel);
}

// 2. findProblems & missingFigures edge cases + hostile inputs
const probCases = [
  {
    name: 'comments, verbatim, verb, lstinline',
    o: {
      files: new Map([
        ['main.tex', [
          '\\documentclass{article}',
          '\\usepackage[a]{lastpage,rikuy}',
          '% \\ref{commented} \\label{dup} \\begin{unclosed}',
          '\\% \\ref{after-escaped-pct}',
          '\\\\% \\ref{after-double-bs}',
          '\\begin{verbatim}[opt]{arg}\\ref{in-verb} \\label{dup} { \\end{verbatim}',
          '\\begin{lstlisting}\\cite{in-lst}\\end{lstlisting}',
          '\\begin{Verbatim}\\includegraphics{in-V}\\end{Verbatim}',
          '\\verb|\\ref{in-inline} \\label{dup}| \\lstinline*+\\cite{in-lstinline}+',
          '\\label{a} \\label{a} \\ref{a,b,LastPage} \\eqref*{missing}',
          '\\nocite{*} \\citep[see][p. 1]{k1,k2} \\textcite{k3}',
          '\\begin{itemize}\\item hi\\end{enumerate}\\end{itemize}',
          '\\begin{quote} unclosed',
          'extra } and { { { {',
          '\\input{sub} \\include{missing_file}',
          '\\includegraphics*[width=1in]{fig1} \\includegraphics{missing_fig}',
          '\\rikuywidget[h=200]{w.html}{w.png}',
          '\\rikuywidget{missing.html}{m.png}',
          '\\unknowncmd{1}',
        ].join('\n')],
        ['sub.tex', '\\begin{document}\\label{sub1}'],
        ['refs.bib', '@article{k1,title={A}}'],
        ['fig1.png', ''],
        ['w.html', '<html></html>'],
        ['w.png', ''],
      ]),
      main: 'main.tex',
      bibKeys: new Set(['k1']),
      assets: ['rikuy.sty'],
      graphicsPath: ['figs/'],
      mathErrors: [{ f: 'main.tex', p: 40, msg: 'KaTeX parse error: bad' }],
      unknown: ['\\unknowncmd', '\\absentcmd'],
    },
  },
  {
    name: 'citations without bib source',
    o: {
      files: new Map([['main.tex', 'Hello \\parencite{a} and \\cite{b}']]),
      main: 'main.tex',
    },
  },
  {
    name: 'bibitem counts as bib source',
    o: {
      files: new Map([['main.tex', '\\cite{a} \\bibitem{a} Foo']]),
      main: 'main.tex',
      bibKeys: new Set(['a']),
    },
  },
  {
    name: 'figuresWith suppresses image warnings',
    o: {
      files: new Map([['main.tex', '\\includegraphics{missing.png}']]),
      main: 'main.tex',
      figuresWith: 'someone',
    },
  },
  {
    name: 'nested commands inside braces and unclosed verbatim',
    o: {
      files: new Map([['main.tex', '\\ref{\\label{x}} \\begin{verbatim} no end \\ref{y} \\verb|no end \\cite{z}']]),
      main: 'main.tex',
      bibKeys: new Set(),
    },
  },
  {
    name: 'empty and CRLF',
    o: {
      files: new Map([['main.tex', '\\label{a}\r\n% c\r\n\\ref{b}\r\n\\verb|a\nb|']]),
      main: 'main.tex',
    },
  },
];
for (const c of probCases) {
  eq(findProblems(c.o), findProblemsJS(c.o), 'findProblems edge: ' + c.name);
  eq(missingFigures(c.o), missingFiguresJS(c.o), 'missingFigures edge: ' + c.name);
}

// Seeded random fuzz for findProblems + missingFigures (150 docs)
{
  const r = rng(0xB801);
  const frags = [
    '\\label{k1}', '\\label{k2}', '\\ref{k1,k3}', '\\cref*{k2}', '\\cite{b1}', '\\citep[a][b]{b1,b2}',
    '\\nocite{*}', '\\begin{foo}', '\\end{foo}', '\\begin{bar}', '\\end{bar}',
    '\\begin{verbatim}\\ref{x}\\end{verbatim}', '\\verb|\\cite{x}|', '% \\ref{y}\n',
    '\\% \\ref{z}', '\\{', '\\}', '{', '}', '\\input{a}', '\\includegraphics[w=1]{f1}',
    '\\rikuywidget{w.html}{f2.png}', '\\usepackage{lastpage}', '\\usepackage{rikuy}',
    '\\bibitem{b1}', 'plain text ', '\n', '\r\n',
  ];
  for (let t = 0; t < 150; t++) {
    const len = 10 + Math.floor(r() * 45);
    let src = '';
    for (let k = 0; k < len; k++) src += pick(r, frags);
    const files = new Map([['main.tex', src]]);
    if (r() < 0.5) files.set('refs.bib', '');
    if (r() < 0.4) files.set('f1.png', '');
    const o = { files, main: 'main.tex', bibKeys: new Set(r() < 0.5 ? ['b1'] : []) };
    eq(findProblems(o), findProblemsJS(o), 'findProblems fuzz #' + t);
    eq(missingFigures(o), missingFiguresJS(o), 'missingFigures fuzz #' + t);
  }
}

// 3. parseTeXLog edge cases + seeded random fuzz (200 logs)
const logCases = [
  '',
  'plain output with no issues\n',
  'a'.repeat(79) + '\n' + 'b'.repeat(79) + '\n./main.tex:10: Error msg\nl.10 \\bad\n   rest\n',
  '(./main.tex (/usr/share/foo.sty (see note) (./sub.tex\n! Undefined control sequence.\nl.42 \\foo\n)\nLaTeX Warning: Reference \x60a\' undefined on input line 9.\n)',
  '(./main.tex\nRunaway argument?\n{unclosed text\n! File ended while scanning use of \\textbf.\n)',
  '(./main.tex\nRunaway argument?\n{unclosed arg\n./main.tex:55: Paragraph ended before \\foo was complete.\n)',
  '(./main.tex\n/usr/share/texlive/foo.sty:99: Package x Error: Something bad\ncontinued line.\n)',
  '(./main.tex\nPackage hyperref Warning: Bad token\n(hyperref)                more info on input line 12.\n(hyperref)                tail\n)',
  '(./main.tex\nOverfull \\hbox (5.2pt too wide) in paragraph at lines 10--12\nUnderfull \\vbox (badness 10000) has occurred while \\output is active line 3\nOverfull \\vbox (1.0pt too high) detected at line 7\n)',
  '(./a.b.tex\n./a.b.tex:3: LaTeX Error: Missing \\begin{document}\ncontinuation without period\n./a.b.tex:4: Next error\n)',
];
for (let i = 0; i < logCases.length; i++) {
  eq(parseTeXLog(logCases[i]), parseTeXLogJS(logCases[i]), 'parseTeXLog edge #' + i);
}
{
  const r = rng(0xB802);
  const logLines = [
    '(./main.tex', '(./chap1.tex', '(/usr/share/pkg.sty', '(just words)', ')', '))',
    './main.tex:12: Undefined control sequence.',
    '/usr/lib/foo.cls:8: LaTeX Error: Bad option',
    'continued detail line',
    'l.12 \\badcmd',
    '          {arg}',
    'Runaway argument?',
    '{open brace here',
    '! Emergency stop.',
    'LaTeX Warning: Citation \x60x\' on page 1 undefined on input line 7.',
    'LaTeX Warning: Float too large for page by 3pt on input line 20.',
    'Package natbib Warning: Citation undefined',
    '(natbib)                on input line 33.',
    'Overfull \\hbox (4.5pt too wide) in paragraph at lines 1--5',
    'Underfull \\hbox (badness 10000) in paragraph at lines 6--8',
    'x'.repeat(79),
    'normal log line',
  ];
  for (let t = 0; t < 200; t++) {
    const n = 5 + Math.floor(r() * 35);
    const lines = [];
    for (let k = 0; k < n; k++) lines.push(pick(r, logLines));
    const log = lines.join('\n');
    eq(parseTeXLog(log), parseTeXLogJS(log), 'parseTeXLog fuzz #' + t);
  }
}

// 4. wordsIn edge cases + seeded random fuzz (300 strings)
const wordCases = [
  '',
  'a I x NASA PDE HTTP well-known don\'t don’t hy\u00ADphen\u00ADation co‐op',
  'x2 3D a1b 123abc abc123',
  'https://example.com/a www.foo.org a@b.co a/b a_b a=b a\\b main.tex (main.tex). “foo.bar”',
  'ÜBER über Straße naïve café résumé ΕΛΛΗΝΙΚΑ ελληνικά ΚИРИЛЛИЦА кириллица',
  'a'.repeat(64) + ' ' + 'b'.repeat(65) + ' ' + 'c'.repeat(129),
  '(((“‘\'[<{hello-world}>\]’”)))...!!!',
  'e\u0301cole a\u0301b\u0302 𐐀𐐨 𐐀𐐁',
  'foo.a foo.ab (a.bc) x.1 1.ab',
];
for (let i = 0; i < wordCases.length; i++) {
  eq(wordsIn(wordCases[i]), wordsInJS(wordCases[i]), 'wordsIn edge #' + i);
}
{
  const r = rng(0xB803);
  const pieces = [
    'hello', 'World', 'NASA', 'don\'t', 'don’t', 'well-known', 'co‐op', 'hy\u00ADphen',
    'x2', '3D', 'a', 'I', 'example.com', 'www.test', 'a@b.c', 'k=v', 'a/b', 'a_b',
    'café', 'ÜBER', 'über', 'Straße', 'αβγ', 'ΑΒΓ', 'e\u0301tude', ' ', '\t', '\n',
    '(', ')', '“', '”', '.', ',', ':', '!', '?', '0', '9', '-', '—',
  ];
  for (let t = 0; t < 300; t++) {
    const n = 5 + Math.floor(r() * 40);
    let s = '';
    for (let k = 0; k < n; k++) s += pick(r, pieces);
    eq(wordsIn(s), wordsInJS(s), 'wordsIn fuzz #' + t);
  }
}

// 5. scriptsIn edge cases + seeded random fuzz (200 strings)
const scriptCases = [
  '',
  'Pure ASCII text with \\textbf{commands} and $x+y=z$.',
  '中文测试 % 中文注释\n\\begin{中文}正文\\end{中文} \\cmd* $中文$ $$中文$$',
  'العربية ١٢٣ % عربي\nעברית 日本語 한국어 हिन्दी বাংলা ਪੰਜਾਬੀ ગુજરાતી ଓଡ଼ିଆ தமிழ் తెలుగు ಕನ್ನಡ മലയാളം ไทย සිංහල',
  'Mixed \\% العربية and $$unclosed 中文 and $inline 日本語\nnext line 한국어$',
  '\\begin{equation} 한글 \\end{equation} \\foo@bar* עברית',
];
for (let i = 0; i < scriptCases.length; i++) {
  eq(scriptsIn(scriptCases[i]), scriptsInJS(scriptCases[i]), 'scriptsIn edge #' + i);
}
{
  const r = rng(0xB804);
  const chunks = [
    'Hello ', '中文', 'العربية', 'עברית', '日本語', '한국어', 'हिन्दी', 'বাংলা', 'தமிழ்', 'ไทย', 'සිංහල',
    '\\textbf{', '}', '\\begin{env}', '\\end{env}', '% comment 中文\n', '\\% ', '$x+中文$', '$$y+العربية$$',
    '$$', '$', '\n', '123 ', '\\cmd@a* ',
  ];
  for (let t = 0; t < 200; t++) {
    const n = 4 + Math.floor(r() * 35);
    let s = '';
    for (let k = 0; k < n; k++) s += pick(r, chunks);
    eq(scriptsIn(s), scriptsInJS(s), 'scriptsIn fuzz #' + t);
  }
}

assert.equal(pureStats.traps, 0, 'unexpected traps during oracle');
assert.ok(pureStats.problems > 0 && pureStats.texlog > 0 && pureStats.words > 0 && pureStats.scripts > 0, 'all 4 functions must run in Rust');

// 6. Planted wrong answer is caught by the oracle
{
  const fake = wordsIn('hello world').slice();
  fake[0] = { i: 0, j: 4, w: 'hell' };
  let caught = false;
  try { assert.deepStrictEqual(fake, wordsInJS('hello world')); } catch { caught = true; }
  assert.equal(caught, true, 'planted wrong answer must be caught');
}

// 7. Planted Wasm trap disables module for session and falls back cleanly to JS
{
  const { instance } = await WebAssembly.instantiate(WASM, {});
  const badExports = Object.assign({}, instance.exports, {
    scan_words: () => { throw new WebAssembly.RuntimeError('planted trap'); },
  });
  const trapsBefore = pureStats.traps;
  assert.equal(await loadPure(WASM, { exports: badExports }), true);
  assert.equal(pureOn(), true);
  const fallback = wordsIn('hello world');
  assert.deepStrictEqual(fallback, wordsInJS('hello world'));
  assert.equal(pureOn(), false, 'trap must disable module');
  assert.equal(pureStats.traps, trapsBefore + 1, 'trap count must increment');
  // Reload cleanly
  assert.equal(await loadPure(WASM), true);
  unloadPure();
  assert.equal(pureOn(), false);
}

console.log('pure: ' + checks + ' oracle checks passed (calls=' + pureStats.calls + ', traps=' + pureStats.traps + ')');
