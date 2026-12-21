// Batch B4, styles: the style of the paragraph the caret is in, or of every paragraph a selection
// runs over (Normal, Title, Part, Heading 1 to 6, LaTeX, Quote, Quotation, Verse, Abstract, the
// theorem like environments and the document's own) by the Styles gallery (src/ui/gallery.js), the
// style list of a narrow window, the Styles pane (src/ui/stylespane.js), Apply Styles and the keys
// Ctrl+Alt+0 to 4; numbered and unnumbered headings; "# " typed at a paragraph's start. Modify
// Style, Create a Style, Update to Match and the Design tab's looks are src/ui/stylespane.js's and
// src/ui/looks.js's, on the pure edits of src/styles.js and src/looks.js.

import { register, command, onInsertText, onInstall } from '../commands.js';
import { $ } from '../ui/dom.js';
import { BLOCKS } from '../render.js';
import { NOT_PLAIN, latexSpot, restyle, splitEnvEdits, startsLine, headLevels, isHeading, ENV_STYLES, THM_STYLES, isEnvStyle, envOf, quoteWords, thmLine, starEdits, applyEdits, numberingEdits, charStyleBody, formatOnlyBegin, thmDefsIn, eolAt, codeSafe, codeBlock, codeText, titleInfo, titlePartAt, titlePartEdits, titleNormalEdits, autoDateEdit, renameEdits, createsOwn, verbatimRuns, makesCounter } from '../styles.js';
import { escapeTeX } from '../editor.js';
import { defines, packageLine, packageOptions, preambleEnd, stripComments } from '../preamble.js';
import { wrapBlockEdits } from '../blockenv.js';
import { diffEdit } from '../wrap.js';
import { readLists, chainAt, unlist, formatOf } from '../lists.js';
import { methods as pane } from '../ui/stylespane.js';
import { methods as design } from '../ui/design.js';
import { THEMES } from '../looks.js';

const HEAD = /^\\(part|chapter|section|subsection|subsubsection|paragraph|subparagraph)(\*?)\s*(\[[^\]]*\])?\s*\{/;
// Heading 1 to 3 of an article, as the gallery's first tiles have them (src/ui/gallery.js)
export const HEADS = ['section', 'subsection', 'subsubsection'];
// why a tile cannot apply where the caret is (its tooltip says so)
export const WHY = {
  none: 'Click in the text of the page first.',
  multi: 'Not for this selection: its paragraphs cannot all take it (a list, a table, a theorem, or one in another file).',
  title: 'The title is the one \\title sets: edit its words where they stand.',
  part: 'Not for one part of a list, a table or a theorem: LaTeX takes it as a whole.',
  latex: 'Not here: a LaTeX paragraph stands on lines of its own and ends at a blank line, and this one has text right before or after it.',
  head: 'Not here: a heading holds one paragraph of plain text, with no footnote, display, list or environment.',
  quote: 'Not here: an environment around a paragraph needs it on lines of its own.',
  line: 'Not on a line to come in a LaTeX paragraph: type it first.',
  opt: 'Not for a theorem with a title of its own ([…]): only another theorem like environment keeps it.',
  cls: 'This document\'s class has no such level.'
};
// the gallery's tiles: which slot shows which style in this document (Heading 1 is \chapter in a
// report), and the element each is (Heading 1 to 3 keep the ids they had when they were sections)
export const SLOT_EL = { p: 'rb-st-p', title: 'rb-st-title', h1: 'rb-st-section', h2: 'rb-st-subsection', h3: 'rb-st-subsubsection', h4: 'rb-st-h4', h5: 'rb-st-h5', h6: 'rb-st-h6', latex: 'rb-st-latex', quote: 'rb-st-quote' };
// the environments of several paragraphs a heading on one of them splits (splitEnvEdits): no title
// or counter of their own to print again, and the abstract, which ends before the heading
const SPLITS = /^(?:quote|quotation|verse|abstract)$/;
// words a heading's argument cannot hold however plain they look (TeX stops on \verb there), and a
// comment in a text (an unescaped %)
const VERBISH = /\\(?:verb|Verb|lstinline|mintinline)(?![A-Za-z])/;
// the commands a heading's argument may hold as they are, being robust (LaTeX's formats, references
// and citations, logos and text symbols); any other gets \protect there (blockJoin)
const ROBUST = new Set(('textbf textit emph texttt textsc textsf textrm textup textsl textmd textnormal underline ref eqref pageref autoref cref Cref nameref cite citep citet citealt citeauthor citeyear parencite textcite autocite footcite '
  + 'LaTeX TeX LaTeXe XeLaTeX LuaLaTeX BibTeX today ldots dots textbackslash textendash textemdash textquoteleft textquoteright textasciitilde textasciicircum textbar ss ae AE oe OE aa AA o O l L i j S P protect relax').split(' '));
// \protect before every command of t outside a formula that is not known to be robust; with
// hyperref (hyper), one that takes arguments goes in \texorpdfstring with its words for the
// bookmark: hyperref reads a protected \fbox command into the bookmark all the same, and with
// xcolor TeX stopped, "Argument of \boxframe has an extra }" (verification of the round 5 branch)
function protectFragile(t, hyper) {
  let out = '', math = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (c === '%') { const z = t.indexOf('\n', i); const e = z < 0 ? t.length : z; out += t.slice(i, e); i = e - 1; continue; }
    if (c === '$') { math = !math; out += c; continue; }
    if (c !== '\\') { out += c; continue; }
    const m = /^\\([A-Za-z@]+)/.exec(t.slice(i, i + 60));
    if (!m) { out += t.slice(i, i + 2); i++; continue; }
    if (math || ROBUST.has(m[1]) || /\\protect\s*$/.test(out) || /\\texorpdfstring\{$/.test(out)) { out += m[0]; i += m[0].length - 1; continue; }
    // (its arguments right after it: [..] and {..})
    let z = i + m[0].length, last = null;
    for (let n = 0; n < 9 && (t[z] === '{' || t[z] === '['); n++) {
      const close = t[z] === '{' ? '}' : ']';
      let d = 0, k = z;
      for (; k < t.length; k++) { if (t[k] === '\\') { k++; continue; } if (t[k] === t[z]) d++; else if (t[k] === close && --d === 0) break; }
      if (k >= t.length) break;
      if (close === '}') last = t.slice(z + 1, k);
      z = k + 1;
    }
    if (hyper && last != null) {
      const words = last.replace(/\\[A-Za-z@]+\*?|[{}$\\]/g, ' ').replace(/\s+/g, ' ').trim();
      out += '\\texorpdfstring{' + t.slice(i, z) + '}{' + words + '}';
      i = z - 1;
      continue;
    }
    out += '\\protect' + m[0]; i += m[0].length - 1;
  }
  return out;
}
const COMMENT = /(^|[^\\])(\\\\)*%/;
// a name for an environment of the document's own that Rikuy writes in a regular expression
const SAFE_NAME = /^[A-Za-z]{1,40}$/;
// classes that have no abstract environment
const NO_ABSTRACT = /^(book|scrbook|beamer|letter|scrlttr2|moderncv|exam)$/;
// classes that come with theorem, lemma, definition and the like
const OWN_THMS = /^(llncs|svjour\d*|svmult|svmono)$/;

// the caret's block's style, once for each look at the ribbon
const styleOf = (app, at) => { if (app.codeArmed && app.codeArmed()) return app.blockStyle(at); if (!at) return null; const m = at.memo || (at.memo = {}); if (!('style' in m)) m.style = app.blockStyle(at); return m.style; };
// (R2) TeX's and LaTeX's kernel commands an \end form could take with it
const END_KERNEL = new Set(['endinput', 'endgroup', 'endcsname', 'endlinechar', 'endgraf', 'endtrivlist', 'endlist', 'endtabular', 'endarray', 'enddocument']);
// (R2) the parts of the title block as styles, and their names
const TITLE_PARTS = { subtitle: 'Subtitle', author: 'Author', date: 'Date' };
// the style a command stands for in this document: Heading 2 is \subsection in an article and \section in a report
const target = (app, v) => (typeof v === 'function' ? v(app) : v);
const level = (k) => (app) => app.styleCatalog().levels[k - 1] || null;
const style = (id, v, name, el, more = {}) => ({
  id, name, ...(el ? { el, static: true, fit: true, only: 'wide', tab: 'home', group: 'styles' } : {}), title: more.title || name,
  when: (app, at) => { const st = styleOf(app, at), t = target(app, v); return !!st && !!t && st.to.has(t); },
  on: (app, at) => { const st = styleOf(app, at), t = target(app, v); return !!st && !!t && st.v === t; },
  run: (app) => { app.setBlockStyle(target(app, v)); app.ribbonSync(); },
  // (with the caret's place, as the gallery gives it: without it every reason the search box and an
  // agent were given was "Click in the text of the page first", the caret in the text or not)
  whyNot: (app, at) => { const t = target(app, v); return t === 'proof' && app.noProof() ? app.noProof() : t ? app.whyNot({ ...(styleOf(app, at) || {}), on: !!at }, t) : WHY.cls; },
  ...more
});
const heading = (k, keys) => style('style-heading' + k, level(k), 'Heading ' + k, SLOT_EL['h' + k], {
  ...(keys ? { keys: [keys] } : {}),
  title: 'Heading ' + k + ': ' + ['a section, or a chapter in a report or a book', 'a subsection, or a section in a report or a book', 'a subsubsection, or a subsection in a report or a book',
    '\\paragraph, a heading that runs into its paragraph (\\subsubsection in a report or a book)', '\\subparagraph (\\paragraph in a report or a book)', '\\subparagraph, in a report or a book'][k - 1] + (keys ? ' (' + keys + ')' : ''),
  synonyms: [['Section', 'Chapter'], ['Subsection'], ['Subsubsection'], ['paragraph heading'], ['subparagraph heading'], []][k - 1],
  ...(k === 1 ? { palette: { k: 'section', d: 'Section heading', order: 100, t: { open: '\n\n\\section{', close: '}\n\n' }, block: true } } : {}),
  ...(k === 2 ? { palette: { k: 'subsection', d: 'Subsection heading', order: 110, t: { open: '\n\n\\subsection{', close: '}\n\n' }, block: true } } : {})
});
const envStyle = (v, name, more = {}) => style('style-' + v, v, name, v === 'quote' ? SLOT_EL.quote : null, { title: name + ': \\begin{' + v + '} around the paragraph' + (THM_STYLES[v] && v !== 'proof' ? ', with its \\newtheorem written once where the preamble has none' : v === 'proof' ? ', with amsthm loaded once' : ''), ...more });

register(
  // the gallery: one control of tiles, and the list in its place on a narrow window (both drawn
  // in src/template.html; src/ui/gallery.js paints them)
  { id: 'styles-gallery', name: 'Styles', el: 'rb-gallery', role: 'group', kind: 'custom', tab: 'home', group: 'styles', only: 'wide', searchable: false, title: 'Styles',
    render: () => $('#rb-gw'), sync: (app, at) => app.styleSync(at) },
  { id: 'style-list', name: 'Style of this paragraph', el: 'rb-style', role: 'combobox', kind: 'custom', tab: 'home', group: 'styles', only: 'narrow', searchable: false, title: 'Style of the paragraph the caret is in',
    render: () => $('#rb-style') },
  style('style-normal', 'p', 'Normal', SLOT_EL.p, { keys: ['Ctrl+Alt+0', 'Ctrl+Shift+N'], title: 'Normal: a paragraph of text (Ctrl+Shift+N, or Ctrl+Alt+0)', synonyms: ['Normal text', 'Paragraph', 'Body text'] }),
  style('style-title', 'title', 'Title', SLOT_EL.title, { title: 'Title: the document\'s title, from \\title' }),
  heading(1, 'Ctrl+Alt+1'), heading(2, 'Ctrl+Alt+2'), heading(3, 'Ctrl+Alt+3'), heading(4, 'Ctrl+Alt+4'), heading(5), heading(6),
  style('style-latex', 'latex', 'LaTeX source', SLOT_EL.latex, { title: 'LaTeX source: shows the paragraph as LaTeX that you type directly', synonyms: ['LaTeX paragraph', 'Raw LaTeX', 'Source'] }),
  envStyle('quote', 'Quote', { synonyms: ['Block quote'] }),
  style('style-part', 'part', 'Part', null, { title: 'Part: \\part, a heading above the chapters or sections, numbered I, II, III', synonyms: ['part'] }),
  envStyle('quotation', 'Quotation', { synonyms: ['Intense Quote', 'quotation'] }),
  envStyle('verse', 'Verse', { synonyms: ['Poem', 'verse'] }),
  envStyle('abstract', 'Abstract', { synonyms: ['Summary', 'abstract'] }),
  // (R2) Code: the paragraph in verbatim, printed exactly as typed; a Code block is selected by a
  // press (src/app.js openAtom) and Normal takes it off again
  envStyle('verbatim', 'Code', { title: 'Code: the paragraph in \\begin{verbatim}, printed exactly as typed, in a typewriter font; a press on a Code block selects it, and Normal makes it text again', synonyms: ['verbatim', 'Code block', 'Source code', 'Monospace paragraph', 'HTML Code'] }),
  // (R2) the title block as styles: a paragraph of the body made the title's Subtitle, Author or
  // Date (\subtitle or \title{..\\[0.5ex]\large ..}, \author, \date); Normal on one makes it a paragraph again
  style('style-subtitle', 'subtitle', 'Subtitle', null, { title: 'Subtitle: the paragraph under the title (KOMA-Script\'s \\subtitle, or \\title{Main\\\\[0.5ex]\\large Sub})', synonyms: ['subtitle', 'Sub title'] }),
  style('style-author', 'author', 'Author', null, { title: 'Author: the paragraph one of the title\'s authors (\\author, joined by \\and)', synonyms: ['author', 'Byline', 'Authors'] }),
  style('style-date', 'date', 'Date', null, { title: 'Date: the paragraph the title\'s date (\\date)', synonyms: ['date', 'Title date'] }),
  // (named apart from the insert list's Theorem, which inserts an empty one)
  ...Object.entries(THM_STYLES).map(([v, t]) => envStyle(v, t.name + ' style', { id: 'style-thm-' + v, title: t.name + ' style: the paragraph in \\begin{' + v + '}' + (v === 'proof' ? ' (amsthm loaded once)' : ', with its \\newtheorem written once where the preamble has none'), synonyms: [v, 'LaTeX environment'] })),
  { id: 'cycle-theorem', name: 'Cycle Theorem Environment', keys: ['Alt+Shift+B'], mac: { 'Alt+Shift+B': 'Control+Shift+B' },
    title: 'Cycle Theorem Environment (Alt+Shift+B): wrap a paragraph as a Theorem, or cycle theorem, lemma, proposition, corollary, definition, example, remark, proof',
    synonyms: ['Cycle theorem', 'Next theorem environment', 'Switch theorem', 'Wrap theorem', 'Theorem', 'Lemma', 'Proposition', 'Proof'],
    when: (app, at) => { const st = styleOf(app, at); return !!st && Object.keys(THM_STYLES).some((v) => v !== st.v && (v !== 'proof' || !app.noProof()) && st.to.has(v)); },
    whyNot: () => 'Put the caret in a paragraph or theorem-like environment first.',
    run: (app, args, at) => app.cycleTheorem(1, at) },
  { id: 'cycle-theorem-prev', name: 'Previous Theorem Environment', keys: ['Ctrl+Alt+Shift+B'],
    title: 'Previous Theorem Environment (Ctrl+Alt+Shift+B): cycle backwards through theorem, lemma, proposition, corollary, definition, example, remark, proof',
    synonyms: ['Previous theorem', 'Cycle theorem backwards'],
    when: (app, at) => { const st = styleOf(app, at); return !!st && Object.keys(THM_STYLES).some((v) => v !== st.v && (v !== 'proof' || !app.noProof()) && st.to.has(v)); },
    whyNot: () => 'Put the caret in a paragraph or theorem-like environment first.',
    run: (app, args, at) => app.cycleTheorem(-1, at) },
  { id: 'styles-prev', name: 'Previous styles', resync: false, el: 'rb-st-up', static: true, fit: true, only: 'wide', tab: 'home', group: 'styles', searchable: false, when: () => true, run: (app) => app.pageGallery(-1) },
  { id: 'styles-next', name: 'Next styles', resync: false, el: 'rb-st-down', static: true, fit: true, only: 'wide', tab: 'home', group: 'styles', searchable: false, when: () => true, run: (app) => app.pageGallery(1) },
  { id: 'styles-more', name: 'More styles', resync: false, el: 'rb-st-more', static: true, only: 'wide', tab: 'home', group: 'styles', title: 'All the styles', synonyms: ['Styles', 'Style'], when: () => true, run: (app) => app.openStyles() },
  // headings: numbered or not, one at a time or the whole document
  { id: 'heading-unnumbered', name: 'Unnumbered heading', kind: 'toggle', menu: { heading: 70 }, title: 'Unnumbered heading: \\section*{…}, with no number (and left out of the contents); off, \\section{…} again',
    synonyms: ['Numbered heading', 'Heading number', 'section*', 'No number'],
    // (a heading with a short title for the contents: \section*[…]{…} is no form TeX takes)
    when: (app, at) => { const h = app.headingAt(at); return !!h && (h.star || !h.short); }, on: (app, at) => { const h = app.headingAt(at); return h ? h.star : null; },
    whyNot: (app, at) => (app.headingAt(at) ? 'This heading has a short title for the contents ([…]): an unnumbered heading takes none. Take the short title off first.' : 'Put the caret in a heading first.'), run: (app, args, at) => app.toggleHeadingStar(at) },
  { id: 'heading-numbers-off', name: 'Heading numbers off', kind: 'toggle', menu: { heading: 71 }, title: 'Heading numbers off: no heading of the document numbered (\\setcounter{secnumdepth}{0} in the preamble); off, numbered again',
    synonyms: ['Heading numbering', 'secnumdepth', 'Number headings', 'Numbering off'], when: (app) => app.stylePreEnd() >= 0, on: (app) => app.numbersOff(),
    whyNot: () => 'The main file has no preamble to set it in.', run: (app) => app.toggleNumbering() },
  // Word's keys and panes for styles
  { id: 'apply-styles', name: 'Apply Styles', keys: ['Ctrl+Shift+S'], title: 'Apply Styles (Ctrl+Shift+S): type a style\'s name and press Enter', synonyms: ['Style box', 'Apply a style'], when: (app, at) => !!at,
    run: (app) => app.openApplyStyles() },
  // (on a narrow window and a phone the style list's last choices open it and Create a Style: the
  // pane is where Modify and Update to Match are there, with no More menu and no right click)
  { id: 'styles-pane', name: 'Styles pane', keys: ['Ctrl+Alt+Shift+S'], keyScope: 'app', title: 'Styles pane (Ctrl+Alt+Shift+S): every style of this document, the one at the caret marked; Modify, New Style, Update to Match',
    synonyms: ['Styles window', 'Style list', 'Manage styles', 'Style Inspector'], when: () => true, run: (app) => app.toggleStylesPane() },
  { id: 'modify-style', name: 'Modify Style', dialog: true, title: 'Modify Style: a heading level\'s font, size, colour, alignment, rule, spacing and numbering (titlesec\'s \\titleformat and \\titlespacing, once in the preamble), or a style of this document\'s own',
    synonyms: ['Modify', 'Change style', 'titleformat', 'Heading format'], menu: { heading: 72 }, when: (app, at) => { const st = styleOf(app, at); return !!st && app.canModifyStyle(st.v); },
    whyNot: (app, at) => { const st = styleOf(app, at); return st ? app.modifyWhy(st.v) : WHY.none; }, run: (app, args, at) => app.openModifyStyle(args && args.v ? args.v : (styleOf(app, at) || {}).v) },
  { id: 'create-style', name: 'Create a Style', title: 'Create a Style: a character style (\\newcommand{\\name}[1]{…}) or a paragraph style (\\newenvironment), from the formatting at the caret, written once in the preamble',
    synonyms: ['New Style', 'New style', 'newcommand', 'newenvironment'], when: (app) => app.stylePreEnd() >= 0, whyNot: () => 'The main file has no preamble to define it in.', run: (app) => app.openCreateStyle() },
  // (R2) Rename: a style of the document's own, its definition and every use renamed (H74)
  { id: 'rename-style', name: 'Rename Style', title: 'Rename Style: a style of this document\'s own (its \\newcommand or \\newenvironment), its definition and every use of it in the project renamed', synonyms: ['Rename', 'Rename a style', 'Rename environment', 'Rename command'],
    // (with { v } it names the style itself, wherever the caret is: the pane's menu and agents)
    when: (app) => !!app.model, whyNot: () => 'Put the caret in a style of this document\'s own (one it defines), or use Rename… in the Styles pane.',
    run: (app, args, at) => { const v = args && args.v ? args.v : (styleOf(app, at) || {}).v; return args && args.name ? app.renameStyle(v, args.name) : app.openRenameStyle(v); } },
  { id: 'update-style', name: 'Update Style to Match Selection', title: 'Update to Match Selection: the formatting on the caret\'s heading (\\textsf{…}, \\textcolor{…}{…}) becomes its level\'s look, and comes off the heading',
    synonyms: ['Update to Match', 'Match Selection'], menu: { heading: 73 }, when: (app, at) => { const st = styleOf(app, at); return !!st && app.canUpdateStyle(st.v); },
    whyNot: () => 'Put the caret in a heading whose words all have the formatting to take (\\textsf{…}, \\textcolor{…}{…}).', run: (app, args, at) => app.updateStyle(args && args.v ? args.v : (styleOf(app, at) || {}).v) },
  // the Design tab: the document's formatting as a whole
  { id: 'design-themes', name: 'Themes', tab: 'design', group: 'formatting', order: 10, kind: 'menu', label: 'Themes', title: 'Themes: a style set, a colour and a heading font as one',
    icon: '<path d="M4 4.5h12v11H4z"/><path d="M4 8h12M8 8v7.5"/>', synonyms: ['Theme', 'Look', 'Document theme'], when: (app) => !app.designWhy(''), whyNot: (app) => app.designWhy(''),
    run: (app, args) => (args && args.id ? applyTheme(app, args.id) : app.designMenu('themes', $('#rc-design-themes'))) },
  { id: 'design-style-set', name: 'Style Set', tab: 'design', group: 'formatting', order: 20, kind: 'menu', label: 'Style Set', title: 'Style Set: how the headings look (titlesec\'s \\titleformat lines; LaTeX for none)',
    icon: '<path d="M4 5h9M4 8.5h6M4 13h12M4 16h9"/>', synonyms: ['Document Formatting', 'Look gallery', 'Heading look', 'titlesec'], when: (app) => !app.designWhy(''), whyNot: (app) => app.designWhy(''),
    run: (app, args) => (args && args.id ? app.applyDesign({ set: args.id }) : app.designMenu('sets', $('#rc-design-style-set'))) },
  { id: 'design-colors', name: 'Colors', tab: 'design', group: 'formatting', order: 30, kind: 'menu', label: 'Colors', title: 'Colors: the accent the headings take (\\definecolor{accent}, first in every colour picker)',
    icon: '<circle cx="7" cy="8" r="3"/><circle cx="13" cy="8" r="3"/><circle cx="10" cy="13" r="3"/>', synonyms: ['Theme colours', 'Theme colors', 'Accent colour', 'Colours'], when: (app) => !app.designWhy(''), whyNot: (app) => app.designWhy(''),
    run: (app, args) => (args && args.id ? app.applyDesign({ color: args.id }) : app.designMenu('colors', $('#rc-design-colors'))) },
  { id: 'design-fonts', name: 'Fonts', tab: 'design', group: 'formatting', order: 40, kind: 'menu', label: 'Fonts', title: 'Fonts: the headings\' font (the text\'s is the Font box\'s, Home)',
    icon: '<path d="M4 15.5 7.5 5h1l3.5 10.5M5.2 12h5.6"/><path d="M13 9.5h3.5M14.7 7v8.5"/>', synonyms: ['Theme fonts', 'Heading font', 'Font pair'], when: (app) => !app.designWhy('fonts'), whyNot: (app) => app.designWhy('fonts'),
    run: (app, args) => (args && args.id ? app.applyDesign({ font: args.id }) : app.designMenu('fonts', $('#rc-design-fonts'))) },
  { id: 'autoformat-headings', name: 'AutoFormat headings', kind: 'toggle', title: 'AutoFormat headings: "# " typed at a paragraph\'s start makes it Heading 1, "## " Heading 2, up to "#### "',
    synonyms: ['Headings while typing', 'Markdown headings', 'AutoFormat As You Type'], when: () => true, on: () => autoHeads(), run: () => autoHeads(!autoHeads()) }
);

// The dialogs follow the window: a phone's keyboard or a turn that shrinks it moved none of them,
// and Create a Style's Name field was out of reach above the screen (review L5). And a run in
// heading's line is one line for Home and the up arrow: the caret goes to the heading's start, not
// to the end of its words over the paragraph's room (review L6).
onInstall((app) => {
  const fit = () => { if (app.pop && app.pop.el && app.pop.el.matches('.pop-modstyle, .pop-apply')) app.positionPop(); };
  window.addEventListener('resize', fit);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', fit);
  app.root.addEventListener('keydown', (e) => {
    if ((e.key !== 'Home' && e.key !== 'ArrowUp' && e.key !== 'Backspace') || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
    const sel = getSelection();
    if (!sel.rangeCount || !sel.isCollapsed) return;
    const n = sel.anchorNode, el = n && (n.nodeType === 1 ? n : n.parentElement), it = el && el.closest('.it.p');
    const gap = it && it.querySelector(':scope > .runin-gap'), head = it && it.previousElementSibling;
    if (!gap || !head || !head.classList.contains('runin')) return;
    const r = sel.getRangeAt(0).getBoundingClientRect(), g = gap.getBoundingClientRect();
    // (only on the line the heading stands on)
    if (!(r.height || r.width) || Math.abs(r.top - g.top) > g.height / 2) return;
    const words = [...head.querySelectorAll('span.t')].filter((x) => x.firstChild);
    if (!words.length) return;
    if (e.key === 'Backspace') {
      // at the paragraph's start: as after a heading on its own line (the gap is no text to delete)
      const first = [...it.querySelectorAll('span.t')].find((x) => x.firstChild && !x.closest('.runin-gap'));
      if (!first || n !== first.firstChild || sel.anchorOffset !== 0) return;
      e.preventDefault();
      const last = words[words.length - 1];
      sel.collapse(last.firstChild, last.firstChild.length);
      app.deleteInput('deleteContentForward', null);
      return;
    }
    sel.collapse(words[0].firstChild, 0);
    // (Home stops there; the up arrow goes on from there to the line above)
    if (e.key === 'Home') e.preventDefault();
  }, true);
});

// a theme by its id: its set, colour and heading font in one commit
function applyTheme(app, id) {
  const T = THEMES.find((x) => x.id === id);
  return T ? app.applyDesign({ set: T.set, color: T.color, font: T.font || null }) : false;
}

// AutoFormat's headings, on unless turned off (kept in this browser)
function autoHeads(set) {
  try {
    if (set !== undefined) localStorage.setItem('rikuy.autoformat.headings', set ? '1' : '0');
    return localStorage.getItem('rikuy.autoformat.headings') !== '0';
  } catch (e) { return set !== undefined ? set : true; }
}

// "# " at a paragraph's start: once the space is in, the paragraph becomes the heading of that
// level, as a step of its own (one undo gives back "# " as typed, as Word's AutoFormat does)
onInsertText((app, text, range) => {
  if (text !== ' ' || range || !autoHeads()) return;
  const c = app.caretNow();
  if (!c || c.ghost || !c.collapsed) return;
  // (a look at the characters before the caret first: a space typed in a long paragraph reads no more)
  if (!/(?:^|[^\\])(?:\\#){1,4}$/.test(app.src(c.f).slice(Math.max(0, c.a - 9), c.a))) return;
  const at = app.ribbonAt();
  const r = at && at.B && at.it ? app.plainPara(at.B, at.it) : null;
  if (!r || c.a <= r.s || c.a - r.s > 8) return;
  const hashes = app.src(c.f).slice(r.s, c.a);
  if (!/^(?:\\#){1,4}$/.test(hashes)) return;
  const cmd = app.styleCatalog().levels[hashes.length / 2 - 1], f = c.f, s = r.s;
  if (!cmd) return;
  queueMicrotask(() => {
    const src = app.src(f);
    if (src.slice(s, s + hashes.length + 1) !== hashes + ' ') return;
    const at2 = app.ribbonAt(), r2 = at2 && at2.B && at2.it ? app.plainPara(at2.B, at2.it) : null;
    if (!r2 || r2.s !== s) return;
    const e = Math.max(r2.e, s + hashes.length + 1), rest = src.slice(s + hashes.length + 1, e);
    if (NOT_PLAIN.test(rest) || /%/.test(rest.replace(/\\%/g, ''))) return;
    const c2 = app.caretNow(), open = '\\' + cmd + '{';
    const p = c2 && !c2.ghost && c2.f === f ? Math.max(s, c2.a - hashes.length - 1) + open.length : s + open.length;
    app.closeGroup();
    app.commit([{ f, s: e, e, t: '}' }, { f, s, e: s + hashes.length + 1, t: open }], { f, p, bias: -1 }, 'autoformat');
    app.closeGroup();
    app.ribbonSync();
  });
});

export const methods = {
  ...pane,
  ...design,
  // where the main file's preamble ends (-1: none), read once for each model: the ribbon asks at
  // every move of the caret, and a stranger's preamble may be 200 000 characters
  stylePreEnd() {
    if (!this.model) return -1;
    const src = this.src(this.main);
    if (!this.stPre || this.stPre.M !== this.model || this.stPre.src !== src) this.stPre = { M: this.model, src, end: preambleEnd(src) };
    return this.stPre.end;
  },
  // Every style this document has, in the gallery's and the pane's order: { v, name, group
  // ('para', 'env', 'own'), slot (its tile, if it has one) }; levels: Heading 1, 2, ... as
  // commands; chars: the document's own character styles. Worked out once for each model.
  styleCatalog() {
    const M = this.model;
    if (this.stCat && this.stCat.M === M) return this.stCat;
    const ch = !!(M && M.opts.chapters), cls = M ? M.opts.cls || 'article' : 'article';
    const levels = headLevels(ch), all = [];
    all.push({ v: 'p', name: 'Normal', group: 'para', slot: 'p' }, { v: 'title', name: 'Title', group: 'para', slot: 'title' });
    levels.forEach((c, k) => all.push({ v: c, name: 'Heading ' + (k + 1), group: 'para', slot: 'h' + (k + 1) }));
    all.push({ v: 'part', name: 'Part', group: 'para', slot: null }, { v: 'latex', name: 'LaTeX source', group: 'para', slot: 'latex' });
    for (const [v, name] of Object.entries(TITLE_PARTS)) all.push({ v, name, group: 'para', slot: null });
    for (const [v, name] of Object.entries(ENV_STYLES)) if (v !== 'abstract' || !NO_ABSTRACT.test(cls)) all.push({ v, name, group: 'para', slot: v === 'quote' ? 'quote' : null });
    for (const [v, t] of Object.entries(THM_STYLES)) if (v !== 'proof' || !this.noProof()) all.push({ v, name: t.name, group: 'env', slot: null });
    const chars = [];
    if (M) {
      // the document's own: its theorem like environments and its environments of formatting alone
      for (const [name, t] of M.thms) if (all.length < 300 && SAFE_NAME.test(name) && !THM_STYLES[name] && !ENV_STYLES[name]) all.push({ v: 'env:' + name, name: (t.title || name) + ' (' + name + ')', group: 'own', slot: null, env: name });
      for (const [name, d] of M.envDefs) if (all.length < 300 && SAFE_NAME.test(name) && !THM_STYLES[name] && !ENV_STYLES[name] && !M.thms.has(name) && formatOnlyBegin(d.begin) && d.nargs === 0) all.push({ v: 'env:' + name, name, group: 'own', slot: null, env: name });
      // its character styles: \newcommand{\name}[1]{…#1…} of formatting alone
      for (const [name, d] of M.textMacros) if (chars.length < 100 && SAFE_NAME.test(name) && d.nargs === 1 && d.dflt == null && charStyleBody(d.body)) chars.push({ name, body: d.body });
    }
    return (this.stCat = { M, all, byV: new Map(all.map((x) => [x.v, x])), levels, chars, ch, cls });
  },
  // the name of a style value here ("Heading 2" for \section in a report)
  styleName(v) {
    const x = this.styleCatalog().byV.get(v);
    return x ? x.name : v === '' ? '' : isHeading(v) ? '\\' + v : v;
  },
  // the environments the paragraph styles stand for, as a set for quoteWords
  styleEnvNames() {
    const K = this.styleCatalog();
    if (!K.envNames) K.envNames = new Set(K.all.filter((x) => isEnvStyle(x.v)).map((x) => envOf(x.v)));
    return K.envNames;
  },
  envStyleOf(name) {
    const K = this.styleCatalog();
    return K.byV.has(name) ? name : K.byV.has('env:' + name) ? 'env:' + name : null;
  },
  cycleTheorem(dir = 1, at) {
    const st = styleOf(this, at || this.ribbonAt());
    if (!st) return false;
    const ring = Object.keys(THM_STYLES).filter((v) => v !== 'proof' || !this.noProof());
    if (!ring.length) return false;
    const cur = ring.indexOf(st.v);
    let pick = null;
    if (cur < 0) {
      const order = dir >= 0 ? ring : [...ring].reverse();
      pick = order.find((v) => st.to.has(v)) || null;
    } else {
      for (let step = 1; step < ring.length; step++) {
        const v = ring[(cur + dir * step + ring.length) % ring.length];
        if (st.to.has(v)) { pick = v; break; }
      }
    }
    if (!pick) return false;
    this.setBlockStyle(pick);
    this.ribbonSync();
    return true;
  },

  // The style of the caret's block: v is 'p', 'title', a heading's command, 'latex', an
  // environment's style ('quote', 'theorem', 'env:claim') or '' (something else: a list, a table,
  // a figure); to, the styles the ribbon may change it to; b, where its words are for restyle
  // (src/styles.js). A selection over several paragraphs: many, each block's own.
  blockStyle(at) {
    // (R2) a Code block selected by a press: Code, and Normal to take it off
    if (this.codeArmed()) return this.codeStyle();
    if (!at) return { v: '', to: new Set() };
    const st = this.blockStyleOf(at);
    return this.styleR2(at, st);
  },
  // the styles R2 adds where they can go: Code on words verbatim prints as they are, Title,
  // Subtitle, Author and Date on a paragraph of plain words of the main file's body; the title
  // block's parts as their styles
  styleR2(at, st) {
    if (at.ctx === 'ttl' || (at.it && at.it.dataset.ctx === 'ttl')) return this.titlePartStyle(at) || st;
    if (!st || !st.to) return st;
    const why = {};
    if (st.to.has('verbatim')) {
      // (one line of words verbatim prints as the paragraph does, no longer than a line of the
      // text in the typewriter font: TeX never breaks a verbatim line, review H2)
      const cols = this.codeCols(), words = !st.many && st.b ? this.src(at.B ? at.B.f : this.main).slice(st.b.ws, st.b.we) : '';
      const ok = !st.many && !!st.b && codeSafe(words, cols);
      if (!ok) {
        st = { ...st, to: new Set([...st.to].filter((x) => x !== 'verbatim')) };
        why.verbatim = !st.many && codeSafe(words) ? 'Not here: this paragraph is longer than one line of code (' + cols + ' characters), and TeX never breaks a verbatim line: it would run off the page.'
          : 'Not here: Code prints one line of words exactly as typed, and this paragraph has more lines or LaTeX in it (a command, braces, $, %, < > |, a dash or quotes) that it would print otherwise.';
      }
    }
    if (st.v === 'p' && st.b && !st.many && at.B && at.B.f === this.main && !at.c.ghost && [...st.to].some(isHeading)) {
      const T = this.titleNow(), away = this.titleAway();
      if (away) for (const k of ['title', ...Object.keys(TITLE_PARTS)]) why[k] = 'The title is set in ' + away + ': its parts are edited there.';
      else if (T) {
        const add = [];
        if (!T.title) add.push('title'); else if (T.make) { if (!T.subtitle) add.push('subtitle'); add.push('author'); if (!T.date || !this.src(this.main).slice(T.date.is, T.date.ie).trim()) add.push('date'); }
        if (add.length) st = { ...st, to: new Set([...st.to, ...add]) };
        if (T.title) why.title = 'This document has a title: its words are edited where it shows, above the text.';
        else for (const k of Object.keys(TITLE_PARTS)) why[k] = 'Give the document a title first (Title on its first paragraph).';
      }
    }
    return Object.keys(why).length ? { ...st, whyTo: { ...(st.whyTo || {}), ...why } } : st;
  },
  // how many typewriter characters a line of the text holds (cmtt's are .525em wide)
  codeCols() {
    const g = this.layout && this.layout.g, pt = (g && g.pt) || (this.model && this.model.opts.pt) || 10, tw = (g && g.tw) || 345, cols = (g && g.cols) || 1;
    const w = cols > 1 ? (tw - (g.colsep || 10) * (cols - 1)) / cols : tw;
    return Math.max(10, Math.floor(w / (0.525 * pt)));
  },
  // the title block's set up in the main file, once for each text
  titleNow() {
    const src = this.src(this.main);
    if (!this.stTitle || this.stTitle.src !== src) this.stTitle = { src, T: titleInfo(src) };
    return this.stTitle.T;
  },
  // a file of the preamble that sets a part of the title (\input{preamble}, a .sty): its name, or
  // null (review M4), once for each set of texts
  titleAway() {
    if (this.stAway && this.stAway.M === this.model) return this.stAway.v;
    const others = this.preambleOthers();
    let v = null;
    for (const t of others) { const k = this.files ? [...this.files].find(([, x]) => x === t) : null; if (/\\(?:title|subtitle|author|date)\s*[[{]/.test(stripComments(t.slice(0, 200000)))) { v = k ? k[0] : 'a file the preamble reads'; break; } }
    this.stAway = { M: this.model, v };
    return v;
  },
  // the caret in the title block: the part it is in as its style; Normal makes it a paragraph
  titlePartStyle(at) {
    const T = this.titleNow(), c = at.c, away = this.titleAway();
    if (away) return { v: 'title', to: new Set(), why: 'The title is set in ' + away + ': its parts are edited there.' };
    if (!T || c.ghost || c.f !== this.main) return { v: 'title', to: new Set(), why: WHY.title };
    const P = titlePartAt(T, c.a);
    if (!P) return { v: 'title', to: new Set(), why: WHY.title };
    const r = titleNormalEdits(this.src(this.main), c.a);
    return { v: P.part, to: new Set(r.why ? [] : ['p']), why: r.why || null, titlePart: P, whyTo: r.why ? { p: r.why } : null };
  },
  // a Code block a press selected (src/app.js openAtom), still on the page
  codeArmed() { return !!(this.armed && this.armed.kind === 'code' && this.armed.el && this.armed.el.isConnected); },
  codeStyle() {
    const A = this.armed, b = codeBlock(this.src(A.f), A.s, A.e);
    return b ? { v: 'verbatim', to: new Set(['p']), b, code: true } : { v: 'verbatim', to: new Set() };
  },
  // Backspace at the start of a heading's, a quote's or a theorem's words, or of the paragraph after
  // one, and Delete at the end of the block before (deleteInput asks here): the second block's
  // words join the first's end and take its style, as Word keeps the first paragraph's formatting
  // when two are joined. A heading takes words only (its argument is no place for a display or a
  // list); a block of several paragraphs is joined at its last one, never taken apart; a theorem
  // with a title stays. Between two such blocks the source holds \section{ or \begin{quote}, no
  // visible text: Backspace only moved the caret to the end of the block above, and a second one
  // took its last letter. True where it joined them.
  blockJoin(back) {
    const at = this.ribbonAt();
    if (!at || !at.c || !at.c.collapsed || at.c.ghost || at.cell || !at.it || !at.B || at.c.f !== at.B.f || at.multi) return false;
    const f = at.B.f, src = this.src(f), p = at.c.a;
    const near = (d) => {
      let X = null;
      for (const B of this.renderer.blocks) if (B.f === f && B !== at.B && (d < 0 ? B.e <= at.B.s && (!X || B.e > X.e) : B.s >= at.B.e && (!X || B.s < X.s))) X = B;
      const it = X && this.root.querySelector('.it[data-b="' + X.id + '"]');
      return it ? { B: X, it } : null;
    };
    const here = { B: at.B, it: at.it }, other = near(back ? -1 : 1);
    if (!other) return false;
    const [W, X] = back ? [other, here] : [here, other];
    const sw = this.styleOfBlock(W.B, W.it), sx = this.styleOfBlock(X.B, X.it);
    const kind = (st) => (!st || !st.b || st.b.ws == null || st.opt || st.code ? null : st.v === 'p' ? 'p' : isHeading(st.v) || st.v === 'part' ? 'h' : isEnvStyle(st.v) && st.v !== 'verbatim' && st.v !== 'abstract' ? 'env' : null);
    const kw = kind(sw), kx = kind(sx);
    if (!kw || !kx || (kw === 'p' && kx === 'p')) return false;
    const w = sw.b, x = { ...sx.b }, wEnd = w.after ?? w.e, xEnd = x.after ?? x.e;
    // (a \label right after a heading starts the paragraph under it on the page's side: it stays
    // with the heading, after it, and the words after it join)
    const lead = kw === 'h' ? /^\\label\s*\{[^{}]*\}\s*/.exec(src.slice(x.ws, x.we)) : null;
    if (lead) x.ws += lead[0].length;
    // (one on the heading's own line is the heading's already: written once)
    const leadLab = lead && !(w.after != null && x.s < wEnd) ? lead[0].trim() : '';
    // (a heading's short title, \section[S]{...}, would be lost)
    if (kx === 'h' && src.slice(x.s, x.ws).includes('[')) return false;
    // (the caret at the second block's words' start, or the first's words' end. Past what opens
    // its words and shows nothing, \textbf{ or \noindent, the caret is at their start all the
    // same: no visible text before it in its paragraph; before what only closes the first's, }
    // of an \emph at a heading's end, at their end. Backspace there did nothing.)
    const bare = () => { const sel = getSelection(); if (!sel.rangeCount || !X.it.contains(sel.anchorNode)) return false; const r = document.createRange(); r.setStart(X.it, 0); r.setEnd(sel.anchorNode, sel.anchorOffset); return !/\S/.test(r.toString()); };
    // (Delete at a paragraph's end before a comment that ends it, "here. % c": the comment shows
    // nothing, and Delete only moved the caret into the heading or the quote below, where the
    // next letters went)
    const uncommented = (t) => t.replace(/(^|[^\\])((?:\\\\)*)%[^\n]*/g, '$1$2');
    if (back ? p < x.s || p > x.we || (p > x.ws ? !bare() : /\S/.test(src.slice(p, x.ws))) : p < w.we ? !/^[\s}]*$/.test(uncommented(src.slice(p, w.we))) : /\S/.test(src.slice(w.we, p)) || p > wEnd) return false;
    // (a \label on the line after a heading, a blank line before the paragraph under it, is the
    // heading's: it stays after it; the paragraph's \noindent goes with the paragraph; anything
    // else between the two blocks keeps them apart)
    // (comment lines there, before a \noindent, are the paragraph's: they go with its words, on
    // lines of their own; they kept the two apart, and Backspace only moved the caret)
    const gapM = kw === 'h' ? /^\s*(\\label\s*\{[^{}]*\})?\s*((?:[ \t]*%[^\n]*\n)*)\s*(?:\\(?:no)?indent(?![A-Za-z])\s*)*$/.exec(src.slice(wEnd, x.s)) : null;
    if (gapM ? gapM[1] && w.after != null : /\S/.test(src.slice(wEnd, x.s))) return false;
    const gapLab = gapM && gapM[1] ? gapM : null;
    let words = src.slice(x.ws, x.we).trim(), label = x.after != null ? src.slice(x.e, x.after).trim() : '', E = xEnd, reopen = '';
    if (gapM && gapM[2]) words = gapM[2].replace(/^\s+/, '').replace(/[ \t]*\r?\n[ \t]*/g, '\n') + words;
    // (\noindent and \indent are the joined paragraph's own, gone with it: never in a heading)
    if (kw === 'h') words = words.replace(/^(?:\\(?:no)?indent(?![A-Za-z])\s*)+/, '');
    // (a quote of several paragraphs: its first leaves it, the quote begins again before the rest)
    const gap = kx === 'env' ? /[ \t]*\r?\n[ \t]*(?:\r?\n[ \t]*)+/.exec(words) : null;
    if (gap) {
      if (!SPLITS.test(envOf(sx.v))) return false;
      const at0 = src.indexOf(words, x.ws);
      E = at0 + gap.index + gap[0].length;
      reopen = gap[0].replace(/[ \t]/g, '') + src.slice(x.s, x.ws).trim() + eolAt(src, x.s);
      words = words.slice(0, gap.index);
    }
    if (!words) return false;
    // What a heading's argument cannot hold (a display, a list, a footnote, \verb, a % in an
    // address) stays out of it, and Backspace says why: it did nothing at all. A comment can stay
    // in it, the closing brace on a line after it (below).
    // (read without their comments: a \begin in a comment is no environment)
    // (a comment's line keeps a % of its own here: emptied, two comment lines in a row read as a
    // blank line, a paragraph break, and the join was refused; TeX reads no break there)
    const plain = words.replace(/(^|[^\\])((?:\\\\)*)%[^\n]*/g, '$1$2%'), addr = /\\(?:url|href|path)\s*\{[^{}]*%/.test(words);
    if (kw === 'h' && (NOT_PLAIN.test(plain) || VERBISH.test(words) || addr)) {
      this.toast('A heading cannot hold ' + (/\\footnote\b/.test(plain) ? 'a footnote' : /\\item\b/.test(plain) ? 'a list' : VERBISH.test(words) || addr ? 'verbatim text or an address with %' : 'a display or an environment') + ': the paragraph stays under it.', 2600);
      return true;
    }
    if (label && COMMENT.test(words)) return false;
    // (round 5) A heading's words are read again for the contents, the running heads and the PDF's
    // bookmarks, where TeX expands them: a layout command of the paragraph (\goodbreak, which is
    // \par, \vspace, \bigskip) stays out of it, after the heading; a command not known to be
    // robust (a package's \keys or \menu, the document's own) gets \protect. Joined as they were,
    // "Paragraph ended before \HyPsd@@ProtectSpacesFi", "Undefined control sequence" at
    // \end{document} (the corpus's Proseminar paper and manual)
    let moved = '';
    const NL0 = /\r\n/.test(src) ? '\r\n' : '\n';
    if (kw === 'h') {
      const LAYOUT = /\\(?:goodbreak|filbreak|smallbreak|medbreak|bigbreak|par|newpage|clearpage|cleardoublepage|smallskip|medskip|bigskip|vfill|(?:no)?pagebreak(?:\s*\[[0-4]\])?|vspace\*?\s*\{[^{}]*\}|penalty\s*-?\d+)(?![A-Za-z])[ \t]*/g;
      const keep = [];
      words = words.replace(LAYOUT, (m, i, all) => (COMMENT.test(all.slice(all.lastIndexOf('\n', i) + 1, i)) ? m : (keep.push(m.trim()), ''))).replace(/[ \t]{2,}/g, ' ').replace(/[ \t]*\r?\n(?:[ \t]*\r?\n)+[ \t]*/g, NL0).trim();
      moved = keep.join(NL0);
      if (!words) return false;
      words = protectFragile(words, /\\usepackage\s*(?:\[[^\]]*\])?\s*\{[^}]*\bhyperref\b/.test(stripComments(this.src(this.main)).split(/\\begin\s*\{document\}/)[0]));
    }
    // (after a comment that ends the first block's words: on a line of their own, or the comment
    // would take them off the page)
    const NL = /\r\n/.test(src) ? '\r\n' : '\n', close = src.slice(w.we, wEnd);
    // (words that begin with a comment's line, a review comment: it keeps its own line, the words
    // after it on theirs, or it was joined onto the line above, "Head % comment (Ana)", where the
    // review pane no longer reads it; the caret after it)
    const leadCm = /^(?:[ \t]*%[^\n]*\n[ \t]*)+/.exec(words), skip = leadCm ? leadCm[0].length : 0;
    const sp = COMMENT.test(src.slice(src.lastIndexOf('\n', w.we - 1) + 1, w.we)) || leadCm ? NL : src.slice(w.ws, w.we).trim() ? ' ' : '';
    // (joined into a paragraph, which ends nowhere of its own: what came after the second block
    // keeps a blank line from it, or it would run on in the same paragraph)
    let tail = reopen;
    if (!close && !reopen) {
      const m = /^[ \t]*(\r?\n)?[ \t]*(?=[^\s%])(?!\\(?:end|begin|part|chapter|(?:sub)*section|(?:sub)?paragraph|item|par|label)\b)/.exec(src.slice(E, E + 200));
      if (m) tail = m[1] ? NL : NL + NL;
    }
    // (words ending in a comment: what closes the heading on the next line, or the comment takes it)
    const cut = kw === 'h' && close && COMMENT.test(words.slice(words.lastIndexOf('\n') + 1)) ? NL : '';
    const t = sp + words + label + cut + close + (gapLab ? NL + gapLab[1] : '') + leadLab + (moved ? NL + moved : '') + tail;
    this.closeGroup();
    // (Delete before a comment that ends the words: the caret stays where it was, before the
    // comment, or what is typed next went into it)
    const fore = p < w.we && COMMENT.test(src.slice(p, w.we)) ? p : w.we;
    this.commit([{ f, s: w.we, e: E, t }], back ? { f, p: w.we + sp.length + skip, bias: 1 } : { f, p: fore, bias: -1 }, 'del');
    return true;
  },
  blockStyleOf(at) {
    const { c, it, B } = at, none = new Set();
    if (c.ghost) {
      // (a place the search box kept, in a blank paragraph gone since it took the focus: none;
      // it threw on every letter typed in the box)
      if (!this.ghost) return { v: '', to: none };
      // a line to come in a LaTeX paragraph keeps its paragraph's style
      if (this.ghost.tex) return { v: 'latex', to: none, why: WHY.line };
      const K = this.styleCatalog();
      return { v: this.ghost.style || 'p', to: new Set(['p', ...K.levels, 'part', 'latex', ...K.all.filter((x) => isEnvStyle(x.v) && x.v !== 'verbatim').map((x) => x.v)]) };
    }
    if (!it || !B) return { v: '', to: none };
    if (at.multi) return this.manyStyle(at);
    return this.styleOfBlock(B, it);
  },
  styleOfBlock(B, it) {
    const none = new Set(), ctx = it.dataset.ctx, K = this.styleCatalog();
    if (ctx === 'ttl') return { v: 'title', to: none, why: WHY.title };
    const src = this.src(B.f), envs = K.all.filter((x) => isEnvStyle(x.v)).map((x) => x.v);
    const heads = [...K.levels, 'part'];
    if (ctx === 'tex') {
      // back to what its source makes; a heading or an environment only of what is one paragraph of text
      const T = this.texBox(it);
      if (!T) return { v: 'latex', to: none };
      // (shown as LaTeX for now, Show LaTeX: its style is changed typeset, after Esc)
      if (T.view) return { v: '', to: none, why: 'Shown as LaTeX for now: Esc shows it typeset, then pick a style.' };
      const words = src.slice(T.is, T.ie), to = new Set(['p']);
      if (T.para) { envs.forEach((v) => to.add(v)); if (!NOT_PLAIN.test(words) && words[0] !== '%') heads.forEach((h) => to.add(h)); }
      return { v: 'latex', to, b: { v: 'latex', s: T.ms, ws: T.is, we: T.ie, e: T.ie } };
    }
    const spot = latexSpot(src, B.s, B.e);
    const latex = (to) => { if (spot >= 0) to.add('latex'); return to; };
    if (ctx === 'h') {
      const m = HEAD.exec(src.slice(B.s, B.e));
      const v = m && isHeading(m[1]) ? m[1] : '';
      if (!v || src[B.e - 1] !== '}') return { v, to: latex(new Set()), b: { spot } };
      // the \label on the heading's next line stays with it: a paragraph made of it ends after the label
      const lab = /^[ \t]*\\label\s*\{[^}]*\}/.exec(src.slice(B.e, B.e + 400));
      const ws = B.s + m[0].length, we = B.e - 1;
      // (a heading with a short title for the contents keeps it only as a heading)
      const to = new Set(m[3] ? heads.filter((h) => h !== v) : ['p', ...envs, ...heads.filter((h) => h !== v)]);
      return { v, star: !!m[2], to: latex(to), b: { v, s: B.s, ws, we, e: B.e, after: lab ? B.e + lab[0].length : null, spot } };
    }
    const q = this.quoteOf(B);
    if (q) {
      const v = this.envStyleOf(q.name);
      if (v) {
        const to = new Set();
        if (q.opt) envs.filter((x) => x !== v && (THM_STYLES[x] && x !== 'proof' || (/^env:/.test(x) && this.model.thms.has(envOf(x))))).forEach((x) => to.add(x));
        else {
          // its paragraphs out of it, or in another environment; one paragraph of plain text may be a heading
          to.add('p'); envs.filter((x) => x !== v).forEach((x) => to.add(x));
          // (of several paragraphs: the one with the caret, split out of it, splitEnvEdits; only
          // out of an environment with no title or number of its own, or an abstract, whose
          // paragraphs after the heading leave it. A theorem or a proof begun again after the
          // heading printed "Theorem 2." and renumbered every later one, or a second "Proof."
          // and its square.)
          if ((q.one && q.plain) || (!q.one && SPLITS.test(q.name))) heads.forEach((h) => to.add(h));
        }
        const whyTo = !q.one && !SPLITS.test(q.name) ? Object.fromEntries(heads.map((h) => [h, 'A heading cannot stand inside ' + (q.name === 'proof' ? 'a proof' : 'a theorem or the like') + ': TeX would begin it again after the heading, with its title' + (q.name === 'proof' ? '' : ' and a new number') + '. Make the paragraph Normal first, or put the heading before or after it.'])) : null;
        return { v, opt: q.opt, split: !q.opt && !q.one && SPLITS.test(q.name), to: latex(to), b: { v, s: B.s, ws: q.ws, we: q.we, e: B.e, spot }, ...(whyTo ? { whyTo } : {}) };
      }
    }
    const r = this.plainPara(B, it);
    // (an environment only for a paragraph that starts its line: after \noindent or the like on the
    // same line, the environment would go in after it, and the way back would not be byte for byte)
    if (r) return { v: 'p', to: latex(new Set([...heads, ...(startsLine(src, r.s) ? envs : [])])), b: { v: 'p', s: r.s, ws: r.s, we: r.e, e: r.e, spot } };
    // A list item's words (its first paragraph, of plain words, in a list of the text's own level):
    // a heading takes it out of the list, as Word gives a bullet the heading's style (the list
    // goes on around it). It was refused, the key and the gallery doing nothing.
    if (it.dataset.li && /,0$/.test(it.dataset.li)) {
      const lists = readLists(src, B.s, B.e, this.model && this.model.userSigs), ch = chainAt(lists, +it.dataset.li.split(',')[0] + B.base);
      const I = ch.length === 1 ? ch[0] : null, item = I && I.L.items[I.k];
      if (item && I.L.editable && I.L.closed && I.L.kind !== 'desc' && !item.lab && !item.lists.length) {
        let ws = item.cmdE;
        while (ws < item.e && /\s/.test(src[ws])) ws++;
        const words = src.slice(ws, item.e);
        if (words && !NOT_PLAIN.test(words) && !VERBISH.test(words) && !/\n[ \t]*\n/.test(words) && !/(^|[^\\])%/.test(words)) return { v: '', to: latex(new Set(heads)), item: { B, ws, we: item.e, L: I.L, k: I.k }, b: { spot } };
      }
    }
    if (ctx === 'p' && B.items.length === 1 && !/\bthm\b/.test(it.className)) {
      // a paragraph with a footnote or a display in it: no heading can hold it, an environment can
      let s = B.s, e = B.e;
      while (s < e && /\s/.test(src[s])) s++;
      while (e > s && /\s/.test(src[e - 1])) e--;
      const words = src.slice(s, e), wrap = e > s && startsLine(src, s) && !/^\\begin\s*\{/.test(words) && !/\n[ \t]*\n/.test(words);
      return { v: 'p', to: latex(new Set(wrap ? envs : [])), b: { v: 'p', s, ws: s, we: e, e, spot } };
    }
    return { v: '', to: latex(new Set()), b: { spot } };
  },

  // A selection over several paragraphs: each block's style. Normal, a heading or LaTeX goes on
  // each of them (one undo for all); an environment goes once around all of them, where they are
  // paragraphs of one file standing one after the other.
  selBlocks() {
    const s = getSelection();
    if (!s.rangeCount) return [];
    const r = s.getRangeAt(0), el = (n) => (n.nodeType === 1 ? n : n.parentElement);
    const a = el(r.startContainer) && el(r.startContainer).closest('.it'), z = el(r.endContainer) && el(r.endContainer).closest('.it');
    if (!a || !z || !this.root.contains(a) || !this.root.contains(z)) return [];
    const out = [], seen = new Set();
    let on = false;
    for (const it of this.root.querySelectorAll('.it')) {
      if (it === a) on = true;
      if (on && !it.classList.contains('ghostp')) {
        const B = BLOCKS.get(+it.dataset.b);
        if (B && !seen.has(B)) { seen.add(B); out.push({ B, it }); }
        if (out.length > 400) return [];
      }
      if (it === z) break;
    }
    return out;
  },
  manyStyle(at) {
    const none = new Set(), list = this.selBlocks();
    if (!list.length) return { v: '', to: none, why: WHY.multi };
    const sts = list.map((x) => ({ ...x, st: this.styleOfBlock(x.B, x.it) }));
    const vs = new Set(sts.map((x) => x.st.v)), v = vs.size === 1 ? [...vs][0] : '';
    // (a list item's heading is for the item alone: in a selection over several items or blocks
    // the list is one of them, which no heading holds)
    const sel = getSelection(), one = (n) => (n.nodeType === 1 ? n : n.parentElement).closest('.it');
    const items = sel.rangeCount && one(sel.getRangeAt(0).startContainer) === one(sel.getRangeAt(0).endContainer) ? 1 : 2;
    for (const x of sts) if (x.st.item && (list.length > 1 || items > 1)) x.st = { v: '', to: new Set(), b: x.st.b };
    if (list.length === 1) return sts[0].st;
    // each may take it, or has it already
    const to = new Set();
    const K = this.styleCatalog(), f = list[0].B.f;
    const each = ['p', 'latex', ...K.levels, 'part'];
    for (const t of each) if (sts.every((x) => x.st.v === t || x.st.to.has(t)) && !sts.every((x) => x.st.v === t)) to.add(t);
    // one environment around paragraphs of text that follow one another in one file
    const paras = sts.every((x) => x.st.v === 'p' && x.st.b && x.B.f === f && x.st.to.size);
    const src = this.src(f);
    const joined = paras && sts.every((x, k) => k === 0 || !/\S/.test(stripComments(src.slice(sts[k - 1].st.b.e, x.st.b.s)).replace(/\\label\s*\{[^{}]*\}/g, ''))) && startsLine(src, sts[0].st.b.s);
    if (joined) for (const x of K.all) if (isEnvStyle(x.v) && sts.every((y) => y.st.to.has(x.v))) to.add(x.v);
    return { v, to, many: sts, why: to.size ? null : WHY.multi };
  },

  // Normal, a heading, LaTeX or an environment: the caret's block takes the style by the smallest
  // edit (restyle in src/styles.js): the words are not touched, the command, the environment or
  // the mark's line goes around them or away, with the \newtheorem an environment needs. One
  // commit, so one undo restores the source byte for byte. A blank paragraph (after Enter, a new
  // document) set to LaTeX or an environment shows so, and the mark or the environment goes in
  // with its first character.
  setBlockStyle(to) {
    if (this.codeArmed()) return this.codeOff(to);
    const at = this.ribbonAt();
    if (!at) return;
    const { c } = at, cur = this.blockStyle(at);
    if (cur.v === to || !cur.to.has(to)) return;
    // (R2) a part of the title block made a paragraph again; a paragraph made a part of it
    if (cur.titlePart) return this.titleStyleSet(titleNormalEdits(this.src(this.main), c.a));
    if (to === 'title' || TITLE_PARTS[to]) return this.titleStyleSet(titlePartEdits(this.src(this.main), cur.b, to, { koma: !!(this.model && this.model.opts.koma), at: c.collapsed && c.f === this.main ? c.a : null }));
    this.closeGroup();
    if (c.ghost) {
      const g = this.ghost, needs = this.styleNeeds(to);
      this.ghostOutOfEnv(g, to);
      if (to === 'p' || to === 'latex' || (isEnvStyle(to) && !needs.length)) {
        g.style = to === 'p' ? null : to;
        g.pend = '';
        g.el.classList.toggle('tex', to === 'latex');
        g.el.classList.toggle('quote', isEnvStyle(to));
        this.paintGhost();
        return;
      }
      g.style = null;
      if (isEnvStyle(to)) this.ghostEnv(g, envOf(to), needs);
      else this.insertPiece(null, g, '\\' + to + '{', '}');
      this.closeGroup();
      return;
    }
    if (cur.many) { this.setManyStyle(cur, to, c); this.closeGroup(); return; }
    if (cur.item && (isHeading(to) || to === 'part')) return this.itemToHeading(cur.item, to);
    // a heading or Normal on one paragraph of an abstract or a quote of several: that paragraph
    // alone, the environment split around it (Word styles the paragraph, not its neighbours).
    // Normal took the quote off every paragraph of it.
    // (a selection over several of its paragraphs: Normal takes the environment off them all)
    const several = to === 'p' && !c.collapsed && c.f === at.B.f && /\n[ \t]*\r?\n/.test(this.src(c.f).slice(c.a, c.b));
    if (cur.split && (isHeading(to) || to === 'part' || (to === 'p' && !several))) {
      const f = at.B.f, r = splitEnvEdits(this.src(f), cur.b, to, c.a);
      // (Normal in an abstract's middle, or in a list inside the quote: it goes whole, as before)
      if (r.why === 'whole') return this.setBlockStyleWhole(at, cur, to);
      if (r.why) { this.toast(r.why); return; }
      this.commit(r.edits.map((x) => ({ f, ...x })), { f, p: r.p, bias: -1 }, 'block');
      this.closeGroup();
      return;
    }
    return this.setBlockStyleWhole(at, cur, to);
  },
  // the block's style by restyle (src/styles.js): an environment of several paragraphs whole
  setBlockStyleWhole(at, cur, to) {
    const c = at.c, f = at.B.f, r = restyle(this.src(f), cur.b, to, c.a);
    if (!r) return;
    const needs = this.styleNeeds(to), grow = needs.filter((x) => x.f === f && x.s <= cur.b.s).reduce((n, x) => n + x.t.length - (x.e - x.s), 0);
    this.commit([...needs, ...r.edits.map((x) => ({ f, ...x }))], { f, p: r.p + grow, bias: -1 }, 'block');
    this.closeGroup();
  },
  // a list item made a heading: the list split round it (src/lists.js unlist), its words wrapped
  itemToHeading(I, to) {
    const f = I.B.f, src = this.src(f), r = unlist(src, I.B.s, I.B.e, I.ws, I.ws, this.model && this.model.userSigs);
    if (!r || r.a == null) return;
    const after = src.slice(0, r.s) + r.t + src.slice(r.e), words = src.slice(I.ws, I.we);
    if (after.slice(r.a, r.a + words.length) !== words) return;
    // (a \label in the item's words goes after the heading: in its argument it would be printed
    // in the contents)
    const labs = words.match(/\\label\s*\{[^{}]*\}/g) || [], body = labs.length ? words.replace(/[ \t]*\\label\s*\{[^{}]*\}[ \t]*/g, ' ').trim() : words;
    const open = '\\' + to + '{', head = open + body + '}' + labs.join('');
    let t = after.slice(0, r.a) + head + after.slice(r.a + words.length), pkgs = [];
    // A numbered list goes on numbering after the heading, as Word's list keeps its numbers round a
    // heading: where its start is not written, enumitem's resume (it began again at 1)
    const L = I.L, name = L && L.name;
    // (only where the list was split: on its first item nothing stands before the heading to go on from)
    if (L && L.kind === 'enum' && I.k > 0 && I.k + 1 < L.items.length && !formatOf(src, L, this.listCfg()).startFrom && this.listMech() === 'enumitem') {
      const z = r.a + head.length, m = new RegExp('^\\s*\\\\begin\\{' + name.replace('*', '\\*') + '\\}(\\[)?').exec(t.slice(z, z + 200));
      if (m) { const q = z + m[0].length; t = t.slice(0, q) + (m[1] ? 'resume, ' : '[resume]') + t.slice(q); pkgs = ['enumitem']; }
    }
    const d = diffEdit(src, t);
    if (!d) return;
    const c = this.caretNow(), k = c && c.f === f && c.a != null ? Math.min(Math.max(c.a - I.ws, 0), body.length) : 0;
    this.listCommit(f, [{ s: d.s, e: d.e, t: d.t }], pkgs, { f, p: r.a + open.length + k, bias: -1 });
  },
  // (R2) a Code block to Normal: its lines out of verbatim, LaTeX's specials in them escaped as
  // typing escapes them (Rikuy's own Code has none: the bytes of before)
  codeOff(to) {
    const st = this.codeStyle();
    if (!st.to.has(to) || !st.b) return;
    const A = this.armed, f = A.f, src = this.src(f), b = st.b;
    const r = restyle(src, b, to, b.ws);
    if (!r) return;
    const words = src.slice(b.ws, b.we), t = codeText(words, (x) => escapeTeX(x, ' ', { code: true })), edits = [...r.edits];
    if (t !== words) edits.push({ s: b.ws, e: b.we, t });
    this.disarm();
    this.closeGroup();
    this.commit(edits.map((x) => ({ f, ...x })), { f, p: r.p, bias: -1 }, 'block');
    this.closeGroup();
  },
  // A key with the caret (or a selection) in the date \maketitle prints where the document sets
  // none: today's, drawn as words with no source of their own. It went to the nearest words that
  // have one, the author's: Backspace at the date's end took the author's last letter, a letter
  // typed there joined the author. Now, as in Word's title page where the date is words to edit,
  // the key's change is made to the date's words and they are written as \date{...}, one step;
  // any other input there edits nothing. type: the beforeinput's inputType; true where taken.
  autoDateInput(type, data) {
    if (type === 'historyUndo' || type === 'historyRedo') return false;
    const s = getSelection();
    if (!s.rangeCount) return false;
    const r = s.getRangeAt(0), el = (n) => (n && n.nodeType !== 1 ? n.parentElement : n);
    const D = el(r.startContainer) && el(r.startContainer).closest('.ttl-d');
    // (only TeX's own date, src/model.js titleBlock: a \date{\today} is a chip of the source)
    if (!D || D !== (el(r.endContainer) && el(r.endContainer).closest('.ttl-d')) || !D.querySelector('.ttl-auto') || !this.root.contains(D)) return false;
    const at = (n, o) => { const q = document.createRange(); q.setStart(D, 0); q.setEnd(n, o); return q.toString().length; };
    const text = D.textContent;
    let a = Math.min(text.length, at(r.startContainer, r.startOffset)), b = Math.min(text.length, at(r.endContainer, r.endOffset)), put = '';
    if (type === 'insertText' || type === 'insertReplacementText') put = (data || '').replace(/[\r\n]+/g, ' ');
    else if (/^delete/.test(type)) {
      if (a === b) {
        if (type === 'deleteContentBackward') a = Math.max(0, a - 1);
        else if (type === 'deleteContentForward') b = Math.min(text.length, b + 1);
        else if (type === 'deleteWordBackward') a -= /\S*\s*$/.exec(text.slice(0, a))[0].length;
        else if (type === 'deleteWordForward') b += /^\s*\S*/.exec(text.slice(b))[0].length;
        else if (/Backward$/.test(type)) a = 0;
        else if (/Forward$/.test(type)) b = text.length;
      }
    } else {
      // (Enter: the text below the title block, as at the title's end, src/app.js enter)
      if (type === 'insertParagraph' || type === 'insertLineBreak') { const it = D.closest('.it'), B = it && BLOCKS.get(+it.dataset.b); if (B) { this.showGhost(it, B.f, B.e); this.enterAct(); } }
      return true;
    }
    if (a === b && !put) return true;
    const away = this.titleAway();
    const before = text.slice(0, a), words = escapeTeX(before) + escapeTeX(put, before.slice(-2) || ' '), tex = words + escapeTeX(text.slice(b), (before + put).slice(-2) || ' ');
    const R = !away && autoDateEdit(this.src(this.main), tex);
    if (!R) { this.toast(away ? 'The title is set in ' + away + ': its date is edited there.' : 'This date is TeX\'s own: Date on a paragraph after the title sets one of yours.'); return true; }
    this.closeGroup();
    this.commit([{ f: this.main, ...R.edit }], { f: this.main, p: R.at + words.length, bias: 1 }, put ? 'type' : 'del');
    this.closeGroup();
    return true;
  },
  // Where a range lies in TeX's own date, as offsets of its words ({ a, b }), or null: a composition
  // there (a phone's keyboard, an input method) is written by autoDateCompose
  autoDateOffsets(r) {
    if (!r) return null;
    const el = (n) => (n && n.nodeType !== 1 ? n.parentElement : n), D = el(r.startContainer) && el(r.startContainer).closest('.ttl-d');
    if (!D || D !== (el(r.endContainer) && el(r.endContainer).closest('.ttl-d')) || !D.querySelector('.ttl-auto') || !this.root.contains(D)) return null;
    const at = (n, o) => { const q = document.createRange(); q.setStart(D, 0); q.setEnd(n, o); return q.toString().length; };
    return { a: at(r.startContainer, r.startOffset), b: at(r.endContainer, r.endOffset) };
  },
  // A composition's words in TeX's own date (compositionend): the page drawn again as it was, the
  // selection where the composition began or its first change said, and the words written as a key
  // there writes them (autoDateInput). They went into the body's first paragraph.
  autoDateCompose(o, data) {
    this.forceRender = true;
    this.rebuild();
    const A = this.root.querySelector('.ttl-d .ttl-auto'), t = A && A.firstChild;
    if (!t || t.nodeType !== 3) return;
    const r = document.createRange(), s = getSelection();
    r.setStart(t, Math.min(o.a, t.length)); r.setEnd(t, Math.min(Math.max(o.a, o.b), t.length));
    s.removeAllRanges(); s.addRange(r);
    if (data) this.autoDateInput('insertText', data);
  },
  // A press beside TeX's own date, to the right of its last letter or the left of its first, as Word
  // users put the caret at a line's end: the caret at that end of the date. The browser put it at
  // the title block's start on some machines (CI's Chromium), and what was typed went into the title.
  // true where taken (the press's own default is then not wanted).
  autoDateClick(e) {
    // (the date's line, or the margin beside it: a press in the page outside any words, at its height)
    const el = e.target && e.target.closest ? e.target : null, pg = el && el.closest('.page');
    let D = el && el.closest('.ttl-d');
    if (!D && pg && !el.closest('span.t, .atom')) D = [...pg.querySelectorAll('.ttl-d')].find((d) => { const q = d.getBoundingClientRect(); return e.clientY >= q.top && e.clientY < q.bottom; }) || null;
    const A = D && D.querySelector('.ttl-auto'), t = A && A.firstChild;
    if (!t || t.nodeType !== 3 || !this.root.contains(D)) return false;
    const b = A.getBoundingClientRect();
    if (e.clientX > b.left && e.clientX < b.right) return false;
    this.root.focus({ preventScroll: true });
    const r = document.createRange(), s = getSelection();
    r.setStart(t, e.clientX >= b.right ? t.length : 0); r.collapse(true);
    s.removeAllRanges(); s.addRange(r);
    return true;
  },
  titleStyleSet(r) {
    if (!r || r.why) { if (r && r.why) this.toast(r.why); return; }
    this.closeGroup();
    this.commit(r.edits.map((x) => ({ f: this.main, ...x })), { f: this.main, p: r.p, bias: 1 }, 'block');
    this.closeGroup();
  },
  // (R2) Rename a style of the document's own: 'env:name' or 'char:name' (or a character style's
  // name), the new name checked as Create a Style checks one
  canRenameStyle(v) { return !!this.ownStyleOf(v); },
  // (one the project makes itself, \newcommand or \newenvironment and their kin; one it only
  // redefines, \renewcommand{\emph}, is LaTeX's and keeps its name: review H5)
  ownStyleOf(v) {
    const M = this.model;
    if (!M || typeof v !== 'string') return null;
    let S = null;
    // (a theorem environment the document makes with a built in name, \newtheorem{theorem}: its own too)
    if (/^env:/.test(v) || THM_STYLES[v]) { const n = v.replace(/^env:/, ''); if (M.thms.has(n) || M.envDefs.has(n)) S = { kind: 'env', name: n }; }
    else { const n = v.replace(/^char:/, ''); if (/^char:/.test(v) && M.textMacros.has(n)) S = { kind: 'cmd', name: n }; }
    if (!S) return null;
    const memo = this.stOwn && this.stOwn.M === M ? this.stOwn.map : (this.stOwn = { M, map: new Map() }).map;
    const key = S.kind + ':' + S.name;
    if (!memo.has(key)) memo.set(key, [this.src(this.main), ...this.preambleOthers()].some((t) => createsOwn(t, S.name, S.kind)));
    return memo.get(key) ? S : null;
  },
  renameStyle(v, neu) {
    const S = this.ownStyleOf(v);
    neu = String(neu || '').trim();
    if (!S) { this.toast('Only a style this document defines itself can be renamed.'); return false; }
    if (!/^[A-Za-z]{2,40}$/.test(neu)) { this.toast('Letters only, two or more (LaTeX\'s names have no digits or spaces).'); return false; }
    if (neu === S.name) return true;
    const taken = this.nameTaken(neu);
    if (taken) { this.toast((S.kind === 'cmd' ? '\\' : '') + neu + ' is taken: LaTeX, a package or this document has a command or an environment of that name.'); return false; }
    if (taken == null) { this.toast('Still fetching the names LaTeX and its packages define, to check ' + neu + ' against them: again in a moment.'); return false; }
    // (an environment whose \end form is TeX's own is no style to rename: "input" would take
    // \endinput; \theold and the like go only where the environment has that counter: review L3, N2)
    if (S.kind === 'env' && END_KERNEL.has('end' + S.name)) { this.toast('\\end' + S.name + ' is TeX\'s own: rename ' + S.name + ' in the source.', 6000); return false; }
    // (.bib files too for a command: a title may use it, review H6)
    const files = [...this.files].filter(([f, t]) => typeof t === 'string' && (/\.(tex|sty|ltx)$/i.test(f) || (S.kind === 'cmd' && /\.bib$/i.test(f))));
    const runs = files.find(([, t]) => verbatimRuns(t, S.name));
    if (runs) { this.toast(runs[0] + ' has a Verbatim block with commandchars that runs \\' + S.name + ': rename it in the source.', 6000); return false; }
    const edits = [];
    const counter = S.kind === 'env' && files.some(([, t]) => makesCounter(t, S.name));
    for (const [f, t] of files) for (const x of renameEdits(t, S.name, neu, S.kind, { counter })) edits.push({ f, ...x });
    if (!edits.length) return false;
    const c = this.caretNow(), mine = c && !c.ghost ? edits.filter((x) => x.f === c.f) : [];
    const map = (p) => { let d = 0; for (const x of mine) if (x.e <= p) d += x.t.length - (x.e - x.s); return p + d; };
    this.closeGroup();
    this.commit(edits, c && !c.ghost ? (c.collapsed ? { f: c.f, p: map(c.a), bias: -1 } : { f: c.f, selA: map(c.a), selB: map(c.b) }) : null, 'format');
    this.closeGroup();
    this.toast('Renamed ' + (S.kind === 'cmd' ? '\\' : '') + S.name + ' to ' + (S.kind === 'cmd' ? '\\' : '') + neu + ' in ' + edits.length + ' place' + (edits.length === 1 ? '' : 's') + '.');
    return true;
  },
  setManyStyle(cur, to, c) {
    const list = cur.many, f0 = list[0].B.f;
    if (isEnvStyle(to)) {
      const src = this.src(f0), s = list[0].st.b.s, e = list[list.length - 1].st.b.e;
      const w = wrapBlockEdits(src, s, e, envOf(to));
      if (!w) return;
      const needs = this.styleNeeds(to), grow = needs.filter((x) => x.f === f0 && x.s <= s).reduce((n, x) => n + x.t.length - (x.e - x.s), 0);
      this.commit([...needs, ...w.map((x) => ({ f: f0, ...x }))], { f: f0, p: s + grow + w[1].t.length, bias: -1 }, 'block');
      return;
    }
    // each block, from the last back, so each sees its neighbours as they will be; one edit per file
    const byFile = new Map();
    for (const x of list) { if (!byFile.has(x.B.f)) byFile.set(x.B.f, []); byFile.get(x.B.f).push(x); }
    const edits = [];
    let caret = null;
    for (const [f, xs] of byFile) {
      const was = this.src(f);
      let t = was, first = null;
      for (const x of [...xs].sort((u, v) => v.st.b.s - u.st.b.s)) {
        if (x.st.v === to || !x.st.b) continue;
        // (positions before this block are those of the source as it was: only later blocks changed)
        const r = restyle(t, x.st.b, to, x.st.b.ws);
        if (!r) continue;
        t = applyEdits(t, r.edits);
        first = r.p;
      }
      const d = diffEdit(was, t);
      if (d) edits.push({ f, ...d });
      if (f === f0 && first != null) caret = { f, p: first, bias: -1 };
    }
    if (edits.length) this.commit(edits, caret || (c && !c.ghost ? { f: c.f, p: c.a, bias: -1 } : null), 'block');
  },
  // The blank paragraph after Enter at the end of an abstract, a quote or a proposition stands
  // inside it. A heading or another environment there is a paragraph of that style alone, as in
  // Word, where a style replaces the one before: it goes after the \end. Written where it stood,
  // \section went inside the abstract and a proof inside the proposition, which the PDF shows.
  ghostOutOfEnv(g, to) {
    if (!g || g.before || g.style || g.tex || to === 'p' || to === 'latex') return;
    const K = this.styleCatalog(), src = this.src(g.f);
    const para = (n) => n !== 'verbatim' && (isEnvStyle(n) || K.all.some((x) => isEnvStyle(x.v) && envOf(x.v) === n));
    // (every one it stands at the end of, a quote's inside a theorem's too, for a heading, which
    // belongs at the top level; another environment leaves those up to one of its own name)
    for (let n = 0; n < 8; n++) {
      const m = /^\s*\\end\s*\{([A-Za-z]+\*?)\}/.exec(src.slice(g.pos, g.pos + 400));
      if (!m || m[1] === envOf(to) || !para(m[1])) return;
      g.pos += m[0].length;
      if (!isHeading(to) && to !== 'part') return;
    }
  },
  // a blank paragraph set to an environment that needs a definition: the environment goes in at
  // once, with its definition, the caret inside it
  ghostEnv(g, name, needs) {
    const src = this.src(g.f);
    let nlB = 0; for (let k = g.pos - 1; k >= 0 && /\s/.test(src[k]); k--) if (src[k] === '\n') nlB++;
    let nlA = 0; for (let k = g.pos; k < src.length && /\s/.test(src[k]); k++) if (src[k] === '\n') nlA++;
    const pre = g.pos === 0 ? '' : '\n'.repeat(Math.max(0, 2 - nlB)), post = g.pos >= src.length ? '' : '\n'.repeat(Math.max(0, 2 - nlA));
    const open = '\\begin{' + name + '}\n', t = pre + open + '\n\\end{' + name + '}' + post;
    const grow = needs.filter((x) => x.f === g.f && x.s <= g.pos).reduce((n, x) => n + x.t.length - (x.e - x.s), 0);
    this.removeGhost();
    this.commit([...needs, { f: g.f, s: g.pos, e: g.pos, t }], { f: g.f, p: g.pos + grow + pre.length + open.length, bias: -1 }, 'block');
  },

  // What the preamble needs for a style, as edits of the main file: a theorem like environment's
  // \newtheorem (with its \theoremstyle and amsthm where it has a style of its own), amsthm for
  // proof. None where the preamble, a file it reads or the class defines the environment.
  styleNeeds(to) {
    // (Assumption: the insert list's, an economist's, though no style of the gallery)
    const t = THM_STYLES[to] || (to === 'assumption' ? { name: 'Assumption' } : null);
    if (!t) return [];
    const f = this.main, src = this.src(f), K = this.styleCatalog(), M = this.model;
    const end = preambleEnd(src);
    if (end < 0) return [];
    const others = this.preambleOthers();
    // (defined by \newtheorem, \newenvironment, thmtools' \declaretheorem, tcolorbox's \newtcbtheorem,
    // mdframed's \newmdtheoremenv, llncs' \spnewtheorem, in this preamble, a file it reads or the class)
    const has = (nm) => OWN_THMS.test(K.cls) || (M && M.thms.has(nm) && !M.thms.get(nm).auto) || defines(src, nm, 'environment', end) || thmDefsIn(src, true).has(nm) || others.some((x) => defines(x, nm, 'environment', -1) || thmDefsIn(x, true).has(nm));
    const ntheorem = !!packageLine(src, 'ntheorem', end) || others.some((x) => !!packageLine(x, 'ntheorem', -1));
    const ams = ['amsthm'];
    // (proof: amsthm's, the class's or one the preamble makes; ntheorem has one only with its amsthm option, see noProof)
    if (to === 'proof') return has('proof') || ntheorem || /^(amsart|amsbook|amsproc)$/.test(K.cls) ? [] : this.packageEdits(ams);
    if (has(to)) return [];
    // the style in force at the preamble's end: a \theoremstyle there before would set this one too
    const pre = stripComments(src.slice(0, end));
    const k = pre.lastIndexOf('\\theoremstyle'), last = k < 0 ? null : /^\\theoremstyle\s*\{([^{}]*)\}/.exec(pre.slice(k, k + 200));
    const now = last ? last[1].trim() : 'plain', want = t.style || 'plain';
    let line = thmLine(to, false, t);
    if (!t.style && now !== 'plain') line = '\\theoremstyle{plain}\n' + line;
    // ntheorem has its own styles: its \newtheorem alone
    if (ntheorem) line = line.replace(/^\\theoremstyle\{[^}]*\}\n/, '');
    const style = /\\theoremstyle/.test(line) && want !== now;
    if (!style) line = line.replace(/^\\theoremstyle\{[^}]*\}\n/, '');
    const nl = eolAt(src, 0), at = src.lastIndexOf('\n', end - 1) + 1, lead = at < end && /\S/.test(src.slice(at, end)) ? nl : '', s = lead ? end : at;
    const def = { f, s, e: s, t: lead + line.replace(/\n/g, nl) + nl };
    const pk = /\\theoremstyle/.test(line) && !ntheorem ? this.packageEdits(ams) : [];
    // (a package line at the same place goes first)
    return [def, ...pk];
  },

  // Why Proof cannot be written here, or '': ntheorem without its amsthm option has no proof
  noProof() {
    const src = this.src(this.main), end = this.stylePreEnd();
    if (end < 0) return '';
    const others = this.preambleOthers(), o = packageOptions(src, 'ntheorem', end, others);
    if (!o || o.amsthm) return '';
    if (defines(src, 'proof', 'environment', end) || thmDefsIn(src, true).has('proof') || others.some((x) => defines(x, 'proof', 'environment', -1) || thmDefsIn(x, true).has('proof'))) return '';
    return 'ntheorem has a proof environment only with its amsthm option: \\usepackage[amsthm]{ntheorem}.';
  },

  // ---- headings: numbered or not -----------------------------------------------------------
  headingAt(at) {
    if (!at || !at.B || !at.it || at.it.dataset.ctx !== 'h' || at.c.ghost) return null;
    const src = this.src(at.B.f), m = HEAD.exec(src.slice(at.B.s, at.B.e));
    return m ? { cmd: m[1], star: !!m[2], short: !!m[3], s: at.B.s } : null;
  },
  // the document's heading numbers are off: secnumdepth above the top level (memoir: also the
  // depth its \mainmatter sets again)
  numbersOff() {
    const O = this.model && this.model.opts;
    if (!O) return false;
    const min = O.chapters ? 0 : 1;
    return O.cls === 'memoir' ? O.secnumdepthPre < min && (O.maxsecnumdepth ?? 2) < min : O.secnumdepthPre < min;
  },
  toggleHeadingStar(at) {
    const h = this.headingAt(at);
    if (!h) return false;
    const f = at.B.f, ed = starEdits(this.src(f), { s: h.s });
    if (!ed) return false;
    const c = at.c, d = ed[0].t.length - (ed[0].e - ed[0].s);
    this.closeGroup();
    this.commit(ed.map((x) => ({ f, ...x })), c.collapsed ? { f, p: c.a + (c.a > ed[0].s ? d : 0), bias: -1 } : { f, p: c.b + d, selA: c.a + d, selB: c.b + d }, 'format');
    this.closeGroup();
    return true;
  },
  // the document's headings numbered or not: \setcounter{secnumdepth}{0} in the preamble, and off again
  toggleNumbering() {
    const f = this.main, src = this.src(f), M = this.model;
    const ed = numberingEdits(src, !this.numbersOff(), M.opts.chapters, M.opts.cls === 'memoir');
    if (!ed || !ed.length) return false;
    const c = this.caretNow(), grow = ed.reduce((n, x) => n + x.t.length - (x.e - x.s), 0);
    this.closeGroup();
    this.commit(ed.map((x) => ({ f, ...x })), c && !c.ghost ? { f: c.f, p: c.a + (c.f === f && c.a >= ed[0].s ? grow : 0), bias: -1 } : null, 'format');
    this.closeGroup();
    return true;
  }
};
