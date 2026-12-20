// The incremental model build (src/model.js, incremental) against the full build it stands in for:
// after every edit of a random stream the model built from the last one is the model the full
// build makes from the same last model, value for value (the order of keys too), whether the edit
// took the fast path or not, with the same parts of each unit being one object (a footnote's mark
// is the atom in its text); and the same after keystrokes whose moved units no one read.
//   node test/incremental.test.mjs   (npm test's: short streams over every document, about 15 s)
//   INCR_FULL=1 node test/incremental.test.mjs [CORPUS_DIR]   (the long streams, every unit in
//   the offset guard; with a LaTeX-examples clone also every document of it: CI's corpus job)
import fs from 'fs';
import path from 'path';
import { buildModel, INCR, OFFSET_KEYS, sameModels, sharedParts } from '../src/model.js';
import { buildWordDoc } from '../src/wordast.js';

const root = new URL('..', import.meta.url).pathname;
let pass = 0, fail = 0;
const check = (name, ok, detail) => { if (ok) pass++; else { fail++; console.log('FAIL', name, detail === undefined ? '' : String(detail).slice(0, 800)); } };
const ser = (m) => JSON.stringify(m, (k, v) => (v instanceof Map ? [...v] : v instanceof Set ? [...v] : v));
const modelText = ser;
const first = (a, b) => { let k = 0; while (a[k] === b[k]) k++; return 'incremental ' + a.slice(Math.max(0, k - 150), k + 150) + '\n   full ' + b.slice(Math.max(0, k - 150), k + 150); };

let seed = 20261114;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
// what is typed: mostly letters and spaces (the fast path), and what must leave it (a citation, a
// reference, a footnote, a blank line, a brace, a $, a macro, a comment, a heading)
const TYPED = ['a', 'b', 'e', 'x', ' ', ' ', 'word ', 'Z', 'é', '😀', '--', "''", '``', '~', '\\textbf{b}', '\\emph{', '}', '{', '$x$', '$x^2', '\\(y\\)', '\\%', '\\&',
  '\\cite{k}', '\\ref{sec:1}', '\\label{new}', '\\footnote{n}', '\n', '\n\n', '% c\n', '\\section{S}', '\\newcommand{\\q}{Q}', '\\verb|v|', '$\\ref{x}$', '\\ldots{}', "\\'e", '\\\\'];

const PLAIN = ['a', 'e', 'n', 's', 't', ' ', 'the ', 'X', 'é', '.', ','];
let steps = 0, fast = 0, shareSteps = 0, shareFast = 0;
// (the documents whose every edit is meant to leave the fast path: R3's objects sit in a Form, its
// fields read the page, so each keystroke there is a full build. Their edits are compared with the
// full build as every other's; they only stay out of the share of edits the fast path takes, which
// the two batches' documents together would otherwise pull under its floor by their count alone)
const FULL_PATH_DOCS = new Set(['objects (R3): a cover page, fields, form fields, a wrapped figure, a bordered picture, a drawing']);
function stream(name, files, main, n) {
  const s0 = steps, f0 = fast;
  try { return streamOf(name, files, main, n); } finally { if (![...FULL_PATH_DOCS].some((d) => name.startsWith(d + ' '))) { shareSteps += steps - s0; shareFast += fast - f0; } }
}
function streamOf(name, files, main, n) {
  let cur = new Map(files);
  let prev;
  try { prev = buildModel({ files: cur, main }); } catch (e) { return; }
  let ok = 0;
  for (let k = 0; k < n; k++) {
    const t = cur.get(main);
    // a place inside one of the model's paragraphs of this file, now and then anywhere
    const ps = prev.blocks.filter((u) => u.f === main && u.items[0] && u.items[0].type === 'p');
    let at;
    if (ps.length && rnd() < 0.85) { const u = pick(ps); at = u.s + Math.floor(rnd() * (u.e - u.s + 1)); } else at = Math.floor(rnd() * (t.length + 1));
    const del = rnd() < 0.3 ? Math.floor(rnd() * 4) : 0;
    // (typing is mostly letters and spaces: three edits in four)
    const ins = rnd() < 0.15 && del ? '' : rnd() < 0.75 ? pick(PLAIN) : pick(TYPED);
    const next = new Map(cur);
    next.set(main, t.slice(0, at) + ins + t.slice(Math.min(t.length, at + del)));
    const before = INCR.reused;
    INCR.on = true;
    let a, b;
    try { a = buildModel({ files: next, main }, prev); } catch (e) { a = 'throws ' + e.message; }
    INCR.on = false;
    try { b = buildModel({ files: next, main }, prev); } catch (e) { b = 'throws ' + e.message; }
    INCR.on = true;
    steps++;
    if (INCR.reused > before) fast++;
    const sa = typeof a === 'string' ? a : ser(a), sb = typeof b === 'string' ? b : ser(b);
    if (sa !== sb) { check(name + ' edit ' + k + ' at ' + at + ' ' + JSON.stringify(ins) + ' -' + del + (INCR.reused > before ? ' (fast path)' : ' (full)'), false, first(sa, sb)); return; }
    if (typeof a !== 'string' && a.blocks.some((u, j) => sharedParts(u) !== sharedParts(b.blocks[j]))) { const i = a.blocks.findIndex((u, j) => sharedParts(u) !== sharedParts(b.blocks[j])); check(name + ' edit ' + k + ': the parts unit ' + i + ' shares', false, sharedParts(a.blocks[i]) + ' | full: ' + sharedParts(b.blocks[i])); return; }
    ok++;
    if (typeof b === 'string') return;
    prev = a; cur = next;
  }
  // (a fresh build, with no last model, is not compared: its table of contents lists the headings of
  // its own first pass, a chained build's those of the model before, as Builder.flow does it)
  return ok;
}

const docs = [];
const add = (dir, main) => { const files = new Map(); for (const n of fs.readdirSync(dir)) if (/\.(tex|bib)$/.test(n)) files.set(n, fs.readFileSync(path.join(dir, n), 'utf8')); docs.push([dir.replace(root, ''), files, main]); };
for (const d of ['dev/bench/long', 'dev/bench/sample', 'dev/bench/lua', 'dev/bench/heavy', 'sample']) add(path.join(root, d), 'main.tex');
// what the Styles batch (B4) draws: headings run into their paragraph (\paragraph, titlesec's
// runin), a paragraph style of the document's own, theorems of thmtools, headings with a look
{
  const body = [];
  for (let k = 0; k < 12; k++) body.push('\\section{Part ' + k + '}', '', 'Opening words of part ' + k + ' with \\textbf{bold} and $x_' + k + '$ in it.', '',
    '\\paragraph{Run in ' + k + '} The paragraph the heading runs into, with plain words that go on for a while.', '',
    '\\subparagraph{Deeper} Another run in paragraph, typed into.', '',
    '\\begin{note}A paragraph in the document\'s own style.\n\nIts second paragraph.\\end{note}', '',
    '\\begin{theorem}[Name]A theorem\'s text.\\end{theorem}', '', '\\begin{lemma}A lemma.\\end{lemma}', '',
    'Closing words of part ' + k + ', plain and long enough to type in.', '');
  docs.push(['styles (B4)', new Map([['main.tex', '\\documentclass{article}\n\\usepackage{amsthm,thmtools,xcolor,titlesec}\n\\titleformat{\\subsection}[runin]{\\bfseries}{\\thesubsection}{1em}{}\n' +
    '\\declaretheorem[name=Theorem]{theorem}\n\\declaretheorem[sibling=theorem]{lemma}\n\\newenvironment{note}{\\par\\itshape\\color{blue}}{\\par}\n\\setcounter{secnumdepth}{5}\n\\begin{document}\n' +
    body.join('\n') + '\n\\subsection{Run in by titlesec} Its paragraph, plain.\n\n\\end{document}\n']]), 'main.tex']);
}

docs.push(['pictures (B8)', new Map([['main.tex', '\\documentclass{article}\n\\usepackage{graphicx,wrapfig,caption,subcaption,tcolorbox}\n\\begin{document}\n' +
  'Words before a picture \\includegraphics[width=1cm]{a.png} and after it, in one paragraph.\n\n' +
  'A \\scalebox{1.5}{scaled} word and a \\rotatebox{90}{turned} one.\n\n' +
  '\\begin{wrapfigure}{r}{0.4\\textwidth}\n\\centering\n\\includegraphics[width=\\linewidth]{b.png}\n\\caption{Wrapped}\n\\end{wrapfigure}\n' +
  'The paragraph the figure wraps, plain and long enough to go on beside it for a while.\n\nThe next paragraph, still beside it.\n\n' +
  '\\begin{center}\n\\includegraphics[width=3cm]{c.png}\n\\captionof{figure}{A caption of its own}\n\\end{center}\n\n' +
  '\\begin{figure}[h]\n\\begin{minipage}{0.45\\linewidth}\\includegraphics[width=\\linewidth]{d.png}\\end{minipage}\\hfill\n' +
  '\\begin{subfigure}{0.45\\linewidth}\\includegraphics[width=\\linewidth]{e.png}\\caption{Sub}\\end{subfigure}\n\\caption{Two}\n\\end{figure}\n\n' +
  '\\begin{tcolorbox}[width=0.6\\linewidth,center]A boxed paragraph.\\end{tcolorbox}\n\nLast plain paragraph after the box.\n\\end{document}\n'], ['a.png', ''], ['b.png', ''], ['c.png', ''], ['d.png', ''], ['e.png', '']]), 'main.tex']);
// what the References batch (B9) draws from the whole document: the contents (tocdepth, a short
// title, \addcontentsline), the lists of figures and tables, footnotes in their style, endnotes,
// citations and the bibliography, index entries and the index, every one with plain words to type
// before and after it
{
  const body = ['\\tableofcontents', '\\listoffigures', '\\listoftables', ''];
  for (let k = 0; k < 6; k++) body.push('\\section[Short ' + k + ']{Section ' + k + '}', 'Plain words of section ' + k + ' to type in, long enough to go on.', '',
    'A footnote\\footnote{Note ' + k + '.} and an endnote\\endnote{End ' + k + '.} and \\citet{knuth84} with an entry\\index{entry ' + k + '!sub|textbf}.', '',
    '\\begin{figure}[htbp]\n\\centering\nX\n\\caption[Cap ' + k + ']{A caption ' + k + '}\\label{fig:' + k + '}\n\\end{figure}', '',
    '\\begin{table}[htbp]\n\\caption{Table ' + k + '}\nT\n\\end{table}', '',
    '\\section*{Starred ' + k + '}\n\\addcontentsline{toc}{section}{Starred ' + k + '}', 'More plain words after it, typed into as well.', '');
  body.push('\\printendnotes', '\\bibliographystyle{plainnat}', '\\bibliography{refs}', '\\printindex');
  docs.push(['references (B9)', new Map([['main.tex', '\\documentclass{article}\n\\usepackage{natbib,enotez,imakeidx}\n\\makeindex\n\\setcounter{tocdepth}{1}\n\\renewcommand{\\thefootnote}{\\roman{footnote}}\n\\counterwithin*{footnote}{section}\n\\begin{document}\n' +
    body.join('\n') + '\n\\end{document}\n'], ['refs.bib', '@book{knuth84, author={Donald Knuth}, title={The TeXbook}, year=1984}\n']]), 'main.tex']);
}
docs.push(['objects (R3): a cover page, fields, form fields, a wrapped figure, a bordered picture, a drawing', new Map([['main.tex', '\\documentclass{article}\n\\usepackage{titling,lastpage,scrtime,hyperref,graphicx,wrapfig,xcolor,tikz}\n\\title{The \\textbf{Title}}\n\\author{Ann \\and Bob}\n\\begin{document}\n\\begin{Form}\n' +
  '\\begin{titlepage}\n\\centering\n\\vspace*{\\fill}\n{\\Huge\\bfseries \\thetitle{}\\par}\n{\\Large \\theauthor{}\\par}\n\\vspace*{\\fill}\n\\end{titlepage}\n\\section{One}\nPage \\thepage{} of \\pageref{LastPage}, section \\thesection{}, \\jobname{} at \\thistime{}.\n\n' +
  'Name \\TextField[name=text1, width=4cm]{Who} and \\CheckBox[name=check1, checked]{Agree} or \\ChoiceMenu[combo, name=combo1, width=4cm]{}{One,Two}.\n\n' +
  '\\begin{wrapfigure}{r}{0.4\\linewidth}\n\\centering\n{\\setlength{\\fboxsep}{0pt}\\setlength{\\fboxrule}{1.5pt}\\color{red}\\fbox{\\includegraphics[width=\\linewidth]{a.png}}}\n\\end{wrapfigure}\nWords beside the figure, typed in and changed.\n\n' +
  '\\begin{center}\n\\begin{tikzpicture}\n\\draw[thick] (0,0) rectangle (3,2);\n\\end{tikzpicture}\n\\end{center}\n\n\\section{Two}\nLast words \\thesection{}.\n\\end{Form}\n\\end{document}\n']]), 'main.tex']);
docs.push(['paragraph settings (B2)', new Map([['main.tex', '\\documentclass{article}\n\\usepackage{setspace}\n\\begin{document}\nFirst plain paragraph, typed in.\n\n\\onehalfspacing\nA paragraph after one and a half spacing.\n\nAnother after it.\n\n' +
  '\\doublespacing\n\\centering\nCentred from here on, plain.\n\nStill centred, the next paragraph.\n\n\\hangindent=1cm\\hangafter=1 A hanging paragraph with words.\n\nKept with the next\\nopagebreak\n\nLast plain words.\n\\end{document}\n']]), 'main.tex']);
// (R2) the title block with a subtitle and two authors, a picture bullet and a list's own indents,
// colour links, a Code block and a run in heading with a float before its paragraph
docs.push(['font, lists and styles (R2)', new Map([['main.tex', '\\documentclass{article}\n\\usepackage{enumitem,graphicx,xcolor,hyperref}\n\\title{Main\\\\[0.5ex]\\large The sub}\n\\author{Ann \\and Bob}\n\\hypersetup{colorlinks,linkcolor=blue}\n\\begin{document}\n\\maketitle\nFirst paragraph, typed in, see \\ref{a}.\n\n' +
  '\\begin{itemize}[label={\\includegraphics[height=1.6ex]{dot.png}},leftmargin=3em,labelsep=1em]\n  \\item One item\\label{a}\n  \\begin{itemize}\n    \\item Nested item\n  \\end{itemize}\n\\end{itemize}\n\n\\begin{verbatim}\nSome code here.\n\\end{verbatim}\n\n' +
  '\\paragraph{Lead}\n\n\\begin{figure}[h]\n\\centering\n\\fbox{F}\n\\caption{Cap}\n\\end{figure}\n\nRuns in after the float, with \\culine{rgb,255:red,231;green,84;blue,128}{a line}.\n\nLast plain paragraph.\n\\end{document}\n']]), 'main.tex']);
// (R1) the page's and the paragraphs' leftovers: hand written marks, a paragraph without line
// numbers, landscape pages, a tabbing (its \= read again), fills, a title for the header
docs.push(['page and paragraph leftovers (R1)', new Map([['main.tex', '\\documentclass{article}\n\\usepackage{lineno,pdflscape}\n\\linenumbers\n\\pagestyle{myheadings}\n\\title{A Title}\n\\makeatletter\\let\\thetitle\\@title\\makeatother\n\\begin{document}\n\\markboth{Left}{Right}\nFirst plain paragraph, typed in.\n\n' +
  '\\begin{nolinenumbers}\nNo numbers here, plain words.\n\\end{nolinenumbers}\n\n\\begin{landscape}\nA wide paragraph on its own page.\n\nAnother one there.\n\\end{landscape}\n\n\\begin{tabbing}\n\\hspace{2cm}\\=\\hspace{3cm}\\=\\kill\nName\\>Value\\>Note\\\\\nAlpha \\> Beta \\> Gamma\n\\end{tabbing}\n\n' +
  'Left \\hfill Right and Fig.~5 with a label\\label{x} here.\n\n\\markright{Later}\nLast plain words.\n\\end{document}\n']]), 'main.tex']);
docs.push(['a LaTeX paragraph (its groups)', new Map([['main.tex', '\\documentclass{article}\n\\begin{document}\nFirst paragraph, typed in.\n\n% rikuy: latex\n{\\bfseries bold} raw and {\\itshape more {nested}} words\n\nLast plain paragraph.\n\\end{document}\n']]), 'main.tex']);
const corpus = process.argv[2], FULL = process.env.INCR_FULL === '1' || !!corpus, repoDocs = docs.length;
if (corpus) {
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (e.name.startsWith('.')) continue; const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.tex')) { const t = fs.readFileSync(p, 'utf8'); if (/\\documentclass/.test(t)) add(path.dirname(p), e.name); } } };
  walk(corpus);
}
// (R1 review M1) tabbings far down a file: each read again by itself, so a keystroke before them
// leaves the incremental build equal to the full one and every letter after a \= in place
{
  const tb = (k) => '\\begin{tabbing}\nName' + k + '\\=Value\\=Note\\kill\nName\\>Value\\>Note\\\\\nAlpha \\> Beta \\> Gamma\n\\end{tabbing}\n\n';
  const t0 = '\\documentclass{article}\n\\begin{document}\nFirst plain paragraph typed in.\n\n' + ('%' + 'x'.repeat(98) + '\n').repeat(3000) + Array.from({ length: 10 }, (_, k) => tb(k)).join('') + 'End.\n\\end{document}\n';
  const prev = buildModel({ files: new Map([['main.tex', t0]]), main: 'main.tex' });
  const at = t0.indexOf('typed in') + 5, t1 = t0.slice(0, at) + 'x' + t0.slice(at);
  const was = INCR.reused;
  const a = buildModel({ files: new Map([['main.tex', t1]]), main: 'main.tex' }, prev);
  const fastPath = INCR.reused > was;
  INCR.on = false;
  const b = buildModel({ files: new Map([['main.tex', t1]]), main: 'main.tex' }, prev);
  INCR.on = true;
  const cells = (m) => m.blocks.filter((u) => u.items[0] && u.items[0].tab).map((u) => u.items.map((it) => (it.inl || []).map((c) => (c.kids || []).map((x) => x.t || '').join('')).join('|')).join('/'));
  check('a keystroke before ten tabbings far down: the incremental build is the full one (' + (fastPath ? 'fast path' : 'full') + ')', sameModels(a, b));
  check('and every letter after a \\= is in place in both', cells(b).length === 10 && cells(b).every((x, k) => x === 'Name' + k + '|Value|Note/Name|Value|Note/Alpha |Beta |Gamma ') && JSON.stringify(cells(a)) === JSON.stringify(cells(b)), cells(b).slice(-1));
}
// (the short run: every document, fewer edits, the 120 KB paper the fewest; each edit there is
// two full builds and two serialisations)
let failsBefore = fail;
docs.forEach(([name, files, main], i) => {
  const big = name.includes('long') || name.includes('sample') || name.includes('styles') || name.includes('pictures') || name.includes('references');
  stream(name + ' ' + main, files, main, i >= repoDocs ? 16 : FULL ? (big ? 800 : 400) : name.includes('dev/bench/long') ? 25 : 80);
});
// (the streams must meet the fast path often enough to test it: at least 1 edit in 40. The
// share is the luck of the streams, which go where the last model's paragraphs are: on
// 2026-11-20 the long run took it 334 times in 7600 edits, and 356 times with the sources of
// f5bb84d, where the floor of 1 in 20 was set over fewer documents; the documents added since
// (B9, R1, R2, the LaTeX paragraph) are mostly what the fast path leaves to the full build. Where
// it must be taken is checked exactly below.)
check('every edit of every stream: the incremental model is the full build\'s (' + steps + ' edits, ' + fast + ' on the fast path, ' + docs.length + ' documents)', fail === failsBefore && shareFast > shareSteps / 40, [steps, fast, shareSteps, shareFast]);
// The fast path taken where it should be, whatever the streams pick: a keystroke in the middle of
// each paragraph of each repository document, against the count of 2026-11-20 (the same as with
// the sources of f5bb84d, task 53's, for every document both read alike; R1's two were full builds
// then). A change that sends such keystrokes to the full build fails here.
{
  // (2026-11-25: paragraphs with citations, cross references, labels, logos and links take it too,
  // dev/bench/long's 188 of 191 where 99 did)
  const FLOOR = { 'dev/bench/long': [188, 191], 'dev/bench/sample': [6, 13], 'dev/bench/lua': [4, 5], 'dev/bench/heavy': [1, 3], sample: [6, 14], 'styles (B4)': [49, 85], 'pictures (B8)': [3, 6],
    'references (B9)': [6, 18], 'paragraph settings (B2)': [4, 8], 'font, lists and styles (R2)': [2, 4], 'page and paragraph leftovers (R1)': [2, 7], 'a LaTeX paragraph (its groups)': [2, 2] };
  const got = {};
  for (const [name, files, main] of docs.slice(0, repoDocs)) {
    if (!FLOOR[name]) continue;
    const src = files.get(main), m = buildModel({ files, main });
    let n = 0, f = 0;
    for (const u of m.blocks) {
      if (u.f !== main || !u.items[0] || u.items[0].type !== 'p') continue;
      const at = (u.s + u.e) >> 1, next = new Map(files);
      next.set(main, src.slice(0, at) + 'x' + src.slice(at));
      const r0 = INCR.reused;
      buildModel({ files: next, main }, m);
      n++; if (INCR.reused > r0) f++;
    }
    got[name] = [f, n];
  }
  // (INCR_COUNTS=1 prints the counts, for a change that moves a floor)
  if (process.env.INCR_COUNTS) console.log(JSON.stringify(got));
  const short = Object.keys(FLOOR).filter((k) => !got[k] || got[k][0] < FLOOR[k][0]);
  check('a keystroke in the middle of each paragraph takes the fast path at least as often as on 2026-11-25 (' + Object.values(got).reduce((x, [f]) => x + f, 0) + ' of ' + Object.values(got).reduce((x, [, n]) => x + n, 0) + ')', !short.length, JSON.stringify(short.map((k) => [k, got[k], FLOOR[k]])));
}
// Enter and a Backspace at a paragraph's start, as the page writes them: a paragraph split at a
// space in its middle (the space made a blank line), and two paragraphs joined (the blank lines
// between them made a space). Each on every paragraph of each repository document, the
// incremental model against the full build, and taken by the fast path at least as often as on
// 2026-11-25 (none was before: dev/bench/long's 191 splits and 150 joins were full builds).
{
  const FLOOR = { 'dev/bench/long': [191, 150], 'dev/bench/sample': [7, 0], 'dev/bench/lua': [5, 4], sample: [7, 0], 'styles (B4)': [49, 0], 'references (B9)': [6, 0], 'paragraph settings (B2)': [4, 0] };
  const got = {}, bad = [];
  for (const [name, files, main] of docs.slice(0, repoDocs)) {
    if (!FLOOR[name]) continue;
    const src = files.get(main), m = buildModel({ files, main });
    const one = (t, what) => {
      const next = new Map(files);
      next.set(main, t);
      const r0 = INCR.reused;
      const a = buildModel({ files: next, main }, m);
      const took = INCR.reused > r0;
      INCR.on = false;
      const b = buildModel({ files: next, main }, m);
      INCR.on = true;
      if (!sameModels(a, b)) bad.push(name + ' ' + what);
      return took;
    };
    let split = 0, join = 0;
    for (const u of m.blocks) {
      if (u.f !== main || !u.items[0] || u.items[0].type !== 'p') continue;
      const sp = src.indexOf(' ', (u.s + u.e) >> 1);
      if (!(sp > 0 && sp < u.e)) continue;
      // (the space made the blank line; and as the page's Enter writes it, before the space)
      if (one(src.slice(0, sp) + '\n\n' + src.slice(sp + 1), 'split at ' + sp) & one(src.slice(0, sp) + '\n\n' + src.slice(sp), 'split before ' + sp)) split++;
    }
    for (let i = 0; i + 1 < m.blocks.length; i++) {
      const u = m.blocks[i], v = m.blocks[i + 1];
      if (u.f !== main || v.f !== main || !/^[ \t]*\n[ \t]*\n\s*$/.test(src.slice(u.e, v.s))) continue;
      // (the whole space between them made one; and as the page's Backspace writes it, the blank
      // line alone, the spaces around it left)
      const nl = src.indexOf('\n', u.e), nl2 = src.indexOf('\n', nl + 1);
      if (one(src.slice(0, u.e) + ' ' + src.slice(v.s), 'join at ' + u.e) & one(src.slice(0, nl) + ' ' + src.slice(nl2 + 1), 'join of the blank line at ' + nl)) join++;
    }
    got[name] = [split, join];
  }
  if (process.env.INCR_COUNTS) console.log(JSON.stringify(got));
  check('Enter and Backspace joining paragraphs: the incremental model is the full build\'s', !bad.length, bad.slice(0, 5).join('; '));
  const short = Object.keys(FLOOR).filter((k) => !got[k] || got[k][0] < FLOOR[k][0] || got[k][1] < FLOOR[k][1]);
  check('and they take the fast path at least as often as on 2026-11-25 (' + JSON.stringify(got['dev/bench/long']) + ' on dev/bench/long)', !short.length, JSON.stringify(short.map((k) => [k, got[k], FLOOR[k]])));
}
console.log('edits ' + steps + ', on the fast path ' + fast + ', documents ' + docs.length);

// every numeric field of a model that moves with the text before it is a name OFFSET_KEYS holds: a
// field a change to the model adds (B2's ps, pe, vs, ve were the first) and leaves out would be
// left behind by the moved units, so it fails here by name before any stream finds it
{
  const moved = new Set();
  const walk = (a, b, k, D) => {
    if (typeof a === 'number' && typeof b === 'number') { if (b - a === D && a !== b) moved.add(k); return; }
    if (!a || !b || typeof a !== 'object') return;
    if (Array.isArray(a)) { for (let i = 0; i < Math.min(a.length, b.length); i++) walk(a[i], b[i], k, D); return; }
    for (const key of Object.keys(a)) walk(a[key], b[key], key, D);
  };
  // (a comment line before each unit of the main file, at the start of its line: every unit of
  // the repository's documents in the long run, 24 spread over each in the short one, eight over
  // each of the corpus's)
  for (const [name, files, main] of docs) {
    const t = files.get(main);
    let m;
    try { m = buildModel({ files, main }); } catch (e) { continue; }
    let us = m.blocks.filter((u) => u.f === main && u.s > 0);
    const cap = docs.findIndex((d) => d[0] === name) >= repoDocs ? 8 : FULL ? Infinity : 24;
    if (us.length > cap) us = us.filter((u, k) => k % Math.ceil(us.length / cap) === 0);
    for (const u of us) {
      const j = t.lastIndexOf('\n', u.s - 1) + 1, ins = '%XXXX\n', next = new Map(files);
      next.set(main, t.slice(0, j) + ins + t.slice(j));
      let b;
      try { b = buildModel({ files: next, main }); } catch (e) { continue; }
      walk(m.blocks, b.blocks, '', ins.length);
    }
  }
  const missing = [...moved].filter((k) => !OFFSET_KEYS.has(k) && k !== 'map' && k !== 'nest');
  check('every field of the models\' units that moves with the text is one OFFSET_KEYS names (' + [...moved].sort().join(' ') + ')', !missing.length, 'not named: ' + missing.join(' '));
}

// what Pictures (B8) draws: a picture inside a paragraph, \scalebox and \rotatebox, a wrapfigure
// with the paragraphs it wraps, \captionof in a center, minipages and subfigures sharing a line,
// a tcolorbox of a width

for (const [what, needle, fastWanted] of [['a paragraph with a picture in it', 'Words before a picture', false], ['a paragraph with \\scalebox', 'scaled} word', false],
  ['the paragraph a wrapfigure wraps', 'The paragraph the figure wraps', true], ['the next paragraph beside it', 'The next paragraph, still', true],
  ['a \\captionof\'s caption', 'A caption of its own', false], ['a boxed paragraph', 'A boxed paragraph', false], ['the paragraph after the box', 'Last plain paragraph', true]]) {
  const [, files] = docs.find(([n]) => n.startsWith('pictures'));
  const t = files.get('main.tex'), prev = buildModel({ files, main: 'main.tex' });
  const at = t.indexOf(needle) + 3, next = new Map(files);
  next.set('main.tex', t.slice(0, at) + 'xy' + t.slice(at));
  const before = INCR.reused;
  const a = buildModel({ files: next, main: 'main.tex' }, prev);
  const fast = INCR.reused > before;
  INCR.on = false; const b = buildModel({ files: next, main: 'main.tex' }, prev); INCR.on = true;
  check('typing in ' + what + ': the full build\'s model, ' + (fastWanted ? 'on the fast path' : 'by the full build'), ser(a) === ser(b) && fast === fastWanted, [fast, ser(a) === ser(b) ? '' : first(ser(a), ser(b))]);
}

// the paragraph settings of B2 that reach a later paragraph: line spacing declared in the body,
// \centering before a paragraph, a hanging indent and \nopagebreak in one

for (const [what, needle, fastWanted] of [['a paragraph that opens with \\onehalfspacing (the declaration is its own)', 'A paragraph after one', false], ['the paragraph after it, one and a half spaced', 'Another after it', true],
  ['a paragraph that opens with \\centering', 'Centred from here', false], ['the centred paragraph after it', 'Still centred', true],
  ['a paragraph with \\hangindent', 'A hanging paragraph', false], ['a paragraph with \\nopagebreak', 'Kept with the next', false], ['the last paragraph', 'Last plain', true]]) {
  const [, files] = docs.find(([n]) => n.startsWith('paragraph settings'));
  const t = files.get('main.tex'), prev = buildModel({ files, main: 'main.tex' });
  const at = t.indexOf(needle) + 3, next = new Map(files);
  next.set('main.tex', t.slice(0, at) + 'xy' + t.slice(at));
  const before = INCR.reused;
  const a = buildModel({ files: next, main: 'main.tex' }, prev);
  const fast = INCR.reused > before;
  INCR.on = false; const b = buildModel({ files: next, main: 'main.tex' }, prev); INCR.on = true;
  check('typing in ' + what + ': the full build\'s model, ' + (fastWanted ? 'on the fast path' : 'by the full build'), ser(a) === ser(b) && fast === fastWanted, [fast, ser(a) === ser(b) ? '' : first(ser(a), ser(b))]);
}

// typing in each construct of the Styles document, once: equal to the full build, and on the fast
// path where the paragraph is plain (a paragraph a heading runs into is; a paragraph style's or a
// theorem's paragraph is inside an environment, which takes the full build)
{
  const [, files] = docs.find(([n]) => n.startsWith('styles'));
  const t = files.get('main.tex'), prev = buildModel({ files, main: 'main.tex' });
  for (const [what, needle, fastWanted] of [['a paragraph \\paragraph runs into', 'The paragraph the heading runs into', true], ['a paragraph \\subparagraph runs into', 'Another run in paragraph', true],
    ['a paragraph titlesec\'s runin runs into', 'Its paragraph, plain', true], ['a paragraph of the document\'s own style', 'in the document\'s own style', false], ['a theorem', 'A theorem\'s text', false], ['a plain paragraph after a heading', 'Opening words of part 3', true]]) {
    const at = t.indexOf(needle) + 4, next = new Map(files);
    next.set('main.tex', t.slice(0, at) + 'xy' + t.slice(at));
    const before = INCR.reused;
    const a = buildModel({ files: next, main: 'main.tex' }, prev);
    const fast = INCR.reused > before;
    INCR.on = false; const b = buildModel({ files: next, main: 'main.tex' }, prev); INCR.on = true;
    check('typing in ' + what + ': the full build\'s model, ' + (fastWanted ? 'on the fast path' : 'by the full build'), ser(a) === ser(b) && fast === fastWanted, [fast, ser(a) === ser(b) ? '' : first(ser(a), ser(b))]);
  }
}

// keystrokes no one reads in between: the moved units' steps pile up (src/model.js movedUnit),
// then the model is read once and must be the full build's
{
  const [, files] = docs.find(([n]) => n.includes('bench/long'));
  let cur = new Map(files), prev = buildModel({ files: cur, main: 'main.tex' });
  const plain = prev.blocks.filter((u) => u.items.length === 1 && u.items[0].type === 'p' && !/[\\$%{}]/.test(cur.get('main.tex').slice(u.s, u.e)));
  let ok = true, fastBefore = INCR.reused;
  for (let k = 0; k < 90; k++) {
    // in turn in two paragraphs, an early one and a later one, so the steps' places differ
    const u = plain[k % 2 ? 3 : plain.length - 4];
    const t = cur.get('main.tex'), at = u.s + 2 + (k % 7);
    const next = new Map(cur); next.set('main.tex', t.slice(0, at) + (k % 5 ? 'q' : '') + t.slice(at + (k % 5 ? 0 : 1)));
    // (every 30th: the full build from the same last model, as the stream above compares)
    const last = prev;
    prev = buildModel({ files: next, main: 'main.tex' }, prev);
    cur = next;
    if (k % 30 === 29) { INCR.on = false; const full = buildModel({ files: cur, main: 'main.tex' }, last); INCR.on = true; if (ser(full) !== ser(prev)) { ok = false; check('moved units after ' + (k + 1) + ' unread keystrokes', false, first(ser(prev), ser(full)).replace(/\n/g, ' || ').slice(0, 300) + ' ... ' + (() => { const x = ser(prev), y = ser(full); let q = 0; while (x[q] === y[q]) q++; return x.slice(q - 900, q - 300); })()); break; } }
    // (the paragraphs' places move with what was typed before them)
    const cu = prev.blocks;
    // (read from their keys: their items stay unread)
    plain.length = 0; for (const b of cu) if (b.key.endsWith('\u0000p') && !/[\\$%{}]/.test(cur.get('main.tex').slice(b.s, b.e))) plain.push(b);
  }
  check('90 keystrokes in two paragraphs, read every 30: the full build\'s model each time (' + (INCR.reused - fastBefore) + ' on the fast path)', ok && INCR.reused - fastBefore > 60);
}

// the hostile review's cases (each once a difference the streams above had not met)
{
  const D = (body) => '\\documentclass{article}\n\\begin{document}\n' + body + '\n\\end{document}\n';
  const F = (t) => new Map([['main.tex', t]]);
  const type = (t, prev, at, ins, del = 0) => {
    const nt = t.slice(0, at) + ins + t.slice(at + del), r0 = INCR.reused;
    const a = buildModel({ files: F(nt), main: 'main.tex' }, prev);
    const fast = INCR.reused > r0;
    INCR.on = false; const b = buildModel({ files: F(nt), main: 'main.tex' }, prev); INCR.on = true;
    return { nt, a, b, fast };
  };
  // H1: a footnote moved by a keystroke before it is still its mark's atom, and Word's export
  // finds it (it looks the note up by that identity)
  {
    const t = D('First paragraph to type in.\n\nSecond paragraph with a note\\footnote{The note text.} here.');
    const { nt, a, b, fast } = type(t, buildModel({ files: F(t), main: 'main.tex' }), t.indexOf('to type'), 'x');
    const u = a.blocks[1], atom = u.items[0].inl.find((x) => x.k === 'fn');
    const word = JSON.stringify(buildWordDoc(a, F(nt), {}));
    check('a keystroke before a footnote, on the fast path: its mark is the atom in the text, Word\'s export has the note, the full build\'s model', fast && u.fns[0].mark === atom && word.includes('"Note"') && word === JSON.stringify(buildWordDoc(b, F(nt), {})) && sameModels(a, b));
  }
  // M1: a table of contents whose first pass left a \ref in a heading at ?? is drawn again by the
  // full build at the first keystroke, then typing takes the fast path with the full build's key
  {
    let t = D('\\tableofcontents\n\n\\section{Overview of Section \\ref{sec:late}}\nFirst paragraph to type in.\n\n\\section{Late}\\label{sec:late}\nSecond.');
    let m = buildModel({ files: F(t), main: 'main.tex' }), ok = true, fasts = [];
    for (let k = 0; k < 3; k++) { const r = type(t, m, t.indexOf('to type'), 'x'); fasts.push(r.fast); ok = ok && modelText(r.a) === modelText(r.b) && sameModels(r.a, r.b); t = r.nt; m = r.a; }
    check('a table of contents with a heading the first pass left at ??: the full build at the first key, then the fast path, each the full build\'s model', ok && JSON.stringify(fasts) === '[false,true,true]', fasts);
  }
  // M2: the groups of a LaTeX paragraph after the edit move with it
  {
    const t = D('First paragraph.\n\n% rikuy: latex\n{\\bfseries bar} raw\n\nLast.');
    const { a, b, fast } = type(t, buildModel({ files: F(t), main: 'main.tex' }), t.indexOf('paragraph'), 'x');
    check('a keystroke before a LaTeX paragraph: its groups (nest) moved, the full build\'s model', fast && modelText(a) === modelText(b) && sameModels(a, b));
  }
  // L1: a warning the old paragraph made (an unknown command, here a known one with no argument)
  // leaves the list when the edit takes it away
  for (const [cmd, by] of [['\\mbox', ''], ['\\underline', 'x']]) {
    const t = D('First para.\n\nHello world ' + cmd + '\n\nLast para.'), m = buildModel({ files: F(t), main: 'main.tex' });
    const { a, b } = type(t, m, t.indexOf(cmd), by, cmd.length);
    check('deleting ' + cmd + ' with no argument: its warning gone, the full build\'s model', m.warn.length === 1 && !a.warn.length && modelText(a) === modelText(b));
  }
  // L2: what the app writes on a model (cmd/lists.js's listCfg, listMech) is not carried to the next
  {
    const t = D('First paragraph to type in.\n\nSecond.'), m = buildModel({ files: F(t), main: 'main.tex' });
    m.listMech = { stale: true }; m.listCfg = { stale: true };
    const { a, fast } = type(t, m, t.indexOf('to type'), 'x');
    check('a model\'s fields the app wrote are not carried by the fast path', fast && !('listMech' in a) && !('listCfg' in a));
  }
  // the self check of development builds: every Nth fast build against the full one, the full one
  // kept on a difference
  {
    const t = D('First paragraph to type in.\n\nSecond paragraph.'), m = buildModel({ files: F(t), main: 'main.tex' });
    const was = INCR.check, mis = INCR.mismatch;
    INCR.check = 1;
    let r = type(t, m, t.indexOf('to type'), 'x');
    const clean = INCR.mismatch === mis && modelText(r.a) === modelText(r.b);
    const bad = { ...m, blocks: m.blocks.map((u, i) => (i === 1 ? { ...u, items: u.items.map((x) => ({ ...x, align: 'center' })) } : u)) };
    Object.defineProperty(bad, '_incr', { value: m._incr });
    const warn = console.warn; let said = 0; console.warn = () => { said++; };
    try { r = type(t, bad, t.indexOf('to type'), 'x'); } finally { console.warn = warn; INCR.check = was; }
    check('the self check: no difference on a clean model; a poisoned last model found, said once, and the full build\'s model returned', clean && INCR.mismatch === mis + 1 && said === 1 && modelText(r.a) === modelText(r.b));
  }
}

// a stranger's document: nothing of it is kept for the next one (the fast path reads only the
// last model and the new text, and a model of another document or main file never qualifies)
{
  const A = new Map([['main.tex', '\\documentclass{article}\\begin{document}\nAlpha text here.\n\nMore.\n\\end{document}\n']]);
  const Bm = new Map([['main.tex', '\\documentclass{article}\\newcommand{\\x}{X}\\begin{document}\nAlpha text herE.\n\nMore.\n\\end{document}\n']]);
  const ma = buildModel({ files: A, main: 'main.tex' });
  const before = INCR.reused;
  const mb = buildModel({ files: Bm, main: 'main.tex' }, ma);
  INCR.on = false; const full = buildModel({ files: Bm, main: 'main.tex' }, ma); INCR.on = true;
  check('another document with the last one\'s model: no fast path (its preamble differs), the full build', INCR.reused === before && ser(mb) === ser(full));
  const two = new Map([...A, ['other.tex', 'x']]);
  const mc = buildModel({ files: two, main: 'other.tex' }, ma);
  check('another main file: no fast path', INCR.reused === before && mc.blocks.length >= 0);
}

// typing in a heading's title (a 3,000 paragraph document took two full builds a key there, 185 ms
// of script: the outline's and the contents' headings changed, so the full build ran twice): the
// heading alone is built again where its title holds plain words, the edit inside it, and the
// document has no table of contents; everything else takes the full build. Each case once, then
// random streams of edits in the headings of each document, every one against the full build.
{
  const art = (pre, body) => new Map([['main.tex', '\\documentclass{article}\n' + pre + '\\begin{document}\n' + body + '\n\\end{document}\n']]);
  const words = 'Plain words of a paragraph, long enough to type in, that go on for a while.';
  const H = art('\\usepackage{amsmath}\n\\setcounter{secnumdepth}{5}\n',
    ['\\section{Introduction}\\label{sec:intro}', words, '\\section*{Unnumbered heading}', words, '\\subsection{A subsection title}', words,
      '\\subsubsection{Deeper title}', words, '\\section{Bold \\textbf{inside} and $x^2$ math}', words, '\\section[Short]{Long title with a short one}', words,
      '\\section{Title with \\label{sec:in} a label}', words, '\\section{Title reading \\ref{sec:intro}}', words, '\\paragraph{Run in title} ' + words,
      '\\section{Footnote\\footnote{A note.} title}', words, 'See \\ref{sec:intro}.', '\\appendix', '\\section{Appendix title}', words, '\\section{x}', words].join('\n\n'));
  const toc = art('', ['\\tableofcontents', '\\section{Listed heading}', words, '\\section{Another}', words].join('\n\n'));
  const book = new Map([['main.tex', '\\documentclass{book}\n\\begin{document}\n' + ['\\chapter{First chapter}', words, '\\section{A section of it}', words, '\\chapter*{Starred chapter}', words].join('\n\n') + '\n\\end{document}\n']]);
  const looks = art('\\usepackage{titlesec}\n\\titleformat{\\section}{\\Large\\sffamily\\color{blue}}{\\thesection}{1em}{}\n\\usepackage{xcolor}\n', ['\\section{A heading with a look}', words, '\\subsection{Plain look}', words].join('\n\n'));
  const koma = new Map([['main.tex', '\\documentclass[chapterprefix]{scrbook}\n\\begin{document}\n' + ['\\chapter{KOMA chapter}', words, '\\section{KOMA section}', words].join('\n\n') + '\n\\end{document}\n']]);
  const once = (files, needle, k, ins, del = 0) => {
    const t = files.get('main.tex'), prev = buildModel({ files, main: 'main.tex' }, buildModel({ files, main: 'main.tex' }));
    const at = t.indexOf(needle) + k, next = new Map(files);
    if (t.indexOf(needle) < 0) throw new Error('no ' + needle);
    next.set('main.tex', t.slice(0, at) + ins + t.slice(at + del));
    const before = INCR.reused;
    const a = buildModel({ files: next, main: 'main.tex' }, prev);
    const fast = INCR.reused > before;
    INCR.on = false; const b = buildModel({ files: next, main: 'main.tex' }, prev); INCR.on = true;
    return [fast, ser(a) === ser(b) && a.blocks.every((u, j) => sharedParts(u) === sharedParts(b.blocks[j])), a, b];
  };
  for (const [what, files, needle, k, ins, del, fastWanted] of [
    ['a numbered section', H, 'Introduction', 5, 'xy', 0, true], ['a starred section', H, 'Unnumbered', 3, 'q', 0, true], ['a subsection', H, 'A subsection', 2, ' new', 0, true],
    ['a subsubsection, a letter taken out', H, 'Deeper', 2, '', 1, true], ['a section with bold and math, in its plain words', H, 'Bold \\textbf', 2, 'zz', 0, true],
    ['the end of a title, before its brace', H, 'Deeper title', 12, 's', 0, true], ['the start of a title, after its brace', H, 'Deeper title', 0, 'A ', 0, true],
    ['an appendix section', H, 'Appendix title', 4, 'e', 0, true], ['a title made empty', H, '\\section{x}', 9, '', 1, true],
    ['a section with a short title', H, 'Long title with', 3, 'q', 0, false], ['a title holding a \\label', H, 'Title with', 2, 'q', 0, false],
    ['a title reading a \\ref', H, 'Title reading', 2, 'q', 0, false], ['a heading run into its paragraph', H, 'Run in title', 3, 'q', 0, false],
    ['a title holding a footnote', H, 'Footnote', 2, 'q', 0, false], ['a brace typed in a title', H, 'Introduction', 3, '{', 0, false],
    ['a \\label typed in a title', H, 'Introduction', 3, '\\label{z}', 0, false], ['the title\'s brace taken out', H, 'Deeper title}', 12, '', 1, false],
    ['a heading in a document with a table of contents', toc, 'Listed heading', 3, 'q', 0, false],
    ['a book\'s chapter', book, 'First chapter', 3, 'q', 0, true], ['a book\'s starred chapter', book, 'Starred chapter', 3, 'q', 0, true], ['a book\'s section', book, 'A section of it', 3, 'q', 0, true],
    ['a heading with a titlesec look', looks, 'A heading with', 3, 'q', 0, true], ['a KOMA-Script chapter with its prefix', koma, 'KOMA chapter', 3, 'q', 0, true]]) {
    const [fast, same, a] = once(files, needle, k, ins, del);
    check('typing in ' + what + ': the full build\'s model, ' + (fastWanted ? 'on the fast path' : 'by the full build'), same && fast === fastWanted, [fast, same]);
    if (fastWanted && what === 'a numbered section') {
      const h = a.headings.find((x) => x.text.startsWith('Intro'));
      check('the outline\'s heading has the new words: ' + (h && h.text), !!h && h.text === 'Introxyduction' && h.tocText === h.text && h.num === '1');
    }
  }
  // random edits in the titles of each document's headings (letters, spaces, a deletion; now and
  // then what leaves the fast path), each against the full build from the same last model; the
  // plain ones are kept for the next edit (the others would leave the titles no longer plain)
  let hs = 0, hf = 0, bad = null;
  for (const [name, files] of [['headings', H], ['contents', toc], ['book', book], ['looks', looks], ['koma', koma]]) {
    let cur = new Map(files), prev = buildModel({ files: cur, main: 'main.tex' }, buildModel({ files: cur, main: 'main.tex' }));
    for (let k = 0; k < 160 && !bad; k++) {
      const t = cur.get('main.tex');
      const heads = prev.blocks.filter((u) => u.f === 'main.tex' && u.items.length === 1 && u.items[0].type === 'h' && u.e > u.s);
      if (!heads.length) break;
      const u = pick(heads), o = t.indexOf('{', u.s), at = o >= 0 && o < u.e ? o + 1 + Math.floor(rnd() * (u.e - o - 1)) : u.s;
      const del = rnd() < 0.25 ? 1 : 0, ins = rnd() < 0.9 ? pick(PLAIN) : pick(['{', '}', '\\', '$', '\\label{q}', '\\ref{q}', '\n\n']);
      const next = new Map(cur); next.set('main.tex', t.slice(0, at) + ins + t.slice(Math.min(t.length, at + del)));
      const before = INCR.reused;
      let a, b;
      try { a = buildModel({ files: next, main: 'main.tex' }, prev); } catch (e) { a = 'throws ' + e.message; }
      INCR.on = false;
      try { b = buildModel({ files: next, main: 'main.tex' }, prev); } catch (e) { b = 'throws ' + e.message; }
      INCR.on = true;
      // (the contents' document takes the full build at every edit: not in the share)
      if (name !== 'contents') { hs++; if (INCR.reused > before) hf++; }
      const sa = typeof a === 'string' ? a : ser(a), sb = typeof b === 'string' ? b : ser(b);
      if (sa !== sb) bad = name + ' edit ' + k + ' ' + JSON.stringify(ins) + ' -' + del + (INCR.reused > before ? ' (fast path) ' : ' (full) ') + first(sa, sb);
      else if (typeof a !== 'string' && a.blocks.some((x, j) => sharedParts(x) !== sharedParts(b.blocks[j]))) bad = name + ' edit ' + k + ': shared parts';
      if (typeof a === 'string' || typeof b === 'string') break;
      if (PLAIN.includes(ins)) { prev = a; cur = next; }
    }
  }
  check('random edits in headings\' titles: the full build\'s model every time (' + hs + ' edits, ' + hf + ' on the fast path)', !bad && hs > 500 && hf > hs / 3, bad);
}

// Local-slice parse boundary conditions (src/model.js incremental): consecutive local-slice edits
// (where _incr.tree is null) followed by boundary-bleeding edits (%, unbalanced braces, trailing
// backslash, \begin/\end, leading [ after a single newline) must match the full build every time.
{
  const doc = '\\documentclass{article}\n\\begin{document}\n\\section{First}\nAlpha paragraph with \\{escaped\\} braces.\n\nBeta paragraph with \\textbf{bold} text.\n\nGamma paragraph here.\n\\end{document}\n';
  const files = new Map([['main.tex', doc]]);
  let prev = buildModel({ files, main: 'main.tex' }, buildModel({ files, main: 'main.tex' }));
  let cur = new Map(files);
  const step = (what, needle, k, ins, del, expectFast) => {
    const t = cur.get('main.tex');
    const at = t.indexOf(needle) + k;
    if (t.indexOf(needle) < 0) throw new Error('missing ' + needle);
    const next = new Map(cur);
    next.set('main.tex', t.slice(0, at) + ins + t.slice(at + del));
    const before = INCR.reused;
    const a = buildModel({ files: next, main: 'main.tex' }, prev);
    const usedFast = INCR.reused > before;
    INCR.on = false;
    const b = buildModel({ files: next, main: 'main.tex' }, prev);
    INCR.on = true;
    const same = ser(a) === ser(b) && a.blocks.every((u, j) => sharedParts(u) === sharedParts(b.blocks[j]));
    check('local-slice ' + what, same && (expectFast === null || usedFast === expectFast), [usedFast, same]);
    return { a, next };
  };
  // Consecutive local-slice edits across different paragraphs (2nd+ run with _incr.tree === null)
  let r = step('edit 1 in Beta', 'Beta paragraph', 4, '1', 0, true);
  prev = r.a; cur = r.next;
  r = step('edit 2 in Gamma (tree is null)', 'Gamma paragraph', 5, '2', 0, true);
  prev = r.a; cur = r.next;
  r = step('edit 3 in Alpha with escaped braces', 'Alpha paragraph', 5, '3', 0, true);
  prev = r.a; cur = r.next;
  // Boundary-bleed cases from a tree===null state must match full build exactly
  step('percent comment inserted', 'Gamma2 paragraph', 6, '%', 0, false);
  step('unbalanced open brace', 'Gamma2 paragraph', 6, '{', 0, false);
  step('unbalanced close brace', 'Gamma2 paragraph', 6, '}', 0, false);
  step('trailing backslash at paragraph end', 'Beta1 paragraph with \\textbf{bold} text.', 40, '\\', 0, false);
  step('begin env inserted', 'Gamma2 paragraph', 6, '\\begin{quote}', 0, false);
  step('leading [ after single newline after heading', 'Alpha3 paragraph', 0, '[', 0, false);
  step('leading [ after blank line (safe par boundary)', 'Beta1 paragraph', 0, '[', 0, true);
  step('heading edit after tree===null', 'First', 2, 'x', 0, true);
}

// MovedUnit + project.edit fast path: consecutive edits across moved units (with and without TOC)
// must match the full build byte-for-byte and preserve sharedParts identity.
{
  for (const withToc of [false, true]) {
    const parts = [];
    if (withToc) parts.push('\\tableofcontents');
    for (let i = 0; i < 30; i++) {
      if (i % 6 === 0) parts.push('\\section{Section ' + (i / 6 + 1) + '}');
      parts.push('Paragraph ' + i + ' with plain words to test shifted offsets across edits.');
    }
    const baseDoc = '\\documentclass{article}\n\\begin{document}\n' + parts.join('\n\n') + '\n\\end{document}\n';
    let cur = new Map([['main.tex', baseDoc]]);
    let prev = buildModel({ files: cur, main: 'main.tex' }, buildModel({ files: cur, main: 'main.tex' }));
    let ok = true, fast = 0;
    let seed = withToc ? 1337 : 4242;
    const rnd = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
    for (let step = 0; step < 30; step++) {
      const old = cur.get('main.tex');
      const pi = 2 + rnd(20);
      const needle = 'Paragraph ' + pi + ' with';
      const idx = old.indexOf(needle);
      if (idx < 0) continue;
      const p = idx + needle.length + 1;
      const del = step % 4 === 0 ? 2 : 0;
      const ins = step % 3 === 0 ? 'xyz' : 'a';
      const now = old.slice(0, p) + ins + old.slice(p + del);
      const next = new Map([['main.tex', now]]);
      const edit = { f: 'main.tex', old, now, p, del, d: ins.length - del };
      const b0 = INCR.reused;
      const a = buildModel({ files: next, main: 'main.tex', edit }, prev);
      if (INCR.reused > b0) fast++;
      INCR.on = false;
      const b = buildModel({ files: next, main: 'main.tex' }, prev);
      INCR.on = true;
      if (ser(a) !== ser(b) || !a.blocks.every((u, j) => sharedParts(u) === sharedParts(b.blocks[j]))) { ok = false; break; }
      prev = a; cur = next;
    }
    check('MovedUnit + project.edit 30 random edits (toc=' + withToc + ')', ok && fast >= 20, [ok, fast]);
  }
}

console.log('incremental model:', pass, 'passed,', fail, 'failed');
if (fail) process.exitCode = 1;
