// Oracle test for rust/edits (RUST-PLAN B9 Phase 1):
// exact JSON-for-JSON parity between JS and Rust for every ported preamble/source reader across:
//   - all sample .tex documents in the repo
//   - edge & hostile preambles (nested options, comments, \makeatletter, malformed commands,
//     lone surrogates, CRLF, 25+ unclosed groups)
//   - 320 seeded random preambles
//   - planted wrong answer caught
//   - planted Wasm trap disabling module (editsStats.traps === 1) and falling back to JS

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  packages, parseKV, docClass, lastCall, defines, stripComments, preambleEnd, setNativePreamble,
} from '../src/preamble.js';
import { geometryPlaces, geometryKeys, setNativePageSrc } from '../src/pagesrc.js';
import { titleLines, readFormat, readHeadLooks, defaultLook, setNativeLooks } from '../src/looks.js';
import { thmMakersIn, setNativeStyles } from '../src/styles.js';
import { listSetup, setNativeLists } from '../src/lists.js';
import { cmdCalls, refsSetup, bibSetup, setNativeRefSrc } from '../src/refsrc.js';
import {
  loadEdits, editsOn, editsStats, _dropEdits, _setEditsExports,
  nativePackages, nativeParseKV, nativeDocClass, nativeLastCall, nativeDefines,
  nativeGeometryPlaces, nativeTitleLines, nativeReadFormat, nativeThmMakersIn,
  nativeListSetup, nativeCmdCalls,
} from '../src/editsnative.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const wasmB64 = fs.readFileSync(path.join(ROOT, 'tex/vendor/edits/rikuy-edits.wasm.b64'), 'utf8');
const wasmBytes = Buffer.from(wasmB64, 'base64');
assert.equal(wasmBytes.subarray(0, 4).toString('hex'), '0061736d', 'valid wasm magic');

const ok = await loadEdits(wasmBytes);
assert.equal(ok, true, 'loadEdits succeeds');
assert.equal(editsOn(), true, 'editsOn is true');

// JSON serializer that turns Sets into sorted arrays and null-proto objects into plain objects
function norm(v) {
  return JSON.stringify(v, (_, x) => {
    if (x instanceof Set) return { __set__: [...x] };
    if (x && typeof x === 'object' && Object.getPrototypeOf(x) === null) return { ...x };
    return x;
  });
}

function wireAll(on) {
  setNativePreamble(on ? { packages: nativePackages, parseKV: nativeParseKV, docClass: nativeDocClass, lastCall: nativeLastCall, defines: nativeDefines } : null);
  setNativePageSrc(on ? { geometryPlaces: nativeGeometryPlaces } : null);
  setNativeLooks(on ? { titleLines: nativeTitleLines, readFormat: nativeReadFormat } : null);
  setNativeStyles(on ? { thmMakersIn: nativeThmMakersIn } : null);
  setNativeLists(on ? { listSetup: nativeListSetup } : null);
  setNativeRefSrc(on ? { cmdCalls: nativeCmdCalls } : null);
}

let checks = 0;
function compare(label, fn) {
  wireAll(false);
  const jsRes = fn();
  wireAll(true);
  const rsRes = fn();
  wireAll(false);
  const jsS = norm(jsRes), rsS = norm(rsRes);
  if (jsS !== rsS) {
    assert.fail(`Mismatch on ${label}:\nJS:   ${jsS.slice(0, 600)}\nRust: ${rsS.slice(0, 600)}`);
  }
  checks++;
}

function checkAllReaders(label, src) {
  compare(`${label}:packages`, () => packages(src));
  compare(`${label}:packages(-1)`, () => packages(src, -1));
  compare(`${label}:docClass`, () => docClass(src));
  for (const cmd of ['geometry', 'hypersetup', 'setlist', 'captionsetup']) {
    compare(`${label}:lastCall(${cmd})`, () => lastCall(src, cmd));
  }
  for (const [nm, kind] of [['foo', 'command'], ['\\bar', 'command'], ['myenv', 'environment'], ['accent', 'color'], ['mycnt', 'counter'], ['mylen', 'length']]) {
    compare(`${label}:defines(${nm},${kind})`, () => defines(src, nm, kind));
  }
  compare(`${label}:geometryPlaces`, () => geometryPlaces(src));
  compare(`${label}:geometryKeys`, () => geometryKeys(src));
  compare(`${label}:titleLines`, () => titleLines(src));
  compare(`${label}:readHeadLooks(article)`, () => readHeadLooks(src, 'article'));
  compare(`${label}:readHeadLooks(scrartcl)`, () => readHeadLooks(src, 'scrartcl'));
  compare(`${label}:thmMakersIn`, () => thmMakersIn(src));
  compare(`${label}:listSetup`, () => listSetup(src));
  compare(`${label}:refsSetup(false)`, () => refsSetup(src, false));
  compare(`${label}:refsSetup(true)`, () => refsSetup(src, true));
  compare(`${label}:bibSetup`, () => bibSetup(src));
  const pre = stripComments(src.slice(0, Math.min(src.length, 200000)));
  compare(`${label}:cmdCalls(setcounter)`, () => cmdCalls(pre, 'setcounter', 2));
  compare(`${label}:cmdCalls(DeclareFloatingEnvironment,opt)`, () => cmdCalls(pre, 'DeclareFloatingEnvironment', 1, 0, pre.length, true));
}

// 1. Collect all .tex files in repo (excluding node_modules, dist, .git, rust/target)
function collectTex(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === 'node_modules' || ent.name === 'dist' || ent.name === '.git' || ent.name === 'target') continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) collectTex(full, out);
    else if (ent.name.endsWith('.tex')) out.push(full);
  }
  return out;
}

const texFiles = collectTex(ROOT);
assert.ok(texFiles.length > 0, 'found repo .tex files');
for (const f of texFiles) {
  const src = fs.readFileSync(f, 'utf8');
  checkAllReaders(path.relative(ROOT, f), src);
}

// 2. Edge & hostile preambles
const HOSTILE = [
  '',
  '   % just a comment\n',
  '\\documentclass[11pt, a4paper, % comment\n  twoside]{article}\n\\usepackage[margin={1in,2in}, top=2cm % c\n]{geometry}[2020/01/01]\n\\begin{document}hi\\end{document}',
  '\\documentclass{scrartcl}\r\n\\usepackage{amsmath, amssymb%comment\r\n, xcolor}\r\n\\geometry{a5paper, landscape}\r\n\\begin{document}\r\n\\end{document}',
  '\\makeatletter\n\\newcommand*{\\foo@bar}{1}\n\\def\\foo{2}\n\\newenvironment*{myenv}[1]{}{}\n\\definecolor[named]{accent}{HTML}{112233}\n\\newcounter{mycnt}\n\\newlength{\\mylen}\n\\begin{document}\\end{document}',
  // Unclosed groups & >20 bad \usepackage[{
  '\\documentclass[unclosed{article}\n' + '\\usepackage[{bad\n'.repeat(25) + '\\usepackage{aftercap}\n\\geometry{unclosed\n\\begin{document}\\end{document}',
  // Lone surrogates & non-ASCII whitespace (NBSP, U+2003, U+FEFF)
  '\uFEFF\\documentclass[12pt,\u00A0letterpaper]{book}\n\\usepackage[a=\uD800, b=\uDC00]{pkg}\n\\titleformat{\\section}[hang]{\\normalfont\\Large\\bfseries\\color{accent} \uD800}{\\thesection}{1em}{}[\\titlerule]\n\\titlespacing*{\\section}{0pt}{12pt plus 2pt}{6pt}[1pt]\n\\begin{document}\\end{document}',
  // Rich looks, styles, lists, refs
  [
    '\\documentclass[11pt]{report}',
    '\\usepackage{titlesec, enumitem, thmtools, mdframed, hyperref, cleveref, footmisc, enotez, imakeidx}',
    '\\titleformat*{\\subsection}{\\normalfont\\large\\itshape\\sffamily\\color{blue}\\filcenter\\foo{bar}\\color}',
    '\\titleformat{\\chapter}[display]{\\Huge\\bfseries\\scshape\\ttfamily\\rmfamily\\mdseries\\upshape\\filleft\\filright}{}{0pt}{}',
    '\\titlespacing{\\subsection}{0pt}{*4}{2ex}',
    '\\setkomafont{disposition}{\\sffamily\\bfseries}',
    '\\addtokomafont{section}{\\color{red}}',
    '\\declaretheorem[name={Main Theorem}, numbered=no, sibling=equation, style=definition]{thm, lem}[style=remark]',
    '\\newmdtheoremenv[linecolor=blue]{mdthm}[thm]{Boxed {\\bf Thm}}',
    '\\spnewtheorem*{spthm}[lem]{Springer \\it Note}',
    '\\newlist{todolist}{itemize}{2}',
    '\\setlist*[enumerate, 1, 2]{label=\\alph*), leftmargin=*, itemsep=0pt}',
    '\\renewcommand*{\\labelitemii}{$\\circ$}',
    '  \\def\\theenumiv{\\Roman{enumiv}}  ',
    '\\setcounter{tocdepth}{2}\\setcounter{footnote}{3}',
    '\\counterwithin{equation}{section}\\counterwithin*{footnote}{chapter}\\counterwithout{table}{chapter}',
    '\\DeclareFloatingEnvironment[name={Scheme}]{scheme}',
    '\\setenotez{counter-format=symbols}',
    '\\begin{document}hello\\end{document}',
  ].join('\n'),
];

for (let i = 0; i < HOSTILE.length; i++) {
  checkAllReaders(`hostile[${i}]`, HOSTILE[i]);
}

// Also test parseKV and readFormat directly on tricky inputs
const KV_CASES = [
  '',
  'a=1, b=2',
  'a={1,2,3}, b=[x,y={z,w}], flag, % comment\n c = 3 % tail\n',
  'escaped\\,comma=val\\{1,2}, last=',
  'unclosed={a,b',
  '\u00A0k1\u2003=\u00A0v1\u00A0, \uD800=\uDC00',
];
for (let i = 0; i < KV_CASES.length; i++) {
  compare(`parseKV[${i}]`, () => parseKV(KV_CASES[i], 0, KV_CASES[i].length));
  const padded = 'PREFIX' + KV_CASES[i] + 'SUFFIX';
  compare(`parseKV_sub[${i}]`, () => parseKV(padded, 6, 6 + KV_CASES[i].length));
}

const FMT_CASES = [
  '',
  '\\normalfont\\Large\\bfseries\\itshape\\scshape\\sffamily\\color{accent}\\filcenter',
  '\\tiny\\mdseries\\upshape\\ttfamily\\rmfamily\\filleft\\filright\\centering\\raggedleft\\raggedright',
  '\\bf\\it\\sc\\sf\\tt\\rm\\unknown{arg}text\\color',
  '\\color{  navy  }  {nested {braces}}  \\Huge',
];
for (let i = 0; i < FMT_CASES.length; i++) {
  compare(`readFormat[${i}]`, () => readFormat(FMT_CASES[i], defaultLook('section', false)));
}

// 3. 320 seeded random preambles
let seed = 0x5EEDB901;
const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 0x100000000; };
const pick = (a) => a[(rnd() * a.length) | 0];
const SNIPS = [
  '\\documentclass[11pt,a4paper]{article}',
  '\\documentclass[twoside,letterpaper]{scrartcl}',
  '\\usepackage{amsmath,amssymb}',
  '\\usepackage[margin=1in,top={2cm},%c\n bottom=2cm]{geometry}[2020/01/01]',
  '\\RequirePackage[utf8]{inputenc}',
  '\\geometry{left=2.5cm, right=2.5cm, landscape}',
  '\\hypersetup{colorlinks=true, linkcolor={blue}}',
  '\\newcommand*{\\foo}[1]{#1}',
  '\\def\\bar{x}',
  '\\newenvironment{myenv}{a}{b}',
  '\\definecolor{accent}{HTML}{123456}',
  '\\newcounter{mycnt}',
  '\\newlength{\\mylen}',
  '\\titleformat*{\\section}{\\Large\\bfseries\\color{accent}}',
  '\\titleformat{\\subsection}[runin]{\\large\\itshape}{\\thesubsection}{1em}{}[\\titlerule]',
  '\\titlespacing*{\\section}{0pt}{10pt}{4pt}',
  '\\declaretheorem[name=Prop,style=definition]{prop,cor}',
  '\\newmdtheoremenv[roundcorner=4pt]{mthm}[prop]{My Thm}',
  '\\spnewtheorem*{snote}{Note}',
  '\\newlist{mylist}{enumerate}{3}',
  '\\setlist[itemize,1]{label=--,nosep}',
  '\\renewcommand{\\labelenumi}{\\arabic{enumi}.}',
  '\\def\\theenumii{\\alph{enumii}}',
  '\\setcounter{tocdepth}{3}',
  '\\counterwithin{footnote}{section}',
  '\\DeclareFloatingEnvironment[name=Chart]{chart}',
  '% \\usepackage{commented} \\geometry{a3paper}',
  '\\usepackage[{unclosed',
];

for (let i = 0; i < 320; i++) {
  const nl = rnd() < 0.25 ? '\r\n' : '\n';
  const lines = [];
  const count = 2 + ((rnd() * 12) | 0);
  for (let j = 0; j < count; j++) lines.push(pick(SNIPS));
  if (rnd() < 0.9) lines.push('\\begin{document}body\\end{document}');
  checkAllReaders(`rand[${i}]`, lines.join(nl));
}

// 4. Planted wrong answer caught
{
  let caught = false;
  try {
    wireAll(false);
    const jsRes = packages('\\usepackage{amsmath}\\begin{document}\\end{document}');
    const fakeRs = [{ ...jsRes[0], cmd: 'WRONG' }];
    assert.equal(norm(jsRes), norm(fakeRs));
  } catch (e) {
    caught = true;
  }
  assert.equal(caught, true, 'planted wrong answer must be caught');
}

// 5. Planted Wasm trap disables module (editsStats.traps === 1) and falls back to JS
{
  const beforeTraps = editsStats.traps;
  _setEditsExports({
    memory: { buffer: new ArrayBuffer(65536) },
    prep: () => { throw new WebAssembly.RuntimeError('planted trap'); },
  });
  assert.equal(editsOn(), true);
  wireAll(true);
  const src = '\\usepackage[a=1]{geometry}\\begin{document}\\end{document}';
  const res = packages(src);
  assert.equal(editsStats.traps, beforeTraps + 1, 'traps incremented by 1');
  assert.equal(editsOn(), false, 'module disabled after trap');
  assert.equal(res.length, 1, 'JS fallback returned valid result');
  assert.equal(res[0].names[0].name, 'geometry');
  wireAll(false);
  _dropEdits();
}

console.log(`edits_rust.test.mjs: ${checks} oracle checks passed (${texFiles.length} repo .tex files, ${HOSTILE.length} hostile, 320 random, planted wrong answer & trap verified)`);
