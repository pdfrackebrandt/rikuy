// Power-user UI/UX wave 26 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Acronyms, Index & Hyperlinks:
//    - Define Acronym at Caret
//    - Index Selected Term or Word at Caret
//    - Wrap Selection in \href{url}{text}
// 2. LaTeX Micro-Typography:
//    - Convert Straight Quotes to LaTeX Quotes (Document)
//    - Normalize Ellipses & Dashes (Document)
//    - Fix Punctuation & Footnote Spacing (Document)
// 3. Section & Roadmap Helpers:
//    - Toggle Numbered / Starred Section Heading
//    - Insert Table of Contents
//    - Copy Paper Roadmap Paragraph
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import {
  activeFileAndCursor, commitEdits,
  openDefineAcronymModal, runIndexTerm, openHrefModal,
} from '../ui/acronympower.js';
import {
  fixLatexQuotesEdits, normalizeEllipsesDashesEdits, fixPunctuationSpacingEdits,
} from '../ui/microtypo.js';
import {
  toggleSectionStarEdit, findToc, insertTocEdit, roadmapParagraph,
} from '../ui/secpower.js';
import { writeClipboard } from '../ui/preambleclean.js';

const hasFiles = (app) => !!(app && app.files && app.files.size);

function applyDocEdits(app, ctx, res, kind, what, alreadyMsg) {
  if (!res.count) { app.toast(alreadyMsg); return false; }
  commitEdits(app, ctx.cur, res.edits.map((e) => ({ f: ctx.f, ...e })), kind);
  app.toast(what(res.count));
  return true;
}

const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);

function runFixQuotes(app, at) {
  const ctx = activeFileAndCursor(app, at);
  if (!ctx) { app.toast('Open a document first.'); return false; }
  return applyDocEdits(app, ctx, fixLatexQuotesEdits(ctx.src), 'fix-latex-quotes',
    (n) => 'Converted ' + plural(n, 'quoted passage', 'quoted passages') + ' to LaTeX quotes.',
    'Already clean: no straight double quotes in the prose.');
}

function runEllipsesDashes(app, at) {
  const ctx = activeFileAndCursor(app, at);
  if (!ctx) { app.toast('Open a document first.'); return false; }
  return applyDocEdits(app, ctx, normalizeEllipsesDashesEdits(ctx.src), 'normalize-ellipses-dashes',
    (n) => 'Fixed ' + plural(n, 'ellipsis or dash', 'ellipses and dashes') + '.',
    'Already clean: no prose ellipses or Unicode dashes to normalize.');
}

function runPunctuationSpacing(app, at) {
  const ctx = activeFileAndCursor(app, at);
  if (!ctx) { app.toast('Open a document first.'); return false; }
  return applyDocEdits(app, ctx, fixPunctuationSpacingEdits(ctx.src), 'fix-punctuation-spacing',
    (n) => 'Fixed ' + plural(n, 'stray space', 'stray spaces') + ' before punctuation or footnotes.',
    'Already clean: no stray spaces before punctuation or footnotes.');
}

function runToggleSectionStar(app, at) {
  const ctx = activeFileAndCursor(app, at);
  if (!ctx || !ctx.cur) { app.toast('Open a document first.'); return false; }
  const res = toggleSectionStarEdit(ctx.src, ctx.cur.a);
  if (!res) { app.toast('Put the caret on a section heading line first.'); return false; }
  const caret = ctx.cur.a + (res.starred ? (ctx.cur.a > res.edit.s ? 1 : 0) : (ctx.cur.a > res.edit.s ? -1 : 0));
  commitEdits(app, ctx.cur, [{ f: ctx.f, ...res.edit }], 'toggle-section-star', Math.max(0, caret));
  app.toast(res.starred ? 'Made \\' + res.cmd + ' unnumbered (starred).' : 'Made \\' + res.cmd + ' numbered.');
  return true;
}

function jumpTo(app, ctx, target) {
  if (app.jumpHistory && app.jumpHistory.record && ctx.cur) {
    app.jumpHistory.record({ f: ctx.cur.f, p: ctx.cur.a });
  }
  if (ctx.cur && ctx.cur.fromSource && app.cm) {
    if (target.f !== app.srcFile && app.showSrcFile) app.showSrcFile(target.f);
    const doc = app.cm.getDoc();
    doc.setCursor(doc.posFromIndex(Math.min(target.s, doc.getValue().length)));
    app.cm.focus();
  }
  app.restoreCaret({ f: target.f, p: target.s, bias: 1 }, true);
  app.goTo(target.f, target.s);
  if (app.scrollToCaret) app.scrollToCaret();
}

function runInsertToc(app, at) {
  const ctx = activeFileAndCursor(app, at);
  if (!ctx) { app.toast('Open a document first.'); return false; }
  const found = findToc(app);
  if (found) {
    jumpTo(app, ctx, found);
    app.toast('Jumped to the table of contents.');
    return true;
  }
  // insert in the main file when it has the preamble
  let f = ctx.f;
  if (!/\\begin\{document\}/.test(ctx.src) && app.main && /\\begin\{document\}/.test(app.src(app.main) || '')) f = app.main;
  const src = app.src(f) || '';
  const { edit } = insertTocEdit(src);
  commitEdits(app, ctx.cur && ctx.cur.f === f ? ctx.cur : null, [{ f, ...edit }], 'insert-toc-block');
  app.toast('Inserted \\tableofcontents.');
  return true;
}

function runCopyRoadmap(app, at) {
  const ctx = activeFileAndCursor(app, at);
  if (!ctx) { app.toast('Open a document first.'); return false; }
  let src = ctx.src;
  if (!/\\section\*?\s*[\[{]/.test(src) && app.main) src = app.src(app.main) || src;
  const { text, count } = roadmapParagraph(src);
  if (!count) { app.toast('No numbered \\section headings to outline.'); return false; }
  writeClipboard(text, () => {});
  app.toast('Copied the paper roadmap paragraph (' + plural(count, 'section', 'sections') + ').');
  return true;
}

register([
  {
    id: 'define-acronym',
    name: 'Define Acronym at Caret',
    title: 'Define the selected text or word at the caret as a glossaries acronym: loads glossaries with the acronym option and \\makeglossaries, adds \\newacronym before \\begin{document}, and replaces the term (or all bare occurrences) with \\gls{key}',
    synonyms: ['New Acronym', 'Acronym', 'Glossaries Acronym', 'newacronym', 'Define Abbreviation'],
    when: hasFiles,
    run: (app, _args, at) => openDefineAcronymModal(app, at),
  },
  {
    id: 'index-term-at-caret',
    name: 'Index Selected Term or Word at Caret',
    title: 'Append \\index{term} right after the selected text or the word at the caret, loading makeidx and adding \\makeindex if missing',
    synonyms: ['Index Term', 'Add Index Entry Here', 'Index Word at Caret'],
    when: hasFiles,
    run: (app, _args, at) => runIndexTerm(app, at),
  },
  {
    id: 'wrap-selection-href',
    name: 'Wrap Selection in \\href{url}{text}',
    title: 'Wrap the selection or word at the caret in \\href{url}{text}, asking for the URL and link text, and load hyperref if missing',
    synonyms: ['Hyperlink Selection', 'Make Hyperlink', 'Insert href', 'Link Selection to URL'],
    when: hasFiles,
    run: (app, _args, at) => openHrefModal(app, at),
  },
  {
    id: 'fix-latex-quotes',
    name: 'Convert Straight Quotes to LaTeX Quotes (Document)',
    title: 'Convert straight double-quoted prose "..." into ``...\'\' across the document body, skipping the preamble, comments, math and verbatim',
    synonyms: ['Fix Straight Quotes', 'LaTeX Quotes', 'Smart Quotes to LaTeX', 'Curly Quotes'],
    when: hasFiles,
    run: (app, _args, at) => runFixQuotes(app, at),
  },
  {
    id: 'normalize-ellipses-dashes',
    name: 'Normalize Ellipses & Dashes (Document)',
    title: 'Convert prose ... and the Unicode ellipsis to \\ldots, em dashes to --- and en dashes to -- across the document body',
    synonyms: ['Fix Ellipses', 'Fix Dashes', 'Unicode Dashes to LaTeX', 'Ellipsis to ldots'],
    when: hasFiles,
    run: (app, _args, at) => runEllipsesDashes(app, at),
  },
  {
    id: 'fix-punctuation-spacing',
    name: 'Fix Punctuation & Footnote Spacing (Document)',
    title: 'Remove stray spaces before \\footnote and before prose punctuation (, . ; : ? !), leaving math, tables, comments and verbatim alone',
    synonyms: ['Remove Space Before Punctuation', 'Fix Footnote Spacing', 'Punctuation Spacing'],
    when: hasFiles,
    run: (app, _args, at) => runPunctuationSpacing(app, at),
  },
  {
    id: 'toggle-section-star',
    name: 'Toggle Numbered / Starred Section Heading',
    title: 'Switch the heading on the caret line between numbered (\\section{...}) and unnumbered (\\section*{...})',
    synonyms: ['Star Section', 'Unstar Section', 'Unnumbered Section Toggle', 'Toggle Section Numbering'],
    when: hasFiles,
    run: (app, _args, at) => runToggleSectionStar(app, at),
  },
  {
    id: 'insert-toc-block',
    name: 'Insert Table of Contents',
    title: 'Insert \\tableofcontents after \\maketitle (or \\end{abstract}, or \\begin{document}); if one exists, jump to it',
    synonyms: ['Add Table of Contents', 'Insert TOC', 'Go to Table of Contents'],
    when: hasFiles,
    run: (app, _args, at) => runInsertToc(app, at),
  },
  {
    id: 'copy-section-ref-outline',
    name: 'Copy Paper Roadmap Paragraph',
    title: 'Copy "The remainder of the paper is organized as follows. Section~\\ref{sec:...} covers ..." built from the numbered \\section headings',
    synonyms: ['Roadmap Paragraph', 'Paper Outline Paragraph', 'Section Roadmap', 'Copy Outline Paragraph'],
    when: hasFiles,
    run: (app, _args, at) => runCopyRoadmap(app, at),
  },
]);

export const methods = {};
