// src/scan.js against the three loops it replaced (src/preamble.js's stripComments and
// preambleEnd, src/looks.js's, src/styles.js's stripCommentsOf and preambleEndOf, kept here as
// they were): the same text for every document of the repository and for random TeX-like texts
// cut at random places, and the kept answers never confused between texts.
import fs from 'fs';
import path from 'path';
import { commentsBlanked, preambleEnd, resolveIn, commandFile } from '../src/scan.js';
import { stripComments as preambleStrip, preambleEnd as preambleEndP } from '../src/preamble.js';
import { stripComments as looksStrip, preambleEnd as preambleEndL } from '../src/looks.js';

const root = new URL('..', import.meta.url).pathname;
let pass = 0, fail = 0;
const check = (name, ok, detail) => { if (ok) pass++; else { fail++; console.log('FAIL', name, detail === undefined ? '' : String(detail).slice(0, 400)); } };

// the loops as they were (preamble.js used n = min(length, 400000) and added t.slice(n); looks.js
// n = min(length, 200000); styles.js all of t)
function oldBlank(t, n) {
  let out = '', i = 0;
  while (i < n) {
    const c = t[i];
    if (c === '\\') { out += t.slice(i, i + 2); i += 2; continue; }
    if (c === '%') { const j = t.indexOf('\n', i); const e = j < 0 ? n : j; out += ' '.repeat(e - i); i = e; continue; }
    out += c; i++;
  }
  return out;
}
const oldPreambleStrip = (t) => { const n = Math.min(t.length, 400000); return oldBlank(t, n) + t.slice(n); };
const oldLooksStrip = (t) => oldBlank(t, Math.min(t.length, 200000));
const oldEnd = (src) => { const m = /\\begin\s*\{document\}/.exec(oldBlank(src.slice(0, 200000), Math.min(src.length, 200000))); return m ? m.index : -1; };

const docs = [];
const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.(tex|sty|cls|bib)$/.test(e.name)) docs.push(fs.readFileSync(p, 'utf8')); } };
for (const d of ['sample', 'dev/bench', 'test/fixtures']) walk(path.join(root, d));
let ok = 0;
for (const t of docs) {
  if (preambleStrip(t) === oldPreambleStrip(t) && looksStrip(t) === oldLooksStrip(t) && commentsBlanked(t, t.length) === oldBlank(t, t.length) &&
    preambleEnd(t) === oldEnd(t) && preambleEndP(t) === oldEnd(t) && preambleEndL(t) === oldEnd(t)) ok++;
}
check('every document of the repository the same (' + ok + ' of ' + docs.length + ')', ok === docs.length && docs.length > 5);

// random texts heavy in what the loop treats specially, cut anywhere (a backslash just before
// the cut, a comment across it, at the very end), short and past the kept size
let seed = 20261120;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const bits = ['\\', '%', '\n', '\r\n', '\\%', '%%', '\\\\', ' ', 'a', 'word ', '\\begin{document}', '% \\begin{document}\n', '\\begin {document}', '{', '}', '\u2028', '\uD83D\uDE00', '\uD800'];
let fz = 0;
const N = 3000;
for (let k = 0; k < N; k++) {
  let t = '';
  const len = rnd() < 0.1 ? 1000 + Math.floor(rnd() * 3000) : Math.floor(rnd() * 120);
  while (t.length < len) t += bits[Math.floor(rnd() * bits.length)];
  const n = Math.floor(rnd() * (t.length + 1));
  const same = commentsBlanked(t, n) === oldBlank(t, n) && commentsBlanked(t, t.length) === oldBlank(t, t.length) &&
    preambleStrip(t) === oldPreambleStrip(t) && looksStrip(t) === oldLooksStrip(t) && preambleEnd(t) === oldEnd(t);
  if (same) fz++; else if (fz + 1 === k) console.log('  first difference', JSON.stringify(t), n);
}
check('random texts cut anywhere the same (' + fz + ' of ' + N + ')', fz === N);

// the kept answers: a text and one that differs in its last character, both long, asked in turns
const a = 'x'.repeat(5000) + '% c\n\\begin{document}', b = a.slice(0, -1) + ']';
let turns = true;
for (let k = 0; k < 20; k++) turns = turns && preambleEnd(a) === 5004 && preambleEnd(b) === -1 && commentsBlanked(a, a.length) === oldBlank(a, a.length) && commentsBlanked(b, 10) === oldBlank(b, 10);
check('kept answers are never another text\'s', turns);
// many long texts: the earliest are let go and made again the same
const many = Array.from({ length: 40 }, (_, k) => 'y'.repeat(2000 + k) + '%' + k + '\n\\begin{document}');
check('past the kept count, the same answers again', many.every((t) => preambleEnd(t) === oldEnd(t)) && many.every((t) => preambleEnd(t) === oldEnd(t)));
// a 3 MB text: past the size kept, still right
const big = ('\\section{A} text % note\n').repeat(130000) + '\\begin{document}';
check('a 3 MB text: the same', commentsBlanked(big, big.length) === oldBlank(big, big.length) && preambleEnd(big) === oldEnd(big));

// (B0's review) past preamble.js's cap of 400,000 the rest of the text follows on from where the
// blanking stopped: a backslash at 399,999 or a comment across the cap no longer says a stretch
// twice, every offset is kept, and below the cap nothing changed (the checks above)
{
  const t1 = 'a'.repeat(399999) + '\\%after % c\nend';
  check('a backslash at 399,999: the text as it is, said once', preambleStrip(t1) === t1, preambleStrip(t1).length - t1.length);
  const t2 = 'a'.repeat(399990) + '% a comment past the cap\nend', e = t2.indexOf('\n', 399990);
  check('a comment across the cap: made spaces to its line\'s end, then the rest once', preambleStrip(t2) === t2.slice(0, 399990) + ' '.repeat(e - 399990) + t2.slice(e), preambleStrip(t2).length - t2.length);
  const t3 = 'b'.repeat(400010);
  check('a plain text past the cap: as it is', preambleStrip(t3) === t3);
}
// The Rust scanner (rust/scan) against the JavaScript it replaces. Loaded after the checks above,
// which ran in JavaScript. A wrong answer here is a bug in the Rust; a planted one must fail.
{
  const { readFileSync } = fs;
  const { loadScan, nativeBlank, nativePreambleEnd } = await import('../src/scannative.js');
  const wasm = Buffer.from(readFileSync(path.join(root, 'tex/vendor/scan/rikuy-scan.wasm.b64'), 'utf8'), 'base64');
  const okLoad = await loadScan(wasm);
  check('the Rust scanner loads', okLoad);
  let same = 0, pend = 0;
  const samples = docs.concat([
    '', '%', '\\', '\\%', 'a%c\n', 'a'.repeat(399999) + '\\%after % c\nend',
    'a'.repeat(399990) + '% a comment past the cap\nend', '\\begin{document}',
    '\\begin {document}', '% \\begin{document}\n\\begin{document}', '\u2028%\n',
  ]);
  for (const t of samples) {
    const cuts = [0, t.length, Math.min(t.length, 10), Math.floor(t.length / 2)];
    let row = true;
    for (const n of new Set(cuts)) {
      if (nativeBlank(t, n) !== oldBlank(t, n)) row = false;
    }
    if (nativePreambleEnd(t) !== oldEnd(t)) row = false;
    if (row) same++; else pend++;
  }
  check('Rust blank and preamble end match the JavaScript (' + same + ' of ' + samples.length + ')', pend === 0 && same === samples.length);
  const planted = (t) => { const s = oldBlank(t, t.length); return s + 'X'; };
  check('a planted wrong answer is not the JavaScript', samples.some((t) => planted(t) !== oldBlank(t, t.length)));
  check('the Rust answer is not that planted wrong one', samples.every((t) => nativeBlank(t, t.length) !== planted(t)));
}
// B2: texts kept in the module and edits sent as splices (src/scannative.js holds a slot's text
// and answer; the module scans again only the lines an edit touched). After every edit of a
// random stream the answer is the JavaScript's, on the repository's documents and on random
// texts, with more streams than slots; the hostile cases at a splice's edges; a planted
// incremental scan that skips the line start must fail; a trap turns the module off.
{
  const { loadScan, nativeBlank, nativePreambleEnd, scanOn, scanStats, setScanSmall } = await import('../src/scannative.js');
  const wasm = Buffer.from(fs.readFileSync(path.join(root, 'tex/vendor/scan/rikuy-scan.wasm.b64'), 'utf8'), 'base64');
  check('B2: the module has slots', (await WebAssembly.instantiate(wasm, {})).instance.exports.slot_splice instanceof Function);
  await loadScan(wasm);
  setScanSmall(0);
  let s2 = 20261217;
  const r2 = () => { s2 = (s2 * 1664525 + 1013904223) >>> 0; return s2 / 4294967296; };
  const pick = (a) => a[Math.floor(r2() * a.length)];
  const bits2 = ['\\', '%', '\n', '\r\n', '\r', '\\%', '%%', '\\\\', ' ', 'a', 'word ', '\\begin{document}', '% \\begin{document}\n', '\\begin {document}', '\\begin\n{document}', '{', '}', '\u2028', '\uD83D\uDE00', '\uD800', '\uDC00', '\\\n', '%\\\n', 'x%y\n'];
  const edit = (t) => {
    const p = Math.floor(r2() * (t.length + 1));
    const del = r2() < 0.5 ? 0 : Math.min(t.length - p, Math.floor(r2() * (r2() < 0.9 ? 4 : 400)));
    let ins = '';
    const k = r2() < 0.3 ? 0 : 1 + Math.floor(r2() * 3);
    for (let j = 0; j < k; j++) ins += pick(bits2);
    return t.slice(0, p) + ins + t.slice(p + del);
  };
  let steps = 0, bad = 0, first = null;
  const same = (t) => {
    steps++;
    const n = Math.floor(r2() * (t.length + 1));
    const ok = nativeBlank(t, t.length) === oldBlank(t, t.length) && nativeBlank(t, n) === oldBlank(t, n) && nativePreambleEnd(t) === oldEnd(t);
    if (!ok) { bad++; if (!first) first = JSON.stringify(t.slice(0, 300)) + ' n=' + n; }
  };
  // ten streams in turns, two more than the module's slots
  const starts = docs.filter((t) => t.length > 2000).slice(0, 4);
  while (starts.length < 10) { let t = ''; const len = Math.floor(r2() * 3000); while (t.length < len) t += pick(bits2); starts.push(t); }
  const streams = starts.slice();
  const before = { ...scanStats };
  for (let round = 0; round < 120; round++) {
    for (let k = 0; k < streams.length; k++) { streams[k] = edit(streams[k]); same(streams[k]); }
  }
  check('B2: random edit streams, every step the JavaScript (' + (steps - bad) + ' of ' + steps + ')', bad === 0 && steps === 1200, first);
  check('B2: the edits went as splices (' + (scanStats.splices - before.splices) + ' splices, ' + (scanStats.whole - before.whole) + ' whole)', scanStats.splices - before.splices > 900);
  // one long document typed into, key by key, as the editor does
  {
    let t = docs.reduce((a, b) => (b.length > a.length ? b : a), '');
    let ok = 0, n = 0;
    for (let k = 0; k < 300; k++) {
      const p = Math.floor(r2() * t.length);
      t = r2() < 0.8 ? t.slice(0, p) + pick(['a', ' ', '%', '\\', '\n', '}', '\uD800']) + t.slice(p) : t.slice(0, p) + t.slice(p + 1);
      n++;
      if (nativeBlank(t, t.length) === oldBlank(t, t.length) && nativePreambleEnd(t) === oldEnd(t)) ok++;
    }
    check('B2: ' + t.length + ' units typed into 300 times, the JavaScript every time (' + ok + ' of ' + n + ')', ok === n);
  }
  // the hostile cases at a splice's edges: a text, then the edit, both asked
  const base = 'line one % c1\nx\\%y % c2\n\\begin{document}\nbody %c3\r\nend\\';
  const hostile = [
    (t) => t.replace('x\\%y', 'x\\\\%y'),            // a backslash put before an escaped %
    (t) => t.replace('one %', 'one \\%'),           // a comment escaped by the edit
    (t) => t.replace('c1\n', 'c1'),                 // a comment's newline taken: two lines joined
    (t) => t.replace('\n\\begin', '\n%\\begin'),     // \begin{document} commented out
    (t) => t.replace('%\\begin', '\\begin'),         // and back
    (t) => t.replace('\\begin{document}', '\\begin\n {document}'),
    (t) => t + '%',                                 // an unclosed comment at the very end
    (t) => t + '\\',                                // a backslash as the last unit
    (t) => t.slice(0, -1),                          // and taken off
    (t) => t.replace('body', '\uD800body\uDFFF'),   // lone surrogates
    (t) => t.replace('\r\n', '\r\n%\r\n'),           // CRLF with a comment between
    (t) => 'x%' + t,                                // the first line made a comment
    (t) => t.slice(2),
    (t) => '',                                      // all of it taken
    (t) => base,                                    // and put back
  ];
  let ht = base, hok = 0;
  nativeBlank(ht, ht.length);
  for (const h of hostile) {
    ht = h(ht);
    let row = nativeBlank(ht, ht.length) === oldBlank(ht, ht.length) && nativePreambleEnd(ht) === oldEnd(ht);
    for (let n = 0; n <= ht.length; n++) if (nativeBlank(ht, n) !== oldBlank(ht, n)) row = false;
    if (row) hok++; else console.log('  hostile step', hostile.indexOf(h), JSON.stringify(ht));
  }
  check('B2: the hostile edits, cut at every place (' + hok + ' of ' + hostile.length + ')', hok === hostile.length);
  // planted: the incremental scan the module must not be, one that scans from the edit and not
  // from its line's start, against the JavaScript on the same streams
  {
    const wrong = (prev, t, p, ins) => {
      let b = p + ins; while (b < t.length && t[b] !== '\n') b++;
      return prev.slice(0, p) + oldBlank(t.slice(p, b), b - p) + prev.slice(b - (t.length - (prev.length)));
    };
    let caught = 0;
    for (let k = 0; k < 200; k++) {
      const t0 = 'a % b ' + 'c'.repeat(k % 7) + '\nd \\% e\n', p = 3 + (k % 4), t1 = t0.slice(0, p) + 'z' + t0.slice(p);
      if (wrong(oldBlank(t0, t0.length), t1, p, 1) !== oldBlank(t1, t1.length)) caught++;
    }
    check('B2: a planted incremental scan that skips the line start fails (' + caught + ' of 200)', caught > 0);
  }
  // a trap: the module is off for the session and the JavaScript answers
  {
    const real = (await WebAssembly.instantiate(wasm, {})).instance.exports;
    const fake = { ...real, slot_splice() { throw new WebAssembly.RuntimeError('unreachable'); } };
    // (a module whose splice traps: instantiated as itself, its exports swapped by the hook)
    const okLoad = await loadScan(wasm, { exports: fake });
    const t = 'abc %d\n'.repeat(400);
    nativeBlank(t, t.length);
    const u = t.slice(0, 10) + 'Q' + t.slice(10);
    const r = nativeBlank(u, u.length);
    check('B2: a trap answers null and turns the module off', okLoad && r === null && !scanOn() && scanStats.traps > 0);
    const { commentsBlanked: cb } = await import('../src/scan.js');
    check('B2: after a trap the JavaScript answers', cb(u, u.length) === oldBlank(u, u.length));
    await loadScan(wasm);
    check('B2: loaded again, it answers', nativeBlank(u, u.length) === oldBlank(u, u.length) && scanOn());
  }
  setScanSmall(4096);
}
{
  const files = new Map([['intro', 'bare'], ['intro.tex', 'tex'], ['intro/intro.tex', 'nest'], ['shared/defs.tex', 'out'], ['paper/intro.tex', 'p'], ['chap1.tex', 'c']]);
  check('W1: .tex before the bare name', resolveIn(files, 'intro', 'main.tex') === 'intro.tex');
  check('W1: not a nested file of the same name', resolveIn(files, 'intro', 'main.tex', 'main.tex') === 'intro.tex');
  check('W1: ../ that leaves the project is nothing', resolveIn(files, '../shared/defs', 'main.tex') === null);
  check('W1: the main file\'s own folder still wins', resolveIn(files, 'intro', 'paper/main.tex') === 'paper/intro.tex');
  check('W1: \\input chap1 is the whole name', commandFile('\\input chap1\n', 0, 'input') === 'chap1');
  check('W1: \\input{intro} is the braced name', commandFile('\\input{intro}', 0, 'input') === 'intro');
}
console.log(pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
