// The model's text runs in Rust (rust/runs, tex/vendor/runs/rikuy-runs.wasm.b64; RUST-PLAN B3) against the
// JavaScript they stand in for (src/model.js textRun and countWords's pattern): every model of the
// repository's documents built both ways the same, value for value and key for key; random edits
// of them, by the full build and by the incremental one; seeded random text nodes cut anywhere;
// the word classes against node's at every code point; the hostile cases (lone surrogates, CRLF,
// unclosed braces, math and commands, nested formatting, comments, escapes, German shorthands at
// a node's end). A planted wrong answer must fail, and a trap turns the module off for the session.
// The Unicode table (rust/runs/src/unitables.rs) is made again from this node and compared.
//   node test/runs.test.mjs [CORPUS_DIR]   (with a LaTeX-examples clone: every document of it too)
import fs from 'fs';
import path from 'path';
import { buildModel, INCR, modelText, setNativeRuns, textRun, Acc } from '../src/model.js';
import { loadRuns, nativeRuns, nativeText, nativeWords, runsOn, runsStats } from '../src/runsnative.js';
import { classRuns, tableText, TABLE } from '../dev/unitables.mjs';

const root = new URL('..', import.meta.url).pathname;
let pass = 0, fail = 0;
const check = (name, ok, detail) => { if (ok) { pass++; console.log('ok', name); } else { fail++; console.log('FAIL', name, detail === undefined ? '' : String(detail).slice(0, 800)); } };
const first = (a, b) => { let k = 0; while (a[k] === b[k]) k++; return 'at ' + k + '\n   JS ' + a.slice(Math.max(0, k - 150), k + 150) + '\n   Rust ' + b.slice(Math.max(0, k - 150), k + 150); };
let seed = 20261217;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const WORD_RE = /[\p{L}\p{N}][\p{L}\p{N}\p{M}\u200C\u200D'’-]*/gu;
const BQ = '\x60';

// ---- the Unicode table: the committed one is what dev/unitables.mjs makes ----
const committed = fs.readFileSync(TABLE, 'utf8');
const tableUnicode = /Unicode ([0-9.]+)\./.exec(committed)[1];
const runsHere = classRuns();
const tableRuns = [...committed.slice(committed.indexOf('= [')).matchAll(/0x([0-9A-F]+)/g)].map((m) => parseInt(m[1], 16));
// the class of every code point, from runs
const classes = (runs) => { const c = new Uint8Array(0x110000); for (let k = 0; k < runs.length; k++) { const s = runs[k] >> 2, e = k + 1 < runs.length ? runs[k + 1] >> 2 : 0x110000; c.fill(runs[k] & 3, s, e); } return c; };
const cHere = classes(runsHere), cTable = classes(tableRuns);
const moved = [];
for (let cp = 0; cp < 0x110000; cp++) if (cHere[cp] !== cTable[cp]) moved.push(cp);
if (process.versions.unicode === tableUnicode) {
  check('the Unicode table is what dev/unitables.mjs makes with this node (Unicode ' + tableUnicode + ')', committed === tableText(), moved.length + ' code points differ');
} else {
  // another node's Unicode: the table stays pinned. What differs must be code points one of the two
  // versions has not assigned: unassigned here (\p{Cn}), or of no class in the table (assigned since)
  const cn = /\p{Cn}/u;
  const odd = moved.filter((cp) => !(cn.test(String.fromCodePoint(cp)) || cTable[cp] === 0));
  console.log('  (node\'s Unicode is ' + process.versions.unicode + ', the table\'s ' + tableUnicode + ': ' + moved.length + ' code points differ, each unassigned in one of the two)');
  check('the Unicode table differs from this node\'s only where one version has not assigned the code point', odd.length === 0, odd.slice(0, 20).map((c) => c.toString(16)).join(' '));
  check('the table is well formed', tableText(tableUnicode, tableRuns) === committed);
}
const differs = new Set(moved);

// ---- before the module: JavaScript ----
check('no module: the JavaScript answers', !runsOn() && nativeText('ab', 0, 2, false, new Acc([], { f: 'x' })) === false && nativeWords('ab') === -1);
check('bytes that are no module are refused', (await loadRuns(new Uint8Array([0, 1, 2, 3]))) === false && !runsOn());

const wasm = Buffer.from(fs.readFileSync(path.join(root, 'tex/vendor/runs/rikuy-runs.wasm.b64'), 'utf8'), 'base64');
check('the module loads', await loadRuns(wasm));

// ---- text nodes alone: the same segments, cut anywhere, appended to a segment begun or not ----
const seg = (native, src, s, e, de, pre) => {
  const out = [], acc = new Acc(out, { f: 'x.tex' });
  if (pre) acc.ch(pre, 0, 1);
  if (!native || !nativeText(src, s, e, de, acc)) { if (native) return null; textRun(src, s, e, de, acc); }
  acc.flush();
  return JSON.stringify(out);
};
const BITS = [' ', '  ', '\t', '\n', '\r\n', '\r', '-', '--', '---', '----', BQ, BQ + BQ, "'", "''", '?', '!', '?' + BQ, '!' + BQ, '"', '""', '"a', '"o', '"u', '"A', '"O', '"U', '"s',
  '"' + BQ, "\"'", '"-', '"=', '"|', '"x', 'word', 'é', 'e\u0301', '\uD83D\uDE00', '\uD800', '\uDC00', '\uD800\uD800', '\u200D', '\u2019', '\\', '{', '}', '%', '$', '~', 'ß', 'नमस्ते', '١٢٣', '\uFEFF', '\u2028'];
let nodes = 0, nodesSame = 0, shown = false;
for (let k = 0; k < 6000; k++) {
  let t = '';
  const len = rnd() < 0.05 ? 600 + Math.floor(rnd() * 3000) : Math.floor(rnd() * 40);
  while (t.length < len) t += pick(BITS);
  const s = Math.floor(rnd() * (t.length + 1)), e = rnd() < 0.3 ? t.length : s + Math.floor(rnd() * (t.length - s + 1));
  const de = rnd() < 0.5, pre = rnd() < 0.3 ? 'p' : '';
  nodes++;
  const a = seg(false, t, s, e, de, pre), b = seg(true, t, s, e, de, pre);
  if (a === b) nodesSame++; else if (!shown) { shown = true; console.log('  first difference', JSON.stringify(t), s, e, de, '\n  ' + first(a, String(b))); }
}
check('random text nodes cut anywhere: the same segments (' + nodesSame + ' of ' + nodes + ')', nodesSame === nodes);
// past the end of the source, a start after the end, and a 2 MB node
check('a node past its source: no answer, nothing appended', (() => { const out = [], acc = new Acc(out, { f: 'x' }); const r = nativeText('abc', 0, 4, false, acc); acc.flush(); return r === false && out.length === 0; })());
check('a start after the end: nothing, as the JavaScript', seg(true, 'abcdef', 4, 2, false, '') === seg(false, 'abcdef', 4, 2, false, ''));
{ const big = ('Words -- and ' + BQ + BQ + 'quotes\'\' "a \uD83D\uDE00 ').repeat(70000); check('a 2 MB node the same', seg(true, big, 3, big.length, true, '') === seg(false, big, 3, big.length, true, '')); }

// ---- the word counts: every code point at the start of a word and inside one ----
const countJS = (t) => (t.match(WORD_RE) || []).length;
const cpBad = [];
let cps = 0;
for (let c0 = 0; c0 < 0x110000; c0 += 4096) {
  let t = '';
  for (let cp = c0; cp < c0 + 4096; cp++) { if (differs.has(cp)) continue; cps++; const ch = String.fromCodePoint(cp); t += 'a' + ch + ' ' + ch + ' '; }
  if (nativeWords(t) !== countJS(t)) cpBad.push(c0.toString(16));
}
check('every code point (' + cps + '), starting a word and inside one: the same counts', cpBad.length === 0, 'blocks ' + cpBad.join(' '));
const WBITS = ['a', 'Z', '7', ' ', '-', "'", '\u2019', '\u200C', '\u200D', '\u0301', '\u093F', 'é', 'ñ', 'ж', 'ب', '中', '\uD835\uDC00', '\uD83D\uDE00', '\uD800', '\uDC00', '.', ',', '\u00B2', '\u2160', '\u0660', '_', '\t'];
let wsame = 0;
for (let k = 0; k < 20000; k++) { let t = ''; const n = Math.floor(rnd() * 30); for (let j = 0; j < n; j++) t += pick(WBITS); if (nativeWords(t) === countJS(t)) wsame++; }
check('random runs: the same word counts (' + wsame + ' of 20000)', wsame === 20000);
check('an empty run has no words', nativeWords('') === 0);

// ---- whole models: the repository's documents, then hostile ones, then random edits ----
const docs = [];
const add = (name, files, main) => docs.push([name, files, main]);
const addDir = (dir, main) => { const files = new Map(); for (const n of fs.readdirSync(dir)) if (/\.(tex|bib|sty|cls)$/.test(n)) files.set(n, fs.readFileSync(path.join(dir, n), 'utf8')); add(dir.replace(root, ''), files, main); };
for (const d of ['dev/bench/long', 'dev/bench/sample', 'dev/bench/lua', 'dev/bench/heavy', 'sample']) addDir(path.join(root, d), 'main.tex');
{ const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.tex') && /\\begin\s*\{document\}/.test(fs.readFileSync(p, 'utf8'))) add(p.replace(root, ''), new Map([[e.name, fs.readFileSync(p, 'utf8')]]), e.name); } }; walk(path.join(root, 'test/fixtures')); }
const repoDocs = docs.length;
const corpus = process.argv[2];
if (corpus) { const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (e.name.startsWith('.')) continue; const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.tex') && /\\documentclass/.test(fs.readFileSync(p, 'utf8'))) addDir(path.dirname(p), e.name); } }; walk(corpus); }

const doc = (body, pre = '') => '\\documentclass{article}\n' + pre + '\\begin{document}\n' + body + '\n\\end{document}\n';
const Q = BQ + BQ;
const HOSTILE = [
  ['lone surrogates', doc('A \uD800 lone high, a \uDC00 lone low, \uD800\uD800 two highs, and at the end \uD800')],
  ['a high surrogate at a node\'s end', doc('word\uD800\\textbf{b}\uDC00 and \\emph{\uD83D}\uDE00')],
  ['CRLF and CR', doc('One line\r\nthe next\r\n\r\nA paragraph\rwith a CR\r\n')],
  ['unclosed brace', doc('Text \\textbf{bold and never closed\n\nNext paragraph.')],
  ['unclosed math', doc('Text $x + y and on and on\n\nNext \\( a paragraph.')],
  ['unclosed command and argument', doc('Text \\emph{a \\textit{b \\cite{x\n\nEnd \\')],
  ['nested formatting', doc('\\textbf{a \\emph{b \\textit{c \\underline{d -- e --- f} ' + Q + 'g\'\'} h} i} j' + ' \\textbf{x}'.repeat(50))],
  ['comments', doc('Text % a comment -- with ' + Q + 'quotes\'\'\nafter it\\% not a comment -- and\n% whole line\nend%\nglued')],
  ['escaped characters', doc('\\$ \\& \\% \\# \\_ \\{ \\} \\textbackslash{} \\~{} \\^{} -- \\-- ---\\---')],
  ['quotes and dashes at a node\'s end', doc('a-\\textbf{-}b ' + BQ + '\\emph{' + BQ + '}c \'\\textbf{\'}d ?\\emph{' + BQ + '} !' + BQ + '. --- ---- -----')],
  ['German shorthands', doc('"a"o"u"A"O"U"s "' + BQ + 'Zitat"\' Bindestrich"=Wort Trenn"-ung Auf"|lage "x und am Ende"', '\\usepackage[ngerman]{babel}\n')],
  ['German shorthand cut by a command', doc('Wort"\\textbf{a} "\\emph{' + BQ + '} und "', '\\usepackage[ngerman]{babel}\n')],
  ['whitespace runs', doc('a \t \t b\n \n c   \n\n\n\n   d')],
  ['scripts and marks', doc('नमस्ते दुनिया, مرحبا ١٢٣, 中文 字, e\u0301te\u0301, don\u2019t co-operate \u200D\u200C')],
  ['astral and emoji', doc('\uD835\uDC00\uD835\uDC01 \uD83D\uDE00\uD83D\uDE01 \uD840\uDC00')],
  ['macros of the document', doc('\\newcommand{\\q}[1]{' + Q + '#1\'\' -- \\textbf{#1}}\\q{a b} and \\q{c}', '')],
  ['empty', doc('')],
  ['a long paragraph', doc(('Plain words -- with ' + Q + 'quotes\'\' and don\'t stop. ').repeat(3000))],
];
for (const [n, t] of HOSTILE) add('hostile: ' + n, new Map([['main.tex', t]]), 'main.tex');
check('the German shorthands are read (the case is exercised)', modelText(buildModel({ files: new Map([['main.tex', HOSTILE[10][1]]]), main: 'main.tex' })).includes('ä'));

const both = (files, main, hint) => {
  const out = [];
  for (const way of ['js', 'runs', 'words']) {
    setNativeRuns(way === 'js' ? null : nativeRuns, way === 'words' ? 0 : Infinity);
    try { out.push(modelText(buildModel({ files, main }, hint))); } catch (e) { out.push('throws ' + e.message); }
  }
  setNativeRuns(null, Infinity);
  return out;
};
let docsSame = 0;
const r0 = runsStats.runs;
for (const [name, files, main] of docs) {
  const [a, b, c] = both(files, main);
  if (a === b && a === c) docsSame++; else check(name, false, first(a, a === b ? c : b));
}
check('every model the same three ways: JavaScript, Rust runs, Rust runs and words (' + docsSame + ' of ' + docs.length + ', ' + repoDocs + ' of the repository, ' + HOSTILE.length + ' hostile)', docsSame === docs.length);
check('the Rust answered (' + (runsStats.runs - r0) + ' text nodes)', runsStats.runs - r0 > 1000);

// random edits: each document's main file typed into, the full build and the incremental one,
// both ways; the model before each edit the JavaScript's
const TYPED = ['a', 'é', ' ', '\n', '\n\n', '--', '---', "''", Q, '"a', '\\textbf{b}', '\\emph{', '}', '{', '$x$', '$', '% c\n', '\\', '\uD83D\uDE00', '\uD800', '\r\n', 'नम', '?' + BQ, '\\section{S}', '\\cite{k}'];
let edits = 0, editsSame = 0;
for (const [name, files, main] of docs.slice(0, repoDocs + 6)) {
  let cur = new Map(files);
  setNativeRuns(null, Infinity);
  let prev;
  try { prev = buildModel({ files: cur, main }); } catch (e) { continue; }
  const n = name === 'dev/bench/long' ? 25 : 40;
  for (let k = 0; k < n; k++) {
    const t = cur.get(main);
    const at = Math.floor(rnd() * (t.length + 1)), del = rnd() < 0.3 ? Math.floor(rnd() * 5) : 0;
    const next = new Map(cur);
    next.set(main, t.slice(0, at) + pick(TYPED) + t.slice(Math.min(t.length, at + del)));
    edits++;
    INCR.on = rnd() < 0.5;
    const [a, b, c] = both(next, main, prev);
    INCR.on = true;
    if (a === b && a === c) editsSame++; else { check(name + ' edit ' + k, false, first(a, a === b ? c : b)); break; }
    setNativeRuns(null, Infinity);
    try { prev = buildModel({ files: next, main }, prev); } catch (e) { break; }
    cur = next;
  }
}
check('random edits: the same models (' + editsSame + ' of ' + edits + ')', editsSame === edits && edits > 200);

// ---- a planted wrong answer must fail ----
{
  const [name, files, main] = docs[0];
  const wrongMap = { text(src, s, e, de, acc) { const r = nativeText(src, s, e, de, acc); if (r && acc.seg && acc.seg.map.length) acc.seg.map[acc.seg.map.length - 1]++; return r; }, words: nativeWords };
  const wrongWords = { text: nativeText, words: (t) => { const w = nativeWords(t); return w > 1 ? w - 1 : w; } };
  const js = (setNativeRuns(null, Infinity), modelText(buildModel({ files, main })));
  setNativeRuns(wrongMap, Infinity);
  const m1 = modelText(buildModel({ files, main }));
  setNativeRuns(wrongWords, 0);
  const m2 = modelText(buildModel({ files, main }));
  setNativeRuns(null, Infinity);
  check('a planted wrong source range is caught (' + name + ')', m1 !== js);
  check('a planted wrong word count is caught', m2 !== js);
}

// ---- a trap turns the module off for the session, and the JavaScript answers ----
{
  const { instance } = await WebAssembly.instantiate(wasm, {});
  const ex = { ...instance.exports, text_run: () => { throw new WebAssembly.RuntimeError('unreachable'); } };
  check('a module set to trap loads', await loadRuns(wasm, { exports: ex }));
  const [, files, main] = docs[docs.length - 1];
  const t0 = runsStats.traps;
  setNativeRuns(nativeRuns, 0);
  const a = modelText(buildModel({ files, main }));
  const on = runsOn();
  setNativeRuns(null, Infinity);
  const b = modelText(buildModel({ files, main }));
  check('a trap: the model is the JavaScript\'s, the module is off, once', a === b && !on && runsStats.traps === t0 + 1, [a === b, on, runsStats.traps - t0]);
  check('after a trap nothing goes to the module', nativeText('abc', 0, 3, false, new Acc([], { f: 'x' })) === false && nativeWords('abc') === -1);
  check('loaded again, it answers', (await loadRuns(wasm)) && nativeWords('two words') === 2);
}

console.log(pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
