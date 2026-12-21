// Power-user UI/UX wave 31 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Prose & Heading Ergonomics:
//    - Format Paragraph as One Sentence Per Line (Semantic Linefeeds)
//    - Join Paragraph Lines into Single Line
//    - Convert Enclosing Heading to Title Case
// 2. Code & Algorithm Ergonomics:
//    - Toggle Inline Code (\texttt{...})
//    - Convert Enclosing verbatim <-> lstlisting Environment
//    - Insert Algorithm Pseudocode Block
// 3. Submission Diagnostics:
//    - Word Count by Section (Modal)
//    - Jump to Next TODO / FIXME / \todo Note
//    - Copy Plain-Text Abstract (for Submission Portals)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { oneSentencePerLineEdit, unwrapParagraphLinesEdit, titleCaseHeadingEdit } from '../ui/prosepower.js';
import { toggleInlineCodeEdit, toggleVerbatimListingsEdit, algorithmBlockEdit } from '../ui/codeergo.js';
import { openWordCountBySection, jumpNextTodoNote, copyPlainTextAbstract } from '../ui/subdiag.js';

const hasFiles = (app) => !!(app && app.files && app.files.size);

function adjustPos(pos, edits) {
  let delta = 0;
  for (const ed of edits) {
    if (ed.e <= pos) delta += ed.t.length - (ed.e - ed.s);
    else if (ed.s < pos && pos < ed.e) return ed.s + delta + ed.t.length;
  }
  return Math.max(0, pos + delta);
}

function commitEdits(app, cur, edits, kind, explicit, sel) {
  const f = cur ? cur.f : (app.cur || app.main);
  const list = edits.filter((e) => e && !(e.s === e.e && !e.t)).map((e) => ({ f: e.f || f, s: e.s, e: e.e, t: e.t }));
  if (!list.length) return false;
  list.sort((x, y) => (x.f === y.f ? x.s - y.s : String(x.f).localeCompare(String(y.f))));
  const sameFile = list.filter((e) => e.f === f);
  const pos = explicit != null ? explicit : (cur ? adjustPos(cur.a, sameFile) : null);
  let next = null;
  if (cur && !cur.fromSource) {
    if (sel) next = { f, selA: sel.a, selB: sel.b };
    else if (pos != null) next = { f, p: pos, bias: -1 };
  }
  app.closeGroup();
  app.commit(list, next, kind);
  app.closeGroup();
  if (cur && cur.fromSource && app.cm) {
    const doc = app.cm.getDoc();
    const n = doc.getValue().length;
    if (sel) doc.setSelection(doc.posFromIndex(Math.min(sel.a, n)), doc.posFromIndex(Math.min(sel.b, n)));
    else if (pos != null) doc.setCursor(doc.posFromIndex(Math.min(pos, n)));
    app.cm.focus();
  }
  return true;
}

function ctxOf(app, at) {
  const cur = activeCursor(app, at);
  if (!cur) return null;
  const src = app.src(cur.f);
  if (typeof src !== 'string') return null;
  return { f: cur.f, cur, src };
}

function packageEdits(app, names, f) {
  if (!names || !names.length || !app.packageEdits) return [];
  if (f && f !== app.main) return [];
  return app.packageEdits(names) || [];
}

const CTX_MSG = {
  verbatim: 'Not inside verbatim or code.',
  math: 'Not inside a math environment.',
  preamble: 'Put the caret in a paragraph of the document body.',
  after: 'Put the caret in a paragraph of the document body.',
};

// ---- 1. Prose & Heading Ergonomics --------------------------------------------------------------

function runOneSentencePerLine(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) return false;
  const res = oneSentencePerLineEdit(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error === 'no-paragraph') { app.toast('Put the caret in a prose paragraph, or select the text to split.'); return false; }
  if (res.error === 'unchanged') { app.toast('Already one sentence per line.'); return false; }
  if (res.error) { app.toast(CTX_MSG[res.error] || 'Cannot format here.'); return false; }
  commitEdits(app, ctx.cur, [{ f: ctx.f, ...res.edit }], 'one-sentence-per-line', res.caret);
  app.toast('Formatted ' + res.sentences + ' sentence' + (res.sentences === 1 ? '' : 's') + ', one per line.');
  return true;
}

function runUnwrapParagraphLines(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) return false;
  const res = unwrapParagraphLinesEdit(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error === 'no-paragraph') { app.toast('Put the caret in a prose paragraph, or select the lines to join.'); return false; }
  if (res.error === 'unchanged') { app.toast('The paragraph is already a single line.'); return false; }
  if (res.error) { app.toast(CTX_MSG[res.error] || 'Cannot join lines here.'); return false; }
  commitEdits(app, ctx.cur, [{ f: ctx.f, ...res.edit }], 'unwrap-paragraph-lines', res.caret);
  app.toast('Joined paragraph lines into a single line.');
  return true;
}

function runTitleCaseHeading(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) return false;
  const res = titleCaseHeadingEdit(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error === 'no-heading') { app.toast('Put the caret in a heading (\\section, \\subsection, \\title, ...), or select text.'); return false; }
  if (res.error === 'unchanged') { app.toast('Already in Title Case.'); return false; }
  commitEdits(app, ctx.cur, [{ f: ctx.f, ...res.edit }], 'title-case-heading', res.sel ? null : res.caret, res.sel);
  app.toast('Converted to Title Case.');
  return true;
}

// ---- 2. Code & Algorithm Ergonomics -------------------------------------------------------------

function runToggleInlineCode(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) return false;
  const res = toggleInlineCodeEdit(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error === 'multiline') { app.toast('Inline code cannot span lines; select text on one line.'); return false; }
  if (res.error) { app.toast('Select text, or put the caret on a word or inside \\texttt{...}.'); return false; }
  commitEdits(app, ctx.cur, [{ f: ctx.f, ...res.edit }], 'toggle-inline-code', res.sel ? null : res.caret, res.sel);
  app.toast(res.action === 'wrap' ? 'Wrapped in \\texttt{...}.' : 'Removed \\texttt{...}.');
  return true;
}

function runToggleVerbatimListings(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) return false;
  const res = toggleVerbatimListingsEdit(ctx.src, ctx.cur.a);
  if (res.error) { app.toast('Put the caret inside a verbatim or lstlisting environment.'); return false; }
  const pk = packageEdits(app, res.needs, ctx.f);
  const edits = res.edits.map((e) => ({ f: ctx.f, ...e }));
  const caret = adjustPos(res.caret, [...edits, ...pk].filter((e) => e.f === ctx.f).sort((x, y) => x.s - y.s));
  commitEdits(app, ctx.cur, [...edits, ...pk], 'toggle-verbatim-listings', caret);
  app.toast(res.action === 'to-listings' ? 'Converted verbatim to lstlisting' + (pk.length ? ' (added \\usepackage{listings})' : '') + '.' : 'Converted lstlisting to verbatim.');
  return true;
}

function runInsertAlgorithmBlock(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) return false;
  const res = algorithmBlockEdit(ctx.src, ctx.cur.b);
  const pk = packageEdits(app, res.needs, ctx.f);
  const shift = pk.filter((e) => e.f === ctx.f && e.e <= res.edit.s).reduce((d, e) => d + e.t.length - (e.e - e.s), 0);
  const sel = { a: res.sel.a + shift, b: res.sel.b + shift };
  commitEdits(app, ctx.cur, [{ f: ctx.f, ...res.edit }, ...pk], 'insert-algorithm-block', null, sel);
  app.toast('Inserted algorithm block' + (pk.length ? ' (added ' + pk.length + ' package line' + (pk.length === 1 ? '' : 's') + ')' : '') + '.');
  return true;
}

register([
  {
    id: 'format-one-sentence-per-line',
    name: 'Format Paragraph as One Sentence Per Line (Semantic Linefeeds)',
    title: 'Join the soft line breaks of the selection or enclosing paragraph and put each sentence on its own line (abbreviations, decimals, initials and inline math respected)',
    synonyms: ['One Sentence Per Line', 'Semantic Linefeeds', 'Semantic Line Breaks', 'Split Sentences'],
    when: hasFiles,
    run: (app, _args, at) => runOneSentencePerLine(app, at),
  },
  {
    id: 'unwrap-paragraph-lines',
    name: 'Join Paragraph Lines into Single Line',
    title: 'Join the hard-wrapped lines of the selection or enclosing paragraph into one line, keeping \\\\ breaks',
    synonyms: ['Join Paragraph Lines', 'Paragraph to Single Line', 'Unwrap Paragraph', 'Merge Lines'],
    when: hasFiles,
    run: (app, _args, at) => runUnwrapParagraphLines(app, at),
  },
  {
    id: 'title-case-heading',
    name: 'Convert Enclosing Heading to Title Case',
    title: 'Title-case the enclosing \\section, \\subsection, \\chapter, \\title ... (or the selection), keeping minor words lowercase and protecting commands, braces and math',
    synonyms: ['Title Case Heading', 'Heading Title Case', 'Capitalize Heading', 'Section Title Case'],
    when: hasFiles,
    run: (app, _args, at) => runTitleCaseHeading(app, at),
  },
  {
    id: 'toggle-inline-code',
    name: 'Toggle Inline Code (\\texttt{...})',
    title: 'Wrap the selection or word at the caret in \\texttt{...} (escaping _ % #), or unwrap the \\texttt{...} around the caret',
    synonyms: ['Toggle Inline Code', 'Inline Code', 'Texttt Toggle', 'Monospace Toggle'],
    when: hasFiles,
    run: (app, _args, at) => runToggleInlineCode(app, at),
  },
  {
    id: 'toggle-verbatim-listings',
    name: 'Convert Enclosing verbatim ↔ lstlisting Environment',
    title: 'Turn the enclosing verbatim into lstlisting (adds listings) or the enclosing lstlisting back into verbatim',
    synonyms: ['Verbatim to Listings', 'Listings to Verbatim', 'Toggle Verbatim Listings', 'Convert Code Block'],
    when: hasFiles,
    run: (app, _args, at) => runToggleVerbatimListings(app, at),
  },
  {
    id: 'insert-algorithm-block',
    name: 'Insert Algorithm Pseudocode Block',
    title: 'Insert an algorithm float with caption, label and an algorithmic block (adds algorithm and algpseudocode)',
    synonyms: ['Insert Algorithm', 'Pseudocode Block', 'Algorithmic Block', 'Add Algorithm'],
    when: hasFiles,
    run: (app, _args, at) => runInsertAlgorithmBlock(app, at),
  },
  {
    id: 'word-count-by-section',
    name: 'Word Count by Section (Modal)',
    title: 'LaTeX-aware word counts for the document, the abstract and each section and subsection, with Jump',
    synonyms: ['Word Count by Section', 'Section Word Counts', 'Words per Section', 'Section Lengths'],
    when: hasFiles,
    run: (app) => openWordCountBySection(app),
  },
  {
    id: 'jump-next-todo-note',
    name: 'Jump to Next TODO / FIXME / \\todo Note',
    title: 'Jump to the next % TODO, % FIXME, % XXX, % HACK, \\todo{...} or \\fxnote{...} after the caret, wrapping around (Ctrl+Alt+Left returns)',
    synonyms: ['Next TODO Note', 'Jump to TODO Note', 'Next FIXME Note', 'Find Todo Notes'],
    when: hasFiles,
    run: (app, _args, at) => { const cur = activeCursor(app, at); return cur ? jumpNextTodoNote(app, cur) : false; },
  },
  {
    id: 'copy-plain-text-abstract',
    name: 'Copy Plain-Text Abstract (for Submission Portals)',
    title: 'Copy the abstract as clean plain text, without comments, formatting commands, citations or references',
    synonyms: ['Copy Plain Abstract', 'Plain Text Abstract', 'Abstract for Submission', 'Copy Abstract Text'],
    when: hasFiles,
    run: (app) => copyPlainTextAbstract(app),
  },
]);

export const methods = {};
