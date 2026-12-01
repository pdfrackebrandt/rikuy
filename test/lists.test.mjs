// Lists as edits (src/lists.js): reading a list's items and nested lists; an item one level down
// (Tab) into a new list or the one that ends the item before, and back up (Shift+Tab) with the
// items after it staying under it; items made paragraphs again at any level, labels kept as words;
// what labels and numbers a list (enumitem's options, a pandoc list's \def\labelenumi and
// \setcounter, the enumerate package's "(a)", the preamble's \setlist and \renewcommand, LaTeX's
// own), and each written back where it is written; start, continuation, Restart at 1, spacing,
// kind; Word's automatic list markers; sorting; multilevel \setlist lines; LaTeX's depth limit; a
// stranger's long or hostile source read in bounded time.
import assert from 'node:assert/strict';
import * as X from '../src/lists.js';
import { buildModel } from '../src/model.js';

let n = 0;
const ok = (name, f) => { try { f(); n++; } catch (e) { console.error('FAIL', name); throw e; } };
const ap = (src, r) => src.slice(0, r.s) + r.t + src.slice(r.e);
const apE = (src, edits) => { for (const x of [...edits].sort((a, b) => b.s - a.s)) src = src.slice(0, x.s) + x.t + src.slice(x.e); return src; };
const at = (src, w, k = 1) => src.indexOf(w) + k;
const L3 = '\\begin{itemize}\n  \\item One\n  \\item Two\n  \\item Three\n\\end{itemize}\n';
const N3 = '\\begin{itemize}\n  \\item One\n    \\begin{itemize}\n      \\item Two\n      \\item Three\n    \\end{itemize}\n\\end{itemize}\n';
const cfg0 = X.listSetup('\\documentclass{article}\n\\begin{document}\n');

ok('reading: items, labels, nested lists, their parents, the chain at a place', () => {
  const src = '\\begin{enumerate}[label=\\alph*)]\n  \\item[x] One % note\n  \\item Two\n    \\begin{itemize}\n      \\item Deep\n    \\end{itemize}\n\\end{enumerate}';
  const [L] = X.readLists(src);
  assert.equal(L.name, 'enumerate'); assert.equal(L.kind, 'enum'); assert.equal(L.items.length, 2);
  assert.equal(src.slice(L.opt.is, L.opt.ie), 'label=\\alph*)');
  assert.equal(src.slice(L.items[0].lab.is, L.items[0].lab.ie), 'x');
  assert.equal(src.slice(L.items[0].s, L.items[0].e), '\\item[x] One % note');
  const C = L.items[1].lists[0];
  assert.equal(C.name, 'itemize'); assert.equal(C.parent.L, L); assert.equal(C.parent.k, 1); assert.ok(C.direct);
  assert.deepEqual(X.levelOf(C), { level: 1, depth: 2 });
  const ch = X.chainAt(X.readLists(src), at(src, 'Deep'));
  assert.equal(ch.length, 2); assert.equal(ch[1].L.name, 'itemize');
  assert.equal(src.slice(L.nameAt[0], L.nameAt[1]), 'enumerate'); assert.equal(src.slice(L.endAt[0], L.endAt[1]), 'enumerate');
});

ok('Tab: an item goes under the one before, into a new list of its kind or the list that ends it', () => {
  const r = X.demote(L3, 0, L3.length, at(L3, 'Two'), at(L3, 'Two'));
  const once = ap(L3, r);
  assert.equal(once, '\\begin{itemize}\n  \\item One\n    \\begin{itemize}\n      \\item Two\n    \\end{itemize}\n  \\item Three\n\\end{itemize}\n');
  assert.equal(once.slice(r.a - 1, r.a + 2), 'Two');
  const twice = ap(once, X.demote(once, 0, once.length, at(once, 'Three'), at(once, 'Three')));
  assert.equal(twice, N3);
  // the first item has none before it; a list one line long and an item with a comment
  assert.equal(X.demote(L3, 0, L3.length, at(L3, 'One'), at(L3, 'One')), null);
  const tight = '\\begin{itemize}\\item a \\item b % c\n\\item d\\end{itemize}';
  const t2 = ap(tight, X.demote(tight, 0, tight.length, at(tight, 'b ', 0), at(tight, 'b ', 0)));
  assert.equal(t2, '\\begin{itemize}\\item a\n    \\begin{itemize}\n      \\item b % c\n    \\end{itemize}\n\\item d\\end{itemize}');
});

ok('Tab on several selected items moves them together; their own lists come along a level deeper', () => {
  const src = '\\begin{enumerate}\n  \\item A\n  \\item B\n    \\begin{enumerate}\n      \\item Bx\n    \\end{enumerate}\n  \\item C\n  \\item D\n\\end{enumerate}';
  const r = X.demote(src, 0, src.length, at(src, 'B'), at(src, 'C'));
  assert.equal(ap(src, r), '\\begin{enumerate}\n  \\item A\n    \\begin{enumerate}\n      \\item B\n        \\begin{enumerate}\n          \\item Bx\n        \\end{enumerate}\n      \\item C\n    \\end{enumerate}\n  \\item D\n\\end{enumerate}');
});

ok('Shift+Tab: the item goes up after the item it stood in; the items after it stay under it', () => {
  const r = X.promote(N3, 0, N3.length, at(N3, 'Two'), at(N3, 'Two'));
  assert.equal(ap(N3, r), '\\begin{itemize}\n  \\item One\n  \\item Two\n    \\begin{itemize}\n      \\item Three\n    \\end{itemize}\n\\end{itemize}\n');
  const r2 = X.promote(N3, 0, N3.length, at(N3, 'Three'), at(N3, 'Three'));
  assert.equal(ap(N3, r2), '\\begin{itemize}\n  \\item One\n    \\begin{itemize}\n      \\item Two\n    \\end{itemize}\n  \\item Three\n\\end{itemize}\n');
  // Tab then Shift+Tab: the bytes of before
  const d = ap(L3, X.demote(L3, 0, L3.length, at(L3, 'Two'), at(L3, 'Two')));
  assert.equal(ap(d, X.promote(d, 0, d.length, at(d, 'Two'), at(d, 'Two'))), L3);
  // at the first level there is no level up
  assert.equal(X.promote(L3, 0, L3.length, at(L3, 'Two'), at(L3, 'Two')), null);
  // what the item above held after its list goes with the last item that came up
  const tail = '\\begin{itemize}\n  \\item P\n    \\begin{enumerate}[label=(\\roman*),start=2]\n      \\item a\n      \\item b\n      \\item c\n    \\end{enumerate}\n    More of P.\n\\end{itemize}';
  assert.equal(ap(tail, X.promote(tail, 0, tail.length, at(tail, 'item b', 6), at(tail, 'item b', 6))),
    '\\begin{itemize}\n  \\item P\n    \\begin{enumerate}[label=(\\roman*),start=2]\n      \\item a\n    \\end{enumerate}\n  \\item b\n    \\begin{enumerate}[label=(\\roman*),start=3]\n      \\item c\n    \\end{enumerate}\n    More of P.\n\\end{itemize}');
});

ok('LaTeX nests lists four deep of a kind: a fifth is refused, not written', () => {
  // Tab pressed again and again on the last item: one level more each time, then refused at five
  let src = '\\begin{itemize}\\item a\\item b\\item c\\item d\\item e\\end{itemize}';
  const levels = [];
  for (const w of ['b', 'c', 'c', 'd', 'd', 'd', 'e', 'e', 'e', 'e']) {
    const p = at(src, '\\item ' + w, 6), r = X.demote(src, 0, src.length, p, p);
    if (!r || r.refused) { levels.push(w + (r ? '!' : '-')); continue; }
    src = ap(src, r);
    levels.push(w + X.levelOf(X.chainAt(X.readLists(src), at(src, '\\item ' + w, 6)).pop().L).level);
  }
  assert.deepEqual(levels, ['b2', 'c2', 'c3', 'd2', 'd3', 'd4', 'e2', 'e3', 'e4', 'e!']);
  let d = '\\begin{itemize}\\item a\\begin{itemize}\\item b\\begin{itemize}\\item c\\begin{itemize}\\item d\\item e\\end{itemize}\\end{itemize}\\end{itemize}\\end{itemize}';
  assert.deepEqual(X.demote(d, 0, d.length, at(d, 'item e', 5), at(d, 'item e', 5)), { refused: 'deep' });
});

ok('items made paragraphs again: in the middle, at either end, nested, labelled, a description\'s term in bold', () => {
  assert.equal(ap(L3, X.unlist(L3, 0, L3.length, at(L3, 'Two'), at(L3, 'Two'))), '\\begin{itemize}\n  \\item One\n\\end{itemize}\n\nTwo\n\n\\begin{itemize}\n  \\item Three\n\\end{itemize}\n');
  const doc = 'Before.\n\\begin{itemize}\n  \\item only\n\\end{itemize}\nAfter.';
  assert.equal(ap(doc, X.unlist(doc, 0, doc.length, at(doc, 'only'), at(doc, 'only'))), 'Before.\n\nonly\n\nAfter.');
  assert.equal(ap(N3, X.unlist(N3, 0, N3.length, at(N3, 'Two'), at(N3, 'Two'))), '\\begin{itemize}\n  \\item One\n\n    Two\n\n    \\begin{itemize}\n      \\item Three\n    \\end{itemize}\n\\end{itemize}\n');
  const lab = '\\begin{itemize}\n  \\item[a)] one\n  \\item[b)] two\n\\end{itemize}';
  assert.equal(ap(lab, X.unlist(lab, 0, lab.length, at(lab, 'two'), at(lab, 'two'))), '\\begin{itemize}\n  \\item[a)] one\n\\end{itemize}\n\nb) two');
  const d = '\\begin{description}\n  \\item[Term] Def\n  \\item[Other] More\n\\end{description}';
  assert.equal(ap(d, X.unlist(d, 0, d.length, at(d, 'Def'), at(d, 'Def'))), '\\textbf{Term} Def\n\n\\begin{description}\n  \\item[Other] More\n\\end{description}');
  // two selected items at once
  assert.equal(ap(L3, X.unlist(L3, 0, L3.length, at(L3, 'One'), at(L3, 'Two'))), 'One\n\nTwo\n\n\\begin{itemize}\n  \\item Three\n\\end{itemize}\n');
  // the set up stays with the list that keeps items
  const su = '\\begin{itemize}\n\\setlength\\itemsep{0pt}\n  \\item one\n  \\item two\n\\end{itemize}';
  assert.equal(ap(su, X.unlist(su, 0, su.length, at(su, 'one'), at(su, 'one'))), 'one\n\n\\begin{itemize}\n  \\setlength\\itemsep{0pt}\n  \\item two\n\\end{itemize}');
});

ok('formats: enumitem options, label*, the enumerate package, a pandoc list, the preamble, LaTeX\'s own', () => {
  const f = (src, c = cfg0, k = 0) => X.formatOf(src, X.allLists(X.readLists(src))[k], c);
  assert.deepEqual([f('\\begin{enumerate}[label=\\alph*), start=3, nosep]\\item a\\end{enumerate}').label, f('\\begin{enumerate}[label=\\alph*), start=3, nosep]\\item a\\end{enumerate}').start, f('\\begin{enumerate}[label=\\alph*), start=3, nosep]\\item a\\end{enumerate}').sep], ['\\alph*)', 3, 'nosep']);
  assert.equal(f('\\begin{enumerate}[(i)]\\item a\\end{enumerate}').label, '(\\roman*)');
  assert.equal(f('\\begin{enumerate}[(i)]\\item a\\end{enumerate}').from, 'short');
  const pd = f('\\begin{enumerate}\n\\def\\labelenumi{\\Alph{enumi}.}\n\\setcounter{enumi}{6}\n\\item G\n\\end{enumerate}');
  assert.deepEqual([pd.label, pd.from, pd.start, pd.startFrom], ['\\Alph*.', 'def', 7, 'counter']);
  const pre = '\\documentclass{article}\n\\usepackage{enumitem}\n\\setlist[enumerate,2]{label=\\arabic{enumi}.\\arabic*}\n\\setlist{nosep}\n\\renewcommand{\\labelitemi}{--}\n\\begin{document}\n';
  const cfg = X.listSetup(pre);
  const nested = '\\begin{enumerate}\\item a\\begin{enumerate}\\item b\\end{enumerate}\\end{enumerate}';
  const inner = f(nested, cfg, 1);
  assert.deepEqual([inner.label, inner.from, inner.sep, inner.level], ['\\arabic{enumi}.\\arabic*', 'setlist', 'nosep', 2]);
  assert.equal(f('\\begin{itemize}\\item a\\end{itemize}', cfg).label, '--');
  assert.equal(X.bulletGlyph(f('\\begin{itemize}\\item a\\end{itemize}', cfg).label), '–');
  assert.equal(f(nested, cfg0, 1).label, '(\\alph*)');
  assert.equal(f('\\begin{itemize}\\item a\\begin{itemize}\\item b\\end{itemize}\\end{itemize}', cfg0, 1).label, '\\normalfont\\bfseries\\textendash');
  assert.ok(f('\\begin{enumerate}[resume]\\item a\\end{enumerate}').resume);
  assert.equal(f('\\begin{itemize}\n\\tightlist\n\\item a\\end{itemize}').sep, 'tight');
  // (round 5, the corpus's facharbeit-rsa: enumitem reads \Roman{*} as \Roman*, (I) (II) in the PDF)
  const rs = f('\\begin{enumerate}[label=(\\Roman{*}),labelsep=0.5em]\\item a\\end{enumerate}');
  assert.deepEqual([rs.label, X.numText(rs.label, 2)], ['(\\Roman*)', '(II)']);
  assert.equal(f(nested, X.listSetup('\\usepackage{enumitem}\n\\setlist[enumerate,2]{label=\\alph{ * }.}\n\\begin{document}\n'), 1).label, '\\alph*.');
});

ok('labels written where they are written: an option, a short label, a definition; or added the document\'s way', () => {
  const one = (src, code, mech = 'enumitem', c = cfg0) => { const r = X.labelEdits(src, X.readLists(src)[0], code, c, mech); return r && { t: apE(src, r.edits), pkgs: r.pkgs }; };
  assert.deepEqual(one('\\begin{enumerate}\\item a\\end{enumerate}', '\\alph*)'), { t: '\\begin{enumerate}[label=\\alph*)]\\item a\\end{enumerate}', pkgs: ['enumitem'] });
  assert.equal(one('\\begin{enumerate}[label=\\alph*),start=2]\\item a\\end{enumerate}', '\\roman*.').t, '\\begin{enumerate}[label=\\roman*.,start=2]\\item a\\end{enumerate}');
  // LaTeX's own label again: the key goes, and empty brackets with it
  assert.equal(one('\\begin{enumerate}[label=\\alph*)]\\item a\\end{enumerate}', null).t, '\\begin{enumerate}\\item a\\end{enumerate}');
  assert.equal(one('\\begin{enumerate}[label=\\alph*)]\\item a\\end{enumerate}', '\\arabic*.').t, '\\begin{enumerate}\\item a\\end{enumerate}');
  assert.equal(one('\\begin{enumerate}[(a)]\\item a\\end{enumerate}', '\\roman*.', 'short').t, '\\begin{enumerate}[i.]\\item a\\end{enumerate}');
  assert.equal(one('\\begin{enumerate}[(a)]\\item a\\end{enumerate}', null, 'short').t, '\\begin{enumerate}\\item a\\end{enumerate}');
  assert.equal(one('\\begin{enumerate}\\item a\\end{enumerate}', 'Step \\arabic*:', 'short').t, '\\begin{enumerate}[Step 1:]\\item a\\end{enumerate}');
  assert.equal(one('\\begin{enumerate}\n\\def\\labelenumi{\\alph{enumi})}\n\\item a\\end{enumerate}', '(\\roman*)').t, '\\begin{enumerate}\n\\def\\labelenumi{(\\roman{enumi})}\n\\item a\\end{enumerate}');
  assert.equal(one('\\begin{itemize}\\item a\\end{itemize}', '$\\circ$').t, '\\begin{itemize}[label=$\\circ$]\\item a\\end{itemize}');
  // bullets without enumitem (the enumerate package loaded): \renewcommand in the list
  assert.equal(one('\\begin{itemize}\n  \\item a\n\\end{itemize}', '$\\circ$', 'short').t, '\\begin{itemize}\n  \\renewcommand{\\labelitemi}{$\\circ$}\n  \\item a\n\\end{itemize}');
  assert.equal(one('\\begin{itemize}\\item a\\end{itemize}', '\\textbullet').t, '\\begin{itemize}\\item a\\end{itemize}');
  // a value with a comma or a bracket is braced
  assert.equal(one('\\begin{enumerate}\\item a\\end{enumerate}', 'Item [\\arabic*]').t, '\\begin{enumerate}[label={Item [\\arabic*]}]\\item a\\end{enumerate}');
  // a description list has no label of its own
  assert.equal(one('\\begin{description}\\item[x] a\\end{description}', '\\alph*)'), null);
});

ok('start, continue, Restart at 1, spacing, kind', () => {
  const L = (s) => X.readLists(s)[0];
  const e = '\\begin{enumerate}[label=\\alph*)]\n  \\item a\n  \\item b\n\\end{enumerate}';
  assert.equal(apE(e, X.startEdits(e, L(e), 5, cfg0, 'enumitem').edits), e.replace('\\alph*)]', '\\alph*),start=5]'));
  const s5 = e.replace('\\alph*)]', '\\alph*),start=5]');
  assert.equal(apE(s5, X.startEdits(s5, L(s5), 1, cfg0, 'enumitem').edits), e);
  assert.equal(apE(s5, X.resumeEdits(s5, L(s5), true, cfg0).edits), e.replace('\\alph*)]', '\\alph*),resume]'));
  const pd = '\\begin{enumerate}\n\\setcounter{enumi}{4}\n\\item E\n\\end{enumerate}';
  assert.equal(apE(pd, X.startEdits(pd, L(pd), 3, cfg0, 'enumitem').edits), pd.replace('{4}', '{2}'));
  assert.equal(apE(pd, X.startEdits(pd, L(pd), 1, cfg0, 'enumitem').edits), '\\begin{enumerate}\n\\item E\n\\end{enumerate}');
  assert.equal(apE('\\begin{enumerate}\n  \\item a\n\\end{enumerate}', X.startEdits('\\begin{enumerate}\n  \\item a\n\\end{enumerate}', L('\\begin{enumerate}\n  \\item a\n\\end{enumerate}'), 4, cfg0, 'short').edits), '\\begin{enumerate}\n  \\setcounter{enumi}{3}\n  \\item a\n\\end{enumerate}');
  const r = X.restartEdit(s5, L(s5), 1);
  assert.equal(ap(s5, r), '\\begin{enumerate}[label=\\alph*),start=5]\n  \\item a\n\\end{enumerate}\n\\begin{enumerate}[label=\\alph*)]\n  \\item b\n\\end{enumerate}');
  const i = '\\begin{itemize}\n\\setlength{\\itemsep}{0pt}\n\\item a\n\\end{itemize}';
  assert.equal(apE(i, X.sepEdits(i, L(i), 'nosep', cfg0).edits), '\\begin{itemize}[nosep]\n\\item a\n\\end{itemize}');
  assert.equal(apE('\\begin{itemize}[nosep]\\item a\\end{itemize}', X.sepEdits('\\begin{itemize}[nosep]\\item a\\end{itemize}', L('\\begin{itemize}[nosep]\\item a\\end{itemize}'), null, cfg0).edits), '\\begin{itemize}\\item a\\end{itemize}');
  assert.equal(apE('\\begin{itemize}\\item a\\end{itemize}', X.sepEdits('\\begin{itemize}\\item a\\end{itemize}', L('\\begin{itemize}\\item a\\end{itemize}'), '2pt', cfg0).edits), '\\begin{itemize}[itemsep=2pt]\\item a\\end{itemize}');
  // another kind: a label or a start that was the other kind's goes
  assert.equal(apE(s5, X.kindEdits(s5, L(s5), 'itemize')), '\\begin{itemize}\n  \\item a\n  \\item b\n\\end{itemize}');
  assert.equal(apE('\\begin{itemize}[nosep]\\item a\\end{itemize}', X.kindEdits('\\begin{itemize}[nosep]\\item a\\end{itemize}', L('\\begin{itemize}[nosep]\\item a\\end{itemize}'), 'enumerate')), '\\begin{enumerate}[nosep]\\item a\\end{enumerate}');
});

ok('Word\'s automatic list markers', () => {
  const m = (t) => { const x = X.autoMarker(t); return x && [x.name, x.star, x.start]; };
  assert.deepEqual(m('-'), ['itemize', null, 1]); assert.deepEqual(m('*'), ['itemize', null, 1]);
  assert.deepEqual(m('1.'), ['enumerate', '\\arabic*.', 1]); assert.deepEqual(m('3)'), ['enumerate', '\\arabic*)', 3]);
  assert.deepEqual(m('a)'), ['enumerate', '\\alph*)', 1]); assert.deepEqual(m('(b)'), ['enumerate', '(\\alph*)', 2]);
  assert.deepEqual(m('i.'), ['enumerate', '\\roman*.', 1]); assert.deepEqual(m('IV.'), ['enumerate', '\\Roman*.', 4]);
  assert.deepEqual(m('A.'), ['enumerate', '\\Alph*.', 1]);
  // (a phone's keyboard turns "-" into a dash, which the source holds as -- or ---)
  for (const t of ['--', '---', '–', '—', '•']) assert.deepEqual(m(t), ['itemize', null, 1], t);
  for (const t of ['1', 'ab.', '(a.', '----', '1.2', '', 'iiii.']) assert.equal(X.autoMarker(t), null, t);
});

ok('numbers and bullets as the page shows them', () => {
  assert.equal(X.numText('\\arabic{enumi}.\\arabic*.', 2, [3]), '3.2.');
  assert.equal(X.numText('(\\alph*)', 2), '(b)');
  assert.equal(X.numText('\\textbf{\\Roman*.}', 4), 'IV.');
  assert.equal(X.starOf('\\theenumi.\\alph{enumii}', 2), '{\\arabic{enumi}}.\\alph*');
  assert.equal(X.l2eOf('(\\roman*)', 2), '(\\roman{enumii})');
  assert.equal(X.shortOf('\\alph*)'), 'a)'); assert.equal(X.shortOf('x] \\arabic*'), '{x] }1'); assert.equal(X.shortOf('Item \\arabic*'), '{Item }1'); assert.equal(X.shortOf('\\arabic{enumi}.\\arabic*'), '{\\arabic{enumi}.}1');
  assert.equal(X.starOfShort('{Step} 1:'), '{Step} \\arabic*:');
  const g = ['\\textbullet', '$\\bullet$', '--', '\\tiny$\\blacksquare$', '$\\circ$', '\\checkmark', '{}', 'x', '\\normalfont\\bfseries\\textendash', '\\ding{51}'].map(X.bulletGlyph);
  assert.deepEqual(g, ['•', '•', '–', '▪', '◦', '✓', '', 'x', '–', null]);
  assert.ok(X.sameBullet('$\\bullet$', '\\textbullet') && !X.sameBullet('$\\circ$', '\\textbullet'));
});

ok('sorting: items by their words, numbers, descending, comments kept on their lines', () => {
  const src = '\\begin{itemize}\n  \\item Pear\n  \\item apple % fruit\n  \\item Fig\n\\end{itemize}';
  const [L] = X.readLists(src);
  const pieces = L.items.map((x) => ({ s: x.s, e: x.e }));
  const r = X.sortEdit(src, pieces, ['Pear', 'apple', 'Fig']);
  assert.equal(ap(src, r), '\\begin{itemize}\n  \\item apple % fruit\n  \\item Fig\n  \\item Pear\n\\end{itemize}');
  assert.equal(ap(src, X.sortEdit(src, pieces, ['Pear', 'apple', 'Fig'], { descending: true })), '\\begin{itemize}\n  \\item Pear\n  \\item Fig\n  \\item apple % fruit\n\\end{itemize}');
  const one = '\\begin{itemize}\\item b % x\n\\item a\\end{itemize}';
  const [M] = X.readLists(one);
  assert.equal(ap(one, X.sortEdit(one, M.items.map((x) => ({ s: x.s, e: x.e })), ['b', 'a'])), '\\begin{itemize}\\item a\n\\item b % x\n\\end{itemize}');
  const nums = 'x10\n\nx9\n\nx100';
  assert.equal(ap(nums, X.sortEdit(nums, [{ s: 0, e: 3 }, { s: 5, e: 7 }, { s: 9, e: 13 }], ['x10', 'x9', 'x100'], { type: 'number' })), 'x9\n\nx10\n\nx100');
  assert.equal(X.sortEdit(nums, [{ s: 0, e: 3 }], ['x10']), null);
});

ok('multilevel lists: \\setlist lines changed where they are, added once, taken out for LaTeX\'s own', () => {
  const pre = '\\documentclass{article}\n\\usepackage{enumitem}\n\\setlist[enumerate,2]{label=(\\roman*)}\n\\begin{document}\nx\n\\end{document}';
  const r = X.multilevelEdits(pre, 'enum', X.MULTI[0].labels);
  const t = apE(pre, r.edits);
  assert.equal(t, '\\documentclass{article}\n\\usepackage{enumitem}\n\\setlist[enumerate,2]{label=\\alph*.}\n\\setlist[enumerate,1]{label=\\arabic*.}\n\\setlist[enumerate,3]{label=\\roman*.}\n\\setlist[enumerate,4]{label=\\Alph*.}\n\\begin{document}\nx\n\\end{document}');
  assert.deepEqual(X.multilevelOf(X.listSetup(t), 'enum'), X.MULTI[0].labels);
  assert.equal(apE(t, X.multilevelEdits(t, 'enum', null).edits), '\\documentclass{article}\n\\usepackage{enumitem}\n\\begin{document}\nx\n\\end{document}');
  // a \setlist with more than a label keeps the rest
  const more = '\\documentclass{article}\n\\setlist[itemize,1]{label=--,nosep}\n\\begin{document}\n';
  assert.equal(apE(more, X.multilevelEdits(more, 'item', null).edits), '\\documentclass{article}\n\\setlist[itemize,1]{nosep}\n\\begin{document}\n');
  assert.equal(X.multilevelEdits('no preamble', 'enum', null), null);
});

ok('the page draws what TeX prints: start, resume per level, \\setlist, a pandoc list, bullets, \\ref', () => {
  const src = '\\documentclass{article}\n\\usepackage{enumitem}\n\\setlist[enumerate,2]{label=\\arabic{enumi}.\\arabic*.}\n\\begin{document}\n' +
    '\\begin{enumerate}[start=3]\n\\item A\\label{a}\n\\item B\n  \\begin{enumerate}\n  \\item Ba\\label{ba}\n  \\end{enumerate}\n\\end{enumerate}\n' +
    '\\begin{enumerate}[resume]\n\\item C\n\\end{enumerate}\n\\begin{itemize}[label=$\\circ$,nosep]\n\\item c\n\\end{itemize}\n' +
    '\\begin{enumerate}\n\\def\\labelenumi{\\alph{enumi})}\n\\setcounter{enumi}{4}\n\\item E\n\\end{enumerate}\n\\begin{enumerate}[(i)]\\item R\\label{r}\\end{enumerate}\nSee \\ref{a}, \\ref{ba}, \\ref{r}.\n\\end{document}\n';
  const M = buildModel({ files: new Map([['main.tex', src]]), main: 'main.tex' });
  const labels = M.blocks.flatMap((b) => b.items).filter((x) => x.label).map((x) => x.label.map((y) => y.text).join(''));
  assert.deepEqual(labels, ['3.', '4.', '4.1.', '5.', '◦', 'e)', '(i)']);
  const sep = M.blocks.flatMap((b) => b.items).find((x) => x.label && x.label[0].text === '◦');
  assert.equal(sep.liSep, 0);
  const last = M.blocks[M.blocks.length - 1].items[0].inl.map((x) => x.text || '').join('');
  assert.ok(last.includes('3') && last.includes('4.1.') && last.includes('i'), last);
  const first = M.blocks.flatMap((b) => b.items).find((x) => x.listFmt);
  assert.deepEqual(first.listFmt, [3, { t: 'Decimal' }, { t: 'Period' }]);
  // LaTeX's own \ref of a nested item: 1a
  const d2 = '\\documentclass{article}\n\\begin{document}\n\\begin{enumerate}\\item A\\begin{enumerate}\\item B\\label{b}\\end{enumerate}\\end{enumerate}\nRef \\ref{b}.\n\\end{document}\n';
  const M2 = buildModel({ files: new Map([['main.tex', d2]]), main: 'main.tex' });
  assert.ok(M2.blocks[M2.blocks.length - 1].items[0].inl.map((x) => x.text || '').join('').includes('1a'));
});

ok('a file written with CRLF keeps CRLF, and the caret its place', () => {
  const s = '\\begin{itemize}\r\n  \\item One\r\n  \\item Two\r\n\\end{itemize}\r\n';
  const r = X.demote(s, 0, s.length, at(s, 'Two'), at(s, 'Two'));
  const t = ap(s, r);
  assert.equal(t, '\\begin{itemize}\r\n  \\item One\r\n    \\begin{itemize}\r\n      \\item Two\r\n    \\end{itemize}\r\n\\end{itemize}\r\n');
  assert.equal(t.slice(r.a - 1, r.a + 2), 'Two');
  assert.equal(ap(t, X.promote(t, 0, t.length, at(t, 'Two'), at(t, 'Two'))), s);
  const e = '\\begin{enumerate}\r\n  \\item a\r\n\\end{enumerate}';
  assert.equal(apE(e, X.startEdits(e, X.readLists(e)[0], 3, cfg0, 'short').edits), '\\begin{enumerate}\r\n  \\setcounter{enumi}{2}\r\n  \\item a\r\n\\end{enumerate}');
  const u = ap(s, X.unlist(s, 0, s.length, at(s, 'Two'), at(s, 'Two')));
  assert.ok(!/[^\r]\n/.test(u), JSON.stringify(u));
});

ok('an empty item keeps its one space, so what is typed there stays the item\'s', () => {
  const s = '\\begin{itemize}\n  \\item One\n    \\begin{itemize}\n      \\item Two\n      \\item \n    \\end{itemize}\n\\end{itemize}';
  const [L] = X.readLists(s);
  assert.equal(s.slice(L.items[0].lists[0].items[1].s, L.items[0].lists[0].items[1].e), '\\item ');
  const p = s.indexOf('\\item \n') + 6;
  assert.equal(ap(s, X.promote(s, 0, s.length, p, p)), '\\begin{itemize}\n  \\item One\n    \\begin{itemize}\n      \\item Two\n    \\end{itemize}\n  \\item \n\\end{itemize}');
});

ok('a stranger\'s source: long, unclosed, nested deep, read in bounded time', () => {
  let t0 = Date.now();
  const many = '\\begin{itemize}\n' + '  \\item x\n'.repeat(20000) + '\\end{itemize}';
  const r = X.demote(many, 0, many.length, many.length - 30, many.length - 30);
  assert.ok(r && Date.now() - t0 < 3000, 'demote on 20 000 items ' + (Date.now() - t0) + ' ms');
  t0 = Date.now();
  const pre = '\\documentclass{article}\n' + '\\setlist['.repeat(20000) + '\\renewcommand{'.repeat(20000) + '\n\\begin{document}\n';
  X.listSetup(pre);
  assert.ok(Date.now() - t0 < 2000, 'listSetup ' + (Date.now() - t0) + ' ms');
  t0 = Date.now();
  const deep = '\\begin{itemize}\\item a'.repeat(300) + '\\end{itemize}'.repeat(300);
  X.chainAt(X.readLists(deep), deep.length - 2000);
  assert.ok(Date.now() - t0 < 2000, 'deep ' + (Date.now() - t0) + ' ms');
  t0 = Date.now();
  const opt = '\\begin{enumerate}[' + 'label={'.repeat(5000) + ']\\item a\\end{enumerate}';
  const [L] = X.readLists(opt);
  if (L) X.formatOf(opt, L, cfg0);
  assert.ok(Date.now() - t0 < 2000, 'options ' + (Date.now() - t0) + ' ms');
  // a \theenumi that names itself does not grow without end (TeX loops; the page must not)
  t0 = Date.now();
  const self = X.starOf('\\theenumi.', 1, { 1: '\\theenumi'.repeat(200) });
  assert.ok(self.length <= 2000 && Date.now() - t0 < 500, 'self naming ' + self.length + ' chars, ' + (Date.now() - t0) + ' ms');
  const M = buildModel({ files: new Map([['main.tex', '\\documentclass{article}\n\\renewcommand{\\theenumi}{' + '\\theenumi'.repeat(150) + '}\n\\begin{document}\n\\begin{enumerate}\\item a\\item b\\end{enumerate}\n\\end{document}\n']]), main: 'main.tex' });
  assert.ok(M.blocks.length && Date.now() - t0 < 2000, 'the page with it ' + (Date.now() - t0) + ' ms');
  // a label of 100 000 characters on 2000 items is not copied onto each
  t0 = Date.now();
  const long = '\\documentclass{article}\n\\usepackage{enumitem}\n\\begin{document}\n\\begin{enumerate}[label={' + 'x'.repeat(100000) + '\\arabic*}]\n' + '\\item a\n'.repeat(2000) + '\\end{enumerate}\n\\end{document}\n';
  const M2 = buildModel({ files: new Map([['main.tex', long]]), main: 'main.tex' });
  const lab = M2.blocks.flatMap((b) => b.items).find((x) => x.label);
  assert.ok(lab.label[0].text.length <= 400 && Date.now() - t0 < 3000, 'long label ' + lab.label[0].text.length + ', ' + (Date.now() - t0) + ' ms');
  // a region larger than the bound is not read at all
  assert.deepEqual(X.readLists('x'.repeat(500000)), []);
});

// ---- the hostile review of PR 22: each finding's case ------------------------------------------
const doc = (pre, body) => '\\documentclass{article}\n' + pre + '\\begin{document}\n' + body + '\n\\end{document}\n';

ok('review H1: beside the enumerate package or paralist, spacing and levels in LaTeX\'s own forms, never enumitem', () => {
  const L = (s) => X.readLists(s)[0];
  const e = '\\begin{enumerate}[(a)]\n  \\item a\n\\end{enumerate}';
  const r = X.sepEdits(e, L(e), '0pt', cfg0, 'short');
  assert.deepEqual(r.pkgs, []);
  assert.equal(apE(e, r.edits), '\\begin{enumerate}[(a)]\n  \\setlength{\\itemsep}{0pt}\n  \\item a\n\\end{enumerate}');
  // (rewritten where it is, and enumitem's nosep refused)
  const w = apE(e, r.edits);
  assert.equal(apE(w, X.sepEdits(w, L(w), '2pt', cfg0, 'short').edits), w.replace('{0pt}', '{2pt}'));
  assert.equal(X.sepEdits(e, L(e), 'nosep', cfg0, 'paralist'), null);
  const pre = doc('\\usepackage{enumerate}\n', 'x');
  const m = X.multilevelEdits(pre, 'enum', ['\\arabic*.', '\\alph*)', undefined, undefined], undefined, 'short');
  assert.deepEqual(m.pkgs, []);
  const out = apE(pre, m.edits);
  assert.ok(out.includes('\\renewcommand{\\labelenumi}{\\arabic{enumi}.}\n\\renewcommand{\\labelenumii}{\\alph{enumii})}\n'), out);
  assert.ok(!/enumitem|setlist/.test(out));
  // (the line written is the one rewritten the next time, and LaTeX's own again takes it away)
  const again = apE(out, X.multilevelEdits(out, 'enum', [undefined, '\\roman*.', undefined, undefined], undefined, 'short').edits);
  assert.ok(again.includes('\\renewcommand{\\labelenumii}{\\roman{enumii}.}') && !again.includes('\\alph{enumii})'), again);
  const back = apE(again, X.multilevelEdits(again, 'enum', [null, null, null, null], undefined, 'short').edits);
  assert.ok(!back.includes('renewcommand'), back);
});

ok('review H3: levels left as they were are not written; a hand written label is kept', () => {
  const pre = doc('\\usepackage{enumitem}\n\\setlist[enumerate,1]{label=\\textbf{\\alph*}}\n\\setlist[enumerate,2]{label=\\S\\roman*}\n\\setlist[itemize,1]{label=\\ding{43}}\n', 'x');
  assert.deepEqual(X.multilevelEdits(pre, 'enum', [undefined, undefined, undefined, undefined]).edits, []);
  const one = apE(pre, X.multilevelEdits(pre, 'enum', [undefined, '\\roman*)', undefined, undefined]).edits);
  assert.ok(one.includes('\\setlist[enumerate,1]{label=\\textbf{\\alph*}}') && one.includes('\\setlist[enumerate,2]{label=\\roman*)}'), one);
  assert.ok(!one.includes('enumerate,3') && !one.includes('enumerate,4'), one);
  assert.deepEqual(X.multilevelEdits(pre, 'item', [undefined, undefined, undefined, undefined]).edits, []);
  // (what the dialog reads back as a style and its text, and what it cannot, kept as Custom)
  assert.equal(X.numberParts('\\textbf{\\alph*}'), null);
  assert.equal(X.numberParts('\\S\\roman*'), null);
  assert.deepEqual(X.numberParts('\\arabic{enumi}.\\alph*)'), { before: '', style: 'alph', after: ')', up: ['arabic'] });
  // (a stranger's label read by the dialogs in bounded time: a pattern that let the text after
  // each command split two ways took 15 s for ten of these)
  const evil = ('\\q' + 'a'.repeat(6)).repeat(30) + '\\';
  const t = performance.now();
  assert.equal(X.numberParts(evil), null);
  assert.equal(X.numberParts(evil.slice(0, 190) + '\\alph*'), null);
  X.labelText(evil.repeat(50));
  assert.ok(performance.now() - t < 200);
});

ok('review M4: a label\'s ~ is a no-break space in the field and ~ again when written back', () => {
  const p = X.numberParts('Step~\\arabic*.');
  assert.deepEqual(p, { before: 'Step\u00A0', style: 'arabic', after: '.', up: [] });
  assert.equal(X.labelText('\\#\\%{}'), '#%');
  assert.equal(X.labelText('\\emph{x}'), null);
});

ok('review M3: a typed bullet pdfLaTeX\'s fonts lack is a symbol\'s LaTeX or refused; XeLaTeX and LuaLaTeX take it', () => {
  assert.ok(X.bulletCode('»', { unicode: false }).error);
  assert.deepEqual(X.bulletCode('→', { unicode: false }), { code: '$\\rightarrow$', pkg: null });
  assert.deepEqual(X.bulletCode('✓', { unicode: false }), { code: '\\checkmark', pkg: 'amssymb' });
  assert.deepEqual(X.bulletCode('»', { unicode: true }), { code: '»', pkg: null });
  assert.deepEqual(X.bulletCode('»', { unicode: false, t1: true }), { code: '»', pkg: null });
  assert.ok(X.bulletCode('\\textbf{→}', { unicode: false }).error);
  assert.deepEqual(X.textEngine(doc('\\usepackage{fontspec}\n', 'x')), { unicode: true, t1: false });
  assert.deepEqual(X.textEngine(doc('\\usepackage[T1]{fontenc}\n', 'x')), { unicode: false, t1: true });
  assert.deepEqual(X.textEngine('% !TeX program = lualatex\n' + doc('', 'x')), { unicode: true, t1: false });
  assert.deepEqual(X.textEngine(doc('', 'x'), 'xelatex'), { unicode: true, t1: false });
  // (a stranger's preamble read in bounded time)
  const t = performance.now();
  for (const w of ['\\usepackage[T1 ', '\\documentclass[', '\\usepackage{']) X.textEngine(doc(w.repeat(20000), 'x'));
  assert.ok(performance.now() - t < 1000);
});

ok('review M1: the page\'s labels and references are the ones TeX prints', () => {
  const labels = (src) => {
    const M = buildModel({ files: new Map([['main.tex', src]]), main: 'main.tex' });
    const txt = (inl) => inl.map((x) => (x.text != null ? x.text : x.t != null ? x.t : x.kids ? txt(x.kids) : '')).join('');
    const out = [];
    for (const b of M.blocks) for (const it of b.items) { if (it.label) out.push(txt(it.label)); if (it.inl) out.push(txt(it.inl)); }
    return out.join(' ').replace(/\u200B/g, '').replace(/\s+/g, ' ').trim();
  };
  const ei = '\\usepackage{enumitem}\n';
  // (each checked against pdfLaTeX: test/lists.py compiles them in the page)
  assert.equal(labels(doc(ei, '\\begin{enumerate}[label=\\alph*),start=3]\\item A\\end{enumerate}\n\n\\begin{enumerate}[resume*]\\item B\\end{enumerate}')), 'c) A d) B');
  assert.equal(labels(doc(ei, '\\begin{enumerate}[series=foo]\\item A\\item B\\end{enumerate}\n\n\\begin{enumerate}\\item C\\end{enumerate}\n\n\\begin{enumerate}[resume=foo]\\item D\\end{enumerate}')), '1. A 2. B 1. C 3. D');
  assert.equal(labels(doc(ei, '\\begin{itemize}\\item a \\begin{enumerate}\\item x\\item y\\end{enumerate}\\end{itemize}\n\n\\begin{enumerate}[resume]\\item zz\\end{enumerate}')), '• a 1. x 2. y 1. zz');
  assert.equal(labels(doc('', '\\begin{enumerate}\\item One\\label{o}\\item Two\\end{enumerate} See \\ref{o}.').replace('\\begin{document}', '\\renewcommand{\\theenumi}{\\alph{enumi}}\n\\begin{document}')), 'a. One b. Two See a.');
  assert.equal(labels(doc(ei, '\\begin{enumerate}[label=\\alph*),ref=\\alph*]\\item One\\label{o}\\end{enumerate} See \\ref{o}.')), 'a) One See a.');
  assert.equal(labels(doc('\\usepackage{enumerate}\n', '\\begin{enumerate}\\item A\\begin{enumerate}[(i)]\\item B\\label{b}\\end{enumerate}\\end{enumerate} See \\ref{b}.')), '1. A (i) B See 1i.');
  assert.equal(labels(doc('', '\\begin{enumerate}\\item A\\label{a} \\begin{enumerate}\\item B\\label{b} \\begin{enumerate}\\item C\\label{c}\\end{enumerate}\\end{enumerate}\\end{enumerate}\nRefs: \\ref{a}, \\ref{b}, \\ref{c}.')), '1. A (a) B i. C Refs: 1, 1a, 1(a)i.');
  // (a labelled item steps no number; \alph of 0 prints nothing)
  assert.equal(labels(doc('', '\\begin{enumerate}\\item[(x)] A\\item B\\end{enumerate}')), '(x) A 1. B');
  assert.equal(labels(doc(ei, '\\begin{enumerate}[start=0,label=\\alph*)]\\item A\\item B\\end{enumerate}')), ') A a) B');
  // (letters stop at z: start=27 would be TeX's "Counter too large")
  assert.equal(X.maxStart({ label: '\\alph*)' }), 26);
  assert.equal(X.maxStart({ label: '\\arabic*.' }), 99999);
});

ok('review M2: a \\theenumi that names itself, under 2000 lists, costs a keystroke little', () => {
  let many = '';
  for (let i = 0; i < 2000; i++) many += '\\begin{enumerate}\\item a' + i + '\\end{enumerate}\n';
  const src = doc('\\renewcommand{\\theenumi}{' + '\\theenumi'.repeat(220) + '}\n', many);
  const m = buildModel({ files: new Map([['main.tex', src]]), main: 'main.tex' });
  let best = Infinity;
  for (let k = 0; k < 3; k++) {
    const t = performance.now();
    buildModel({ files: new Map([['main.tex', src.replace('a1000', 'a1000' + 'x'.repeat(k + 1))]]), main: 'main.tex' }, m);
    best = Math.min(best, performance.now() - t);
  }
  // (1.4 s before; about 50 ms here, the same document without the line about 35)
  assert.ok(best < 400, 'rebuild ' + best.toFixed(0) + ' ms');
  assert.ok(X.starOf('\\theenumi'.repeat(220), 1, { 1: '\\theenumi'.repeat(220) }).length <= 2000);
});

ok('review lows: \\noindent, joins past a comment, split numbers going on, CRLF in Sort', () => {
  // (an automatic list's \noindent goes with the paragraph it was for)
  const p = 'x\n\n\\noindent 1. Item';
  assert.equal(X.noindentBefore(p, p.indexOf('1.')), p.indexOf('\\noindent'));
  assert.equal(X.noindentBefore('x\n\n1. Item', 3), 3);
  const { edits } = X.listFrom(p, [{ s: p.indexOf('1.'), e: p.length }], 'enumerate', '', p.length);
  assert.ok(!apE(p, edits).includes('\\noindent'), apE(p, edits));
  // (Tab joins the list before even where its \end line has a comment; a line of percent signs
  // there, from a stranger, read in a line's time: a pattern that split them took 16 s for 30)
  const pc = '\\begin{itemize}\n  \\item One\n    \\begin{itemize}\n      \\item Sub\n    \\end{itemize}' + '%'.repeat(1500) + '\nx\n  \\item Two\n\\end{itemize}';
  const t0 = performance.now();
  X.demote(pc, 0, pc.length, at(pc, 'Two'), at(pc, 'Two'));
  X.promote(pc, 0, pc.length, at(pc, 'Sub'), at(pc, 'Sub'));
  assert.ok(performance.now() - t0 < 500, (performance.now() - t0) + ' ms');
  // (Tab joins the list before even where its \end line has a comment)
  const s = '\\begin{itemize}\n  \\item One\n    \\begin{itemize}\n      \\item Sub\n    \\end{itemize} % end sub\n  \\item Two\n\\end{itemize}';
  assert.equal(ap(s, X.demote(s, 0, s.length, at(s, 'Two'), at(s, 'Two'))), '\\begin{itemize}\n  \\item One\n    \\begin{itemize}\n      \\item Sub\n      \\item Two\n    \\end{itemize} % end sub\n\\end{itemize}');
  // (a list split in two: the second goes on with the numbers, as Word's does, start= or \setcounter)
  const u = '\\begin{enumerate}[label=\\alph*), start=2]\n    \\item One\n    \\item Two\n    \\item Three\n\\end{enumerate}';
  assert.ok(ap(u, X.unlist(u, 0, u.length, at(u, 'Two'), at(u, 'Two'))).includes('\\begin{enumerate}[label=\\alph*), start=3]\n  \\item Three'));
  const c = '\\begin{enumerate}\n  \\setcounter{enumi}{4}\n  \\item Five\n  \\item Six\n  \\item Seven\n\\end{enumerate}';
  assert.ok(ap(c, X.unlist(c, 0, c.length, at(c, 'Six'), at(c, 'Six'))).includes('\\setcounter{enumi}{5}\n  \\item Seven'));
  const q = '\\begin{enumerate}\n  \\item One\n    \\begin{enumerate}[label=\\alph*), start=3]\n      \\item Two\n      \\item Three\n    \\end{enumerate}\n\\end{enumerate}';
  assert.ok(ap(q, X.promote(q, 0, q.length, at(q, 'Two'), at(q, 'Two'))).includes('[label=\\alph*), start=3]\n      \\item Three'));
  // (Sort writes the line breaks the file has)
  const w = '\\begin{itemize}\r\n  \\item b\r\n  \\item a\r\n\\end{itemize}';
  const [W] = X.readLists(w);
  const r = X.sortEdit(w, W.items.map((x) => ({ s: x.s, e: x.e })), ['b', 'a']);
  assert.ok(!/[^\r]\n/.test(ap(w, r)), JSON.stringify(ap(w, r)));
});

ok('R2: Adjust List Indents as enumitem\'s leftmargin, labelwidth and labelsep; a picture bullet; the page draws both', () => {
  const t = 'x\n\\begin{itemize}\n  \\item a\n\\end{itemize}\ny\n\\begin{enumerate}[label=(\\alph*),leftmargin=2cm]\n  \\item b\n\\end{enumerate}\n';
  const L = X.allLists(X.readLists(t)), cfg = X.listSetup('');
  assert.deepEqual(X.formatOf(t, L[1], cfg).indents, { leftmargin: '2cm', labelwidth: null, labelsep: null });
  const r = X.indentEdits(t, L[0], { leftmargin: '1.5cm', labelwidth: '1cm', labelsep: '0.25cm' }, cfg);
  assert.equal(apE(t, r.edits), t.replace('\\begin{itemize}', '\\begin{itemize}[leftmargin=1.5cm,labelwidth=1cm,labelsep=0.25cm]'));
  assert.deepEqual(r.pkgs, ['enumitem']);
  // (changed in place, the label kept; taken off with its comma; nothing where nothing changes)
  assert.equal(apE(t, X.indentEdits(t, L[1], { leftmargin: '3em' }, cfg).edits), t.replace('leftmargin=2cm', 'leftmargin=3em'));
  assert.equal(apE(t, X.indentEdits(t, L[1], { leftmargin: null }, cfg).edits), t.replace(',leftmargin=2cm', ''));
  assert.equal(X.indentEdits(t, L[1], { leftmargin: '2cm' }, cfg).edits.length, 0);
  // (a length TeX takes, or nothing; never beside the enumerate package or paralist)
  assert.equal(X.indentEdits(t, L[0], { leftmargin: '2 \\foo' }, cfg), null);
  assert.equal(X.indentEdits(t, L[0], { leftmargin: '1cm' }, cfg, 'short'), null);
  assert.equal(X.indentLen(' .5 cm'), '0.5cm');
  assert.equal(X.indentLen('1e9cm'), null);
  // a CRLF file keeps its line ends
  const w = t.replace(/\n/g, '\r\n'), Lw = X.allLists(X.readLists(w));
  assert.ok(!/[^\r]\n/.test(apE(w, X.indentEdits(w, Lw[1], { leftmargin: null }, cfg).edits)));
  // the page: the text at the margin, the label's box before it, a nested list from that margin
  const doc = '\\documentclass{article}\\usepackage{enumitem,graphicx}\n\\begin{document}\n\\begin{itemize}[label={\\includegraphics[height=1.6ex]{dot.png}},leftmargin=4em,labelwidth=2em,labelsep=1em]\n  \\item A\n  \\begin{itemize}\n    \\item B\n  \\end{itemize}\n\\end{itemize}\n\\end{document}\n';
  const its = buildModel({ files: new Map([['main.tex', doc]]), main: 'main.tex' }).blocks.flatMap((b) => b.items);
  assert.deepEqual(its[0].lm, { text: 4, lab: 1, w: 2, sep: 1 });
  assert.deepEqual(its[0].label[0], { k: 'img', f: 'main.tex', s: -1, e: -1, ro: true, file: 'dot.png', opts: 'height=1.6ex', box: null });
  assert.equal(its[1].lmPad, 6.5);
  assert.equal(its[1].label[0].text, '–');
});

ok('a list split by an unnumbered paragraph goes on numbering with each package, and the two halves join back byte for byte (round 5)', () => {
  const E = '\\begin{enumerate}\n  \\item One\n  \\item Two\n  \\item Three\n\\end{enumerate}\n';
  const L = X.readLists(E)[0];
  // the head of the list split off after two items
  // (TeX counts on: enumitem's resume, else LaTeX's counter saved before the list and set from it)
  const SV = '\\xdef\\rkenumi{\\the\\value{enumi}}', SC = '\\setcounter{enumi}{\\rkenumi}';
  assert.deepEqual(X.continueHead(E, L, 2, 'enumitem'), { open: '[resume]', setup: '', save: '', pkgs: ['enumitem'] });
  assert.deepEqual(X.continueHead(E, L, 2, 'short'), { open: '', setup: SC, save: SV, pkgs: [] });
  assert.deepEqual(X.continueHead(E, L, 2, 'paralist'), { open: '', setup: SC, save: SV, pkgs: [] });
  const S = '\\begin{enumerate}[start=5]\n  \\item One\n  \\item Two\n\\end{enumerate}\n';
  assert.deepEqual(X.continueHead(S, X.readLists(S)[0], 1, 'enumitem'), { open: '[resume]', setup: '', save: '', pkgs: ['enumitem'] });
  const C = '\\begin{enumerate}[(a)]\n  \\renewcommand{\\labelenumii}{x}\n  \\setcounter{enumi}{4}\n  \\item One\n  \\item Two\n\\end{enumerate}\n';
  assert.deepEqual(X.continueHead(C, X.readLists(C)[0], 1, 'short'), { open: '[(a)]', setup: SC + '\n  \\renewcommand{\\labelenumii}{x}', save: SV, pkgs: [] });
  assert.deepEqual(X.continueHead(L3, X.readLists(L3)[0], 1, 'short'), { open: '', setup: '', save: '', pkgs: [] });
  // the saved form read as a continuation; Restart at 1 and a value of its own take it off
  const SVD = '\\begin{enumerate}\n  \\item One\n\\end{enumerate}' + SV + '\n\n\\begin{enumerate}\n  ' + SC + '\n  \\item Two\n\\end{enumerate}\n';
  const B2 = X.readLists(SVD)[1];
  assert.equal(X.formatOf(SVD, B2, cfg0).resume, 'saved');
  assert.equal(apE(SVD, X.startEdits(SVD, B2, 1, cfg0, 'short').edits), '\\begin{enumerate}\n  \\item One\n\\end{enumerate}\n\n\\begin{enumerate}\n  \\item Two\n\\end{enumerate}\n');
  assert.equal(apE(SVD, X.startEdits(SVD, B2, 7, cfg0, 'short').edits), '\\begin{enumerate}\n  \\item One\n\\end{enumerate}\n\n\\begin{enumerate}\n  \\setcounter{enumi}{6}\n  \\item Two\n\\end{enumerate}\n');
  const R2 = '\\begin{enumerate}\n  \\item One\n\\end{enumerate}\n\nText.\n\n\\begin{enumerate}\n  \\item Two\n\\end{enumerate}\n';
  assert.equal(apE(R2, X.saveEdits(R2, X.readLists(R2)[1], cfg0, X.readLists(R2)[0]).edits), R2.replace('\\end{enumerate}\n\nText', '\\end{enumerate}' + SV + '\n\nText').replace('\\begin{enumerate}\n  \\item Two', '\\begin{enumerate}\n  ' + SC + '\n  \\item Two'));
  // the save and its \setcounter kept a pair by every edit (keepSavedPairs)
  const SP = '\\begin{enumerate}\n  \\item One\n  \\item Two\n\\end{enumerate}' + SV + '\n\nMid\n\n\\begin{enumerate}\n  ' + SC + '\n  \\item Three\n\\end{enumerate}\n';
  const ONE = '\\begin{enumerate}\n  \\item One\n  \\item Two\n  \\item Three\n\\end{enumerate}\n';
  const kp = (t, eds, j = true) => { const r = X.keepSavedPairs(new Map([['m', t]]), eds.map((x) => ({ f: 'm', ...x })), j); return apE(t, r.edits); };
  const mid = SP.indexOf('Mid');
  assert.equal(kp(SP, [{ s: mid, e: mid + 5, t: '' }]), ONE, 'Mid and its line break deleted: the halves join');
  assert.equal(kp(SP, [{ s: mid, e: mid + 3, t: '' }]), SP.replace('Mid', ''), 'Mid\'s letters only: an empty paragraph stays, as Word\'s');
  assert.equal(kp(SP, [{ s: SP.indexOf(SV), e: SP.indexOf(SV) + SV.length, t: '' }]), SP, 'the save deleted alone: written again');
  assert.equal(kp(SP, [{ s: SP.indexOf('  ' + SC), e: SP.indexOf('  ' + SC) + SC.length + 3, t: '' }]), SP.replace(SV, '').replace('  ' + SC + '\n', ''), 'the \\setcounter deleted: its save goes');
  const NEST = SP.replace('Mid', '\\begin{itemize}\n  \\item x\n  \\begin{enumerate}\n    \\item a\n    \\item b\n  \\end{enumerate}\n\\end{itemize}');
  assert.equal(X.formatOf(NEST, X.allLists(X.readLists(NEST)).filter((L) => L.kind === 'enum').pop(), cfg0).resume, 'saved', 'a nested list between: the save is the first half\'s');
  assert.deepEqual(X.keepSavedPairs(new Map([['m', 'plain text']]), [{ f: 'm', s: 0, e: 1, t: 'P' }]).moved, null);
  // a paste's deletion and its insertion at one start, read as src/app.js commit applies them
  // (review W1): the text after them is not written twice, the pair is untouched
  const W1 = SP.replace('Mid', 'Mid more');
  const wa = W1.indexOf('Mid'), wb = wa + 'Mid more'.length;
  assert.equal(kp(W1, [{ s: wa, e: wb, t: '' }, { s: wa, e: wa, t: 'A' }]), W1.replace('Mid more', 'A'));
  // (fuzz, seed 3) two fixes of one step that meets them, a save dropped before two lists joined:
  // applied from the end, the join not cut early ("\begin{enumera")
  const F3 = '\\begin{enumerate}\n  \\item Qq\n  \\item lima\n  \\item rlie\n\\end{enumerate}' + SV + '\n\nkilo\n\n\\begin{enumerate}\n  ' + SC + '\n  \\item Delta\n\\end{enumerate}\n';
  const f3a = F3.indexOf('\n  \\item lima'), f3b = F3.indexOf('lima'), f3c = F3.indexOf('kilo') + 4, PL = '\\begin{enumerate}\n  \\item Pp\n\\end{enumerate}';
  assert.equal(kp(F3, [{ s: f3a, e: f3b, t: '\n\\end{enumerate}' + SV + '\n\n' }, { s: f3b, e: f3c, t: '' }, { s: f3b, e: f3b, t: PL }]),
    '\\begin{enumerate}\n  \\item Qq\n\\end{enumerate}\n\n\\begin{enumerate}\n  \\item Pp\n  \\item Delta\n\\end{enumerate}\n');
  // a Reject that takes the save alone takes the \setcounter too; one that takes the \setcounter, the save
  const kd = (t, eds) => { const r = X.keepSavedPairs(new Map([['m', t]]), eds.map((x) => ({ f: 'm', ...x })), false, true); return apE(t, r.edits); };
  const base0 = SP.replace(SV, '').replace('  ' + SC + '\n', '');
  assert.equal(kd(SP, [{ s: SP.indexOf(SV), e: SP.indexOf(SV) + SV.length, t: '' }]), base0, 'Reject of the save');
  assert.equal(kd(SP, [{ s: SP.indexOf('  ' + SC), e: SP.indexOf('  ' + SC) + SC.length + 3, t: '' }]), base0, 'Reject of the \\setcounter');
  // an item with a label of its own steps no counter: the split's start counts the numbered ones
  const ST = '\\begin{enumerate}[start=5]\n  \\item One\n  \\item[*] Star\n  \\item Two\n  \\item Three\n\\end{enumerate}\n';
  assert.equal(X.splitHead(ST, X.readLists(ST)[0], 3).open, '[start=7]');
  // the halves join: Enter's split, and lists written so by hand
  const join = (t) => { const [A, B] = X.readLists(t); const e = X.joinEdit(t, A, B, cfg0); return e && ap(t, e); };
  const back = '\\begin{enumerate}\n  \\item One\n  \\item Two\n  \\item Three\n\\end{enumerate}\n';
  for (const t of ['\\begin{enumerate}\n  \\item One\n  \\item Two\n\\end{enumerate}\n\n\\begin{enumerate}[resume]\n  \\item Three\n\\end{enumerate}\n',
    '\\begin{enumerate}\n  \\item One\n  \\item Two\n\\end{enumerate}\n\n\n\n\\begin{enumerate}\n  \\setcounter{enumi}{2}\n  \\item Three\n\\end{enumerate}\n',
    '\\begin{enumerate}\n  \\item One\n  \\item Two\n\\end{enumerate}\n\\begin{enumerate}[start=3]\n  \\item Three\n\\end{enumerate}\n',
    '\\begin{enumerate}\n  \\item One\n  \\item Two\n\\end{enumerate}\\xdef\\rkenumi{\\the\\value{enumi}}\n\n\\begin{enumerate}\n  \\setcounter{enumi}{\\rkenumi}\n  \\item Three\n\\end{enumerate}\n']) assert.equal(join(t), back, t);
  assert.equal(join('\\begin{itemize}\n  \\item One\n\\end{itemize}\n\n\\begin{itemize}\n  \\item Two\n\\end{itemize}\n'), '\\begin{itemize}\n  \\item One\n  \\item Two\n\\end{itemize}\n');
  assert.equal(join('\\begin{enumerate}[start=5]\n  \\item One\n\\end{enumerate}\n\n\\begin{enumerate}[start=6]\n  \\item Two\n\\end{enumerate}\n'), '\\begin{enumerate}[start=5]\n  \\item One\n  \\item Two\n\\end{enumerate}\n');
  assert.equal(join(('\\begin{enumerate}\n  \\item One\n\\end{enumerate}\n\n\\begin{enumerate}[resume]\n  \\item Two\n\\end{enumerate}\n').replace(/\n/g, '\r\n')), '\\begin{enumerate}\r\n  \\item One\r\n  \\item Two\r\n\\end{enumerate}\r\n');
  // two lists that do not go on from each other stay two: a restart, another kind, other labels,
  // words between, a number that is not the next, a comment ending the first
  for (const t of ['\\begin{enumerate}\n  \\item One\n\\end{enumerate}\n\n\\begin{enumerate}\n  \\item Two\n\\end{enumerate}\n',
    '\\begin{enumerate}\n  \\item One\n\\end{enumerate}\n\n\\begin{itemize}\n  \\item Two\n\\end{itemize}\n',
    '\\begin{enumerate}\n  \\item One\n\\end{enumerate}\n\n\\begin{enumerate}[label=(\\alph*), resume]\n  \\item Two\n\\end{enumerate}\n',
    '\\begin{enumerate}\n  \\item One\n\\end{enumerate}\nWords.\n\\begin{enumerate}[resume]\n  \\item Two\n\\end{enumerate}\n',
    '\\begin{enumerate}\n  \\item One\n\\end{enumerate}\n\n\\begin{enumerate}\n  \\setcounter{enumi}{4}\n  \\item Two\n\\end{enumerate}\n',
    '\\begin{enumerate}\n  \\item One % note\n\\end{enumerate}\n\n\\begin{enumerate}[resume]\n  \\item Two\n\\end{enumerate}\n',
    '\\begin{itemize}\n  \\item One\n\\end{itemize}\n\n\\begin{itemize}[label=-]\n  \\item Two\n\\end{itemize}\n']) assert.equal(join(t), null, t);
  // what LaTeX's counter has after a list, and enumitem's use read in a document
  assert.equal(X.lastNumber(E, L, cfg0), 3);
  assert.equal(X.lastNumber(S, X.readLists(S)[0], cfg0), 6);
  assert.equal(X.lastNumber('\\begin{enumerate}[resume]\n\\item A\n\\end{enumerate}', X.readLists('\\begin{enumerate}[resume]\n\\item A\n\\end{enumerate}')[0], cfg0), null);
  assert.equal(X.usesEnumitem(['\\begin{enumerate}\n\\item A\n\\end{enumerate}\n% \\setlist{nosep}\n']), false);
  for (const t of ['\\setlist{nosep}', '\\begin{itemize}[nosep]', '\\begin{enumerate*}', '\\newlist{steps}{enumerate}{1}']) assert.equal(X.usesEnumitem(['x', t]), true, t);
});

console.log('lists: ' + n + ' groups of checks passed');
