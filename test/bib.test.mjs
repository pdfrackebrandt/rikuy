// Batch B9's edits on strings: a .bib entry written and read back (src/bib.js), a hand written
// entry changed field by field with every other byte kept, and the References tab's preamble and
// body edits (src/refsrc.js): contents' depth, footnote numbering, the citation style per system,
// the bibliography's title, makeindex's entries and page lists.
import fs from 'fs';
import path from 'path';
import { spawnSync } from 'child_process';
import { parseBib, parseBibJS, setNativeBib, bibSpans, bibEntryText, bibFieldEdits, bibDeleteEdit, bibAppendEdit, bibEscape, bibKey, texToPlain, typedInto, shortAuthors, longAuthors, entryYear, formatEntry, formatPlain } from '../src/bib.js';
import { loadBib, nativeParseBib, bibOn, bibStats } from '../src/bibnative.js';
import * as R from '../src/refsrc.js';
import { buildModel } from '../src/model.js';
import { filesRead } from '../src/scan.js';

let pass = 0, fail = 0;
const check = (name, ok, detail) => { if (ok) pass++; else { fail++; console.log('FAIL', name, detail === undefined ? '' : JSON.stringify(detail).slice(0, 400)); } };
const ap = (t, ed) => { for (const x of [...ed].sort((a, b) => b.s - a.s || b.e - a.e)) t = t.slice(0, x.s) + x.t + t.slice(x.e); return t; };

// ---- an entry written, then read back
{
  const fields = { author: bibEscape('Knuth, Donald E.'), title: bibEscape('The TeXbook & more: 100% #1 a_b'), year: '1984', publisher: bibEscape('Addison-Wesley') };
  const key = bibKey(fields, new Set());
  const t = bibEntryText('book', key, fields);
  check('the key is author, year, the title\'s first word', key === 'knuth1984texbook', key);
  const e = parseBib(t, 'refs.bib').get(key);
  check('an entry written is read back: its type and key', e && e.type === 'book' && e.key === key, t);
  check('and every field as written', e && e.fields.title === 'The TeXbook \\& more: 100\\% \\#1 a\\_b' && e.fields.year === '1984' && e.fields.author === 'Knuth, Donald E.', e && e.fields);
  check('and the plain words TeX prints', e && texToPlain(e.fields.title) === 'The TeXbook & more: 100% #1 a_b', e && texToPlain(e.fields.title));
  check('a year bare, the = signs in a column', /\n {2}year {6}= 1984,\n/.test(t) && /\n {2}author {4}= \{Knuth/.test(t), t);
  check('a taken key gets b', bibKey(fields, new Set([key])) === key + 'b');
  check('nothing to change: no edit', bibFieldEdits(t, e, { title: e.fields.title, year: '1984' }).length === 0);
  check('escaping is idempotent and leaves LaTeX and math alone (review H1)', bibEscape('\\& {\\"o} $x_1$ \\(a_b\\) c_d') === '\\& {\\"o} $x_1$ \\(a_b\\) c\\_d' && bibEscape(bibEscape('a & b')) === 'a \\& b', bibEscape('\\& {\\"o} $x_1$ \\(a_b\\) c_d'));
  check('unbalanced braces are escaped, a lone backslash at the end too', bibEscape('a } b {') === 'a \\} b \\{' && bibEscape('x\\') === 'x\\textbackslash{}');
}

// ---- a hand written entry changed where it stands
{
  const hand = '% my library\n@Article{Lamport:94,\n\tAuthor = "Leslie Lamport",\n\tTitle  = {{\\LaTeX}: A Document Preparation System},\n\tYear   = 1994,\n\tMonth  = jan # "~5",\n\tNote   = {keep me}\n}\n\n@book{other, title={Other}}\n';
  const e = parseBib(hand, 'lib.bib').get('Lamport:94');
  const sp = bibSpans(hand, e);
  check('its fields read with their places', sp && sp.fields.map((f) => f.name).join() === 'author,title,year,month,note' && sp.fields[0].q === '"' && sp.fields[2].q === '' && sp.fields[3].q === '', sp && sp.fields.map((f) => [f.name, f.q]));
  let t = ap(hand, bibFieldEdits(hand, e, { title: '{\\LaTeX}: A Document Preparation System, 2nd ed.' }));
  check('one field changed: only its words move, its braces and the rest kept byte for byte', t === hand.replace('System},', 'System, 2nd ed.},'), t);
  t = ap(hand, bibFieldEdits(hand, e, { author: 'Leslie B. Lamport' }));
  check('a quoted field changed is written in braces, the rest kept', t === hand.replace('"Leslie Lamport"', '{Leslie B. Lamport}'), t);
  t = ap(hand, bibFieldEdits(hand, e, { pages: '1--20' }));
  check('a new field after the last, with the entry\'s tab, padding and no trailing comma', t === hand.replace('{keep me}\n}', '{keep me},\n\tpages  = {1--20}\n}'), t);
  t = ap(hand, bibFieldEdits(hand, e, { note: '' }));
  check('a field taken out with its line, and the comma before it when it was the last', t === hand.replace(',\n\tNote   = {keep me}\n', '\n'), t);
  t = ap(hand, bibFieldEdits(hand, e, { year: '1995', month: 'feb' }));
  check('a bare number stays bare; a month abbreviation too', t === hand.replace('= 1994', '= 1995').replace('jan # "~5"', 'feb'), t);
  t = ap(hand, bibFieldEdits(hand, e, { '@type': 'book' }));
  check('the type changed alone', t === hand.replace('@Article{', '@book{'), t);
  const crlf = hand.replace(/\n/g, '\r\n'), e2 = parseBib(crlf, 'x').get('Lamport:94');
  t = ap(crlf, bibFieldEdits(crlf, e2, { pages: '3' }));
  check('a CRLF file keeps its line ends', t.includes('{keep me},\r\n\tpages  = 3\r\n}') && !/[^\r]\n/.test(t), JSON.stringify(t.slice(150, 260)));
  const o = parseBib(hand, 'lib.bib').get('other');
  t = ap(hand, bibFieldEdits(hand, o, { year: '2001' }));
  check('an entry on one line gets its field on that line', t.endsWith('@book{other, title={Other}, year=2001}\n'), t.slice(-60));
  t = ap(hand, [bibDeleteEdit(hand, e)]);
  check('an entry deleted with its blank line, the comment before it kept', t === '% my library\n@book{other, title={Other}}\n', t);
  t = ap(hand, [bibAppendEdit(hand, '@misc{n,\n  title = {N}\n}\n')]);
  check('an entry added at the end after one blank line', t === hand + '\n' + '@misc{n,\n  title = {N}\n}\n', t.slice(-60));
  check('a stranger\'s .bib of 20 000 unclosed entries reads in time', (() => { const big = '@article{a,'.repeat(20000); const t0 = Date.now(); parseBib(big, 'x'); return Date.now() - t0 < 2000; })());
}

// ---- refsrc: the preamble's and the body's edits
{
  const D = '\\documentclass{article}\n\\usepackage{natbib}\n\\begin{document}\nFirst.\n\n\\tableofcontents\n\nSecond.\n\\bibliographystyle{plainnat}\n\\bibliography{refs}\n\\end{document}\n';
  const c = R.bodyCalls(D, ['tableofcontents'])[0], [a, b] = R.lineSpan(D, c.s, c.e);
  check('a command\'s line taken out with one of the blank lines around it', ap(D, [{ s: a, e: b, t: '' }]) === D.replace('\\tableofcontents\n\n', ''));
  const d2 = ap(D, R.setCounterEdits(D, 'tocdepth', 2));
  check('tocdepth written once before \\begin{document}', d2 === D.replace('\\begin{document}', '\\setcounter{tocdepth}{2}\n\\begin{document}'));
  check('changed in place', ap(d2, R.setCounterEdits(d2, 'tocdepth', 1)) === d2.replace('{tocdepth}{2}', '{tocdepth}{1}') && R.refsSetup(d2).tocdepth === 2);
  check('and taken out: the bytes of before', ap(d2, R.setCounterEdits(d2, 'tocdepth', null)) === D);
  check('a commented \\setcounter is no setting', R.refsSetup(D.replace('\\begin{document}', '%\\setcounter{tocdepth}{1}\n\\begin{document}')).tocdepth === null);
  const r = ap(D, R.counterStyleEdits(D, 'footnote', 'roman'));
  check('footnotes numbered i, ii: one line, read back', r.includes('\\renewcommand{\\thefootnote}{\\roman{footnote}}\n\\begin{document}') && R.refsSetup(r).fn.style === 'roman');
  check('arabic again takes the line out', ap(r, R.counterStyleEdits(r, 'footnote', 'arabic')) === D);
  const fm = D.replace('\\usepackage{natbib}', '\\usepackage{natbib}\n\\usepackage[symbol,perpage]{footmisc}');
  check('footmisc\'s symbol and perpage read', R.refsSetup(fm).fn.style === 'fnsymbol' && R.refsSetup(fm).fn.restart === 'page');
  check('another style drops symbol, its other option kept', ap(fm, R.counterStyleEdits(fm, 'footnote', 'alph')).includes('\\usepackage[perpage]{footmisc}'));
  const sec = ap(D, R.fnRestartEdits(D, 'section', false).edits);
  check('restart each section: \\counterwithin*, read back, and off again', sec.includes('\\counterwithin*{footnote}{section}') && R.refsSetup(sec).fn.restart === 'section' && ap(sec, R.fnRestartEdits(sec, 'continuous', false).edits) === D);
  const rep = D.replace('{article}', '{report}');
  check('a report\'s footnotes start again each chapter; continuous writes \\counterwithout', R.refsSetup(rep, true).fn.restart === 'chapter' && ap(rep, R.fnRestartEdits(rep, 'continuous', true).edits).includes('\\counterwithout{footnote}{chapter}'));
  check('the bibliography read: natbib, its style', R.bibSetup(D).system === 'natbib' && R.bibSetup(D).style === 'plainnat');
  check('its style changed in place', ap(D, R.bibStyleEdits(D, 'apalike')) === D.replace('{plainnat}', '{apalike}'));
  check('a style that is no style name is refused', R.bibStyleEdits(D, 'x}\\input{y').length === 0);
  const t1 = ap(D, R.bibTitleEdits(D, 'Works Cited', false));
  check('a title: \\renewcommand{\\refname} before \\bibliographystyle, read back, off again', t1.includes('\\renewcommand{\\refname}{Works Cited}\n\\bibliographystyle') && R.bibTitle(t1, false) === 'Works Cited' && ap(t1, R.bibTitleEdits(t1, null, false)) === D);
  const BL = '\\documentclass{article}\n\\usepackage[style=authoryear,backend=biber]{biblatex}\n\\addbibresource{refs.bib}\n\\begin{document}\nX\n\\printbibliography\n\\end{document}\n';
  check('biblatex: style= changed in its options', ap(BL, R.bibStyleEdits(BL, 'apa')) === BL.replace('style=authoryear', 'style=apa') && R.bibSetup(BL).system === 'biblatex');
  const bt = ap(BL, R.bibTitleEdits(BL, 'Works Cited', false));
  check('biblatex: the title as \\printbibliography[title=…], and off again', bt.includes('\\printbibliography[title=Works Cited]') && R.bibTitle(bt) === 'Works Cited' && ap(bt, R.bibTitleEdits(bt, null, false)) === BL);
  check('the notes go before the bibliography at the end', ap(D, R.endLines(D, ['\\printendnotes'], ['bibliographystyle', 'bibliography'])).includes('Second.\n\\printendnotes\n\\bibliographystyle'));
  check('a hand written list is no system to restyle', R.bibSetup('\\documentclass{article}\n\\begin{document}\n\\begin{thebibliography}{9}\\bibitem{a} A.\\end{thebibliography}\n\\end{document}\n').system === 'thebibliography');
  check('\\footnote to \\endnote: the names alone, not in verbatim or comments', (() => { const s = '\\begin{document}\nA\\footnote{x} %\\footnote{c}\n\\begin{verbatim}\\footnote{v}\\end{verbatim}\n\\footnotemark\n\\end{document}'; const n = R.noteNames(s, 'footnote'); return n.length === 1 && s.slice(n[0].s, n[0].e) === 'footnote'; })());
  check('an index entry quotes makeindex\'s own characters', R.indexArg({ main: 'a!b', sub: 'c@d', fmt: 'textbf' }) === 'a"!b!c"@d|textbf' && R.indexArg({ main: 'x', see: 'y' }) === 'x|see{y}' && R.indexArg({ main: 'x', range: 'open' }) === 'x|(');
  const ix = R.readIndexArg('sort@\\textit{Shown}!sub|textbf');
  check('and is read back: sort key, levels, page format', ix.levels[0].sort === 'sort' && ix.levels[0].text === '\\textit{Shown}' && ix.levels[1].text === 'sub' && ix.fmt === 'textbf');
  check('page lists as makeindex writes them: three in a row a range', JSON.stringify(R.pageList([{ page: 3 }, { page: 1 }, { page: 2 }, { page: 5 }, { page: 6 }, { page: 2 }]).map((x) => x.t)) === '["1–3","5","6"]');
  check('symbols, numbers, letters; case together', ['zeta', 'Alpha', '42', '$x$', 'beta'].sort((x, y) => { const a = R.indexKey(x), b = R.indexKey(y); return a.grp - b.grp || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0); }).join() === '$x$,42,Alpha,beta,zeta');
  check('a label from words', R.labelKey('fig:', 'A Cat, in the Hat!', new Set()) === 'fig:a-cat-in-the-hat' && R.labelKey('sec:', 'Intro', new Set(['sec:intro'])) === 'sec:intro-2');
  check('imakeidx read: columns and noclearpage', (() => { const s = '\\documentclass{article}\n\\usepackage{imakeidx}\n\\makeindex[columns=3]\n\\indexsetup{noclearpage}\n\\begin{document}\n\\end{document}'; const x = R.refsSetup(s).index; return x && x.pkg === 'imakeidx' && x.columns === 3 && x.noclear; })());
  check('a stranger\'s preamble of 50 000 unclosed \\setcounter reads in time', (() => { const s = '\\documentclass{article}\n' + '\\setcounter{'.repeat(50000) + '\n\\begin{document}\n\\end{document}'; const t0 = Date.now(); R.refsSetup(s); R.setCounterEdits(s, 'tocdepth', 2); return Date.now() - t0 < 3000; })());
}

// ---- a stranger's document: bounded work (the security audit's quick profile, B9)
{
  const many = '\\begin{document}\n' + 'a\\footnote{x} '.repeat(20000) + '\n\\end{document}';
  let t0 = Date.now();
  check('20 000 footnotes and no verbatim: converting reads the text once', R.noteNames(many, 'footnote').length === 20000 && Date.now() - t0 < 1500, Date.now() - t0);
  const doc = '\\documentclass{article}\n\\usepackage{imakeidx}\\usepackage{enotez}\n\\makeindex\n\\begin{document}\n' + 'w\\index{e!f|textbf}\\endnote{n} '.repeat(2000) + '\n' + '\\printindex\\printendnotes\n'.repeat(60) + '\\end{document}\n';
  t0 = Date.now();
  const M = buildModel({ main: 'main.tex', files: new Map([['main.tex', doc]]) });
  const rows = M.blocks.flatMap((b) => b.items).filter((x) => x.type === 'idx').reduce((n, x) => n + x.rows.length, 0);
  check('60 indexes and 60 notes lists of 2000 entries: drawn within bounds, in time', rows <= 8 * 2 + 5000 + 60 && Date.now() - t0 < 6000, [rows, Date.now() - t0]);
}

// ---- the hostile review of 25c4b9c: each case as it was found
{
  const q = '@article{q,\n  author = "M{\\"u}ller, A. and Smith, B.",\n  year = 2000\n}\n', e = parseBib(q, 'x').get('q');
  const t = ap(q, bibFieldEdits(q, e, { author: 'M{\\"u}ller, A. and Smith, B. and Doe, C.' }));
  check('H2: a quoted author with an accent gets a coauthor: braces, the accent kept', t === q.replace('"M{\\"u}ller, A. and Smith, B."', '{M{\\"u}ller, A. and Smith, B. and Doe, C.}') && parseBib(t, 'x').get('q').fields.author.endsWith('Doe, C.'), t);
  const m = '@misc{k}\n', em = parseBib(m, 'x').get('k');
  check('L1: a field added to @misc{k} goes inside it', ap(m, bibFieldEdits(m, em, { title: 'T' })) === '@misc{k,\n  title = {T}\n}\n', ap(m, bibFieldEdits(m, em, { title: 'T' })));
  check('L9: @comment{ see (below } hides no entry after it', [...parseBib('@comment{ see (below }\n@book{z, title={Z}}\n', 'x').keys()].join() === 'z');
  const NB = '\\documentclass{article}\n\\usepackage{natbib}\n\\begin{document}\nX\n\\bibliographystyle{plainnat}\n\\bibliography{refs}\n\\end{document}\n';
  const n1 = ap(NB, R.bibStyleEdits(NB, 'IEEEtranN:numbers'));
  check('H6: IEEE under natbib: IEEEtranN with natbib\'s numbers, read back numbered', n1.includes('\\usepackage[numbers]{natbib}') && n1.includes('\\bibliographystyle{IEEEtranN}') && R.bibSetup(n1).numbers === true, n1);
  check('H6: and an author and year style takes numbers off again', ap(n1, R.bibStyleEdits(n1, 'plainnat')) === NB, ap(n1, R.bibStyleEdits(n1, 'plainnat')));
  check('H6: natbib offers no .bst that stops it (ieeetr, plain)', !R.BIB_STYLES.natbib.some(([v]) => /^(ieeetr|plain|unsrt|alpha|abbrv)(:|$)/.test(v)));
  const ST = '\\documentclass{article}\n\\usepackage{mystyle}\n\\begin{document}\nW\n\\end{document}\n', sty = '\\RequirePackage[style=authoryear]{biblatex}\n\\addbibresource{refs.bib}\n';
  const B8 = R.bibSetup(ST, [sty]);
  check('H8: biblatex from the project\'s .sty is biblatex, its resource read', B8.system === 'biblatex' && B8.elsewhere && B8.resources.some((r) => r.name === 'refs.bib'), B8);
  const BL = '\\documentclass{article}\n\\usepackage{biblatex}\n\\begin{document}\nX\n\\printbibliography\n\\end{document}\n';
  check('M7: a title with a bracket goes in braces', ap(BL, R.bibTitleEdits(BL, 'Results [draft]', false)).includes('\\printbibliography[title={Results [draft]}]'));
  const L7 = '\\begin{document}\n\\section{Intro\\footnote{h}}\nA\\footnote{x}.\n\\caption{c\\footnote{y}}\n\\end{document}';
  check('L7: footnotes in a heading or a caption stay footnotes when converting', R.noteNames(L7, 'footnote').length === 1);
  const NW = '\\documentclass{article}\n\\usepackage{amsmath}\n\\numberwithin{footnote}{section}\n\\renewcommand{\\thefootnote}{[\\arabic{footnote}]}\n\\begin{document}\nA\n\\end{document}\n';
  const RN = R.refsSetup(NW);
  check('H4: \\numberwithin read as its own mode, a custom format as custom', RN.fn.restart === 'within-section' && RN.fn.style === 'custom', RN.fn);
  check('H4: that mode asked for again writes nothing', R.fnRestartEdits(NW, 'within-section', false).edits.length === 0);
  const RW = R.refsSetup('\\documentclass{report}\n\\counterwithout{figure}{chapter}\n\\begin{document}\n\\end{document}', true);
  check('H3: \\counterwithout read: the figures numbered 1, 2, 3', RW.reset.figure === null && !RW.within.figure);
}
{
  const { usePackages } = await import('../src/preamble.js');
  const HY = '\\documentclass{article}\n\\usepackage{hyperref}\n\\begin{document}\n\\end{document}\n';
  check('L3: imakeidx goes above hyperref, so the index keeps its links', ap(HY, usePackages(HY, ['imakeidx'])).indexOf('imakeidx') < ap(HY, usePackages(HY, ['imakeidx'])).indexOf('hyperref'));
}

// ---- the verification of be26497
{
  check('V1: what was typed into a field escaped, what was there kept', typedInto('Science and Society', 'Science & Society, 50% of it') === 'Science \\& Society, 50\\% of it' && typedInto('{\\LaTeX} & more', '{\\LaTeX} & more, #1') === '{\\LaTeX} & more, \\#1');
  check('V1: typed inside math left as math', typedInto('On $L_p$ spaces', 'On $L_p^2$ spaces') === 'On $L_p^2$ spaces');
  check('V1: ~ and ^ typed are the characters', typedInto('a', 'a ~ b ^ c') === 'a \\textasciitilde{} b \\textasciicircum{} c');
  check('V3: a CRLF field compared and written with its own line ends', typedInto('one\r\n  two', 'one\n  two') === null && typedInto('one\r\n  two', 'one\n  two & three', '\r\n') === 'one\r\n  two \\& three');
  check('V10: a lone $ typed is a dollar sign', bibEscape('US$ 5 & Co') === 'US\\$ 5 \\& Co' && bibEscape('$x_1$ & y') === '$x_1$ \\& y');
  const NB = '\\documentclass{article}\n\\usepackage{natbib}\n\\begin{document}\nX\n\\bibliographystyle{plainnat}\n\\bibliography{refs}\n\\end{document}\n';
  const v6 = ap(NB, R.bibStyleEdits(NB, 'ieeetr'));
  check('V6: ieeetr asked for under natbib gives IEEEtranN with numbers', v6.includes('\\usepackage[numbers]{natbib}') && v6.includes('{IEEEtranN}'), v6);
  check('V6: alpha has no natbib form: nothing written', R.bibStyleEdits(NB, 'alpha').length === 0);
  const SC = NB.replace('\\begin{document}', '\\setcitestyle{numbers}\n\\begin{document}');
  check('V7: \\setcitestyle{numbers} read, and taken off for an author and year style', R.bibSetup(SC).numbers === true && ap(SC, R.bibStyleEdits(SC, 'abbrvnat')) === NB.replace('{plainnat}', '{abbrvnat}'), ap(SC, R.bibStyleEdits(SC, 'abbrvnat')));
}

// ---- the page's numbers as BibTeX's: \bibliographystyle read where it stands, at the body's end
{
  const bib = '@article{mirrlees1971, author={Mirrlees, James A.}, title={An Exploration}, journal={RES}, year={1971}}\n@article{chetty2012, author={Chetty, Raj}, title={Bounds}, journal={Econometrica}, year={2012}}\n';
  const nums = (style, pre = '') => {
    const src = '\\documentclass{article}\n' + pre + '\\begin{document}\nFirst \\cite{mirrlees1971}, then \\cite{chetty2012}.\n' + (style ? '\\bibliographystyle{' + style + '}\n' : '') + '\\bibliography{refs}\n\\end{document}\n';
    const files = new Map([['main.tex', src], ['refs.bib', bib]]);
    // (twice, as the page builds: the citations' numbers come from the build before)
    const m1 = buildModel({ files, main: 'main.tex' }), m = buildModel({ files, main: 'main.tex', prev: m1 });
    const refs = m.blocks.flatMap((b) => b.items || []).find((x) => x.type === 'refs');
    return { sort: m.opts.sort, list: refs ? refs.entries.map((x) => x.key + ' ' + x.label).join('; ') : null };
  };
  const u = nums('unsrt');
  check('Dogfood: \\bibliographystyle{unsrt} at the body\'s end lists in citation order, as the PDF', u.sort === false && /^mirrlees1971 \[1\]; chetty2012 \[2\]$/.test(u.list || ''), u);
  const pl = nums('plain');
  check('Dogfood: plain lists by author', pl.sort === true && /^chetty2012 \[1\]; mirrlees1971 \[2\]$/.test(pl.list || ''), pl);
  const c = nums('', '%\\bibliographystyle{unsrt}\n');
  check('Dogfood: a \\bibliographystyle in a comment is not read', c.sort === true, c);
  // (review E6) verbatim and \iffalse are not read; the first one counts, as BibTeX's first
  // \bibstyle; IEEEtran numbers in citation order; one in an \input file; biblatex's sorting=none
  const order = (main, extra = {}) => {
    const files = new Map([['main.tex', main], ['refs.bib', bib], ...Object.entries(extra)]);
    const m1 = buildModel({ files, main: 'main.tex' }), m = buildModel({ files, main: 'main.tex', prev: m1 });
    const refs = m.blocks.flatMap((b) => b.items || []).find((x) => x.type === 'refs');
    return refs ? refs.entries.map((x) => x.key).join(' ') : '';
  };
  const body = (tail, pre = '') => '\\documentclass{article}\n' + pre + '\\begin{document}\nFirst \\cite{mirrlees1971}, then \\cite{chetty2012}.\n' + tail + '\n\\end{document}\n';
  const CIT = 'mirrlees1971 chetty2012', AUT = 'chetty2012 mirrlees1971';
  check('E6: a \\bibliographystyle in verbatim is not read', order(body('\\begin{verbatim}\n\\bibliographystyle{unsrt}\n\\end{verbatim}\n\\bibliographystyle{plain}\n\\bibliography{refs}')) === AUT);
  check('E6: nor one in \\iffalse', order(body('\\iffalse\n\\bibliographystyle{unsrt}\n\\fi\n\\bibliographystyle{plain}\n\\bibliography{refs}')) === AUT);
  check('E6: the first one counts, as BibTeX\'s', order(body('\\bibliographystyle{unsrt}\n\\bibliographystyle{plain}\n\\bibliography{refs}')) === CIT);
  check('E6: IEEEtran numbers in citation order', order(body('\\bibliographystyle{IEEEtran}\n\\bibliography{refs}')) === CIT);
  check('E6: a style in an \\input file is read', order(body('\\input{back}'), { 'back.tex': '\\bibliographystyle{unsrt}\n\\bibliography{refs}\n' }) === CIT);
  check('E6: biblatex sorting=none', order(body('\\printbibliography', '\\usepackage[sorting=none]{biblatex}\n\\addbibresource{refs.bib}\n')) === CIT, order(body('\\printbibliography', '\\usepackage[sorting=none]{biblatex}\n\\addbibresource{refs.bib}\n')));
  check('E6: biblatex numeric sorts by author', order(body('\\printbibliography', '\\usepackage{biblatex}\n\\addbibresource{refs.bib}\n')) === AUT);
}

// ---- review E16: the project-wide scans read only the files the main file reads, in order
{
  const files = new Map([
    ['paper/main.tex', '\\documentclass{article}\n\\begin{document}\n\\input{intro}\n% \\input{old}\n\\include{chapters/two}\n\\subfile{appendix}\n\\import{sec/}{three}\n\\end{document}\n'],
    ['paper/intro.tex', 'Intro. \\input{inner}'], ['paper/inner.tex', 'x'], ['paper/old.tex', 'old'],
    ['paper/chapters/two.tex', 'two'], ['paper/appendix.tex', 'app'], ['paper/sec/three.tex', 'three'],
    ['slides.tex', '\\documentclass{beamer}\\bibliographystyle{unsrt}\\bibliography{talk}'], ['refs.bib', '']
  ]);
  const got = filesRead(files, 'paper/main.tex');
  check('E16: the files the main file reads, in reading order, none in a comment or beside it', JSON.stringify(got) === JSON.stringify(['paper/main.tex', 'paper/intro.tex', 'paper/inner.tex', 'paper/chapters/two.tex', 'paper/appendix.tex', 'paper/sec/three.tex']), got);
  const m = buildModel({ files: new Map([['main.tex', '\\documentclass{article}\n\\begin{document}\nA \\cite{b} \\cite{a}.\n\\bibliography{refs}\n\\end{document}\n'], ['slides.tex', files.get('slides.tex')], ['refs.bib', '@misc{a, author={Aa, A}, title={T}, year={2001}}\n@misc{b, author={Bb, B}, title={T}, year={2002}}\n']]), main: 'main.tex' });
  check('E16: a \\bibliographystyle in a talk beside the paper sets nothing of it', m.opts.bibstyle !== 'unsrt', m.opts.bibstyle);
}

// ---- review V6: names resolved as TeX and subfiles do, by the scans and the page alike
{
  const D = (b) => '\\documentclass{article}\n\\begin{document}\n' + b + '\n\\end{document}\n';
  const fr = (files, main = 'main.tex') => JSON.stringify(filesRead(new Map(Object.entries(files)), main));
  check('V6: \\subfile from the subfile\'s own folder', fr({ 'main.tex': D('\\subfile{chapters/one}'), 'chapters/one.tex': '\\subfile{sections/s1}', 'chapters/sections/s1.tex': 's', 'sections/s1.tex': 'WRONG' }) === '["main.tex","chapters/one.tex","chapters/sections/s1.tex"]');
  check('V6: \\input from the main file\'s folder before a file of that name elsewhere', fr({ 'slides/intro.tex': 'S', 'paper/main.tex': D('\\input{intro}'), 'paper/intro.tex': 'P' }, 'paper/main.tex') === '["paper/main.tex","paper/intro.tex"]');
  check('V6: nothing in \\iffalse is read, what follows its \\else is', fr({ 'main.tex': D('\\iffalse\n\\include{old}\\ifx a b\\fi\n\\else\\input{y}\\fi'), 'old.tex': 'o', 'y.tex': 'y' }) === '["main.tex","y.tex"]');
  check('V6: \\input chap1 and \\input{"a b"}', fr({ 'main.tex': D('\\input chap1\n\\input{"a b"}'), 'chap1.tex': 'c', 'a b.tex': 'x' }) === '["main.tex","chap1.tex","a b.tex"]');
  // the page's model reads the same file
  const m = buildModel({ files: new Map([['slides/intro.tex', 'Slides words.'], ['paper/main.tex', D('\\input{intro}')], ['paper/intro.tex', 'Paper words.']]), main: 'paper/main.tex' });
  const shown = JSON.stringify(m.blocks), words = shown.includes('Paper words.') && !shown.includes('Slides words.');
  check('V6: the page reads paper/intro.tex too', words);
  check('W1: intro.tex before a file named intro', fr({ 'main.tex': D('\\input{intro}'), 'intro': 'BARE', 'intro.tex': 'TEX' }) === '["main.tex","intro.tex"]');
  check('W1: a file in another folder is not \\input{intro}', fr({ 'main.tex': D('\\input{intro}'), 'intro/intro.tex': 'NEST' }) === '["main.tex"]');
  check('W1: a path above the project is not read', fr({ 'main.tex': D('\\input{../shared/defs}'), 'shared/defs.tex': 'OUT' }) === '["main.tex"]');
  const pageText = (m) => {
    const out = [];
    const walk = (o) => {
      if (!o || typeof o !== 'object') return;
      if (o.k === 'seg' && o.t) out.push(o.t);
      if (o.k === 'chip') out.push(o.text);
      for (const v of Object.values(o)) walk(v);
    };
    walk(m.blocks);
    return out;
  };
  const bare = buildModel({ files: new Map([['main.tex', D('\\input chap1')], ['chap1.tex', 'Chapter one words.']]), main: 'main.tex' });
  check('W1: the page reads \\input chap1, not the letter c', pageText(bare).includes('Chapter one words.') && !pageText(bare).some((t) => /^hap/.test(t)));
  // the parser's node stops at the c, so the rest of the name was a paragraph of its own
  const after = buildModel({ files: new Map([['main.tex', D('\\input chap1 now.')], ['chap1.tex', 'Chapter one words.']]), main: 'main.tex' });
  const as = pageText(after);
  check('W1: the rest of an unbraced name is not text after the file', as.includes('Chapter one words.') && as.some((t) => t.includes('now.')) && !as.some((t) => t.includes('hap1')), as);
  const miss = buildModel({ files: new Map([['main.tex', D('\\input chap1')]]), main: 'main.tex' });
  const ms = pageText(miss);
  check('W1: a missing \\input chap1 is named chap1', ms.length === 1 && ms[0] === '\\input{chap1}', ms);
  const braced = buildModel({ files: new Map([['main.tex', D('\\input{chap1} now.')], ['chap1.tex', 'Chapter one words.']]), main: 'main.tex' });
  const bs = pageText(braced);
  check('W1: a braced \\input keeps the words after it', bs.includes('Chapter one words.') && bs.some((t) => t.includes('now.')) && !bs.some((t) => /^hap/.test(t)), bs);
  const cell = buildModel({ files: new Map([['main.tex', D('\\begin{tabular}{l}\\input chap1 now.\\end{tabular}')], ['chap1.tex', 'In the cell.']]), main: 'main.tex' });
  const cs = pageText(cell);
  check('W1: in a cell the chip names chap1 and the rest of the name is not text', cs.includes('\\input{chap1}') && cs.some((t) => t.includes('now.')) && !cs.some((t) => /^hap/.test(t)), cs);
}

// ---- Rust B5 oracle: rust/bib against src/bib.js parseBibJS ----
{
  const root = new URL('..', import.meta.url).pathname;
  const J = JSON.stringify;
  const ser = (m) => J([...m.entries()]);
  const fmt = (m) => J([...m.values()].map((e) => [shortAuthors(e), longAuthors(e), entryYear(e), formatEntry(e), formatPlain(e)]));

  check('B5: no module: the JavaScript answers', !bibOn() && nativeParseBib('@article{a, title={x}}', 'a.bib') === null);
  check('B5: bytes that are no module are refused', (await loadBib(new Uint8Array([0, 1, 2, 3]))) === false && !bibOn());

  const wasmFile = process.env.BIB_WASM || path.join(root, 'tex/vendor/bib/rikuy-bib.wasm.b64');
  const wasm = Buffer.from(fs.readFileSync(wasmFile, 'utf8'), 'base64');
  check('B5: the module loads', (await loadBib(wasm)) && bibOn());
  const realExports = (await WebAssembly.instantiate(wasm, {})).instance.exports;

  const JS = () => setNativeBib(null);
  const RUST = () => setNativeBib(nativeParseBib, 0);
  const PAGE = () => setNativeBib(nativeParseBib, 128);
  let compared = 0, differ = [];
  const sameBib = (name, text, file = 't.bib', checkFmt = false) => {
    JS(); const ma = parseBib(text, file);
    RUST(); const mb = parseBib(text, file);
    PAGE(); const mc = parseBib(text, file);
    JS();
    compared++;
    const a = ser(ma), b = ser(mb), c = ser(mc);
    if (a !== b || a !== c) { differ.push(name + (a !== b ? ' (Rust)' : ' (page)')); return false; }
    if (checkFmt) {
      const fa = fmt(ma), fb = fmt(mb);
      if (fa !== fb) { differ.push(name + ' (format)'); return false; }
    }
    return true;
  };

  const repoBibs = ['test/stress/refs.bib', 'sample/refs.bib', 'dev/bench/sample/refs.bib', 'dev/bench/long/refs.bib'];
  let repoOk = 0;
  for (const rel of repoBibs) if (sameBib(rel, fs.readFileSync(path.join(root, rel), 'utf8'), rel, true)) repoOk++;
  check('B5: all ' + repoBibs.length + ' repo .bib files match JS vs Rust vs page (entries + formatting)', repoOk === repoBibs.length, differ.slice(-3));

  const corpusDir = process.argv[2];
  if (corpusDir && fs.existsSync(corpusDir)) {
    const corpusBibs = [];
    const walk = (d) => {
      for (const ent of fs.readdirSync(d, { withFileTypes: true })) {
        const fp = path.join(d, ent.name);
        if (ent.isDirectory()) walk(fp);
        else if (ent.name.endsWith('.bib')) corpusBibs.push(fp);
      }
    };
    walk(corpusDir);
    let cok = 0;
    for (const fp of corpusBibs) if (sameBib(path.relative(corpusDir, fp), fs.readFileSync(fp, 'utf8'), path.basename(fp), true)) cok++;
    check('B5: all ' + corpusBibs.length + ' corpus .bib files match JS vs Rust vs page', corpusBibs.length > 0 && cok === corpusBibs.length, differ.slice(-5));
  }

  let seed = 20261217;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const types = ['article', 'Book', 'INPROCEEDINGS', 'misc', 'phdthesis', 'techreport', 'unpublished', 'comment', 'preamble', 'string'];
  const fnames = ['author', 'title', 'year', 'month', 'journal', 'publisher', 'pages', 'doi', 'url', 'note', 'crossref', 'Author', 'TITLE', 'x_1-2:a+b'];
  const months = ['jan', 'FEB', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const wsChoices = [' ', '  ', '\t', '\n', '\r\n', '\u00A0', '\u2003', '\u3000'];
  const randVal = (macros) => {
    const parts = 1 + Math.floor(rnd() * 3);
    const out = [];
    for (let p = 0; p < parts; p++) {
      const k = Math.floor(rnd() * 5);
      if (k === 0) out.push('{' + pick(['Plain', 'Nested {A {B}}', 'Esc \\} \\{ \\\\', 'Acc {\\"o} {\\\'e}', 'Emoji 😀 café', '']) + '}');
      else if (k === 1) out.push('"' + pick(['Quoted', 'With {nested "quote"} inside', 'Esc \\" here', '']) + '"');
      else if (k === 2) out.push(String(1900 + Math.floor(rnd() * 130)));
      else if (k === 3) out.push(pick(months));
      else out.push(macros.length ? pick(macros) : 'bare_word-1.2/3:4+5');
    }
    return out.join(pick(wsChoices) + '#' + pick(wsChoices));
  };
  let rndOk = 0;
  for (let t = 0; t < 500; t++) {
    const macros = [], pieces = [];
    const nEnt = 1 + Math.floor(rnd() * 12);
    for (let e = 0; e < nEnt; e++) {
      if (rnd() < 0.2) pieces.push('% comment line\nplain text without at\n');
      const tp = pick(types);
      const op = rnd() < 0.8 ? '{' : '(', cl = op === '{' ? '}' : ')';
      if (tp === 'comment' || tp === 'preamble') {
        const inner = op === '{' ? 'text (with parens) and {nested} and \\}' : 'text {with braces} and (nested) and \\)';
        pieces.push('@' + tp + op + inner + cl);
      } else if (tp === 'string') {
        const mn = 'm_' + Math.floor(rnd() * 8);
        macros.push(mn);
        pieces.push('@string' + op + mn + pick(wsChoices) + '=' + pick(wsChoices) + randVal(macros) + cl);
      } else {
        const key = 'k' + Math.floor(rnd() * 6) + (rnd() < 0.2 ? ':2026-a' : '');
        const nf = Math.floor(rnd() * 6), fs_ = [];
        for (let f = 0; f < nf; f++) {
          if (rnd() < 0.1) fs_.push('junk without equals');
          fs_.push(pick(fnames) + pick(wsChoices) + '=' + pick(wsChoices) + randVal(macros));
        }
        pieces.push('@' + tp + pick(['', ' ', '\n']) + op + key + (fs_.length ? ',' + pick(wsChoices) + fs_.join(',' + pick(wsChoices)) : '') + (rnd() < 0.3 ? ',' : '') + cl);
      }
    }
    let text = pieces.join(pick(wsChoices));
    if (rnd() < 0.15 && text.length > 5) text = text.slice(0, Math.floor(rnd() * text.length));
    if (sameBib('rand#' + t, text, 'r.bib', t < 40)) rndOk++;
  }
  check('B5: 500 seeded random .bib texts (macros, #, nested braces, quotes, junk, truncations) match', rndOk === 500, differ.slice(-5));

  const hostile = [
    ['empty', ''],
    ['whitespace only', ' \t\r\n\u00A0\u2028\u2029\u3000\uFEFF'],
    ['lone @', '@'],
    ['@ without open', '@article foo bar'],
    ['@article{ unclosed', '@article{'],
    ['unclosed brace EOF', '@article{k, title={abc'],
    ['unclosed brace trailing backslash', '@article{k, title={abc\\'],
    ['unclosed brace single char', '@article{k, title={'],
    ['unclosed quote EOF', '@article{k, title="abc'],
    ['unclosed quote trailing backslash', '@article{k, title="abc\\'],
    ['lone quote at EOF', '@article{k, title="'],
    ['comment with parens in braces', '@comment{ ( ( ( } @article{k, title={ok}}'],
    ['comment with braces in parens', '@comment( { { { ) @article{k, title={ok}}'],
    ['preamble trailing backslash', '@preamble{abc\\'],
    ['string missing key', '@string{ = {x}} @article{k, title={ok}}'],
    ['string override month', '@string{JAN = {Januar}} @article{k, month = jan}'],
    ['string __proto__ and constructor', '@string{__proto__ = {bad}} @article{k, a = __proto__, b = constructor, __proto__ = {ignored}} @string{constructor = {good}} @article{k2, b = constructor}'],
    ['digits vs macro', '@string{123 = {no}} @article{k, year = 123, note = 123 # jan}'],
    ['over-window type > 40', '@' + 'a'.repeat(45) + '{k, title={x}}'],
    ['over-window key > 300', '@article{' + 'k'.repeat(350) + ', title={x}}'],
    ['over-window field > 100', '@article{k, ' + 'f'.repeat(110) + ' = {x}, ok = {y}}'],
    ['over-window bare value > 200', '@article{k, a = ' + 'v'.repeat(250) + '}'],
    ['lone surrogates and emoji', '@article{k😀, author={A \uD800 B \uDFFF C}, title={🚀 {\\LaTeX}}}'],
    ['CRLF and CR and BOM', '\uFEFF@book{k1,\r\n  author = "A",\r\n  year = 2020\r\n}\r@misc{k2, note={x}}'],
    ['duplicate keys and duplicate fields', '@article{dup, a={1}, a={2}} @book{dup, b={3}, a={4}}'],
    ['crossref and unicode spaces', '@inproceedings{c1,\u00A0crossref\u2003=\u3000{p1}, title={T}}\n@proceedings{p1, title={P}}'],
    ['non-string input', null],
  ];
  let hosOk = 0;
  for (const [name, txt] of hostile) {
    if (typeof txt !== 'string') { if (nativeParseBib(txt, 'h.bib') === null) hosOk++; }
    else if (sameBib('hostile:' + name, txt, 'h.bib', true)) hosOk++;
  }
  check('B5: all ' + hostile.length + ' hostile edge cases match JS vs Rust vs page', hosOk === hostile.length, differ.slice(-5));

  {
    const lines = ['@string{a = "x"}'];
    let prev = 'a';
    for (let k = 0; k < 23; k++) { const cur = 'm' + k; lines.push('@string{' + cur + ' = ' + prev + ' # ' + prev + '}'); prev = cur; }
    lines.push('@article{big, note = ' + prev + '}');
    const r = nativeParseBib(lines.join('\n'), 'blow.bib');
    check('B5: macro blowup past PIECE_LIMIT returns null cleanly without trapping', r === null && bibOn());
  }

  {
    let caught = false;
    const buggy = (src, file) => { const m = nativeParseBib(src, file); if (m && m.size) { m.values().next().value.fields.title = 'PLANTED_WRONG'; } return m; };
    const sample = fs.readFileSync(path.join(root, 'sample/refs.bib'), 'utf8');
    JS(); const a = ser(parseBib(sample, 's.bib'));
    setNativeBib(buggy, 0); const b = ser(parseBib(sample, 's.bib'));
    JS();
    if (a !== b) caught = true;
    check('B5: planted wrong answer is caught by the oracle', caught);
  }

  {
    const traps0 = bibStats.traps;
    const trapped = { ...realExports, run() { throw new WebAssembly.RuntimeError('unreachable'); } };
    check('B5: trapped module installs via test hook', (await loadBib(wasm, { exports: trapped })) && bibOn());
    setNativeBib(nativeParseBib, 0);
    const sample = fs.readFileSync(path.join(root, 'sample/refs.bib'), 'utf8');
    const got = parseBib(sample, 's.bib');
    const want = parseBibJS(sample, 's.bib');
    check('B5: trap disables module for session and falls back to JS', !bibOn() && bibStats.traps === traps0 + 1 && ser(got) === ser(want));
    await loadBib(wasm);
    JS();
  }

  {
    const sub = spawnSync(process.execPath, ['--import', './test/bibrust.mjs', 'test/model.test.mjs'], { cwd: root, encoding: 'utf8' });
    check('B5: test/model.test.mjs passes with Rust bib answering every parseBib', sub.status === 0 && /rust bib: [1-9]\d* calls, \d+ entries, 0 traps/.test(sub.stderr), sub.stderr + sub.stdout.slice(-400));
  }

  console.log('B5 oracle: ' + compared + ' comparisons, ' + differ.length + ' differences');
}
console.log(`bib.test: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
