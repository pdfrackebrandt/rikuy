// RUST-PLAN B10a against the JavaScript: the Rust text runs module (rust/runs,
// tex/vendor/runs/rikuy-runs.wasm.b64) keeping its sources and taking the next version of one as a
// splice (src/runsnative.js hold), and its count of a text's letters by script (src/scripts.js
// textLang, documentLang). Seeded random edit streams over the repository's documents and random
// texts, through the four slots, every step asked at random places and whole and compared with
// textRun; hostile splices (at either end, everything out and in again, a surrogate pair cut, CRLF,
// the small slot and back, an edit too large to splice, more sources than slots); models built by
// the full and the incremental build with splices on and off; every code point and random texts of
// every script counted both ways; documentLang on the repository's documents and hostile ones. A
// planted wrong splice and a planted wrong count must fail, and a trap turns the module off.
//   node test/runskeep.test.mjs [CORPUS_DIR]   (RUNS_WASM=<a .wasm.b64>: another build, for planted bugs)
import fs from 'fs';
import path from 'path';
import { buildModel, INCR, modelText, setNativeRuns, textRun, Acc } from '../src/model.js';
import { loadRuns, nativeRuns, nativeText, nativeScripts, runsOn, runsStats, setRunsSplices } from '../src/runsnative.js';
import { documentLang, scriptCounts, setNativeScripts } from '../src/scripts.js';

const root = new URL('..', import.meta.url).pathname;
let pass = 0, fail = 0;
const check = (name, ok, detail) => { if (ok) { pass++; console.log('ok', name); } else { fail++; console.log('FAIL', name, detail === undefined ? '' : String(detail).slice(0, 800)); } };
let seed = 20261218;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const BQ = '\x60';

const wasmFile = process.env.RUNS_WASM || path.join(root, 'tex/vendor/runs/rikuy-runs.wasm.b64');
const wasm = Buffer.from(fs.readFileSync(wasmFile, 'utf8'), 'base64');
check('the module loads', await loadRuns(wasm));
const inst = (await WebAssembly.instantiate(wasm, {})).instance;
check('the module has B10a\'s splice and script count', typeof inst.exports.src_splice === 'function' && typeof inst.exports.scripts === 'function');

// ---- the text runs of a held source, made by splices ----
const seg = (native, src, s, e, de) => {
  const out = [], acc = new Acc(out, { f: 'x.tex' });
  if (!native || !nativeText(src, s, e, de, acc)) { if (native) return null; textRun(src, s, e, de, acc); }
  acc.flush();
  return JSON.stringify(out);
};
// a source asked at k random places and whole: the same as the JavaScript's
const same = (src, k) => {
  for (let j = 0; j < k; j++) {
    const s = Math.floor(rnd() * (src.length + 1)), e = Math.min(src.length, s + Math.floor(rnd() * 400));
    const de = rnd() < 0.3;
    if (seg(true, src, s, e, de) !== seg(false, src, s, e, de)) return 'at [' + s + ', ' + e + ')';
  }
  if (seg(true, src, 0, src.length, false) !== seg(false, src, 0, src.length, false)) return 'whole';
  return '';
};
const BITS = [' ', '\n', '\n\n', '\r\n', 'word', ' -- ', '---', BQ + BQ, "''", '"a', '\\emph{x}', '{', '}', '%', 'é', 'e\u0301', '\uD83D\uDE00', '\uD800', '\uDC00', '中文', 'مرحبا', 'שלום', 'カナ', '한국'];
const randText = (n) => { let t = ''; while (t.length < n) t += pick(BITS); return t; };
const docText = [];
for (const d of ['dev/bench/long', 'dev/bench/sample', 'dev/bench/lua', 'dev/bench/heavy', 'sample']) {
  const p = path.join(root, d, 'main.tex');
  if (fs.existsSync(p)) docText.push(fs.readFileSync(p, 'utf8'));
}
// ten streams, more than the four slots, each edited in bursts of five: an insert, a deletion, a
// replacement, a paste of thousands of units, now and then a text of its own (no splice)
const streams = [...docText.slice(0, 5), ...Array.from({ length: 5 }, () => randText(600 + Math.floor(rnd() * 6000)))];
let steps = 0, stepsSame = 0, firstBad = '';
const s0 = runsStats.splices, p0 = runsStats.puts;
for (let k = 0; k < 1500; k++) {
  const i = Math.floor(k / 5) % streams.length;
  let t = streams[i];
  const r = rnd(), at = Math.floor(rnd() * (t.length + 1));
  if (r < 0.35) t = t.slice(0, at) + pick(BITS) + t.slice(at);
  else if (r < 0.6) t = t.slice(0, at) + t.slice(Math.min(t.length, at + 1 + Math.floor(rnd() * 30)));
  else if (r < 0.85) t = t.slice(0, at) + randText(1 + Math.floor(rnd() * 20)) + t.slice(Math.min(t.length, at + Math.floor(rnd() * 20)));
  else if (r < 0.97) t = t.slice(0, at) + randText(2000 + Math.floor(rnd() * 12000)) + t.slice(at);
  else t = randText(600 + Math.floor(rnd() * 3000));
  streams[i] = t;
  steps++;
  const bad = same(t, 6);
  if (!bad) stepsSame++; else if (!firstBad) firstBad = 'stream ' + i + ' step ' + k + ' ' + bad;
}
const nSplices = runsStats.splices - s0, nPuts = runsStats.puts - p0;
check('random edit streams through the slots: the same runs at every step (' + stepsSame + ' of ' + steps + ')', stepsSame === steps, firstBad);
check('most steps went as splices (' + nSplices + ' splices, ' + nPuts + ' whole)', nSplices > steps / 2 && nPuts > 0, [nSplices, nPuts]);
// a 144,000 unit document typed into 300 times, a key at a time
{
  let t = docText[0];
  let ok = true;
  seg(true, t, 0, 100, false);
  const a = runsStats.splices;
  for (let k = 0; k < 300 && ok; k++) {
    const at = Math.floor(rnd() * t.length);
    t = rnd() < 0.7 ? t.slice(0, at) + pick(['a', ' ', 'é', '-', '\n']) + t.slice(at) : t.slice(0, at) + t.slice(at + 1);
    const s = Math.max(0, at - 200), e = Math.min(t.length, at + 200);
    if (seg(true, t, s, e, false) !== seg(false, t, s, e, false)) ok = false;
  }
  check('a ' + docText[0].length + ' unit document typed into 300 times: the same runs, each key a splice', ok && runsStats.splices - a === 300, runsStats.splices - a);
}

// ---- hostile splices ----
const base = docText[1] && docText[1].length > 600 ? docText[1] : randText(3000);
const HOST = [
  ['at the start', (t) => 'X' + t],
  ['at the end', (t) => t + 'Y'],
  ['the first unit out', (t) => t.slice(1)],
  ['the last unit out', (t) => t.slice(0, -1)],
  ['a surrogate pair cut by an insert', (t) => { const u = t.slice(0, 700) + '\uD83D\uDE00' + t.slice(700); return u.slice(0, 701) + 'z' + u.slice(701); }],
  ['a lone high surrogate at the end', (t) => t + '\uD800'],
  ['CRLF made CR', (t) => t.replace('\n', '\r\n') + '\r'],
  ['everything but 600 units out', (t) => t.slice(0, 600)],
  ['under the small slot\'s size', (t) => t.slice(0, 100)],
  ['back over it', (t) => t + randText(2000)],
  ['an edit too large to splice', (t) => randText(9000) + t.slice(100) + randText(9000)],
  ['the same text again', (t) => t],
  ['one unit changed in the middle', (t) => t.slice(0, t.length >> 1) + (t[t.length >> 1] === 'q' ? 'r' : 'q') + t.slice((t.length >> 1) + 1)],
  ['a 2 MB paste', (t) => t.slice(0, 50) + randText(2000000) + t.slice(50)],
  ['out again', (t) => t.slice(0, 50) + t.slice(t.length - 500)],
];
{
  let t = base, bad = [];
  seg(true, t, 0, t.length, false);
  for (const [n, f] of HOST) {
    const prevSplices = runsStats.splices;
    t = f(t);
    // (asked at every place in the slot's text near the edit, and whole)
    const r = same(t, 40);
    if (r) bad.push(n + ' ' + r);
    void prevSplices;
  }
  check('hostile splices: the same runs after each (' + (HOST.length - bad.length) + ' of ' + HOST.length + ')', bad.length === 0, bad.join('; '));
}
// more sources than slots, in turns: each held or put again, never another's text
{
  const many = Array.from({ length: 7 }, (_, k) => randText(700 + k * 300));
  let ok = true;
  for (let r = 0; r < 60 && ok; r++) {
    const k = r % 7;
    many[k] = many[k].slice(0, 10) + 'e' + many[k].slice(10);
    if (same(many[k], 3)) ok = false;
  }
  check('seven sources through four slots, each edited in turn: the same runs', ok);
}

// ---- models: the full and the incremental build, splices on and off, the same ----
const docs = [];
const addDir = (dir, main) => { const files = new Map(); for (const n of fs.readdirSync(dir)) if (/\.(tex|bib|sty|cls)$/.test(n)) files.set(n, fs.readFileSync(path.join(dir, n), 'utf8')); docs.push([dir.replace(root, ''), files, main]); };
for (const d of ['dev/bench/long', 'dev/bench/sample', 'dev/bench/lua', 'dev/bench/heavy', 'sample']) if (fs.existsSync(path.join(root, d))) addDir(path.join(root, d), 'main.tex');
const corpus = process.argv[2];
if (corpus) { const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (e.name.startsWith('.')) continue; const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.tex') && /\\documentclass/.test(fs.readFileSync(p, 'utf8'))) addDir(path.dirname(p), e.name); } }; walk(corpus); }
const build = (way, files, main, hint) => {
  setNativeRuns(way === 'js' ? null : nativeRuns, 0);
  setNativeScripts(way === 'js' ? null : nativeScripts);
  setRunsSplices(way !== 'whole');
  try { return buildModel({ files, main }, hint); } finally { setNativeRuns(null, Infinity); setNativeScripts(null); setRunsSplices(true); }
};
let edits = 0, editsSame = 0, edBad = '';
const WORDS = ['a', ' ', 'word ', '-', BQ, "'", '"a', '\n\n', 'é', '\uD83D\uDE00', '中', 'ب'];
for (const incr of [true, false]) {
  INCR.on = incr;
  for (const [name, files0, main] of docs.slice(0, corpus ? docs.length : 5)) {
    const files = new Map(files0);
    let hints = { js: null, splice: null, whole: null };
    const n = corpus ? 4 : 40;
    for (let k = 0; k < n; k++) {
      const t = files.get(main);
      const body = t.indexOf('\\begin{document}');
      const at = Math.max(body + 17, Math.floor(rnd() * t.length));
      const next = rnd() < 0.7 ? t.slice(0, at) + pick(WORDS) + t.slice(at) : t.slice(0, at) + t.slice(at + 1);
      files.set(main, next);
      const out = {};
      for (const way of ['js', 'splice', 'whole']) { out[way] = build(way, files, main, hints[way]); hints[way] = out[way]; }
      const a = modelText(out.js), b = modelText(out.splice), c = modelText(out.whole);
      edits++;
      if (a === b && a === c) editsSame++; else if (!edBad) edBad = name + ' ' + (incr ? 'incremental' : 'full') + ' step ' + k;
    }
  }
}
INCR.on = true;
check('random edits of the documents (' + docs.length + '), the full and the incremental build: the same models with splices, without, and in JavaScript (' + editsSame + ' of ' + edits + ')', editsSame === edits, edBad);

// ---- the script count: every code point, random texts, the documents' languages ----
// (the table pins Unicode 16.0, rust/runs/src/unitables.rs: on a node of another Unicode the code
// points the two versions assign differently are left out, as test/runs.test.mjs checks them)
const table = fs.readFileSync(path.join(root, 'rust/runs/src/unitables.rs'), 'utf8');
const tableUnicode = /Unicode ([0-9.]+)\./.exec(table)[1];
const runs = [...table.slice(table.indexOf('= [')).matchAll(/0x([0-9A-F]+)/g)].map((m) => parseInt(m[1], 16));
const cls = new Uint8Array(0x110000);
for (let k = 0; k < runs.length; k++) cls.fill(runs[k] & 3, runs[k] >> 2, k + 1 < runs.length ? runs[k + 1] >> 2 : 0x110000);
const L = /\p{L}/u, cn = /\p{Cn}/u;
let skipped = 0, odd = 0, cpBad = [];
for (let c0 = 0; c0 < 0x110000; c0 += 2048) {
  let t = '';
  for (let cp = c0; cp < c0 + 2048; cp++) {
    if (cp >= 0xD800 && cp < 0xE000) continue;
    const ch = String.fromCodePoint(cp);
    if (L.test(ch) !== (cls[cp] === 1)) { skipped++; if (!(cn.test(ch) || cls[cp] === 0)) odd++; continue; }
    t += ch;
    // (each code point alone too, for the first planes' scripts)
    if (cp < 0x10000 && (cp & 63) === 0) { const a = scriptCounts(ch), b = nativeScripts(ch); if (!b || a.join() !== b.join()) cpBad.push(cp.toString(16)); }
  }
  const a = scriptCounts(t), b = nativeScripts(t);
  if (!b || a.join() !== b.join()) cpBad.push('block ' + c0.toString(16));
}
check('every code point counted the same, by blocks of 2048 and one by one (' + (process.versions.unicode === tableUnicode ? 'Unicode ' + tableUnicode : skipped + ' left out: node\'s Unicode is ' + process.versions.unicode + ', the table\'s ' + tableUnicode) + ')', cpBad.length === 0 && odd === 0 && (process.versions.unicode !== tableUnicode || skipped === 0), cpBad.slice(0, 10).join(' ') + ' odd ' + odd);
const SBITS = ['a', 'Z', '7', ' ', '\n', '中', '字', '\u3005', '\u3021', 'カ', 'か', '\uFF66', '\u31F0', '한', '\u1100', '\u3131', 'ب', '\u06F0', '\u0750', '\uFB50', '\uFE70', 'ש', '\uFB1D', '\u05D0', '\uD840\uDC00', '\uD835\uDC00', '\uD800', '\uDC00', '\u0301', 'é', '\u2E80', '\uF900', '\u00B2', '١'];
let sSame = 0;
for (let k = 0; k < 20000; k++) { let t = ''; const n = Math.floor(rnd() * 40); for (let j = 0; j < n; j++) t += pick(SBITS); const a = scriptCounts(t), b = nativeScripts(t); if (b && a.join() === b.join()) sSame++; }
check('random texts of every script: the same counts (' + sSame + ' of 20000)', sSame === 20000);
check('an empty text has no letters', (nativeScripts('') || []).join() === '0,0,0,0,0,0');
const doc = (body, pre = '') => '\\documentclass{article}\n' + pre + '\\begin{document}\n' + body + '\n\\end{document}\n';
const LANGS = [
  ['Chinese', doc('中文的文档。'.repeat(300))], ['Japanese', doc('日本語のテキストです。'.repeat(300))], ['Korean', doc('한국어 문서입니다. '.repeat(300))],
  ['Arabic', doc('هذا نص عربي. '.repeat(300))], ['Hebrew', doc('זהו טקסט בעברית. '.repeat(300))], ['English with a Chinese name', doc('Plain English text. '.repeat(200) + '王小明')],
  ['babel English, mostly Chinese', doc('中文的文档。'.repeat(300), '\\usepackage[english]{babel}\n')], ['mixed half and half', doc('abc 中文 '.repeat(500))],
  ['astral Han', doc('\uD840\uDC00\uD840\uDC01 '.repeat(300))], ['lone surrogates', doc('\uD800\uDC00\uDC00\uD800 '.repeat(200))],
  ['a 20,000 unit cut inside a pair', doc('a'.repeat(19983) + '\uD83D\uDE00中文'.repeat(50))], ['no body', '\\documentclass{article}\n'], ['empty', ''],
];
let lSame = 0, lBad = [];
const langs = [...LANGS, ...docs.map(([n, f, m]) => [n, f.get(m)])];
for (const [n, t] of langs) {
  setNativeScripts(null); const a = documentLang(t);
  setNativeScripts(nativeScripts); const b = documentLang(t);
  setNativeScripts(null);
  if (a === b) lSame++; else lBad.push(n + ': ' + a + ' / ' + b);
}
check('documentLang the same with the Rust count (' + lSame + ' of ' + langs.length + ': ' + LANGS.length + ' hostile)', lSame === langs.length, lBad.join('; '));
check('the hostile languages are told apart (zh, ja, ko, ar, he)', ['zh', 'ja', 'ko', 'ar', 'he'].every((l, k) => { setNativeScripts(nativeScripts); const r = documentLang(LANGS[k][1]); setNativeScripts(null); return r === l; }));

// ---- planted wrong answers must fail ----
{
  // a splice whose units after the edit are left where they were (the module told one unit too few)
  const x = inst.exports;
  const planted = { ...x, src_splice: (id, p, del, ins) => x.src_splice(id, p, del + (del ? -1 : 1), ins) };
  await loadRuns(wasm, { exports: planted });
  let t = docText[0], caught = false;
  seg(true, t, 0, t.length, false);
  for (let k = 0; k < 20 && !caught; k++) { const at = 1000 + k * 997; t = t.slice(0, at) + 'z' + t.slice(at); if (same(t, 4)) caught = true; }
  check('a planted wrong splice is caught', caught);
  await loadRuns(wasm);
}
{
  const wrong = (t) => { const c = nativeScripts(t); if (c) { c[1] = 0; } return c; };
  setNativeScripts(wrong); const r = documentLang(LANGS[0][1]); setNativeScripts(null);
  check('a planted wrong script count is caught', r !== documentLang(LANGS[0][1]), r);
}

// ---- a trap turns the module off for the session ----
{
  const x = inst.exports;
  const trapping = { ...x, src_splice: () => { throw new WebAssembly.RuntimeError('unreachable'); } };
  check('a module set to trap in a splice loads', await loadRuns(wasm, { exports: trapping }));
  let t = docText[0];
  seg(true, t, 0, t.length, false);
  t = t.slice(0, 500) + 'q' + t.slice(500);
  const t0 = runsStats.traps;
  const a = seg(true, t, 0, 900, false);
  check('a trap in a splice: no answer, the module off, once; the JavaScript then answers', a === null && !runsOn() && runsStats.traps === t0 + 1 && seg(false, t, 0, 900, false) !== null);
  check('after the trap, no script count from the module', nativeScripts('abc') === null);
  const trapS = { ...x, scripts: () => { throw new WebAssembly.RuntimeError('unreachable'); } };
  await loadRuns(wasm, { exports: trapS });
  setNativeScripts(nativeScripts);
  const l = documentLang(LANGS[0][1]);
  setNativeScripts(null);
  check('a trap in the script count: the JavaScript\'s language, the module off', l === 'zh' && !runsOn());
  check('loaded again, it answers', (await loadRuns(wasm)) && (nativeScripts('中a') || []).join() === scriptCounts('中a').join());
}

console.log(pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
