// The diff in Rust (rust/diff, tex/vendor/diff/rikuy-diff.wasm.b64; RUST-PLAN B4) against the
// JavaScript it stands in for (src/diff.js myers and backtrack, under diffSeq): every answer built on
// diffSeq (diffSeq itself, hunks, wordDiff, changes, src/share.js merge3 with its clean flag and how
// wide a conflict was taken, src/wordsync.js textHunks and alignRuns) the same as JSON, with the
// module answering every diff and with the page's setting (the JavaScript's first steps, then the
// module). On the repository's documents, random edits of them (1 to 2000 a side), their lines
// shuffled, random three way edits with clashes, the kernel on random sequences of few symbols
// (ties everywhere), MAXD's edge, a rewrite of 160,000 tokens, and the hostile cases (empty sides,
// identical texts, CRLF and CR, lone surrogates, items that are no strings, names an object has).
// test/share, test/review and test/word run again with the module answering. A planted wrong answer
// (another choice on a tie, every op still valid) must fail, and a trap turns the module off for the
// session and the JavaScript answers.
//   node test/diff.test.mjs [CORPUS_DIR]   (DIFF_WASM=<a .wasm.b64>: another build, for planted bugs)
import fs from 'fs';
import path from 'path';
import { spawnSync } from 'child_process';
import { diffSeq, hunks, wordDiff, changes, setNativeDiff, myersJS } from '../src/diff.js';
import { merge3 } from '../src/share.js';
import { textHunks, alignRuns } from '../src/wordsync.js';
import { loadDiff, nativeDiff, diffOn, diffStats, unloadDiff } from '../src/diffnative.js';

const root = new URL('..', import.meta.url).pathname;
let pass = 0, fail = 0;
const check = (name, ok, detail) => { if (ok) { pass++; console.log('ok', name); } else { fail++; console.log('FAIL', name, detail === undefined ? '' : String(detail).slice(0, 800)); } };
let seed = 20261217;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const J = JSON.stringify;

// ---- before the module: JavaScript ----
check('no module: the JavaScript answers', !diffOn() && nativeDiff(['a'], ['b']) === null);
check('bytes that are no module are refused', (await loadDiff(new Uint8Array([0, 1, 2, 3]))) === false && !diffOn());
const wasmFile = process.env.DIFF_WASM || path.join(root, 'tex/vendor/diff/rikuy-diff.wasm.b64');
const wasm = Buffer.from(fs.readFileSync(wasmFile, 'utf8'), 'base64');
check('the module loads', await loadDiff(wasm));
const realExports = (await WebAssembly.instantiate(wasm, {})).instance.exports;

// The three ways: the JavaScript; the module answering every diff (no JavaScript steps first); the
// page's setting (setNativeDiff's default: the JavaScript's first steps, then the module)
const JS = () => setNativeDiff(null), RUST = () => setNativeDiff(nativeDiff, 0, 0), PAGE = () => setNativeDiff(nativeDiff, 0, 4);
const ways = (f) => { JS(); const a = J(f()); RUST(); const b = J(f()); PAGE(); const c = J(f()); JS(); return [a, b, c]; };
let compared = 0, differ = [];
const same = (name, f) => {
  const [a, b, c] = ways(f);
  compared++;
  if (a !== b || a !== c) { differ.push(name + (a !== b ? ' (Rust)' : ' (page)')); return false; }
  return true;
};

// ---- the kernel: random sequences of few symbols, so ties are everywhere ----
{
  let bad = 0;
  const n0 = diffStats.calls;
  for (let t = 0; t < 20000; t++) {
    const V = 1 + Math.floor(rnd() * 5), n = Math.floor(rnd() * (t < 15000 ? 24 : 300)), m = Math.floor(rnd() * (t < 15000 ? 24 : 300));
    const a = Array.from({ length: n }, () => 's' + Math.floor(rnd() * V)), b = Array.from({ length: m }, () => 's' + Math.floor(rnd() * V));
    const r = nativeDiff(a, b), js = myersJS(a, b);
    if (J(r) !== J(js)) { if (bad++ < 3) console.log('  ', J(a), J(b), J(js), J(r)); }
  }
  check('the kernel: 20,000 random pairs of 1 to 5 symbols, the same ops as myers on every tie', bad === 0 && diffStats.calls - n0 === 20000, bad + ' differ');
}
// MAXD's edge: 1500 edits are a diff, 1501 the whole replacement (one item kept in common, which only
// the diff keeps)
{
  const u = (p, k) => Array.from({ length: k }, (_, i) => p + i);
  const a1 = [...u('a', 750), 'k'], b1 = ['k', ...u('b', 750)], a2 = [...u('a', 751), 'k'];
  const x = nativeDiff(a1, b1), y = nativeDiff(a2, b1);
  check('MAXD: 1500 edits, a diff that keeps the one item in common, as the JavaScript', J(x) === J(myersJS(a1, b1)) && x.some((o) => o[0] === ' '));
  check('MAXD: 1501 edits, the whole replacement as the JavaScript gives it', J(y) === J(myersJS(a2, b1)) && y.slice(0, 752).every((o) => o[0] === '-') && y.slice(752).every((o) => o[0] === '+'));
  const a3 = [...u('c', 400), ...a1, ...u('d', 300)], b3 = [...u('c', 400), ...b1, ...u('d', 300)];
  check('MAXD inside a long text kept, through diffSeq', same('MAXD in a text', () => [diffSeq(a3, b3), diffSeq([...u('c', 400), ...a2], [...u('c', 400), ...b1])]));
}

// ---- hostile cases ----
{
  const LS = '\uD800', TS = '\uDC00';
  const pairs = [
    ['empty both', '', ''], ['empty old', '', 'a\nb\n'], ['empty new', 'a\nb\n', ''], ['identical', 'same\ntext\n', 'same\ntext\n'],
    ['CRLF against LF', 'one\r\ntwo\r\nthree\r\n', 'one\ntwo\nthree\n'], ['CR alone', 'a\rb\rc', 'a\rB\rc'], ['no line end at the end', 'a\nb', 'a\nb\nc'],
    ['lone surrogates', 'x' + LS + 'y\n' + TS + '\n', 'x' + TS + 'y\n' + LS + '\n'], ['a pair split', 'a\uD83D\uDE00b\n', 'a\uD83D\uDE01b\n'],
    ['names an object has', '__proto__\nconstructor\ntoString\n', 'constructor\n__proto__\nhasOwnProperty\n'],
    ['one long line', 'w '.repeat(5000) + '\n', 'w '.repeat(2500) + 'v ' + 'w '.repeat(2499) + '\n'],
    ['blank lines only', '\n\n\n\n', '\n\n \n\n\n'], ['repeated lines', 'a\n'.repeat(300), 'a\n'.repeat(150) + 'b\n' + 'a\n'.repeat(149)],
    ['a paragraph joined and one split', 'one two\n\nthree four\n\nfive six\n', 'one two three four\n\nfive\n\nsix\n'],
    ['TeX', '\\begin{document}\n\\emph{a} $x^2$ % c\n\\end{document}\n', '\\begin{document}\n\\textbf{a} $x^3$ % d\n\\end{document}\n'],
  ];
  for (const [name, a, b] of pairs) {
    check('hostile: ' + name, same(name, () => [hunks(a, b), changes(a, b, 'f'), wordDiff(a, b), textHunks(a, b), diffSeq(a.split(''), b.split(''))]), differ[differ.length - 1]);
  }
  const n0 = diffStats.calls;
  JS(); const ja = J(diffSeq([1, 2, 3, NaN], [1, 3, NaN])); RUST(); const ra = J(diffSeq([1, 2, 3, NaN], [1, 3, NaN])); JS();
  check('items that are not strings: the JavaScript answers (NaN is no NaN there)', ja === ra && diffStats.calls === n0);
}

// ---- the repository's documents, and the corpus ----
const docs = [];
for (const d of fs.readdirSync(path.join(root, 'dev/bench')).sort()) { const p = path.join(root, 'dev/bench', d, 'main.tex'); if (fs.existsSync(p)) docs.push(['dev/bench/' + d, fs.readFileSync(p, 'utf8')]); }
{ const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.tex') && /\\begin\s*\{document\}/.test(fs.readFileSync(p, 'utf8'))) docs.push([p.replace(root, ''), fs.readFileSync(p, 'utf8')]); } }; walk(path.join(root, 'test/fixtures')); }
const repoDocs = docs.length;
const corpus = process.argv[2];
if (corpus) { const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (e.name.startsWith('.')) continue; const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.tex')) docs.push([p.replace(corpus, 'corpus'), fs.readFileSync(p, 'utf8')]); } }; walk(corpus); }

const WORDS = ['the', 'model', 'of', 'capital', 'Kapital', 'müssen', '税收', 'كَتَبَ', 'मैं', '\\emph{x}', '$a^2$', '%', "user's", '\x60\x60q\'\'', '\uD800', '\r\n'];
// k random edits of t: words put in, taken out, replaced; lines doubled, dropped, moved; line ends changed
function edit(t, k) {
  for (let q = 0; q < k; q++) {
    const p = Math.floor(rnd() * (t.length + 1)), r = rnd();
    const ls = t.lastIndexOf('\n', p - 1) + 1, le0 = t.indexOf('\n', p), le = le0 < 0 ? t.length : le0 + 1;
    if (r < 0.3) t = t.slice(0, p) + pick(WORDS) + (rnd() < 0.5 ? ' ' : '') + t.slice(p);
    else if (r < 0.5) t = t.slice(0, p) + t.slice(Math.min(t.length, p + 1 + Math.floor(rnd() * 12)));
    else if (r < 0.65) { const e = Math.min(t.length, p + 1 + Math.floor(rnd() * 8)); t = t.slice(0, p) + pick(WORDS) + t.slice(e); }
    else if (r < 0.75) t = t.slice(0, le) + t.slice(ls, le) + t.slice(le);
    else if (r < 0.85) t = t.slice(0, ls) + t.slice(le);
    else if (r < 0.93) { const line = t.slice(ls, le), rest = t.slice(0, ls) + t.slice(le), at = rest.indexOf('\n', Math.floor(rnd() * rest.length)); t = at < 0 ? rest + line : rest.slice(0, at + 1) + line + rest.slice(at + 1); }
    else if (r < 0.97) t = t.slice(0, p) + '\n\n' + t.slice(p);
    else t = t.slice(0, ls) + t.slice(ls, le).replace(/\r?\n$/, (m) => (m === '\n' ? '\r\n' : '\n')) + t.slice(le);
  }
  return t;
}
const KS = [1, 3, 10, 40, 150, 600, 2000];
differ = [];
const n0 = diffStats.calls;
let pairs = 0, merges = 0, dirty = 0;
const wideSeen = {};
for (let di = 0; di < docs.length; di++) {
  const [name, base] = docs[di];
  const doc = base.length > 300000 ? base.slice(0, 300000) : base;
  const isRepo = di < repoDocs;
  for (const k of isRepo ? KS : [pick(KS), pick(KS)]) {
    const b = edit(doc, k);
    pairs++;
    if (!same(name + ' ' + k + ' edits', () => [hunks(doc, b), changes(doc, b, 'f')])) continue;
    if (isRepo && k <= 150) same(name + ' ' + k + ' edits, word granular', () => textHunks(doc, b));
    // three way: both sides edit the same base, often the same lines
    const m = edit(doc, Math.ceil(k / 2)), c = edit(doc, rnd() < 0.5 ? Math.ceil(k / 2) : k);
    merges++;
    same(name + ' merge3 ' + k, () => { const report = {}; const r = merge3(doc, m, c, { report }); if (!r.clean) { dirty++; wideSeen[report.wide || 'lines kept'] = 1; } return [r, report]; });
    if (isRepo) { merges++; same(name + ' merge3 by lines ' + k, () => merge3(doc, m, c, { words: false })); }
  }
  if (isRepo) {
    const L = doc.match(/[^\n]*\n|[^\n]+$/g) || [], S = L.slice().sort(() => rnd() - 0.5);
    pairs++;
    same(name + ' lines shuffled', () => [diffSeq(L, S), hunks(doc, S.join(''))]);
    // the same edits merged both ways round, a side that took everything out, and line ends changed
    const m = edit(doc, 20), c = edit(doc, 20);
    merges += 4;
    same(name + ' merge3 swapped', () => [merge3(doc, m, c), merge3(doc, c, m), merge3(doc, '', c), merge3(doc, m, m.replace(/\n/g, '\r\n'))]);
  }
}
check('the documents: ' + docs.length + ' (' + repoDocs + ' of the repository), ' + pairs + ' edited pairs (hunks, changes, textHunks) and ' + merges + ' merges (' + dirty / 3 + ' with a conflict, taken ' + Object.keys(wideSeen).sort().join(', ') + ') the same three ways', differ.length === 0, differ.slice(0, 10).join('; '));
check('the Rust answered them (' + (diffStats.calls - n0) + ' diffs)', diffStats.calls - n0 > pairs);

// a rewrite of 160,000 tokens (the stack overflow task 52 found), past MAXD; a long text with few edits
{
  const W2 = ['alpha', 'beta', 'gamma', 'delta', 'epsilon'];
  const x = Array.from({ length: 40000 }, () => pick(W2)).join(' '), y = Array.from({ length: 40000 }, () => pick(W2)).join(' ');
  check('a rewrite of 160,000 tokens: the same word diff', same('rewrite', () => wordDiff(x, y)));
  const big = docs[0][1].repeat(Math.ceil(2000000 / docs[0][1].length)), big2 = edit(big, 30);
  check('a 2 MB text, 30 edits: the same hunks and changes', same('2 MB', () => [hunks(big, big2), changes(big, big2, 'f')]));
  const t = docs[0][1].slice(0, 4000), u = t.split('').reverse().join('');
  check('Word export\'s alignment (alignRuns) of a text against its reverse', same('alignRuns', () => alignRuns({ text: t, runs: [] }, u)));
}

// ---- a planted wrong answer must fail: the module's ops with one tie chosen the other way ----
{
  const exports = { memory: realExports.memory, prep: realExports.prep, ops: realExports.ops, run: (n, m) => {
    const c = realExports.run(n, m);
    const o = new Uint8Array(realExports.memory.buffer, realExports.ops(), c);
    for (let q = 0; q + 1 < c; q++) if (o[q] === 1 && o[q + 1] === 2) { o[q] = 2; o[q + 1] = 1; break; }
    return c;
  } };
  check('a planted module loads', await loadDiff(wasm, { exports }));
  let caught = 0;
  for (const [, doc] of docs.slice(0, repoDocs)) { const b = edit(doc, 10); const [a, r] = ways(() => changes(doc, b, 'f')); if (a !== r) caught++; }
  differ = [];
  check('a planted tie broken the other way (every op still valid) makes the answers differ', caught > 0, caught + ' of ' + repoDocs);
}

// ---- a trap: the JavaScript answers, the module is off for the session, and on again when loaded ----
{
  const exports = { memory: realExports.memory, prep: realExports.prep, ops: realExports.ops, run: () => { throw new WebAssembly.RuntimeError('unreachable'); } };
  await loadDiff(wasm, { exports });
  const a = 'one\ntwo\nthree\n', b = 'one\n2\nthree\nfour\n', t0 = diffStats.traps;
  RUST(); const r = J(hunks(a, b)); JS(); const js = J(hunks(a, b));
  check('a trap: the JavaScript\'s answer', r === js && diffStats.traps === t0 + 1);
  check('after a trap the module is off for the session', !diffOn() && nativeDiff(['a'], ['b']) === null);
  check('loaded again, it answers again', (await loadDiff(wasm)) && diffOn() && J(nativeDiff(['a', 'x'], ['b', 'x'])) === J(myersJS(['a', 'x'], ['b', 'x'])));
  unloadDiff();
  check('unloaded: the JavaScript; and it loads again', !diffOn() && (await loadDiff(wasm)));
}

// ---- the suites of the diff's callers, with the module answering every diff ----
for (const s of ['share', 'review', 'word']) {
  const r = spawnSync(process.execPath, ['--import', path.join(root, 'test/diffrust.mjs'), path.join(root, 'test/' + s + '.test.mjs')], { cwd: root, env: process.env, encoding: 'utf8', maxBuffer: 64 << 20 });
  const m = /rust diff: (\d+) calls, (\d+) traps/.exec(r.stderr || '');
  check('test/' + s + '.test.mjs passes with the Rust diff (' + (m ? m[1] + ' diffs' : 'no count') + ')', r.status === 0 && m && +m[1] > 0 && m[2] === '0', (r.stdout || '').slice(-400) + (r.stderr || '').slice(-400));
}

console.log((fail ? 'FAIL ' : '') + pass + ' passed, ' + fail + ' failed; ' + compared + ' answers compared three ways');
if (fail) process.exit(1);
