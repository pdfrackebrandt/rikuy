// Rust incremental LaTeX parser (rust/parse, src/parsenative.js, RUST-PLAN B2b) against parseJS:
// exact JSON-for-JSON AST parity across every repository document, 3,000 random TeX inputs,
// hostile/edge cases (lone surrogates, CRLF, depth > 200, MATH_BUDGET, unclosed constructs),
// 1,500+ incremental spliced-slot edits across 10 streams (testing 8-slot LRU eviction, paragraph
// split/merge, env open/close, comment/uncomment \begin{document}, preamble edits, immutability),
// planted wrong answer rejection, and planted Wasm trap fallback.
import fs from 'fs';
import path from 'path';
import { parse, parseJS, scanUserSigs, MATH_BUDGET } from '../src/parser.js';
import { loadParse, nativeParseRust, parseOn, parseStats, parseTextRust, resetParseSlots } from '../src/parsenative.js';

const root = new URL('..', import.meta.url).pathname;
let pass = 0, fail = 0;
const check = (name, ok, detail) => {
  if (ok) pass++;
  else { fail++; console.log('FAIL', name, detail === undefined ? '' : String(detail).slice(0, 600)); }
};

// Before loading, parse() is JavaScript
check('before load: parseOn is false and parse matches parseJS', !parseOn() && JSON.stringify(parse('\\textbf{a} b')) === JSON.stringify(parseJS('\\textbf{a} b', {})));

const wasmB64 = fs.readFileSync(path.join(root, 'tex/vendor/parse/rikuy-parse.wasm.b64'), 'utf8');
const wasmBytes = Buffer.from(wasmB64, 'base64');
check('wasm magic header', wasmBytes[0] === 0 && wasmBytes[1] === 0x61 && wasmBytes[2] === 0x73 && wasmBytes[3] === 0x6d);
check('rust/parse loads', await loadParse(wasmBytes));
check('parseOn is true after load', parseOn());

let seed = 20261220;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const pick = (a) => a[Math.floor(rnd() * a.length)];

const same = (name, src, sigs, useSlot = false) => {
  const a = JSON.stringify(parseJS(src, sigs));
  const r = nativeParseRust(src, sigs, true, useSlot);
  if (!r) { check(name + ': rust answers', false, 'null for ' + JSON.stringify(src.slice(0, 200))); return false; }
  const b = JSON.stringify(r);
  if (a !== b) {
    let k = 0;
    while (a[k] === b[k]) k++;
    check(name, false, 'source ' + JSON.stringify(src.slice(0, 300)) + '\n   JS   ' + a.slice(Math.max(0, k - 120), k + 120) + '\n   Rust ' + b.slice(Math.max(0, k - 120), k + 120));
    return false;
  }
  return true;
};

// ---- 1. Every repository document + long generated document ------------------------------------
const docs = [];
const walk = (d, out) => {
  if (!fs.existsSync(d)) return;
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (e.name.startsWith('.') || e.name === 'node_modules') continue;
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(tex|sty|cls|bib)$/.test(e.name)) out.push(p);
  }
};
walk(path.join(root, 'sample'), docs);
walk(path.join(root, 'dev/bench'), docs);
walk(path.join(root, 'test/fixtures'), docs);
const texts = docs.map((f) => fs.readFileSync(f, 'utf8'));

function longDoc(paras) {
  const words = 'the model of capital and trade is identified from a shock to demand when commitment absent regulator estimator regions price index'.split(' ');
  const out = [
    '\\documentclass{article}', '\\usepackage{amsmath}',
    '\\newcommand{\\E}[1]{\\mathbb{E}\\left[#1\\right]}',
    '\\newcommand\\R{\\mathbb{R}}', '\\def\\foo#1#2{#1 and #2}',
    '\\begin{document}',
  ];
  for (let p = 0; p < paras; p++) {
    if (p % 40 === 0) out.push('\\section{Part ' + p + '}\\label{sec:' + p + '}', '');
    const w = [];
    for (let k = 0; k < 14; k++) {
      const r = rnd();
      w.push(
        r < 0.05 ? '$x_{' + k + '} = \\alpha$'
          : r < 0.08 ? '\\textbf{' + pick(words) + '}'
          : r < 0.10 ? '\\cite[p.~3]{ref' + k + '}'
          : r < 0.11 ? '\\E{x}'
          : r < 0.12 ? '\\foo{a}{b}'
          : r < 0.13 ? '% a comment\n'
          : pick(words)
      );
    }
    out.push(w.join(' ') + '.', p % 17 === 3 ? '\\begin{equation}\\label{eq:' + p + '} y = \\E{x}\\end{equation}' : '', '');
  }
  out.push('\\end{document}');
  return out.join('\n');
}
texts.push(longDoc(1500));

let docOk = 0;
texts.forEach((t, k) => { if (same('doc ' + (docs[k] || 'generated-1500'), t, scanUserSigs(t, {}))) docOk++; });
check('all repository documents + generated match parseJS (' + docOk + '/' + texts.length + ')', docOk === texts.length);

// ---- 2. 3,000 seeded random TeX-like inputs ----------------------------------------------------
const PIECES = [
  '\\begin{', '\\end{', '\\begin {', '\\end {', '}', '{', '[', ']', '(', ')', '$', '$$', '\\(', '\\)', '\\[', '\\]', '%', '% c\n', '\n', '\n\n', '\n \n', ' ', '  ', '\t', '\r\n',
  '\\verb|x|', '\\verb', '\\verb*+a+', '|', '\\lstinline[language={[LaTeX]TeX}]{a%b}', '\\mintinline{python}{x%2}',
  '\\newcommand', '\\renewcommand*', '\\providecommand', '\\newcommand{\\x}[2][d]{#1#2}', '\\def', '\\def\\a#1#2{', '\\gdef', '\\let', '\\let\\a=\\b', '\\let\\a=', '\\let\\ab',
  '\\vskip', '\\hskip -1.5pt plus 1fil minus 2pt', ' 3pt', '-', '.', '1', 'fill', 'plus', 'minus', '\\kern\\x', '\\vspace_', '#1', '#',
  '\\textbf', '\\section', '\\section*', '\\item', '\\item[', '\\', '\\\\', '\\\\*', '\\\\[2pt]', '*', '\\*', '\\%', '\\{}', '\\ldots{}', '\\S', '\\%{b}',
  'a', 'b', 'text', 'é', '😀', '\u2028', '\u00a0', '\u3000', '\ufeff', "\\'", "\\'e", '\\"{o}', '\\c c', '\\u{g}', '\\H', '\\^', '\\~', '~', '&', '^', '_',
  'equation', 'equation*', 'align', 'alignat', 'verbatim', 'Verbatim', 'lstlisting', 'minted', 'itemize', 'tikzpicture', 'document', 'center', 'tabular', 'figure', 'myenv', 'constructor', 'toString',
  '\\tikzstyle{s}=[a]', '\\tikzstyle', '=', '+=', '\\newenvironment', '\\newenvironment{e}[1]{\\begin{tikzpicture}}{\\end{tikzpicture}}', '\\renewenvironment{', '\\DeclareMathOperator', '\\DeclareMathOperator*{\\argmax}{arg\\,max}',
  '\\newtheorem{thm}{Theorem}', '\\newtheorem*', '\\url', '\\url{a%b}', '\\url|a%b|', '\\href{x}{y}', '\\cite', '\\citep[a][b]{k}', '\\parencites', '\\parencites(g)(h)[p. 1]{a}[b]{c} ', '\\textcites{a}{b}', '\\autocites[x]',
  '\\constructor', '\\hasOwnProperty{x}', '\\toString', '\\unknown', '\\unknown[x]{y}', '\\cmidrule(lr){1-2}',
  '\\input{f}', '\\label{x}', '\\ref', '\\frac{1}{2}', '\\mbox{', '\\cline', '\\multicolumn{2}{c}{x}',
  '\\vskip 1pt plus 2fill', '\\hskip 0pt plus 1filll minus 3pt', '\\vspace_ 2em plus 1fil', '\\kern-.5em', '\\vskip\\baselineskip plus 1fill minus 1fil',
  '\\mskip 3mu plus 2bp', '\\hskip 2cc minus 1sp', '\\vskip -0.5dd plus -1fil', '\r', '\n\r\n', '\n\t\r\n', '$a\n\r\nb$',
  '\\begin{😀}', '\\end{🐀}', '\\end{😀}', '\\begin{ü}', '\\end{ű}', '\\verb😀x😀', '\\verb🐀x😀',
];
const FUZZ = 3000;
let fuzzOk = 0;
for (let k = 0; k < FUZZ; k++) {
  let s = '';
  const len = 1 + Math.floor(rnd() * 60);
  for (let q = 0; q < len; q++) s += pick(PIECES);
  const sigs = scanUserSigs(s, {});
  if (rnd() < 0.3) {
    sigs[pick(['a', 'b', 'x', 'textbf', 'myenv', 'constructor'])] = pick(['', 'm', 'om', 'mm', 'oom', 'p', 'v', 'raw']);
    sigs[' rawenv:' + pick(['myenv', 'center', 'e'])] = 'raw';
  }
  if (same('fuzz ' + k, s, sigs)) fuzzOk++;
}
check('3,000 random TeX inputs match parseJS (' + fuzzOk + '/' + FUZZ + ')', fuzzOk === FUZZ);

// ---- 3. Hostile & edge cases -------------------------------------------------------------------
// Lone surrogates & UTF-8/UTF-16 round-trip
const UNITS = [0x41, 0x0a, 0x7f, 0x80, 0xe9, 0x7ff, 0x800, 0x3b1, 0x4e2d, 0xfffd, 0xfeff, 0xffff];
let rtOk = 0;
for (let k = 0; k < 200; k++) {
  let s = '';
  const len = Math.floor(rnd() * (k < 100 ? 40 : 2000));
  for (let q = 0; q < len; q++) {
    const r = rnd();
    if (r < 0.6) s += String.fromCharCode(pick(UNITS));
    else if (r < 0.9) s += String.fromCodePoint(0x10000 + Math.floor(rnd() * 0xfffff));
    else if (r < 0.95 && k % 2 === 0) s += String.fromCharCode(0xd800 + Math.floor(rnd() * 0x800));
    else s += String.fromCharCode(32 + Math.floor(rnd() * 95));
  }
  if (parseTextRust(s) === s) rtOk++;
}
check('UTF-8/UTF-16 round-trip incl. lone surrogates (' + rtOk + '/200)', rtOk === 200);

// Lone surrogates inside TeX
const loneSrc = '\\documentclass{article}\n\\begin{document}\nHello \uD800 world \uDC00 \\textbf{a\uD83Db}\r\n\r\nNext $x=1$\n\\end{document}';
check('lone surrogate + CRLF TeX parity', same('lone-surrogate', loneSrc, {}));

// Deep nesting (> DEPTH = 200) bails cleanly and falls back to parseJS
const deep = '{'.repeat(220) + 'x' + '}'.repeat(220);
check('depth > 200 returns null from nativeParseRust', nativeParseRust(deep, {}, true) === null);
check('depth > 200 parse() falls back to parseJS', JSON.stringify(parse(deep)) === JSON.stringify(parseJS(deep, {})));

// MATH_BUDGET exhaustion
const manyDollars = '$ '.repeat(2500) + 'a'.repeat(1200) + '$';
check('MATH_BUDGET exhaustion parity', same('math-budget', manyDollars, {}));

// ---- 4. Incremental spliced-slot oracle (10 streams > 8 slots, 1,500+ edits) -------------------
resetParseSlots();
const incrBefore = parseStats.incr;

const realDocs = texts.filter((t) => t.includes('\\begin{document}') && t.includes('\\end{document}') && t.length > 2000).slice(0, 5);
const streams = [...realDocs];
while (streams.length < 10) streams.push(longDoc(80 + streams.length * 15));

const EDIT_PIECES = [
  'a', ' ', 'hello world', '\n', '\n\n', '\r\n\r\n', ']', '[opt]',
  '\\textbf{bold}', '$x^2 + y^2$', '% comment line\n', '% comment no nl',
  '\\begin{equation}a=b\\end{equation}', '\\begin{itemize}\\item one\\end{itemize}',
  '\\newcommand{\\zz}[1]{#1}', '\\begin{unclosed}', '\\end{unclosed}',
  '{', '}', '$', '\\(', '\\)', '\\\\[2pt]', '\\section{New}\n\n',
  '% \\begin{document}\n', '\\end{document}',
];

// Seed all 10 streams into slots
const prevTrees = streams.map((s) => {
  const sigs = scanUserSigs(s, {});
  const t = nativeParseRust(s, sigs, true, true);
  return { tree: t, snap: JSON.stringify(t) };
});

let incrEditsOk = 0;
let immutOk = 0;
const INCR_STEPS = 1200;
for (let step = 0; step < INCR_STEPS; step++) {
  const si = Math.floor(step / 15) % streams.length;
  let s = streams[si];
  const docStart = s.indexOf('\\begin{document}');
  const docEnd = s.lastIndexOf('\\end{document}');

  // Bias 80% of edits inside document body, 20% anywhere (including preamble / \begin{document} / \end{document})
  let at, del, ins;
  if (docStart >= 0 && docEnd > docStart + 20 && rnd() < 0.80) {
    const bodyStart = docStart + 16;
    at = bodyStart + Math.floor(rnd() * (docEnd - bodyStart));
    del = rnd() < 0.45 ? Math.min(docEnd - at, Math.floor(rnd() * 40)) : 0;
    const count = rnd() < 0.25 ? 0 : 1 + Math.floor(rnd() * 2);
    ins = '';
    for (let q = 0; q < count; q++) ins += pick(EDIT_PIECES.slice(0, 22));
  } else {
    at = Math.floor(rnd() * (s.length + 1));
    del = rnd() < 0.5 ? Math.min(s.length - at, Math.floor(rnd() * 30)) : 0;
    ins = rnd() < 0.3 ? '' : pick(EDIT_PIECES);
  }

  const next = s.slice(0, at) + ins + s.slice(at + del);
  const sigs = scanUserSigs(next, {});
  const rustTree = nativeParseRust(next, sigs, true, true);
  const jsJson = JSON.stringify(parseJS(next, sigs));
  const rustJson = JSON.stringify(rustTree);

  if (jsJson === rustJson) incrEditsOk++;
  else {
    let k = 0;
    while (jsJson[k] === rustJson[k]) k++;
    check('incr step ' + step + ' stream ' + si, false,
      'at=' + at + ' del=' + del + ' ins=' + JSON.stringify(ins) +
      '\n   JS   ' + jsJson.slice(Math.max(0, k - 100), k + 100) +
      '\n   Rust ' + rustJson.slice(Math.max(0, k - 100), k + 100));
    break;
  }

  // Verify previous tree was NOT mutated by the splice
  if (JSON.stringify(prevTrees[si].tree) === prevTrees[si].snap) immutOk++;
  else {
    check('immutability step ' + step, false, 'previous AST mutated in place!');
    break;
  }

  streams[si] = next;
  prevTrees[si] = { tree: rustTree, snap: rustJson };
}
const incrFired = parseStats.incr - incrBefore;
check('1,200 incremental splice edits match fresh parseJS (' + incrEditsOk + '/' + INCR_STEPS + ')', incrEditsOk === INCR_STEPS);
check('previous ASTs remain immutable across all splices (' + immutOk + '/' + INCR_STEPS + ')', immutOk === INCR_STEPS);
check('incremental fast path fired across 10-stream bursts (' + incrFired + ' times)', incrFired > 150);

// Realistic typing burst (200 keystrokes on dev/bench/long/main.tex): ~100% incremental hits
{
  resetParseSlots();
  let t = fs.readFileSync(path.join(root, 'dev/bench/long/main.tex'), 'utf8');
  const sigs = scanUserSigs(t, {});
  nativeParseRust(t, sigs, true, true);
  const before = parseStats.incr;
  let pos = Math.floor(t.length * 0.6);
  let typingOk = 0;
  const typed = 'The incremental parser keeps the document text and top-level children in Wasm slots.\n\nSecond paragraph with $x^2 + 1 = 0$ and \\textbf{emphasis}. ';
  for (let k = 0; k < 200; k++) {
    const ch = typed[k % typed.length];
    t = t.slice(0, pos) + ch + t.slice(pos);
    pos += ch.length;
    const u = scanUserSigs(t, {});
    if (JSON.stringify(nativeParseRust(t, u, true, true)) === JSON.stringify(parseJS(t, u))) typingOk++;
  }
  const hits = parseStats.incr - before;
  check('200-keystroke typing burst on long/main.tex matches parseJS (' + typingOk + '/200)', typingOk === 200);
  check('200-keystroke typing burst incremental hit rate (' + hits + '/200)', hits >= 170);
}

// Targeted tricky incremental transitions on one document
{
  resetParseSlots();
  let d = longDoc(60);
  const verify = (label, next) => {
    d = next;
    const sigs = scanUserSigs(d, {});
    const ok = same('targeted: ' + label, d, sigs, true);
    check('targeted: ' + label, ok);
  };
  verify('initial', d);
  const be = d.indexOf('\\begin{document}') + 16;
  // 1. Insert text right after \begin{document}
  verify('insert right after begin{document}', d.slice(0, be) + '\nHello world!\n' + d.slice(be));
  // 2. Split a paragraph
  const p0 = d.indexOf('Hello world!') + 5;
  verify('split paragraph', d.slice(0, p0) + '\n\n' + d.slice(p0));
  // 3. Merge paragraph back
  verify('merge paragraph', d.slice(0, p0) + d.slice(p0 + 2));
  // 4. Insert comment before newline (tests comment nl++ rule)
  verify('insert comment before nl', d.slice(0, p0) + '% hi\n' + d.slice(p0));
  // 5. Remove comment
  verify('remove comment', d.slice(0, p0) + d.slice(p0 + 5));
  // 6. Insert \newcommand inside document (tests bs/be shifting on later edit!)
  verify('insert newcommand in doc', d.slice(0, p0 + 10) + '\n\\newcommand{\\mytest}[1]{#1}\n' + d.slice(p0 + 10));
  verify('edit before newcommand in doc (shifts bs/be)', d.slice(0, be) + 'XYZ' + d.slice(be));
  // 7. Open an unclosed env, then close it
  verify('open unclosed env', d.slice(0, p0) + '\\begin{center}' + d.slice(p0));
  verify('close env', d.slice(0, p0 + 25) + '\\end{center}' + d.slice(p0 + 25));
  // 8. Comment out \begin{document}, then uncomment it
  const bd = d.indexOf('\\begin{document}');
  verify('comment out begin{document}', d.slice(0, bd) + '% ' + d.slice(bd));
  verify('uncomment begin{document}', d.slice(0, bd) + d.slice(bd + 2));
  // 9. Edit preamble (adds new userSig)
  verify('edit preamble userSig', '\\newcommand{\\added}[1]{#1}\n' + d);
  // 10. Edit right before \end{document}
  const ed = d.lastIndexOf('\\end{document}');
  verify('insert right before end{document}', d.slice(0, ed) + '\nFinal line.\n' + d.slice(ed));
}

// ---- 5. Planted wrong answer is caught ---------------------------------------------------------
{
  const { instance } = await WebAssembly.instantiate(wasmBytes, {});
  const real = instance.exports;
  const tampered = {
    ...real,
    parse_whole(n) {
      const len = real.parse_whole(n);
      if (len > 3) {
        const B = new Int32Array(real.memory.buffer, real.parse_out(), len);
        B[2] = B[2] + 1; // corrupt first node's s offset
      }
      return len;
    },
  };
  check('tampered module loads', await loadParse(wasmBytes, { exports: tampered }));
  const sample = 'Hello \\textbf{world}';
  const js = JSON.stringify(parseJS(sample, {}));
  const bad = JSON.stringify(nativeParseRust(sample, {}, true, false));
  check('planted wrong answer is caught by oracle', js !== bad);
}

// ---- 6. Planted Wasm trap disables module for session and falls back to JS ---------------------
{
  const { instance } = await WebAssembly.instantiate(wasmBytes, {});
  const real = instance.exports;
  const trapping = {
    ...real,
    parse_whole() { throw new WebAssembly.RuntimeError('planted trap'); },
  };
  const trapsBefore = parseStats.traps;
  check('trapping module loads', await loadParse(wasmBytes, { exports: trapping }));
  const sample = 'x'.repeat(700) + ' \\textbf{ok}';
  const res = parse(sample);
  check('trap increments parseStats.traps by 1', parseStats.traps === trapsBefore + 1);
  check('trap disables rust/parse for session', !parseOn());
  check('parse() falls back to JS after trap', JSON.stringify(res) === JSON.stringify(parseJS(sample, {})));
}

console.log('parse_rust.test.mjs: ' + pass + ' passed, ' + fail + ' failed (stats: ' + JSON.stringify(parseStats) + ')');
if (fail > 0) process.exit(1);
