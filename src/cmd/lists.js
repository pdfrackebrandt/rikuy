// Batch B3, lists, as Word has them (Home ▸ Paragraph): Bulleted list and Numbered list with their
// libraries (bullets and number formats written as enumitem's label=), Multilevel list (every
// list's levels at once, \setlist in the preamble), Decrease Indent and Increase Indent (in a list
// the item's level: Tab and Shift+Tab), Change List Level, Define New Bullet, Define New Number
// Format, Set Numbering Value, Restart at 1, Continue Numbering, the space between items, Sort,
// the description list, and Word's automatic lists ("- " or "1. " typed at a paragraph's start).
// The edits are src/lists.js's, on strings; here they are committed, one undo each, with the
// package they need written once (App.packageEdits). Hand written forms count as Rikuy's own: a
// pandoc list's \def\labelenumi{\alph{enumi})}, the enumerate package's "(a)", \setcounter{enumi}
// at a list's start, \setlength{\itemsep}{0pt}, \renewcommand{\labelitemi}, are shown and changed
// where they are written.

import { register, onInsertText, onInstall, command, enabled, run as runCmd } from '../commands.js';
import { BLOCKS } from '../render.js';
import { diffEdit } from '../wrap.js';
import { docClass, hasPackage, preambleEnd, packageLine } from '../preamble.js';
import { NOT_PLAIN, isHeading, isEnvStyle } from '../styles.js';
import { isBalanced } from '../parser.js';
import { escapeTeX, posFromDom } from '../editor.js';
import { openMenu } from '../ui/kit.js';
import { $ } from '../ui/dom.js';
import { indentEdits, indentLen, INDENT_KEYS, bulletCode, textEngine, readLists, allLists, selectedItems, restartEdit, crlf, noindentBefore, maxStart, SYMBOLS, formatOf, labelEdits, startEdits, resumeEdits, sepEdits, kindEdits, demote, promote, unlist, listFrom, autoMarker, sortEdit,
  multilevelEdits, multilevelOf, listSetup, mechOf, levelOf, BULLETS, NUMBERS, MULTI, OWN_SYMBOLS, bulletGlyph, numText, sameBullet, sameNumber, DEFAULT, indentAt, MAX_LEVEL, splitHead, chainAt, continueHead, joinEdit, lastNumber, usesEnumitem, saveEdits, unsaved } from '../lists.js';
import { openBulletDialog, openNumberDialog, openValueDialog, openMultilevelDialog, openSortDialog, openSpacingDialog, openPictureBulletDialog, openIndentsDialog } from '../ui/listdialog.js';

const ENVS = { item: 'itemize', enum: 'enumerate', desc: 'description' };
// The list the caret is in (or the paragraphs it covers), worked out once for each look at the ribbon
const listOf = (app, at) => { if (!at) return null; const m = at.memo || (at.memo = {}); if (!('list' in m)) m.list = app.listAt(at); return m.list; };
const inList = (app, at) => { const I = listOf(app, at); return I && I.L ? I : null; };
const can = (env) => (app, at) => { const I = listOf(app, at); return !!I && (!I.L || I.L.editable); };
const isOn = (env) => (app, at) => { const I = inList(app, at); return !!I && I.L.name === env && !I.cont; };
const numbered = (app, at) => { const I = inList(app, at); return I && I.L.kind === 'enum' && I.L.editable ? I : null; };
const why = (app, at) => {
  const I = listOf(app, at);
  if (!at) return 'Put the caret on the page first.';
  if (at.cell) return 'In a table cell: lists there are the table\'s.';
  if (!I) return 'Put the caret in a paragraph or in a list.';
  if (I.L && !I.L.editable) return 'This list is a ' + I.L.name + ' (paralist): its labels are its own.';
  return '';
};
// the icons, 20 by 20, drawn as Word's are
const ICON = {
  bullets: '<path d="M4 6h.01M4 10h.01M4 14h.01M8 6h8.5M8 10h8.5M8 14h8.5"/>',
  numbers: '<path d="M3.4 4.9l1-.6v3.2M3.2 9h1.2c.9 0 .9 1 .2 1.6L3.2 12h1.9M8 6h8.5M8 10h8.5M8 14h8.5"/>',
  multi: '<path d="M3.5 5h.01M6.5 10h.01M9.5 15h.01M6.5 5h10M9.5 10h7M12.5 15h4"/>',
  outdent: '<path d="M8.5 5h8M8.5 10h8M8.5 15h8M3.5 4.5h3M6 8l-2.5 2L6 12"/>',
  indent: '<path d="M8.5 5h8M8.5 10h8M8.5 15h8M3.5 4.5h3M3.5 8L6 10l-2.5 2"/>',
  sort: '<path d="M4 4.5h3.2L4 9.5h3.2M4.2 15.5l1.4-4 1.4 4M4.6 14.3h2M12.5 4v12M10 13.5l2.5 2.5 2.5-2.5"/>'
};

register(
  { id: 'bullets', name: 'Bulleted list', order: 10, title: 'Bulleted list (Ctrl+Shift+L); the arrow: the bullet library, Change List Level, Define New Bullet', synonyms: ['Bullets', 'itemize', 'Bullet library', 'Bullet points'], tab: 'home', group: 'paragraph', el: 'rb-ul', kind: 'split',
    icon: ICON.bullets, keys: ['Ctrl+Shift+L'], menu: { list: 10 },
    when: can('itemize'), whyNot: why, on: isOn('itemize'), run: (app) => app.toggleList('itemize'), menuItems: (app, at) => app.bulletItems(at),
    palette: { k: 'itemize', d: 'Bulleted list', order: 120, t: { open: '\n\n\\begin{itemize}\n  \\item ', close: '\n\\end{itemize}\n\n' }, block: true } },
  { id: 'numbering', name: 'Numbered list', order: 20, title: 'Numbered list; the arrow: the numbering library, Change List Level, Define New Number Format, Set Numbering Value', synonyms: ['Numbering', 'enumerate', 'Numbering library'], tab: 'home', group: 'paragraph', el: 'rb-ol', kind: 'split',
    icon: ICON.numbers, menu: { list: 20 },
    when: can('enumerate'), whyNot: why, on: isOn('enumerate'), run: (app) => app.toggleList('enumerate'), menuItems: (app, at) => app.numberItems(at),
    palette: { k: 'enumerate', d: 'Numbered list', order: 130, t: { open: '\n\n\\begin{enumerate}\n  \\item ', close: '\n\\end{enumerate}\n\n' }, block: true } },
  { id: 'list-cycle', name: 'Switch List Type', keys: ['Alt+Shift+L'], mac: { 'Alt+Shift+L': 'Control+Shift+L' },
    title: 'Switch List Type (Alt+Shift+L): convert between bulleted (itemize) and numbered (enumerate) lists',
    synonyms: ['Convert list', 'Cycle list', 'Toggle list type', 'itemize to enumerate', 'enumerate to itemize'], menu: { list: 22 },
    when: (app, at) => { const I = inList(app, at); return !!I && I.L.editable; }, whyNot: () => 'Put the caret in a list first.',
    run: (app, args, at) => { const I = inList(app, at); if (!I) return false; return app.toggleList(I.L.kind === 'item' ? 'enumerate' : 'itemize'); } },
  { id: 'multilevel', name: 'Multilevel list', order: 25, title: 'Multilevel list: the labels of every level of every list (\\setlist), Change List Level, Define New Multilevel List', synonyms: ['Outline numbering', 'List levels', 'setlist'], tab: 'home', group: 'paragraph', el: 'rb-ml', kind: 'menu',
    icon: ICON.multi, when: (app, at) => !!at && app.listMech() !== 'beamer', whyNot: (app, at) => !at ? 'Put the caret on the page first.' : 'Beamer sets every list\'s labels in its theme (\\setbeamertemplate).',
    run: (app) => app.openListMenu('multilevel'), menuItems: (app, at) => app.multiItems(at) },
  { id: 'indent-decrease', name: 'Decrease Indent', order: 30, title: 'Decrease Indent: in a list, the item one level up (Shift+Tab)', synonyms: ['Outdent', 'Promote list item', 'Decrease list level'], tab: 'home', group: 'paragraph', el: 'rb-outdent',
    icon: ICON.outdent, keysElsewhere: ['Shift+Tab'], menu: { list: 25 },
    when: (app, at) => inList(app, at) ? !!app.levelCan(at, -1) : enabled(app, 'paragraph-outdent', at), whyNot: (app, at) => inList(app, at) ? 'The item is at the list\'s first level: Bulleted list or Numbered list makes it a paragraph.' : 'In a list, the item one level up; a paragraph\'s own indent is the Paragraph dialog\'s.',
    run: (app, args, at) => inList(app, at) ? app.listLevel(-1) : runCmd(app, 'paragraph-outdent', args, at) },
  { id: 'indent-increase', name: 'Increase Indent', order: 40, title: 'Increase Indent: in a list, the item one level down, under the item before it (Tab)', synonyms: ['Indent', 'Demote list item', 'Increase list level'], tab: 'home', group: 'paragraph', el: 'rb-indent',
    icon: ICON.indent, keysElsewhere: ['Tab'], menu: { list: 26 },
    when: (app, at) => inList(app, at) ? !!app.levelCan(at, 1) : enabled(app, 'paragraph-indent', at), whyNot: (app, at) => inList(app, at) ? app.levelWhy(at) : 'In a list, the item one level down; a paragraph\'s own indent is the Paragraph dialog\'s.',
    run: (app, args, at) => inList(app, at) ? app.listLevel(1) : runCmd(app, 'paragraph-indent', args, at) },
  { id: 'list-level', name: 'Change List Level', submenu: true, title: 'Change List Level: the item at another level of its list', synonyms: ['List level', 'Outline level of a list item'], menu: { list: 30 },
    when: (app, at) => !!inList(app, at) && (!!app.levelCan(at, 1) || !!app.levelCan(at, -1)), whyNot: () => 'Put the caret in a list item that has an item before it, or in a nested one.',
    run: (app, args) => (args && args.level ? app.listLevelTo(args.level) : app.openListMenu('level')) },
  { id: 'list-restart', name: 'Restart at 1', title: 'Restart at 1: the numbering starts again at this item', synonyms: ['Restart numbering', 'New list'], menu: { list: 40 },
    when: (app, at) => { const I = numbered(app, at); return !!I && (I.k > 0 || !!I.fmt.resume || I.fmt.start !== 1); }, whyNot: () => 'The item is the first of a list that starts at 1.', run: (app) => app.listRestart() },
  { id: 'list-continue', name: 'Continue Numbering', title: 'Continue Numbering: the list goes on from the numbered list before it (enumitem\'s resume)', synonyms: ['Resume numbering', 'Continue list'], menu: { list: 41 },
    when: (app, at) => { const I = numbered(app, at); return !!I && app.listBefore(I) && !app.listContinued(I); }, whyNot: () => 'Put the caret in a numbered list that has one before it.', on: (app, at) => { const I = numbered(app, at); return I ? app.listContinued(I) : null; }, run: (app) => app.listResume(true) },
  { id: 'list-value', name: 'Set Numbering Value', dialog: true, title: 'Set Numbering Value: the number this list starts at, or continue the one before', synonyms: ['Start at', 'Starting number', 'Numbering value'], menu: { list: 42 },
    when: (app, at) => !!numbered(app, at), whyNot: () => 'Put the caret in a numbered list.', run: (app, args) => (args && args.value != null ? app.listStart(+args.value) : openValueDialog(app)) },
  { id: 'list-spacing', name: 'List spacing', submenu: true, title: 'The space between the list\'s items: LaTeX\'s own, none between them, none at all, or your own', synonyms: ['Space between items', 'Compact list', 'nosep', 'itemsep'], menu: { list: 50 },
    when: (app, at) => !!inList(app, at) && inList(app, at).L.editable, whyNot: () => 'Put the caret in a list.',
    run: (app, args) => (args && 'sep' in args ? app.listSpacing(args.sep) : app.openListMenu('spacing')) },
  { id: 'bullet-define', name: 'Define New Bullet', title: 'Define New Bullet: any symbol, character or LaTeX as the list\'s bullet', synonyms: ['Custom bullet', 'Bullet symbol'],
    when: (app, at) => { const I = listOf(app, at); return !!I && (!I.L || I.L.kind !== 'desc') && app.listMech() !== 'beamer'; }, whyNot: (app, at) => app.listMech() === 'beamer' ? 'Beamer sets bullets in its theme.' : why(app, at), run: (app, args) => (args && args.code != null ? app.bulletDefine(args.code) : openBulletDialog(app)) },
  // (R2) Define New Bullet › Picture: a picture of the project, or one from a file, as the bullet
  { id: 'bullet-picture', name: 'Picture Bullet', title: 'Picture Bullet: a picture as the list\'s bullet (\\includegraphics[height=1.6ex] in enumitem\'s label, graphicx)', synonyms: ['Picture bullet', 'Image bullet', 'Define New Bullet Picture', 'includegraphics bullet'],
    when: (app, at) => { const I = listOf(app, at); return !!I && (!I.L || I.L.kind !== 'desc') && app.listMech() !== 'beamer'; }, whyNot: (app, at) => app.listMech() === 'beamer' ? 'Beamer sets bullets in its theme.' : why(app, at),
    run: (app, args) => (args && args.file ? app.bulletPicture(args.file, args.blob || null) : openPictureBulletDialog(app)) },
  // (R2) Adjust List Indents: where the text and the label start (enumitem's leftmargin, labelwidth, labelsep)
  { id: 'list-indents', name: 'Adjust List Indents', dialog: true, title: 'Adjust List Indents: where the list\'s text starts, the label\'s width and the space after it (enumitem\'s leftmargin, labelwidth and labelsep)', synonyms: ['List indents', 'leftmargin', 'labelsep', 'labelwidth', 'Text indent', 'Bullet position', 'Number position'], menu: { list: 55 },
    when: (app, at) => { const I = inList(app, at); return !!I && I.L.editable && app.listMech() === 'enumitem'; },
    whyNot: (app, at) => (inList(app, at) && app.listMech() !== 'enumitem' ? 'This document labels its lists with ' + (app.listMech() === 'beamer' ? 'beamer\'s own' : 'the enumerate package or paralist') + ', beside which enumitem\'s indents would break its lists: set \\leftmargin in the source.' : 'Put the caret in a list.'),
    run: (app, args) => (args && INDENT_KEYS.some((k) => k in args) ? app.listIndents(args) : openIndentsDialog(app)) },
  { id: 'number-define', name: 'Define New Number Format', title: 'Define New Number Format: the number style, the text around it and where it starts', synonyms: ['Custom numbering', 'Number format'],
    when: (app, at) => { const I = listOf(app, at); return !!I && (!I.L || I.L.kind !== 'desc'); }, whyNot: why,
    // ({ label, start }: either may be left out, which leaves it as it is; both are one undo)
    run: (app, args) => (args && (args.label !== undefined || args.start !== undefined) ? app.listFormat('enumerate', args) : openNumberDialog(app)) },
  { id: 'multilevel-define', name: 'Define New Multilevel List', title: 'Define New Multilevel List: the label of each level of every numbered or bulleted list', synonyms: ['Custom multilevel list'],
    when: (app, at) => !!at && app.listMech() !== 'beamer', whyNot: () => 'Beamer sets every list\'s labels in its theme.', run: (app, args) => (args && args.kind ? app.listMultilevel(args.kind, args.labels || null) : openMultilevelDialog(app)) },
  { id: 'description-list', name: 'Description list', title: 'Description list: each item a term in bold and its description', synonyms: ['Definition list', 'Glossary list', 'description'], kind: 'toggle', menu: { list: 15 },
    when: can('description'), whyNot: why, on: isOn('description'), run: (app) => app.toggleList('description'),
    palette: { k: 'description', d: 'Description list', order: 135, t: { open: '\n\n\\begin{description}\n  \\item[', close: '] \n\\end{description}\n\n' }, block: true } },
  { id: 'sort', name: 'Sort', dialog: true, order: 50, title: 'Sort: the list\'s items, or the selected paragraphs, by their text, a number or a date', synonyms: ['Sort Text', 'Sort list', 'Sort paragraphs', 'Alphabetize'], tab: 'home', group: 'paragraph', el: 'rb-sort',
    icon: ICON.sort, menu: { list: 60 }, when: (app, at) => !!app.sortTarget(at), whyNot: () => 'Put the caret in a list, or select two paragraphs or more.', run: (app, args) => (args && args.order ? app.listSort(args) : openSortDialog(app)) }
);

// Word's automatic lists: "- " or "1. " typed at a paragraph's start (A3; Options can switch it off:
// app.prefs.autoLists === false)
// app.prefs.autoLists === false). A phone's keyboard may send the marker and its space at once
// ("- ", "1. "), a no-break space, or its autocorrect's replacement of what was typed ("– " for
// "- ", a target range ending at the caret): each counts as typed there.
onInsertText((app, text, range) => {
  if (app.prefs && app.prefs.autoLists === false) return;
  const w = /^(\S{0,6})[ \u00A0]$/.exec(text);
  if (!w) return;
  const c = app.caretNow();
  if (!c || c.ghost || !c.collapsed) return;
  if (range && (range.f !== c.f || range.b !== c.a || range.a > c.a)) return;
  const at = app.ribbonAt();
  if (!at || at.cell || !at.it || at.it.dataset.li || !at.B || at.B.f !== c.f) return;
  const pp = app.plainPara(at.B, at.it) || envPara(app, at.B, c.a), from = range ? range.a : c.a;
  if (!pp || from < pp.s || c.a - pp.s > 6) return;
  const typed = escapeTeX(w[1], ' ');
  const M = autoMarker(app.src(c.f).slice(pp.s, from) + typed);
  if (!M) return;
  return app.autoList(at, pp, M, { s: from, e: c.a, t: typed + ' ' }) ? true : undefined;
});
// A paragraph of a definition, a theorem or a quote of several paragraphs: [s, e) of its words
// where they are plain, the one the caret is in. "- " typed there began no list (plainPara reads a
// block of one paragraph), so the properties a definition lists stayed a paragraph of dashes.
function envPara(app, B, p) {
  const q = app.quoteOf ? app.quoteOf(B) : null;
  if (!q || p < q.ws || p > q.we) return null;
  const src = app.src(B.f), words = src.slice(q.ws, q.we), gap = /[ \t]*\r?\n[ \t]*(?:\r?\n[ \t]*)+/g;
  let s = 0;
  for (let m; (m = gap.exec(words));) {
    if (q.ws + m.index >= p) break;
    s = m.index + m[0].length;
  }
  const rest = words.slice(s), z = rest.search(gap), e = q.ws + s + (z < 0 ? rest.length : z);
  const para = src.slice(q.ws + s, e);
  return para && para[0] !== '%' && !NOT_PLAIN.test(para) ? { s: q.ws + s, e } : null;
}
// The same where the keyboard composed the marker and its space (an IME's word committed with it):
// the composition is already written, one step; the list is the next
onInstall((app) => {
  app.root.addEventListener('compositionend', (e) => {
    if (!/[ \u00A0]$/.test(e.data || '') || (app.prefs && app.prefs.autoLists === false)) return;
    setTimeout(() => {
      const c = app.caretNow();
      if (!c || c.ghost || !c.collapsed) return;
      const at = app.ribbonAt();
      if (!at || at.cell || !at.it || at.it.dataset.li || !at.B || at.B.f !== c.f) return;
      const src = app.src(c.f), pp = app.plainPara(at.B, at.it);
      if (!pp || src[c.a - 1] !== ' ' || c.a - 1 <= pp.s || c.a - pp.s > 7) return;
      const M = autoMarker(src.slice(pp.s, c.a - 1));
      if (M) app.autoList(at, pp, M, null);
    }, 0);
  });
});

// Tab and Shift+Tab in a list item change its level (not in a table cell: those keys are the
// table's); Enter in an empty nested item takes it a level up, as Word does
onInstall((app) => {
  app.root.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || app.composing || e.defaultPrevented) return;
    if (e.key !== 'Tab' && !(e.key === 'Enter' && !e.shiftKey)) return;
    const at = app.ribbonAt();
    if (!at || at.cell || !at.it || !at.it.dataset.li) return;
    const I = app.listAt(at);
    if (!I || !I.L) return;
    if (e.key === 'Enter') {
      const it = I.L.items[I.k];
      // (an empty label, a description's new \item[], is no label: its item goes up as an empty one)
      if (!at.c.collapsed || I.chain.length < 2 || !I.L.editable || /\S/.test(I.src.slice(it.cmdE, it.e)) || (it.lab && /\S/.test(I.src.slice(it.lab.is, it.lab.ie))) || it.lists.length || !app.levelCan(at, -1)) return;
      e.preventDefault(); e.stopImmediatePropagation();
      app.listLevel(-1);
      return;
    }
    // Where nothing can be done (the first level for Shift+Tab, the first item, a fifth level, a
    // list Rikuy does not edit, a nested list inside another environment) the key goes on as it
    // goes everywhere, the keyboard's way off the page; Tab says why it did nothing
    const d = e.shiftKey ? -1 : 1;
    if (!app.levelCan(at, d)) { if (d > 0 && I.L.editable && (I.k === 0 || app.levelWhy(at).includes('deep'))) app.toast(app.levelWhy(at)); return; }
    e.preventDefault(); e.stopImmediatePropagation();
    app.listLevel(d);
  }, true);
  // The caret on an item's bullet or number (Right from the paragraph above, Left from the item's
  // words, a press on the number) goes where it counts (src/editor.js posFromDom): the item's
  // words' start, or with Left the end of what is above. It was drawn before the number, and the
  // next Left or Right from there went back where it came from.
  let left = 0;
  app.root.addEventListener('keydown', (e) => { left = e.key === 'ArrowLeft' && !e.shiftKey ? performance.now() : 0; }, true);
  document.addEventListener('selectionchange', () => {
    const sel = getSelection();
    if (!sel.rangeCount || !sel.isCollapsed || app.composing) return;
    const n = sel.anchorNode, el = n && (n.nodeType === 1 ? n : n.parentElement), lbl = el && el.closest && el.closest('.lbl');
    // (a label of the item's own, \item[Step:], is words to edit: only a number or a bullet is passed over)
    if (!lbl || !app.root.contains(lbl) || lbl.querySelector('span.t')) return;
    const back = left && performance.now() - left < 500;
    const P = posFromDom(lbl, back ? lbl.childNodes.length : 0, app.root);
    if (P && !P.ghost && P.f != null) app.restoreCaret({ f: P.f, p: P.p, bias: back ? -1 : 1 }, true);
  });
  // the libraries' tiles: the arrow keys move in two directions
  document.addEventListener('keydown', (e) => {
    const a = document.activeElement;
    if (!a || !a.classList || !a.classList.contains('li-tile') || !/^Arrow(Left|Right|Up|Down)$/.test(e.key)) return;
    const menu = a.parentElement, tiles = [...menu.children].filter((x) => x.classList.contains('li-tile') && x.getAttribute('aria-disabled') !== 'true');
    const cols = +((/\bli-c(\d)\b/.exec(a.className) || [, 3])[1]), i = tiles.indexOf(a);
    let j = e.key === 'ArrowLeft' ? i - 1 : e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowUp' ? i - cols : i + cols;
    e.preventDefault(); e.stopImmediatePropagation();
    if (j >= 0 && j < tiles.length) { tiles[j].focus(); return; }
    // below the last row: the menu's first item after the tiles
    if (e.key === 'ArrowDown') { const next = [...menu.querySelectorAll('[role^=menuitem]')].find((x) => !x.classList.contains('li-tile') && x.getAttribute('aria-disabled') !== 'true'); if (next) next.focus(); }
  }, true);
});

const tile = (name, html, checked, run, cols, title) => ({ name, label: '', html, title: title || name, checked: !!checked, radio: true, cls: 'li-tile li-c' + cols, run });
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// an item's words (after \item and its label), trimmed; where they start; its own label as words, as
// Bulleted list off keeps it (src/lists.js unlist); the end of the spaces after p on its line
const itemWords = (src, it) => src.slice(it.cmdE, it.e).trim();
const textStart = (src, it) => { let t = it.cmdE; while (t < it.e && /\s/.test(src[t])) t++; return t; };
// (braces kept round a label that begins with [: right after \item it would be read as one again)
const labelWords = (src, it) => { if (!it.lab) return ''; const r = src.slice(it.lab.is, it.lab.ie).trim(), l = /^\{\s*\[/.test(r) ? r : r.replace(/^\{([\s\S]*)\}$/, '$1'); return l ? l + ' ' : ''; };
const lineRest = (src, p) => { while (src[p] === ' ' || src[p] === '\t') p++; return p; };
// a comment on p's line before p (words written at p would be in it), or anywhere in t
const inComment = (src, p) => /(^|[^\\])(\\\\)*%/.test(src.slice(src.lastIndexOf('\n', p - 1) + 1, p));
const hasComment = (t) => /(^|[^\\])(\\\\)*%/.test(t);

export const methods = {
  // ---- where the caret is ---------------------------------------------------------------------
  // The list the caret is in: { f, B, src, lists, chain, L (the innermost list), k, m (the items the
  // selection covers), fmt (src/lists.js formatOf), cont (a paragraph of the item after its first),
  // labelled }; or the plain paragraphs the selection covers: { L: null, f, paras }; or null.
  listAt(at) {
    const { c, it, B } = at;
    // The empty paragraph Enter showed (a ghost, not yet in the source): Bulleted list and Numbered
    // list there start a list whose first item is that paragraph, as Word's buttons on an empty
    // paragraph do. They were greyed out there, right where a person starts a list.
    // (not a LaTeX paragraph's line to come, whose text is written as typed)
    if (c && c.ghost) { const g = this.ghost; return g && !g.tex && g.style !== 'latex' && !at.cell ? { L: null, f: g.f, paras: [], ghost: g } : null; }
    if (!c || !it || !B || at.cell) return null;
    const src = this.src(B.f);
    if (it.dataset.li) {
      const lists = readLists(src, B.s, B.e, this.model && this.model.userSigs);
      const a = c.f === B.f ? c.a : B.s, b = c.f === B.f ? Math.max(c.a, c.b) : a;
      const sel = selectedItems(lists, a, b);
      if (!sel) return null;
      const item = sel.L.items[sel.k];
      return { f: B.f, B, src, lists, ...sel, a, b, fmt: formatOf(src, sel.L, this.listCfg()), cont: /,1$/.test(it.dataset.li), labelled: !!item.lab };
    }
    // every block from the one the selection starts in to the one it ends in
    // (the caret's own range: with no caret on the page, the kept selection's, src/ribbon.js)
    const r = c.range || (getSelection().rangeCount ? getSelection().getRangeAt(0) : null);
    if (!r) return null;
    const of = (n) => { const el = n.nodeType === 1 ? n : n.parentElement, i = el && el.closest('.it'); return i ? { it: i, B: BLOCKS.get(+i.dataset.b) } : null; };
    const A = of(r.startContainer), Z = of(r.endContainer);
    if (!A || !Z || !A.B || !Z.B || A.B.f !== Z.B.f) return null;
    const paras = [];
    for (const X of this.renderer.blocks) {
      if (X.f !== A.B.f || X.s < A.B.s || X.e > Z.B.e) continue;
      const item = X.items[0];
      let p = item && this.plainPara(X, item.el);
      // (in one block, the paragraphs of an abstract, a definition, a proof or a quote the caret
      // or the selection is in, as "- " typed there finds one. Word bullets a paragraph wherever it
      // stands; the buttons were greyed there, the sample's first caret, in its abstract, among
      // them. Each paragraph from the selection's start to its end, or none where one of them is
      // not plain words)
      if (!p && A.B === Z.B && c && c.f === X.f) {
        const t = this.src(X.f), end = Math.max(c.a, c.b), all = [];
        for (let q = envPara(this, X, Math.min(c.a, c.b)); q;) {
          all.push(q);
          let n = q.e;
          while (n < t.length && /\s/.test(t[n])) n++;
          if (n > end) break;
          const nx = envPara(this, X, n);
          if (!nx || nx.s <= q.s) { all.length = 0; break; }
          q = nx;
        }
        if (all.length) { paras.push(...all); continue; }
      }
      if (!p) return null;
      paras.push(p);
    }
    return paras.length ? { L: null, f: A.B.f, paras: paras.sort((x, y) => x.s - y.s) } : null;
  },
  // A list of one empty item where the empty paragraph Enter showed stands ({ edits, p }, as
  // listFrom's): blank lines round it as the paragraph would have had them (one after a display, a
  // line of its paragraph), inside the environment a blank paragraph set to Quote is; the caret
  // after \item. The empty paragraph goes: the list's item is the place now.
  ghostList(g, env, open) {
    const src = this.src(g.f);
    let nlB = 0; for (let k = g.pos - 1; k >= 0 && /\s/.test(src[k]); k--) if (src[k] === '\n') nlB++;
    let nlA = 0; for (let k = g.pos; k < src.length && /\s/.test(src[k]); k++) if (src[k] === '\n') nlA++;
    const pre = g.pos === 0 ? '' : '\n'.repeat(Math.max(0, (g.line ? 1 : 2) - nlB)), post = g.pos >= src.length ? '' : '\n'.repeat(Math.max(0, 2 - nlA));
    const env0 = isEnvStyle(g.style) ? g.style.replace(/^env:/, '') : '';
    const head = crlf(src, pre + (env0 ? '\\begin{' + env0 + '}\n' : '') + '\\begin{' + env + '}' + open + '\n  \\item ');
    const t = head + crlf(src, '\n\\end{' + env + '}' + (env0 ? '\n\\end{' + env0 + '}' : '') + post);
    // The list takes the empty paragraph's place. Drop it so Undo puts that paragraph back
    // (placeBefore) instead of leaving the list and eating the paragraph as its own step.
    this.removeGhost(true);
    return { edits: [{ s: g.pos, e: g.pos, t }], p: g.pos + head.length };
  },
  // what the preamble says of lists (the model reads it once a build)
  listCfg() {
    const M = this.model;
    if (M && M.listCfg) return M.listCfg;
    const src = this.src(this.main), end = M && M.docBody ? M.docBody.at : preambleEnd(src);
    const cfg = listSetup(src, end);
    if (M) M.listCfg = cfg;
    return cfg;
  },
  // how this document writes a list's label (src/lists.js mechOf)
  listMech() {
    // (asked at every move of the caret: read once for each build of the page)
    const M = this.model;
    if (M && M.listMech) return M.listMech;
    const src = this.src(this.main), d = docClass(src), others = this.preambleOthers();
    const v = mechOf({ cls: d ? d.name : 'article', has: (p) => hasPackage(src, p, undefined, others) });
    if (M) M.listMech = v;
    return v;
  },
  // the packages a label needs that the document has not (amssymb's symbols where no package
  // gives them already: newtxmath and unicode-math clash with it)
  listPkgs(pkgs) {
    const src = this.src(this.main), others = this.preambleOthers(), out = [];
    for (const p of new Set(pkgs)) {
      if (p === 'amssymb' && OWN_SYMBOLS.some((q) => hasPackage(src, q, undefined, others))) continue;
      // (never beside the enumerate package or paralist, whose "(a)" lists it breaks, nor in beamer:
      // the edits are written in their forms there)
      if (p === 'enumitem' && this.listMech() !== 'enumitem') continue;
      out.push(p);
    }
    return out;
  },
  // One change to the list: edits in its file, the packages they need, the caret where it was or
  // where the change says; one commit, one undo
  listCommit(f, edits, pkgs, caret) {
    const want = this.listPkgs(pkgs || []);
    const all = edits.map((x) => ({ f, ...x }));
    const pe = want.length ? this.packageEdits(want) : [];
    // (the preamble's edits come before the list: the caret moves by what they add)
    let shift = 0;
    const first = Math.min(...edits.map((x) => x.s), Infinity);
    for (const x of pe) if (x.f === f && x.s <= first) shift += x.t.length - (x.e - x.s);
    if (caret && caret.f === f) { if (caret.p != null) caret = { ...caret, p: caret.p + shift }; if (caret.selA != null) caret = { ...caret, selA: caret.selA + shift, selB: caret.selB + shift }; }
    this.closeGroup();
    this.commit([...all, ...pe], caret, 'list', this.listBlobs || undefined);
    this.closeGroup();
    return true;
  },
  // the caret after a change: where it was in the old text, carried over the edits before it
  listCaret(f, edits, p, q) {
    const map = (x) => { let d = 0; for (const e of edits) if (e.e <= x) d += e.t.length - (e.e - e.s); return x + d; };
    return q != null && q !== p ? { f, selA: map(p), selB: map(q) } : { f, p: map(p), bias: -1 };
  },

  // ---- Backspace, Delete and Enter at an item's edges, as Word's --------------------------------
  // Backspace at an item's start takes its bullet or number away (deleteInput asks here first): its
  // words stay where they are, a paragraph of the item above (under that item's words, the items
  // after it numbered on), or on a list's first item a paragraph before the list; a second
  // Backspace joins them as at any paragraph's start. An empty item goes, the caret at the end of
  // the item above (or, the list's first, in an empty paragraph above the list). Delete at an
  // item's end brings the next item's words up into it, and the paragraph after the list into its
  // last item; Backspace at that paragraph's start does the same. Between two items' words the
  // browser found only \item to delete, which is no visible text: the first Backspace moved the
  // caret to the end of the item above and the second took that item's last letter, and Delete
  // did nothing. True where it did it.
  listDelete(back) {
    const at = this.ribbonAt();
    if (!at || !at.c || !at.c.collapsed || at.c.ghost || at.cell || !at.it || !at.B || at.c.f !== at.B.f) return false;
    const f = at.B.f, src = this.src(f), p = at.c.a, NL = /\r\n/.test(src) ? '\r\n' : '\n';
    // (in the empty paragraph left between the two halves of a split list, its words deleted: they
    // join, listJoinPlan; the caret stood in the blank lines, drawn at the second half's start)
    if (this.listJoinAt(f, p, back)) return true;
    if (!at.it.dataset.li) return back ? this.listJoinAfter(at, f, src, p) : false;
    const I = this.listAt(at);
    if (!I || !I.L || !I.L.editable || !I.L.closed) return false;
    // (a label of the item's own, a description's term, is words of it: an item with a term and no
    // other words is not empty, and Backspace at the term's start acts at the item's start; in a
    // description both keys did nothing)
    const { L, k } = I, it = L.items[k], words = itemWords(src, it), lw = it.lab ? src.slice(it.lab.is, it.lab.ie).trim() : '', empty = !words && !it.lists.length && !lw;
    if (L.kind === 'desc' && !it.lab) return false;
    const gapOk = (s, e) => !/\S/.test(src.slice(s, e));
    // (after \item and its label: cmdE is past the spaces after them, past the line's end in an
    // empty item, whose caret stands before it)
    const head = it.lab ? it.lab.e : it.s + 5;
    if (back) {
      if (!(lw && p === it.lab.is) && (p < head || /\S/.test(src.slice(head, p)))) return false;
      if (k > 0) {
        const prev = L.items[k - 1];
        if (!gapOk(prev.e, it.s)) return false;
        if (empty) return this.listCommit(f, [{ s: prev.e, e: lineRest(src, Math.max(it.e, p)), t: '' }], [], { f, p: prev.e, bias: -1 });
        // (a description's term stays bold, as Bulleted list's off writes it: \textbf{Term})
        const ind = indentAt(src, it.s) || '', t = NL + NL + ind + (L.kind === 'desc' && lw ? '\\textbf{' + lw.replace(/^\{([\s\S]*)\}$/, '$1') + '} ' : labelWords(src, it));
        return this.listCommit(f, [{ s: prev.e, e: textStart(src, it), t }], [], { f, p: prev.e + NL.length * 2 + ind.length, bias: 1 });
      }
      if (empty) return this.listEmptyFirst(I, f, src, NL);
      const r = unlist(src, I.B.s, I.B.e, p, p, this.model && this.model.userSigs);
      if (!r) return false;
      // (from a term's start, the caret at the term's words, now \textbf{Term}: it stood inside the
      // command's name, and what was typed went there, "\q{}uebectextbf{Alpha}")
      const tw = lw && p === it.lab.is ? r.t.indexOf(lw.replace(/^\{([\s\S]*)\}$/, '$1')) : -1;
      return this.listCommit(f, [{ s: r.s, e: r.e, t: r.t }], [], { f, p: tw >= 0 ? r.s + tw : r.a ?? r.s, bias: 1 });
    }
    // Delete at the end of the item's words (a comment after them on their line: the next words go
    // on a line of their own after it, or the comment would take them)
    // (before a list nested in the item, right after its words: that list's first item's words
    // come up, as Word's Delete brings the next paragraph up whatever its level; it did nothing)
    // (only before it: after the nested list, at the item's end, its first item's words were taken
    // there, "\end{enumerate} Pp", found by test/lists.py r5_fuzz)
    if (it.lists.length && p >= head && p <= it.lists[0].s) {
      const C = it.lists[0], first = C.items[0];
      if (!first || !C.editable || /\S/.test(src.slice(p, C.s)) || hasComment(src.slice(head, p)) || first.lists.length) return false;
      const fw = src.slice(textStart(src, first), first.e), t = fw ? (words ? ' ' : '') + labelWords(src, first) + fw : '';
      const out = C.items.length > 1 ? [{ s: p, e: p, t }, { s: first.s, e: C.items[1].s, t: '' }] : [{ s: p, e: C.e, t }];
      return this.listCommit(f, out, [], { f, p, bias: -1 });
    }
    const rest = src.slice(p, Math.max(p, it.e)), cm = /^[ \t]*%[^\n]*$/.test(rest);
    if (it.lists.length || p < head || (/\S/.test(rest) && !cm)) return false;
    if (k + 1 < L.items.length) {
      const next = L.items[k + 1], nw = itemWords(src, next);
      if (!gapOk(it.e, next.s) || next.lists.length) return false;
      const t = nw ? (cm ? NL + (indentAt(src, next.s) ?? '') : words ? ' ' : '') + labelWords(src, next) : '';
      return this.listCommit(f, [{ s: it.e, e: nw ? textStart(src, next) : lineRest(src, next.e), t }], [], { f, p, bias: -1 });
    }
    // At the end of a nested list's last item: the next item up the chain comes up into it (the
    // nested list the last thing in its item), or the paragraph after the outermost list. Delete
    // did nothing there.
    for (let j = I.chain.length - 1; j > 0; j--) {
      const { L: Lj } = I.chain[j], up = I.chain[j - 1], P = up.L.items[up.k];
      if (!up.L.editable || /\S/.test(src.slice(Lj.e, P.e))) return false;
      const next = up.L.items[up.k + 1];
      if (!next) continue;
      if (next.lists.length) return false;
      const nw = src.slice(textStart(src, next), next.e);
      const t = nw ? (cm ? NL + (indentAt(src, it.s) ?? '') : words ? ' ' : '') + labelWords(src, next) + nw : '';
      return this.listCommit(f, [...(t ? [{ s: it.e, e: it.e, t }] : []), { s: P.e, e: next.e, t: '' }], [], { f, p, bias: -1 });
    }
    return this.listJoinPara(I.chain[0].L, it, f, src, p, null);
  },
  // the item a list's words end in: its last item, or that item's own nested list's last, where
  // the nested list is the last thing in it; null where words or a list come after a nested list
  lastLeaf(src, L) {
    const it = L.items[L.items.length - 1];
    if (!it || !it.lists.length) return it || null;
    const C = it.lists[it.lists.length - 1];
    return C.editable && C.closed && !/\S/.test(src.slice(C.e, it.e)) ? this.lastLeaf(src, C) : null;
  },
  // Backspace at the start of the block right after a list (a paragraph, a heading, a quote or a
  // theorem of one paragraph): its words join the list's last item
  listJoinAfter(at, f, src, p) {
    const X = this.listJoinable(at.B, at.it);
    if (!X || p > X.ws || p < X.s || /\S/.test(src.slice(p, X.ws))) return false;
    // (a split's save after \end, \xdef\rkenumi{...}, stands between: src/lists.js keepSavedPairs)
    const m = /\\end\s*\{(itemize|enumerate)\}(?:\\xdef\\rkenum(?:iv|i{1,3})\{\\the\\value\{enum(?:iv|i{1,3})\}\})?\s*$/.exec(src.slice(Math.max(0, X.s - 300), X.s));
    if (!m) return false;
    const end = Math.max(0, X.s - 300) + m.index + /^\\end\s*\{(?:itemize|enumerate)\}/.exec(m[0])[0].length;
    let Y = null;
    for (const B of this.renderer.blocks) if (B.f === f && B.s < end && B.e >= end && (!Y || B.s > Y.s)) Y = B;
    const L = Y && allLists(readLists(src, Y.s, Y.e, this.model && this.model.userSigs)).find((x) => x.e === end);
    if (!L || L.parent || !L.editable || !L.closed || !L.items.length) return false;
    // (a last item with a list nested at its end: the words join that list's last item; it did nothing)
    const it = this.lastLeaf(src, L);
    if (!it) return false;
    return this.listJoinPara(L, it, f, src, null, X);
  },
  // what of block B can join a list item: a paragraph's words, a heading's, a quote's or a
  // theorem's of one paragraph (src/cmd/styles.js styleOfBlock): { s, ws, we, e } (e past a
  // heading's \label), or null
  listJoinable(B, it) {
    const st = B && it && this.styleOfBlock ? this.styleOfBlock(B, it) : null, b = st && st.b;
    if (!b || b.ws == null || st.opt || st.code || st.item) return null;
    // (a heading's short title, \section[S]{...}, would be lost)
    if (isHeading(st.v) && this.src(B.f).slice(b.s, b.ws).includes('[')) return null;
    const words = this.src(B.f).slice(b.ws, b.we);
    if (b.after != null && hasComment(words)) return null;
    const ok = st.v === 'p' || isHeading(st.v) || (isEnvStyle(st.v) && !/^(verbatim|abstract)$/.test(st.v) && !/\n[ \t]*\n/.test(words.trim()));
    return ok && words.trim() ? { s: b.s, ws: b.ws, we: b.we, e: b.after ?? b.e, label: b.after != null ? this.src(B.f).slice(b.e, b.after).trim() : '' } : null;
  },
  // the block after list L joined to its last item it: the caret at p (Delete) or where the two
  // meet (Backspace); what followed the block keeps a blank line from the list
  listJoinPara(L, it, f, src, p, X) {
    if (!X) {
      let Y = null;
      for (const B of this.renderer.blocks) if (B.f === f && B.s >= L.e && (!Y || B.s < Y.s)) Y = B;
      const el = Y && this.root.querySelector('.it[data-b="' + Y.id + '"]');
      X = el ? this.listJoinable(Y, el) : null;
    }
    if (!X || X.s < L.e || /\S/.test(src.slice(L.e, X.s))) return false;
    const NL = /\r\n/.test(src) ? '\r\n' : '\n';
    // (after a comment ending the item: on a line of their own, or the comment would take them)
    const sp = inComment(src, it.e) ? NL + (indentAt(src, it.s) ?? '') : itemWords(src, it) ? ' ' : '';
    const m = /^[ \t]*(\r?\n)?[ \t]*(?=[^\s%])(?!\\(?:end|begin|part|chapter|(?:sub)*section|(?:sub)?paragraph|item|par|label)\b)/.exec(src.slice(X.e, X.e + 200));
    const t = sp + src.slice(X.ws, X.we).trim() + X.label + src.slice(it.e, L.e) + (m ? (m[1] ? NL : NL + NL) : '');
    return this.listCommit(f, [{ s: it.e, e: X.e, t }], [], { f, p: p != null ? p : it.e + sp.length, bias: p != null ? -1 : 1 });
  },
  // Paragraphs pasted into a list item's words (onPaste asks here): the second and later become
  // items of its list after it, as Word gives pasted paragraphs the list's bullets. They went in
  // as paragraphs of the one item, under its words with no bullet. t as it will be written, at
  // at: t again, or with its blank lines made \item.
  // sel: the selection pasted over ([a, b] in the text before its deletion), or null: the items
  // are made only where it lies in one item's words. Pasted over a selection from an item out past
  // its list's end, they were written where the deletion had taken the list's \begin and \end,
  // TeX's "Lonely \item" (review W3): there the list goes in as it was copied
  listPaste(f, at, t, sel) {
    // A list pasted into an item (from a web page, Word's numbered paragraphs, "1. " lines): its
    // items join the item's list, the first one's words at the caret, numbered on, as Word gives
    // pasted list paragraphs the list's numbers. It went in as a list nested in the item, glued
    // to its words ("\item Two\begin{enumerate}"), numbered (a), (b).
    const LM = /^\s*\\begin\s*\{(itemize|enumerate)\}(?:\[[^\]\n]*\])?\s*(\\item(?![A-Za-z@])[\s\S]*?)\s*\\end\s*\{\1\}\s*$/.exec(t);
    const parts = LM && !/\\(?:begin|end)\b|(^|[^\\])%/.test(LM[2]) ? LM[2].split(/\\item(?![A-Za-z@])[ \t]*/).slice(1).map((x) => x.trim()) : null;
    // (in an item's label of its own, a description's term, only words on one line: a pasted
    // list's items, or paragraphs, run on in it, also over a selection that starts there (they go
    // where it starts). A list went inside the brackets, "\item[Bra\begin{enumerate}...o]", and TeX
    // stopped, and before the selection was asked about, a blank line: found by test/lists.py r5_fuzz)
    if (parts || /\n/.test(t)) {
      const src = this.src(f);
      const labelAt = (q) => {
        let X = null;
        for (const B of this.renderer.blocks) if (B.f === f && B.s <= q && q <= B.e && (!X || B.s > X.s)) X = B;
        const ch = X ? chainAt(readLists(src, X.s, X.e, this.model && this.model.userSigs), q) : [], I = ch[ch.length - 1], it = I && I.L.items[I.k];
        return !!(it && it.lab && q >= it.lab.is && q <= it.lab.ie);
      };
      if (labelAt(at) || (sel && labelAt(sel[0]))) {
        const w = (parts && parts.every((x) => x && !/[[\]{}%\\]/.test(x)) ? parts.join(' ') : t).replace(/\s*\n\s*/g, ' ').trim();
        return /\\(?:begin|end|item|par)\b|[[\]]/.test(w) ? '' : w;
      }
    }
    // (sel: the selection pasted over; items are made only where it lies in one item's words)
    if (sel) {
      const src = this.src(f);
      let X = null;
      for (const B of this.renderer.blocks) if (B.f === f && B.s <= sel[0] && sel[0] <= B.e && (!X || B.s > X.s)) X = B;
      const ch = X ? chainAt(readLists(src, X.s, X.e, this.model && this.model.userSigs), sel[0]) : [], I = ch[ch.length - 1], it = I && I.L.items[I.k];
      if (!it || sel[0] < (it.lab ? it.lab.e : it.s + 5) || sel[1] > it.e || it.lists.some((L) => L.s < sel[1] && sel[0] < L.e)) return t;
    }
    if (parts && parts.length && parts.every((x) => x && !x.startsWith('[') && !/\n[ \t]*\n/.test(x))) {
      const src = this.src(f);
      let X = null;
      for (const B of this.renderer.blocks) if (B.f === f && B.s <= at && at <= B.e && (!X || B.s > X.s)) X = B;
      const ch = X ? chainAt(readLists(src, X.s, X.e, this.model && this.model.userSigs), at) : [], I = ch[ch.length - 1], it = I && I.L.items[I.k];
      if (it && I.L.editable && I.L.kind !== 'desc' && at >= (it.lab ? it.lab.e : it.s + 5) && at <= it.e && isBalanced(src, it.cmdE, at)) {
        const NL = /\r\n/.test(src) ? '\r\n' : '\n', ind = indentAt(src, it.s) ?? '  ';
        // (the item's words after the caret go on in an item of their own; a comment, a \label or a
        // list nested there is no words: they stay after the last pasted item, a nested list under
        // it as Word's, and no empty item is made for them: review B4)
        const upto = it.lists.length && it.lists[0].s >= at ? it.lists[0].s : it.e;
        const rest = src.slice(at, upto).replace(/(^|[^\\])%[^\n]*/g, '$1').replace(/\\label\s*\{[^{}]*\}/g, '').trim();
        return parts[0] + parts.slice(1).map((x) => NL + ind + '\\item ' + x).join('') + (rest ? NL + ind + '\\item ' : '');
      }
    }
    if (!/\n[ \t]*\n/.test(t) || /\\(?:begin|end|item|part|chapter|(?:sub)*section|(?:sub)?paragraph|par)\b|(^|[^\\])%/.test(t)) return t;
    const src = this.src(f);
    let X = null;
    for (const B of this.renderer.blocks) if (B.f === f && B.s <= at && at <= B.e && (!X || B.s > X.s)) X = B;
    if (!X) return t;
    const ch = chainAt(readLists(src, X.s, X.e, this.model && this.model.userSigs), at), I = ch[ch.length - 1];
    const it = I && I.L.items[I.k];
    if (!it || !I.L.editable || I.L.kind === 'desc' || at < (it.lab ? it.lab.e : it.s + 5) || at > it.e || !isBalanced(src, it.cmdE, at)) return t;
    const NL = /\r\n/.test(src) ? '\r\n' : '\n', ind = indentAt(src, it.s) ?? '  ';
    // (only a blank line outside braces: one inside \textbf{...} would put \item in its group)
    const depth = (x, i) => { let d = 0; for (let k = 0; k < i; k++) { if (x[k] === '\\') k++; else if (x[k] === '{') d++; else if (x[k] === '}') d--; } return d; };
    // (a blank line at the pasted text's start, or at its end before more of the item's words, is
    // an item's start too: it was dropped, and the words ran on, "One wordsNew words.")
    const lead = /^[ \t]*\r?\n[ \t]*\r?\n/.test(t) ? NL + ind + '\\item ' : '', trail = /\r?\n[ \t]*\r?\n\s*$/.test(t) && src.slice(at, it.e).trim() ? NL + ind + '\\item ' : '';
    return lead + t.replace(/^\s+|\s+$/g, '').replace(/[ \t]*\r?\n[ \t]*(?:\r?\n[ \t]*)+/g, (m, i, x) => (depth(x, i) ? m : NL + ind + '\\item ')) + trail;
  },
  // A selection from one item's words into a later item's of the same list (deletionEdits asks
  // here): deleted whole, \item and all, so the two items become one, as Word joins the paragraphs
  // a selection runs over. Only its visible letters went, every item left standing, and Enter
  // over such a selection left an empty item between the two halves. The edits, or null.
  listSpan(f, a, b) {
    const src = this.src(f), slice = src.slice(a, b);
    // (a comment in it: deleted with it, and the words met with no space; the old way keeps it)
    if (!/\\item\b/.test(slice) || hasComment(slice) || /\\(?:part|chapter|(?:sub)*section|paragraph|maketitle|bibliography|end\s*\{document\})\b/.test(slice) || !isBalanced(src, a, b)) return null;
    let X = null;
    for (const B of this.renderer.blocks) if (B.f === f && B.s <= a && b <= B.e && (!X || B.s > X.s)) X = B;
    if (!X) return null;
    const lists = readLists(src, X.s, X.e, this.model && this.model.userSigs), A = chainAt(lists, a), Z = chainAt(lists, b);
    const x = A[A.length - 1], z = Z[Z.length - 1];
    if (!x || !z || x.L.s !== z.L.s || x.k >= z.k || !x.L.editable) return null;
    const head = (it) => (it.lab ? it.lab.e : it.s + 5);
    if (a < head(x.L.items[x.k]) || b < head(z.L.items[z.k])) return null;
    return [{ f, s: a, e: b, t: '' }];
  },
  // A selection from outside a list into one of its items, or from an item out past the list's
  // end (a drag, Shift+Down, Ctrl+Shift+End): as Word's, the two ends' words meet in one
  // paragraph, which keeps the first one's style (the paragraph's, or the item's), and the items
  // it held whole go with their bullets; from the very start of the first block's words it held
  // that block whole, and the second keeps its own (the item stays an item, the paragraph a
  // paragraph). Only the words went before: the items it held stayed as empty bullets, and the
  // two ends' words stayed apart. Edits for deletionEdits, the place where the words meet at a
  // (what is typed or pasted goes there), or null where the old way stays (comments, a nested
  // item, two lists, what a heading's or an environment's braces hold).
  listSelEdits(f, a, b) {
    const src = this.src(f), NL = /\r\n/.test(src) ? '\r\n' : '\n';
    if (a >= b || hasComment(src.slice(a, b))) return null;
    const blocks = this.renderer.blocks.filter((B) => B.f === f);
    const blockAt = (p) => { let X = null; for (const B of blocks) if (B.s <= p && p <= B.e && (!X || B.s > X.s)) X = B; return X; };
    const A0 = blockAt(a), Z0 = blockAt(b);
    if (!A0 || !Z0 || A0 === Z0) return null;
    // (the top level item that holds p: false in a nested one, null outside any list)
    const itemAt = (B, p) => { const ch = chainAt(readLists(src, B.s, B.e, this.model && this.model.userSigs), p); return !ch.length ? null : ch.length > 1 ? false : ch[0]; };
    const x = itemAt(A0, a), z = itemAt(Z0, b);
    if (x === false || z === false || !!x === !!z) return null;
    const I = x || z, L = I.L;
    if (!L.editable || !L.closed || L.kind === 'desc' || L.parent) return null;
    const safe = (s, e) => s <= e && isBalanced(src, s, e) && !/\\(?:begin|end)\s*\{document\}|\\(?:maketitle|bibliography)\b/.test(src.slice(s, e));
    // (no visible text: only commands, their braces and spaces)
    const bare = (t) => !/[^\s{}]/.test(t.replace(/\\[A-Za-z@]+\*?/g, ''));
    const tx = (it) => textStart(src, it), last = L.items[L.items.length - 1];
    if (z) {
      // from block P before the list into item k
      const it = z.L.items[z.k];
      if (it.lists.length || b > it.e || b < tx(it) || L.s < a || !isBalanced(src, tx(it), b)) return null;
      const open = src.slice(L.s, L.items[0].s);
      if (bare(src.slice(A0.s, a))) {
        // P held whole: the item keeps its bullet, the list going on with it
        // (the spaces before P's first character stay, the list opening after them)
        let ps = A0.s;
        while (ps < a && /\s/.test(src[ps])) ps++;
        let ws = ps;
        while (ws > 0 && /\s/.test(src[ws - 1])) ws--;
        if (!safe(ps, L.s)) return null;
        const out = [{ f, s: ws, e: ps, t: src.slice(ws, ps) + open + src.slice(it.s, tx(it)) }];
        if (a > ps) out.push({ f, s: ps, e: a, t: '' });
        out.push({ f, s: a, e: b, t: '' });
        return out;
      }
      const next = L.items[z.k + 1];
      // (a comment between the item's words and what follows them would go with what is replaced)
      if (!safe(a, L.s) || hasComment(src.slice(it.e, next ? next.s : L.e))) return null;
      return [{ f, s: a, e: b, t: '' }, next ? { f, s: it.e, e: next.s, t: NL + NL + open } : { f, s: it.e, e: L.e, t: '' }];
    }
    // from item k out of the list into block Q after it
    const it = L.items[x.k];
    if (Z0.s < L.e || a < it.s || !safe(L.e, b) || !isBalanced(src, Math.max(a, tx(it)), L.es)) return null;
    if (a <= tx(it)) {
      // the item held whole from its words' start: Q keeps its style, the items before stay a list
      const prev = L.items[x.k - 1];
      if (hasComment(src.slice(prev ? prev.e : L.s, a))) return null;
      return prev ? [{ f, s: prev.e, e: a, t: src.slice(last.e, L.e) + src.slice(L.e, Z0.s) }, { f, s: a, e: b, t: '' }] : [{ f, s: L.s, e: a, t: '' }, { f, s: a, e: b, t: '' }];
    }
    // Q's words join the item, and the list ends after them
    let qe = Z0.e;
    while (qe > b && /\s/.test(src[qe - 1])) qe--;
    if (!isBalanced(src, b, qe) || /\\(?:begin|end|item|part|chapter|(?:sub)*section|(?:sub)?paragraph)\b/.test(src.slice(b, qe))) return null;
    // (after a comment ending Q's last line: the list's end on a line of its own, or the comment
    // hides it and the list never closes)
    return [{ f, s: a, e: b, t: '' }, { f, s: qe, e: qe, t: (inComment(src, qe) ? NL : '') + src.slice(last.e, L.e) }];
  },
  // whether list L (from s to e) is a block of the page of its own: the empty paragraph Enter shows
  // stands between blocks, and one inside a theorem, a quote or a minipage would have none to stand
  // by (enter in src/app.js asks too)
  listAlone(f, s, e) {
    const src = this.src(f);
    return this.renderer.blocks.some((B) => B.f === f && B.s <= s && e <= B.e && !/\S/.test(src.slice(B.s, s)) && !/\S/.test(src.slice(e, B.e)));
  },
  // an empty first item: it goes (its list too where it was the only item), and the caret is in an
  // empty paragraph where it stood, above the list, as Word's
  listEmptyFirst(I, f, src, NL) {
    const { L } = I, it = L.items[0];
    if (I.chain.length > 1) {
      // (a nested list's: the caret back at the end of the item above's words)
      if (L.items.length > 1) return false;
      let s = L.s;
      while (s > 0 && /[ \t\r\n]/.test(src[s - 1])) s--;
      return this.listCommit(f, [{ s, e: L.e, t: '' }], [], { f, p: s, bias: -1 });
    }
    if (!this.listAlone(f, L.s, L.e)) return false;
    let pos;
    if (L.items.length === 1) {
      let s = L.s, e = L.e;
      while (s > 0 && /[ \t\r\n]/.test(src[s - 1])) s--;
      while (e < src.length && /[ \t\r\n]/.test(src[e])) e++;
      const t = s > 0 && e < src.length ? NL + NL : '';
      this.listCommit(f, [{ s, e, t }], [], { f, p: s, bias: -1 });
      pos = s + (t ? NL.length : 0);
    } else {
      this.listCommit(f, [{ s: it.s, e: L.items[1].s, t: '' }], [], { f, p: it.s, bias: 1 });
      pos = L.s;
    }
    this.ghostAt(f, pos);
    // (a place for the caret, not a step of its own: Undo gives the item back)
    this.ghostPlaced();
    return true;
  },
  // Enter on an empty item that is not the list's last (enter asks here first): Word takes its
  // number away and the empty paragraph stays where the item was, the list going on after it (its
  // numbers too). The list ends there and begins again after it, the caret in an empty paragraph
  // between the two. Before, the empty item was taken out and the caret put after the whole list,
  // so what was typed next landed below its last item.
  listEnterEmpty() {
    const at = this.ribbonAt(), I = at && this.listAt(at);
    if (!I || !I.L || !I.L.editable || !I.L.closed || I.chain.length > 1) return false;
    const { L, k, f, src } = I, it = L.items[k];
    // (a description's too, its new item's \item[] no label: Enter there took the item out and put
    // the caret after the whole list, and the next Enter wrote \item[] outside it)
    // (inside a theorem, a quote or a minipage too, where the list stands on lines of its own: the
    // halves and the empty paragraph between them are that environment's; the words typed there
    // went after the whole list, review B5)
    const own = (p, q) => /(^|\n)[ \t]*$/.test(src.slice(Math.max(0, p - 200), p)) && /^[ \t]*(%[^\n]*)?(\r?\n|$)/.test(src.slice(q, q + 200));
    if (itemWords(src, it) || it.lists.length || (it.lab && /\S/.test(src.slice(it.lab.is, it.lab.ie))) || k + 1 >= L.items.length || !(this.listAlone(f, L.s, L.e) || own(L.s, L.e))) return false;
    const NL = /\r\n/.test(src) ? '\r\n' : '\n';
    if (k === 0) return this.listEmptyFirst(I, f, src, NL);
    const prev = L.items[k - 1], next = L.items[k + 1];
    if (/\S/.test(src.slice(prev.e, it.s)) || /\S/.test(src.slice(lineRest(src, it.e), next.s))) return false;
    const ind = indentAt(src, L.s) || '', iind = indentAt(src, next.s) || '';
    // (a numbered list goes on numbering after it, as Word's: its own start carried on, else
    // enumitem's resume as Continue Numbering writes it, else beside the enumerate package or
    // paralist LaTeX's \setcounter: there it started at 1 again)
    const h = continueHead(src, L, k, this.listMech());
    const end = NL + ind + '\\end{' + L.name + '}' + (h.save || '') + NL;
    const t = end + NL + ind + '\\begin{' + L.name + '}' + h.open + NL + (h.setup ? iind + h.setup + NL : '') + iind;
    const n0 = this.src(f).length;
    // (enumitem added for the split, in this project: a join that takes its last use takes it too)
    // (a second split keeps the first's mark: review nit 7)
    if (h.pkgs.includes('enumitem') && this.splitEnumitem !== this.name) this.splitEnumitem = this.listPkgs(['enumitem']).length && !hasPackage(this.src(this.main), 'enumitem', undefined, this.preambleOthers()) ? this.name : null;
    this.listCommit(f, [{ s: prev.e, e: next.s, t }], h.pkgs, { f, p: prev.e, bias: -1 });
    // (the package's line, written above it, moves the place)
    const gp = prev.e + end.length + this.src(f).length - n0 - (t.length - (next.s - prev.e));
    this.ghostAt(f, gp);
    // (inside a theorem or a quote, the place is shown after the first half's last item, inside
    // that environment's block: ghostAt finds none there)
    if (!this.ghost) {
      if (this.index.dirty) this.index.build();
      const x = this.index.find(f, prev.e, -1), el = x && x.node && x.node.parentElement ? x.node.parentElement.closest('.it') : null;
      if (el && this.root.contains(el)) this.showGhost(el, f, gp);
    }
    this.ghostPlaced();
    return true;
  },

  // The empty paragraph a step showed (Enter's split, a list's only item taken): a place for the
  // caret, not a step of its own, kept with the step so that Redo shows it again where the step
  // left it. Redo of a split gave the source back with no place between the halves, the caret at
  // the item above's end or before an \item, and what was typed next went there.
  ghostPlaced() {
    if (!this.ghost) return;
    this.ghost.place = true;
    const h = this.hist[this.hist.length - 1];
    if (h) h.place = { f: this.ghost.f, pos: this.ghost.pos };
  },
  // Backspace or Delete in the empty paragraph between the two halves of a list split by Enter on an
  // empty item (the place Enter shows, or blank lines left where its words were deleted): the
  // halves are one list again, as Word's Backspace takes that paragraph and its list runs on. The
  // split, its [resume] and the \usepackage{enumitem} line a split added in this project (where
  // nothing else asks for enumitem then) go, so the source is as before the split; the caret at
  // the end of the first half's last item (Backspace) or at the start of the second's first
  // (Delete). The split stayed: Backspace only took the place away. f, pos: the place between
  // them; { edits, caret } or null.
  listJoinPlan(f, pos, back) {
    const src = this.src(f);
    // (only between a list's \end and a list's \begin: a keystroke anywhere else reads no blocks)
    if (!/\\end\s*\{[A-Za-z]+\}\s*$/.test(unsaved(src.slice(Math.max(0, pos - 160), pos))) || !/^\s*\\begin\s*\{/.test(unsaved(src.slice(pos, pos + 160)))) return null;
    let X = null, Y = null, W = null;
    for (const B of this.renderer.blocks) {
      // (the empty paragraph itself, where its words were deleted, is no list)
      if (B.f !== f || !/\S/.test(src.slice(B.s, B.e))) continue;
      if (B.e <= pos && !/\S/.test(unsaved(src.slice(B.e, pos))) && (!X || B.s > X.s)) X = B;
      if (B.s >= pos && !/\S/.test(unsaved(src.slice(pos, B.s))) && (!Y || B.s < Y.s)) Y = B;
      // (or both halves in one block: a list split inside a theorem or a quote)
      if (B.s < pos && pos < B.e && (!W || B.s > W.s)) W = B;
    }
    const [from, to] = X && Y && X !== Y ? [X.s, Y.e] : W ? [W.s, W.e] : [-1, -1];
    if (from < 0) return null;
    const sigs = this.model && this.model.userSigs, all = allLists(readLists(src, from, to, sigs));
    const A = all.filter((L) => L.e <= pos && !/\S/.test(unsaved(src.slice(L.e, pos)))).pop();
    const B = all.find((L) => L.s >= pos && !/\S/.test(unsaved(src.slice(pos, L.s))));
    const e = A && B && A.e <= pos && B.s >= pos ? joinEdit(src, A, B, this.listCfg()) : null;
    if (!e) return null;
    const it = B.items[0], at = back ? e.s : e.s + e.t.length + (textStart(src, it) - it.s);
    const edits = [{ f, ...e }];
    // (the package line, above in the same file or in the main file's preamble)
    const fB = B.kind === 'enum' ? formatOf(src, B, this.listCfg()) : null;
    const main = this.src(this.main), pkg = fB && fB.resume && this.splitEnumitem === this.name ? packageLine(main, 'enumitem') : null;
    let shift = 0;
    if (pkg && pkg.cmd === 'usepackage' && !pkg.opts && pkg.names.length === 1 && main.slice(pkg.line[0], pkg.line[1]).trim() === main.slice(pkg.s, pkg.e)) {
      const after = new Map(this.files);
      after.set(f, src.slice(0, e.s) + e.t + src.slice(e.e));
      if (!usesEnumitem([...after.values()])) {
        this.splitEnumitem = null;
        edits.push({ f: this.main, s: pkg.line[0], e: pkg.line[1], t: '' });
        if (this.main === f && pkg.line[1] <= e.s) shift = pkg.line[0] - pkg.line[1];
      }
    }
    return { edits, caret: { f, p: at + shift, bias: back ? -1 : 1 } };
  },
  listJoinAt(f, pos, back) {
    const P = this.listJoinPlan(f, pos, back);
    if (!P) return false;
    this.closeGroup();
    this.commit(P.edits, P.caret, 'list');
    this.closeGroup();
    return true;
  },

  // ---- Bulleted list, Numbered list, Description list --------------------------------------------
  // Paragraphs become the items of a new list (with a label of the library's: opts.label); in a list
  // of another kind the list changes its kind; in a list of this kind the selected items become
  // paragraphs again, those before and after them staying lists of their own (and in a nested
  // list, paragraphs of the item above). A label of an item's own stays as its first words.
  toggleList(env, opts = {}) {
    const at = this.ribbonAt(), I = at && this.listAt(at);
    if (!I) return false;
    const c = at.c;
    if (!I.L) {
      const src = this.src(I.f);
      // ([label=...], or a \renewcommand line where the document labels lists without enumitem)
      const { open, pkgs } = this.openFor(env, opts.label) || { open: '', pkgs: [] };
      const { edits, p } = I.ghost ? this.ghostList(I.ghost, env, open) : listFrom(src, I.paras, env, open, c.a);
      return this.listCommit(I.f, edits.reverse(), [...pkgs, ...(opts.pkgs || [])], { f: I.f, p, bias: -1 });
    }
    const { L, src } = I;
    if (!L.editable) return false;
    if (L.name !== env) {
      const edits = kindEdits(src, L, env);
      if (!edits) return false;
      let pkgs = [];
      if (opts.label != null) {
        // the new kind's label too, in the same step (the list starts where it did)
        const after = applyAll(src, edits), L2 = allLists(readLists(after, I.B.s, I.B.e + after.length - src.length, this.model && this.model.userSigs)).find((x) => x.s === L.s);
        const r = L2 && labelEdits(after, L2, opts.label, this.listCfg(), this.listMech());
        if (r) { const d = diffEdit(src, applyAll(after, r.edits)); pkgs = [...r.pkgs, ...(opts.pkgs || [])]; return this.listCommit(I.f, d ? [d] : [], pkgs, this.listCaret(I.f, d ? [d] : [], c.a, c.b)); }
      }
      return this.listCommit(I.f, edits, pkgs, this.listCaret(I.f, edits, c.a, c.b));
    }
    const r = unlist(src, I.B.s, I.B.e, I.a, I.b, this.model && this.model.userSigs);
    if (!r) return false;
    return this.listCommit(I.f, [{ s: r.s, e: r.e, t: r.t }], [], { f: I.f, p: r.a ?? r.s, bias: -1 });
  },

  // ---- levels --------------------------------------------------------------------------------------
  // whether the caret's items can go a level down (1) or up (-1): the change, or null
  levelCan(at, d) {
    const I = inList(this, at);
    if (!I || !I.L.editable) return null;
    const m = at.memo || (at.memo = {}), key = 'lvl' + d;
    if (!(key in m)) m[key] = (d > 0 ? demote : promote)(I.src, I.B.s, I.B.e, I.a, I.b, this.model && this.model.userSigs);
    const r = m[key];
    return r && !r.refused ? r : null;
  },
  levelWhy(at) {
    const I = inList(this, at);
    if (!I) return 'Put the caret in a list item.';
    if (I.k === 0) return 'The first item of a list has no item before it to go under.';
    const r = (at.memo && at.memo.lvl1) || demote(I.src, I.B.s, I.B.e, I.a, I.b, this.model && this.model.userSigs);
    if (r && r.refused) return 'LaTeX nests lists ' + MAX_LEVEL + ' deep.';
    return 'This item cannot go a level down here.';
  },
  // Tab and Shift+Tab, Increase and Decrease Indent: the selected items one level down or up
  listLevel(d) {
    const at = this.ribbonAt(), I = at && inList(this, at);
    if (!I) return false;
    const r = (d > 0 ? demote : promote)(I.src, I.B.s, I.B.e, I.a, I.b, this.model && this.model.userSigs);
    if (!r || r.refused) return false;
    const collapsed = at.c.collapsed;
    return this.listCommit(I.f, [{ s: r.s, e: r.e, t: r.t }], [], collapsed || r.b == null ? { f: I.f, p: r.a ?? r.s, bias: -1 } : { f: I.f, selA: r.a, selB: r.b });
  },
  // Change List Level: to level n of its kind, in steps, as one change
  listLevelTo(n) {
    const at = this.ribbonAt(), I = at && inList(this, at);
    if (!I) return false;
    const now = levelOf(I.L).level, d = n > now ? 1 : -1, sigs = this.model && this.model.userSigs;
    let src = I.src, re = I.B.e, a = I.a, b = I.b;
    for (let i = 0; i < Math.abs(n - now); i++) {
      const r = (d > 0 ? demote : promote)(src, I.B.s, re, a, b, sigs);
      if (!r || r.refused) break;
      src = src.slice(0, r.s) + r.t + src.slice(r.e);
      re += r.t.length - (r.e - r.s);
      a = r.a ?? a; b = r.b ?? a;
    }
    const e = diffEdit(I.src, src);
    if (!e) return false;
    return this.listCommit(I.f, [e], [], { f: I.f, p: a, bias: -1 });
  },

  // ---- labels and numbers -----------------------------------------------------------------------------
  // A bullet or a number format of the library (code: LaTeX's for bullets, enumitem's for numbers;
  // null for the level's own): on paragraphs a new list with it, on a list of the other kind the
  // list changed to this kind with it, on a list of this kind its label
  listLabel(env, code) {
    const at = this.ribbonAt(), I = at && this.listAt(at);
    if (!I) return false;
    const pk = env === 'itemize' ? (SYMBOLS.find((x) => x.code === code) || {}).pkg : null;
    const pkgs = pk ? [pk] : env === 'itemize' && /\\(checkmark|blacksquare|blacktriangleright|square|blacklozenge|lozenge|bigstar)\b/.test(code || '') ? ['amssymb'] : [];
    if (env === 'itemize' && /\\includegraphics\b/.test(code || '')) pkgs.push('graphicx');
    if (!I.L || I.L.name !== env) return this.toggleList(env, { label: code, pkgs });
    const r = labelEdits(I.src, I.L, code, this.listCfg(), this.listMech());
    if (!r) { this.toast('This list\'s label is written in a way Rikuy cannot change here; the source can.'); return false; }
    if (!r.edits.length) return true;
    return this.listCommit(I.f, r.edits, [...r.pkgs, ...(code != null ? pkgs : [])], this.listCaret(I.f, r.edits, at.c.a, at.c.b));
  },
  // Define New Bullet's: a character as its symbol's LaTeX where it is one of them; one pdfLaTeX's
  // fonts do not have (», →) refused, as XeLaTeX and LuaLaTeX would print it (src/lists.js bulletCode)
  bulletDefine(code) {
    const r = bulletCode(code, { ...this.textEngine(), esc: (t) => t });
    if (r.error) { this.toast(r.error, 6000); return false; }
    return this.listLabel('itemize', r.code);
  },
  textEngine() { return textEngine(this.src(this.main), this.engineChoice ? this.engineChoice() : 'auto'); },
  // (R2) a picture as the bullet: \includegraphics at the height of a capital letter, as Word sizes
  // a picture bullet to the text; a file from the device goes into the project in the same step
  bulletPicture(file, blob = null) {
    const name = String(file || '').replace(/^\.\//, '');
    if (!/^[A-Za-z0-9_./-]{1,200}$/.test(name) || /(^|\/)\.\.?(\/|$)/.test(name) || !/\.(png|jpe?g|pdf)$/i.test(name)) { this.toast('A picture bullet takes a PNG, JPEG or PDF file whose name has letters, digits, - _ . and / only.', 6000); return false; }
    if (!blob && !this.assetBlobs.has(name)) { this.toast('No picture ' + name + ' in the project.'); return false; }
    this.listBlobs = blob ? [{ name, blob }] : null;
    try { return this.listLabel('itemize', '\\includegraphics[height=1.6ex]{' + name + '}'); }
    finally { this.listBlobs = null; }
  },
  // (R2) Adjust List Indents: vals { leftmargin, labelwidth, labelsep }, each a length or null for
  // LaTeX's own; one left out stays
  listIndents(vals) {
    const at = this.ribbonAt(), I = at && inList(this, at);
    if (!I) return false;
    for (const k of INDENT_KEYS) if (vals[k] != null && !indentLen(vals[k])) { this.toast('An indent is a number and a unit: 1.5cm, 2em, 12pt.'); return false; }
    const r = indentEdits(I.src, I.L, vals, this.listCfg(), this.listMech());
    if (!r) { this.toast('This list\'s indents are set another way here: change them in the source.'); return false; }
    if (!r.edits.length) return true;
    return this.listCommit(I.f, r.edits, r.pkgs, this.listCaret(I.f, r.edits, at.c.a, at.c.b));
  },

  // the number the list starts at
  listStart(n) {
    const at = this.ribbonAt(), I = at && numbered(this, at);
    if (!I) return false;
    if (n > maxStart(I.fmt)) { this.toast('A list numbered with letters stops at z: it can start at 26 at most.'); return false; }
    const r = startEdits(I.src, I.L, n, this.listCfg(), this.listMech());
    if (!r) return false;
    if (!r.edits.length) return true;
    return this.listCommit(I.f, r.edits, r.pkgs, this.listCaret(I.f, r.edits, at.c.a, at.c.b));
  },
  // Define New Number Format's OK: the label and the start (either undefined: as it is) in one
  // step; on paragraphs the list made with them, on the other kind of list that list changed
  listFormat(env, o) {
    const at = this.ribbonAt(), I = at && this.listAt(at);
    if (!I) return false;
    const cfg = this.listCfg(), mech = this.listMech();
    if (!I.L) {
      const h = this.openFor(env, o.label, o.start);
      if (!h) return false;
      const { edits, p } = I.ghost ? this.ghostList(I.ghost, env, h.open) : listFrom(this.src(I.f), I.paras, env, h.open, at.c.a);
      return this.listCommit(I.f, edits.reverse(), h.pkgs, { f: I.f, p, bias: -1 });
    }
    if (!I.L.editable) return false;
    const steps = [];
    if (I.L.name !== env) steps.push((src, L) => { const e = kindEdits(src, L, env); return e && { edits: e, pkgs: [] }; });
    if (o.label !== undefined) steps.push((src, L) => labelEdits(src, L, o.label, cfg, mech));
    if (o.start !== undefined && env === 'enumerate') steps.push((src, L) => { const f = formatOf(src, L, cfg); if (o.start > maxStart(f)) return null; return startEdits(src, L, o.start, cfg, mech); });
    const r = this.listSteps(I, steps);
    if (!r) { this.toast('This list\'s number is written in a way Rikuy cannot change here; the source can.'); return false; }
    if (!r.edits.length) return true;
    return this.listCommit(I.f, r.edits, r.pkgs, this.listCaret(I.f, r.edits, at.c.a, at.c.b));
  },
  // Edits made one after another on the list, each reading the list as the one before left it,
  // given back as one edit (one undo) and the packages they need; null where one cannot be made
  listSteps(I, steps) {
    const sigs = this.model && this.model.userSigs;
    let src = I.src, re = I.B.e, L = I.L;
    const pkgs = [];
    for (const step of steps) {
      const r = step(src, L);
      if (!r) return null;
      if (r.edits && r.edits.length) { const next = applyAll(src, r.edits); re += next.length - src.length; src = next; }
      pkgs.push(...(r.pkgs || []));
      // (every edit is at the list's name or after it: the list starts where it did)
      L = allLists(readLists(src, I.B.s, re, sigs)).find((x) => x.s === I.L.s) || L;
    }
    const d = diffEdit(I.src, src);
    return { edits: d ? [d] : [], pkgs };
  },
  // what \begin{...} of a new list gets for a label and a start, the document's way: { open, pkgs }
  openFor(env, label, start) {
    const cfg = this.listCfg(), mech = this.listMech();
    const fake = { name: env, kind: env === 'enumerate' ? 'enum' : env === 'itemize' ? 'item' : 'desc', s: 0, be: 0, es: 0, setupE: 0, opt: null, parent: null, items: [] };
    let open = '';
    const pkgs = [];
    if (label != null) {
      const r = labelEdits('', fake, label, cfg, mech);
      if (r && r.edits.length) { open = r.edits[0].t; pkgs.push(...r.pkgs); }
    }
    if (start != null && start !== 1 && env === 'enumerate') {
      if (start > maxStart({ label })) return null;
      const r = startEdits('', fake, start, cfg, mech);
      if (r && r.edits.length) {
        const t = r.edits[0].t;
        if (t.startsWith('[') && open.startsWith('[')) open = open.slice(0, -1) + ',' + t.slice(1);
        else if (t.startsWith('[')) open = t + open;
        else open += t;
        pkgs.push(...r.pkgs);
      }
    }
    return { open, pkgs };
  },
  listResume(on) {
    const at = this.ribbonAt(), I = at && numbered(this, at);
    if (!I) return false;
    // (beside the enumerate package, paralist or in beamer, where enumitem would break their lists:
    // LaTeX's own \setcounter at the number the list before ends at; Continue Numbering was off)
    // (TeX's counter saved before the list and set from it, so it numbers on whatever the list
    // before becomes: lists.js saveEdits)
    if (this.listMech() !== 'enumitem' && !I.fmt.resume) {
      const r = on ? saveEdits(I.src, I.L, this.listCfg(), this.listPrev(I)) : null;
      if (!r || !r.edits.length) return false;
      return this.listCommit(I.f, r.edits, r.pkgs, this.listCaret(I.f, r.edits, at.c.a, at.c.b));
    }
    const r = resumeEdits(I.src, I.L, on, this.listCfg());
    if (!r || !r.edits.length) return false;
    return this.listCommit(I.f, r.edits, r.pkgs, this.listCaret(I.f, r.edits, at.c.a, at.c.b));
  },
  // the numbered list before list I at its level in its file, the one Continue Numbering goes on
  // from (the nearest blocks first, 300 at most: asked at every move of the caret), or null
  listPrev(I) {
    const lv = levelOf(I.L).level, sigs = this.model && this.model.userSigs;
    const bs = this.renderer.blocks.filter((B) => B.f === I.f && B.s <= I.L.s).sort((x, y) => y.s - x.s).slice(0, 300);
    for (const B of bs) {
      const e = Math.min(B.e, I.L.s);
      if (!/\\begin\s*\{enumerate\}/.test(I.src.slice(B.s, e))) continue;
      const P = allLists(readLists(I.src, B.s, B.e, sigs)).filter((L) => L.kind === 'enum' && L.editable && L.closed && L.e <= I.L.s && levelOf(L).level === lv).sort((x, y) => y.e - x.e)[0];
      if (P) return P;
    }
    return null;
  },
  // whether numbered list I goes on from the list before: enumitem's resume, or where enumitem is
  // not the document's way its own \setcounter at the number that list's last item has
  listContinued(I) {
    if (I.fmt.resume) return true;
    if (this.listMech() === 'enumitem' || I.fmt.startFrom !== 'counter') return false;
    const P = this.listPrev(I), n = P ? lastNumber(I.src, P, this.listCfg()) : null;
    return n != null && I.fmt.start === n + 1;
  },
  // whether a numbered list stands before this one in its file (Continue Numbering has one to go on from)
  listBefore(I) { const t = I.src.slice(Math.max(0, I.L.s - 200000), I.L.s); return /\\begin\s*\{enumerate\}/.test(t); },
  // Restart at 1: the first item's list starts at 1 again (no start, no continuation); an item
  // further down starts a list of its own there, with the list's options
  listRestart() {
    const at = this.ribbonAt(), I = at && numbered(this, at);
    if (!I) return false;
    if (I.k === 0) {
      const r = startEdits(I.src, I.L, 1, this.listCfg(), this.listMech());
      return r && r.edits.length ? this.listCommit(I.f, r.edits, r.pkgs, this.listCaret(I.f, r.edits, at.c.a, at.c.b)) : false;
    }
    const e = restartEdit(I.src, I.L, I.k);
    if (!e) return false;
    return this.listCommit(I.f, [e], [], this.listCaret(I.f, [e], at.c.a, at.c.b));
  },
  // the space between the list's items: 'nosep', 'noitemsep', a length, null (LaTeX's own)
  listSpacing(sep) {
    const at = this.ribbonAt(), I = at && inList(this, at);
    if (!I || !I.L.editable) return false;
    const r = sepEdits(I.src, I.L, sep, this.listCfg(), this.listMech());
    if (!r) { this.toast('Compact needs enumitem, which the enumerate package or paralist here would not take: No space between items is LaTeX\'s own.'); return false; }
    if (!r.edits.length) return false;
    return this.listCommit(I.f, r.edits, r.pkgs, this.listCaret(I.f, r.edits, at.c.a, at.c.b));
  },
  // Multilevel list: the labels of levels 1 to 4 of every list of a kind (null: LaTeX's own); the
  // caret's list, and the lists in it, become that kind
  // labels: four labels (a preset: the caret's list and the lists in it become that kind, their own
  // labels giving way), or per level a label, null (LaTeX's own) or undefined (as it is: Define New
  // Multilevel List writes only the levels it changed), or null for LaTeX's own at every level
  listMultilevel(kind, labels) {
    const src = this.src(this.main), end = this.model && this.model.docBody ? this.model.docBody.at : preambleEnd(src);
    const mech = this.listMech();
    const r = multilevelEdits(src, kind, labels, end, mech);
    if (!r) { this.toast('The document has no preamble to write the levels in.'); return false; }
    const at = this.ribbonAt(), I = at && this.listAt(at), env = ENVS[kind];
    const pre = r.edits.map((x) => ({ f: this.main, ...x }));
    const body = [];
    let caret = null;
    const preset = !!labels && labels.length === 4 && labels.every((x) => typeof x === 'string');
    if (I && I.L && preset) {
      // the caret's whole list, every level of it, of this kind; their own labels give way to the levels'
      const all = [];
      const walk = (L) => { all.push(L); for (const it of L.items) for (const C of it.lists) if (C.direct) walk(C); };
      walk(I.chain[0].L);
      for (const L of all) {
        if (!L.editable || L.kind === 'desc') continue;
        if (L.kind !== kind) { const e = kindEdits(I.src, L, env); if (e) body.push(...e); }
        else { const F = formatOf(I.src, L, this.listCfg()); if (['opt', 'short', 'def'].includes(F.from)) { const o = labelEdits(I.src, L, null, { ...this.listCfg(), setlist: [], labelenum: {}, labelitem: {}, theenum: {} }, mech); if (o) body.push(...o.edits); } }
      }
      caret = { f: I.f, a: at.c.a, b: at.c.b };
    } else if (I && I.paras && preset) {
      const { edits, p } = I.ghost ? this.ghostList(I.ghost, env, '') : listFrom(this.src(I.f), I.paras, env, '', at.c.a);
      body.push(...edits);
      caret = { f: I.f, a: p, b: p, after: true };
    } else if (at && at.c && !at.c.ghost) caret = { f: at.c.f, a: at.c.a, b: at.c.b };
    const f = I ? I.f : null;
    const want = this.listPkgs([...r.pkgs, ...((labels || []).some((x) => typeof x === 'string' && /blacksquare|checkmark|blacktriangle/.test(x)) ? ['amssymb'] : [])]);
    const pe = want.length ? this.packageEdits(want) : [];
    // (the \setlist lines before the package's line in the array: where both go at the preamble's
    // end, the one applied first ends up last, and \setlist must come after \usepackage{enumitem})
    const all = [...pre, ...body.map((x) => ({ f, ...x })), ...pe];
    if (!all.length) return true;
    if (caret) {
      const same = all.filter((x) => x.f === caret.f && (!caret.after || x.f !== f || pre.includes(x) || pe.includes(x)));
      caret = this.listCaret(caret.f, same, caret.a, caret.b);
    }
    this.closeGroup();
    this.commit(all, caret, 'list');
    this.closeGroup();
    return true;
  },

  // ---- automatic lists ---------------------------------------------------------------------------------
  // The space after "- " or "1. " at a paragraph's start: first the space as typed (its own step),
  // then the paragraph made a list (a step of its own, so Undo gives the typed text back), joined to
  // the list right before it where that one goes on the same way
  // T: what was typed, written first as typed ({ s, e, t }: the space, or the marker and its space
  // from a phone's keyboard), so Undo gives it back; null where it is written already
  autoList(at, pp, M, T = { s: at.c.a, e: at.c.a, t: ' ' }) {
    const f = at.B.f, B = at.B;
    let rs = at.c.a, e = pp.e;
    if (T) {
      this.commit([{ f, s: T.s, e: T.e, t: T.t }], { f, p: T.s + T.t.length, bias: -1 }, 'type');
      rs = T.s + T.t.length; e = pp.e + T.t.length - (T.e - T.s);
    }
    this.closeGroup();
    // (the paragraph's own \noindent goes with it: left before \begin it would stand alone)
    const src = this.src(f), s = noindentBefore(this.src(f), pp.s);
    while (rs < e && (src[rs] === ' ' || src[rs] === '\t')) rs++;
    const rest = src.slice(rs, e), guard = rest[0] === '[' ? '{}' : '';
    const cfg = this.listCfg();
    // the list just before, if this item goes on with it
    const bs = this.renderer.blocks, i = bs.findIndex((x) => x.f === f && x.s === B.s);
    const P = i > 0 ? bs[i - 1] : null;
    if (P && P.f === f && /^\s*$/.test(src.slice(P.e, s))) {
      const L = readLists(src, P.s, P.e, this.model && this.model.userSigs).find((x) => x.s === P.s && x.e === P.e && x.editable && x.closed && x.name === M.name);
      if (L && L.items.length) {
        const F = formatOf(src, L, cfg);
        const goesOn = M.name === 'itemize' || (sameNumber(F.label, M.star) && F.start + L.items.length === M.start && !F.resume);
        if (goesOn) {
          const last = L.items[L.items.length - 1], ind = indentAt(src, last.s) ?? '  ';
          const lead = crlf(src, '\n' + ind + '\\item ' + guard), t = lead + rest + src.slice(last.e, L.e);
          this.commit([{ f, s: last.e, e, t }], { f, p: last.e + lead.length, bias: -1 }, 'autoformat');
          this.closeGroup();
          this.autoToast();
          return true;
        }
      }
    }
    const h = M.name === 'enumerate' ? this.openFor('enumerate', M.star, M.start) : { open: '', pkgs: [] };
    if (!h) return true;
    const { open, pkgs } = h;
    // (a label written in the list's set up starts on a line of its own: the edit gave its line break)
    const head = crlf(src, '\\begin{' + M.name + '}' + open + '\n  \\item ' + guard);
    const t = head + rest + crlf(src, '\n\\end{' + M.name + '}');
    this.listCommit(f, [{ s, e, t }], pkgs, { f, p: s + head.length, bias: -1 });
    this.autoToast();
    return true;
  },
  autoToast() {
    this.toast('Automatic list. Undo gives back what you typed.', 4500, { label: 'Stop automatic lists', fn: () => { this.prefs.autoLists = false; this.savePrefs(); this.toast('Automatic lists are off; Options can turn them on again.'); } });
  },

  // ---- sorting -------------------------------------------------------------------------------------------
  // What Sort acts on: the selected items of a list (all of them with only a caret in it), or the
  // selected paragraphs: { kind: 'items' | 'paragraphs', f, B, pieces: [{ s, e }] } or null. (Their
  // words, the keys, are read only when Sort runs: this is asked at every move of the caret.)
  sortTarget(at) {
    if (!at) return null;
    const m = at.memo || (at.memo = {});
    if ('sort' in m) return m.sort;
    m.sort = null;
    const I = listOf(this, at);
    if (I && I.L && I.L.editable) {
      const L = I.L, all = at.c.collapsed || I.k === I.m;
      const k = all ? 0 : I.k, n = all ? L.items.length - 1 : I.m;
      if (n - k < 1) return null;
      m.sort = { kind: 'items', f: I.f, B: I.B, src: I.src, items: L.items.slice(k, n + 1), pieces: L.items.slice(k, n + 1).map((it) => ({ s: it.s, e: it.e })) };
    } else if (!I || !I.L) {
      const P = I && I.paras && I.paras.length > 1 ? I.paras : this.sortParas(at);
      if (P && P.length > 1) m.sort = { kind: 'paragraphs', f: P.f || I.f, pieces: P.map((p) => ({ s: p.s, e: p.e })) };
    }
    return m.sort;
  },
  // The selected paragraphs, each with the comment lines just above it (a coauthor's comment, a
  // note), which go where it goes; a LaTeX paragraph's mark does not count as a comment: such a
  // paragraph is not sorted. null where the selection covers anything but paragraphs.
  sortParas(at) {
    if (!at || !at.c || at.c.ghost || at.c.collapsed || at.cell) return null;
    const r = getSelection().rangeCount ? getSelection().getRangeAt(0) : null;
    if (!r) return null;
    const of = (n) => { const el = n.nodeType === 1 ? n : n.parentElement, i = el && el.closest('.it'); return i ? BLOCKS.get(+i.dataset.b) : null; };
    const A = of(r.startContainer), Z = of(r.endContainer);
    if (!A || !Z || A.f !== Z.f) return null;
    const src = this.src(A.f), out = [];
    for (const X of this.renderer.blocks) {
      if (X.f !== A.f || X.s < A.s || X.e > Z.e) continue;
      const el = X.items.length === 1 && X.items[0].el;
      if (!el || el.dataset.ctx !== 'p' || /\bthm\b/.test(el.className)) return null;
      let s = X.s, e = X.e;
      while (s < e && /\s/.test(src[s])) s++;
      while (e > s && /\s/.test(src[e - 1])) e--;
      // the comment lines it starts with, then its words
      let w = s;
      for (let g = 0; g < 50 && src[w] === '%'; g++) {
        if (/^%[ \t]*rikuy:/i.test(src.slice(w, w + 20))) return null;
        const n = src.indexOf('\n', w);
        if (n < 0 || n >= e) return null;
        w = n + 1;
        while (w < e && /[ \t\r]/.test(src[w])) w++;
      }
      if (w >= e || src[w] === '%' || NOT_PLAIN.test(src.slice(s, e))) return null;
      out.push({ s, e });
    }
    if (out.length < 2) return null;
    out.sort((x, y) => x.s - y.s);
    out.f = A.f;
    return out;
  },
  // the words of what Sort sorts, as the page shows them: an item's first paragraph without its
  // label, a paragraph's text (one walk over the page's items, not one per piece)
  sortKeys(T) {
    const src = this.src(T.f);
    if (T.kind === 'items') {
      const byStart = new Map();
      for (const x of T.B.items) {
        const el = x.el;
        if (!el || !el.dataset.li) continue;
        const v = el.dataset.li.split(',');
        if (v[6] === '1') continue;
        let t = '';
        for (const n of el.childNodes) if (!(n.classList && (n.classList.contains('lbl') || n.classList.contains('dlbl')))) t += n.textContent;
        byStart.set(+v[0] + T.B.base, t.replace(/\u200B/g, '').trim());
      }
      return T.items.map((it) => byStart.get(it.s) ?? src.slice(it.cmdE, it.e).replace(/\\[A-Za-z]+\*?|[{}$]/g, '').trim());
    }
    const blocks = this.renderer.blocks.filter((x) => x.f === T.f);
    let j = 0;
    return T.pieces.map((p) => {
      while (j < blocks.length && blocks[j].e < p.e) j++;
      const B = blocks[j];
      return B && B.s <= p.s && B.items[0] ? B.items[0].el.textContent : src.slice(p.s, p.e);
    });
  },
  // Sort: o { type 'text' | 'number' | 'date', order 'ascending' | 'descending', caseSensitive }
  listSort(o) {
    const at = this.ribbonAt(), T = at && this.sortTarget(at);
    if (!T) return false;
    const src = this.src(T.f);
    const r = sortEdit(src, T.pieces, this.sortKeys(T), { type: o.type || 'text', descending: o.order === 'descending', caseSensitive: !!o.caseSensitive, lang: this.model && this.model.opts.lang });
    if (!r) { this.toast('Already in that order.'); return true; }
    const d = diffEdit(src.slice(r.s, r.e), r.t);
    const e = d ? { s: r.s + d.s, e: r.s + d.e, t: d.t } : null;
    if (!e) return true;
    return this.listCommit(T.f, [e], [], { f: T.f, p: T.pieces[0].s, bias: 1 });
  },

  // ---- the menus ----------------------------------------------------------------------------------------
  // Bulleted list's arrow: the bullet library (the list's own bullet checked), then the commands
  bulletItems(at) {
    const I = listOf(this, at), cur = I && I.L && I.L.kind === 'item' ? I.fmt.label : null, beamer = this.listMech() === 'beamer';
    const items = [{ ...tile('None', '<span class="li-g li-none">None</span>', false, () => this.listNone('itemize'), 5, 'No bullet: the items become paragraphs'), disabled: !(I && I.L) }];
    for (const b of BULLETS) items.push({ ...tile(b.name, '<span class="li-g">' + esc(b.glyph) + '</span>', cur != null && sameBullet(cur, b.code), () => this.listLabel('itemize', b.code), 5, b.name + ': ' + b.code), disabled: beamer });
    return [...items, null, ...this.cmdItems(['list-level', 'bullet-define', 'bullet-picture', 'list-indents', 'list-spacing'])];
  },
  numberItems(at) {
    const I = listOf(this, at), cur = I && I.L && I.L.kind === 'enum' ? I.fmt.label : null;
    const items = [{ ...tile('None', '<span class="li-g li-none">None</span>', false, () => this.listNone('enumerate'), 3, 'No numbering: the items become paragraphs'), disabled: !(I && I.L) }];
    for (const n of NUMBERS) items.push(tile(n.name, '<span class="li-n">' + n.show.map((x) => '<span>' + esc(x) + '<i></i></span>').join('') + '</span>', cur != null && sameNumber(cur, n.star), () => this.listLabel('enumerate', n.star), 3, n.name + ': label=' + n.star));
    return [...items, null, ...this.cmdItems(['list-level', 'number-define', 'list-value', 'list-restart', 'list-continue', 'list-indents', 'list-spacing'])];
  },
  multiItems(at) {
    const cfg = this.listCfg(), have = { enum: multilevelOf(cfg, 'enum'), item: multilevelOf(cfg, 'item') };
    const items = MULTI.map((p) => {
      const now = have[p.kind], on = p.labels ? p.labels.every((x, i) => now[i] != null && (p.kind === 'enum' ? sameNumber(now[i], x) : sameBullet(now[i], x))) : now.every((x) => x == null);
      const lines = [0, 1, 2].map((i) => {
        const code = p.labels ? p.labels[i] : DEFAULT[p.kind][i];
        const t = p.kind === 'enum' ? numText(code, 1, [1, 1, 1]) : (bulletGlyph(code) || '•');
        return '<span style="--l:' + i + '">' + esc(t) + '<i></i></span>';
      }).join('');
      return tile(p.name, '<span class="li-m">' + lines + '</span>', on, () => this.listMultilevel(p.kind, p.labels), 4, p.name + (p.labels ? ': \\setlist for each level' : ': no \\setlist of Rikuy\'s'));
    });
    return [...items, null, ...this.cmdItems(['list-level', 'multilevel-define', 'description-list'])];
  },
  // None in a library: the list's items made paragraphs, as the button does on its own kind
  listNone(env) {
    const at = this.ribbonAt(), I = at && inList(this, at);
    if (!I) return false;
    return this.toggleList(I.L.name === env ? env : I.L.name);
  },
  // commands of the registry as menu items (disabled where they cannot run)
  cmdItems(ids) {
    const at = this.ribbonAt();
    if (at) at.memo = {};
    return ids.map((id) => {
      const c = command(id);
      if (!c) return null;
      const on = c.on ? c.on(this, at) : null;
      return { name: c.name + (/define|value/.test(id) ? '…' : ''), title: c.title, checked: id === 'description-list' && on != null ? on : undefined, disabled: !enabled(this, c, at), run: () => { this.ribbonBack(); this.runCommand(id); } };
    });
  },
  // the menu of Multilevel list, Change List Level or List spacing, at its button (or the group's,
  // folded, or the caret)
  openListMenu(which) {
    const at = this.ribbonAt();
    if (at) at.memo = {};
    const anchor = ['#rb-ml', '#rb-ul-x', '#rb-ol-x', '#rg-home-paragraph'].map((s) => $(s)).find((x) => x && x.offsetParent) || null;
    const s = getSelection();
    const rect = s.rangeCount && this.root.contains(s.anchorNode) ? s.getRangeAt(0).getBoundingClientRect() : this.root.getBoundingClientRect();
    const where = which === 'multilevel' ? ($('#rb-ml') && $('#rb-ml').offsetParent ? $('#rb-ml') : anchor) : new DOMRect(rect.left, rect.bottom, 0, 0);
    if (which === 'multilevel') return openMenu(this, where || rect, this.multiItems(at), { label: 'Multilevel list' });
    if (which === 'level') {
      const I = inList(this, at);
      if (!I) return null;
      const lv = levelOf(I.L), kind = I.L.kind, cfg = this.listCfg();
      const items = [];
      for (let n = 1; n <= MAX_LEVEL; n++) {
        const reach = n === lv.level || (n < lv.level ? I.chain.length - (lv.level - n) >= 1 && !!this.levelCan(at, -1) : !!this.levelCan(at, 1));
        const code = multilevelOf(cfg, kind)[n - 1] || (DEFAULT[kind] || [])[n - 1] || '';
        const show = kind === 'enum' ? numText(code, 1, [1, 1, 1]) : kind === 'item' ? (bulletGlyph(code) || '•') : '';
        items.push({ name: 'Level ' + n, label: 'Level ' + n + (show ? '   ' + show : ''), checked: n === lv.level, radio: true, disabled: !reach, run: () => { this.ribbonBack(); this.listLevelTo(n); } });
      }
      return openMenu(this, where, items, { label: 'Change List Level' });
    }
    if (which === 'spacing') {
      const I = inList(this, at);
      if (!I) return null;
      const sep = I.fmt.sepFrom === 'opt' ? I.fmt.sep : I.fmt.sep && I.fmt.sepFrom === 'def' ? 'def' : null;
      const items = [
        { name: 'LaTeX\'s spacing', title: 'The space LaTeX puts between items', checked: !sep, radio: true, run: () => { this.ribbonBack(); this.listSpacing(null); } },
        { name: 'No space between items', title: 'enumitem\'s noitemsep', checked: sep === 'noitemsep', radio: true, run: () => { this.ribbonBack(); this.listSpacing('noitemsep'); } },
        { name: 'Compact', title: this.listMech() === 'enumitem' || I.fmt.sepFrom === 'opt' ? 'No space between items, nor around the list: enumitem\'s nosep' : 'Needs enumitem, which the enumerate package or paralist here would not take', checked: sep === 'nosep', radio: true, disabled: this.listMech() !== 'enumitem' && I.fmt.sepFrom !== 'opt', run: () => { this.ribbonBack(); this.listSpacing('nosep'); } },
        null,
        { name: 'Custom spacing…', title: 'A space of your own between items: enumitem\'s itemsep', checked: !!sep && !['nosep', 'noitemsep'].includes(sep), radio: true, run: () => openSpacingDialog(this) }
      ];
      return openMenu(this, where, items, { label: 'List spacing' });
    }
    return null;
  }
};

const applyAll = (t, edits) => { for (const x of [...edits].sort((a, b) => b.s - a.s)) t = t.slice(0, x.s) + x.t + t.slice(x.e); return t; };
