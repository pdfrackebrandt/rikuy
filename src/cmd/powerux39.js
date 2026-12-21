// Power-user UI/UX wave 39 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. TikZ & Diagram Ergonomics (src/ui/tikzergo.js):
//    - Insert TikZ Diagram Template (flowchart / axes-plot / comm-diagram / tree)
//    - Toggle Scale Option on Enclosing tikzpicture
//    - Audit tikzpicture Blocks
// 2. Beamer & Presentation Polish (src/ui/beamerpolish.js):
//    - Insert Beamer Two-Column Layout
//    - Toggle [<+->] Incremental Reveal on Enclosing List
//    - Insert Beamer Block Box (block / alertblock / exampleblock)
// 3. Manuscript QA & Clean LaTeX (src/ui/manuscriptqa.js):
//    - Audit Repeated Words (with Fix All)
//    - Audit Unmatched Delimiters
//    - Normalize Whitespace & Blank Lines
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertTikzTemplateEdit, openTikzTemplateModal, toggleTikzScaleEdit, openTikzBlocksAudit, missingPackages } from '../ui/tikzergo.js';
import { insertBeamerColumnsEdit, toggleBeamerPauseItemsEdit, insertBeamerBlockEdit, openBeamerBlockModal } from '../ui/beamerpolish.js';
import { openRepeatedWordsAudit, fixRepeatedWordsEdits, openUnmatchedDelimitersAudit, normalizeWhitespaceEdits } from '../ui/manuscriptqa.js';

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

function toast(app, msg) { if (app && app.toast) app.toast(msg); }

// Packages to add: only those missing from the preamble (tikz counted as loaded via pgfplots etc.),
// placed by the app's own preamble logic, in the same commit.
function packageEdits(app, f, names) {
  if (!names.length || !app.packageEdits) return [];
  const mainSrc = app.src(app.main);
  const missing = typeof mainSrc === 'string' ? missingPackages(mainSrc, names) : names;
  void f;
  if (!missing.length) return [];
  return (app.packageEdits(missing) || []).map((e) => ({ ...e, f: e.f || app.main }));
}

const shiftOf = (pk, f, before) => pk.filter((e) => e.f === f && e.e <= before).reduce((d, e) => d + e.t.length - (e.e - e.s), 0);
const added = (pk) => (pk.length ? ' (added ' + pk.map((e) => (e.t.match(/\\usepackage(?:\[[^\]]*\])?\{[^}]*\}/) || [''])[0]).filter(Boolean).join(', ') + ')' : '');
const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);

// ---- 1. TikZ -----------------------------------------------------------------------------------

function applyTikzTemplate(app, cur, preset) {
  const src = app.src(cur.f);
  if (typeof src !== 'string') return false;
  const res = insertTikzTemplateEdit(src, cur.a, cur.b, preset);
  const pk = packageEdits(app, cur.f, res.pkgs);
  const sh = shiftOf(pk, cur.f, res.edit.s + 1);
  const sel = res.sel ? { a: res.sel.a + sh, b: res.sel.b + sh } : null;
  commitEdits(app, cur, [{ f: cur.f, ...res.edit }, ...pk], 'insert-tikz-diagram-template', res.caret + sh, sel);
  toast(app, 'Inserted ' + res.preset + ' TikZ diagram' + (res.inFigure ? ' inside the figure' : ' in a figure') + added(pk) + '.');
  return true;
}

function runInsertTikzTemplate(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, 'Open a document and place the caret where the diagram should go.'); return false; }
  return openTikzTemplateModal(app, ctx.cur, (cur, preset) => applyTikzTemplate(app, cur, preset));
}

function runToggleTikzScale(app, at) {
  const ctx = ctxOf(app, at);
  const res = ctx ? toggleTikzScaleEdit(ctx.src, ctx.cur.a) : { error: 'no-tikz' };
  if (res.error) { toast(app, 'The caret is not inside a tikzpicture.'); return false; }
  commitEdits(app, ctx.cur, res.edits.map((e) => ({ f: ctx.f, ...e })), 'toggle-tikz-scale-option', res.caret);
  toast(app, res.to === 'plain' ? 'Removed the scale option from the tikzpicture.' : 'Set tikzpicture scale to ' + res.to + '.');
  return true;
}

// ---- 2. Beamer ---------------------------------------------------------------------------------

function runInsertColumns(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) return false;
  const res = insertBeamerColumnsEdit(ctx.src, ctx.cur.a, ctx.cur.b);
  commitEdits(app, ctx.cur, [{ f: ctx.f, ...res.edit }], 'insert-beamer-columns-layout', res.caret);
  toast(app, res.wrapped ? 'Moved the selection into the left column of a two-column layout.' : 'Inserted a two-column Beamer layout.');
  return true;
}

function runTogglePauseItems(app, at) {
  const ctx = ctxOf(app, at);
  const res = ctx ? toggleBeamerPauseItemsEdit(ctx.src, ctx.cur.a) : { error: 'no-list' };
  if (res.error) { toast(app, 'The caret is not inside an itemize, enumerate or description list.'); return false; }
  commitEdits(app, ctx.cur, res.edits.map((e) => ({ f: ctx.f, ...e })), 'toggle-beamer-pause-items', res.caret);
  toast(app, res.action === 'add' ? 'Added [<+->] to the ' + res.name + ': items appear one by one.' : 'Removed [<+->] from the ' + res.name + '.');
  return true;
}

function applyBeamerBlock(app, cur, kind, title) {
  const src = app.src(cur.f);
  if (typeof src !== 'string') return false;
  const res = insertBeamerBlockEdit(src, cur.a, cur.b, kind, title);
  commitEdits(app, cur, [{ f: cur.f, ...res.edit }], 'insert-beamer-block-box', res.caret, res.sel);
  toast(app, (res.wrapped ? 'Wrapped the selection in ' : 'Inserted ') + (res.wrapped ? 'a ' : 'a ') + res.kind + (res.title ? ' "' + res.title + '"' : '') + '.');
  return true;
}

function runInsertBeamerBlock(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, 'Open a document and place the caret where the block should go.'); return false; }
  return openBeamerBlockModal(app, ctx.cur, (cur, kind, title) => applyBeamerBlock(app, cur, kind, title));
}

// ---- 3. Manuscript QA --------------------------------------------------------------------------

function fixAllRepeated(app, f) {
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const res = fixRepeatedWordsEdits(src);
  if (!res.edits.length) { toast(app, 'No repeated words found.'); return false; }
  const cur = { f, a: 0, b: 0, fromSource: false };
  const c = activeCursor(app);
  if (c && c.f === f) { cur.a = c.a; cur.b = c.b; cur.fromSource = c.fromSource; }
  commitEdits(app, cur, res.edits.map((e) => ({ f, ...e })), 'fix-repeated-words');
  toast(app, 'Fixed ' + plural(res.count, 'repeated word', 'repeated words') + '.');
  return true;
}

function runNormalizeWhitespace(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) return false;
  const res = normalizeWhitespaceEdits(ctx.src);
  if (!res.edits.length) { toast(app, 'Already clean: no trailing whitespace or extra blank lines.'); return false; }
  commitEdits(app, ctx.cur, res.edits.map((e) => ({ f: ctx.f, ...e })), 'normalize-whitespace-and-blank-lines');
  const parts = [];
  if (res.trimmed) parts.push(plural(res.trimmed, 'line', 'lines') + ' with trailing whitespace');
  if (res.runs) parts.push(plural(res.runs, 'run', 'runs') + ' of extra blank lines');
  toast(app, 'Cleaned ' + parts.join(' and ') + '.');
  return true;
}

register([
  {
    id: 'insert-tikz-diagram-template',
    name: 'Insert TikZ Diagram Template',
    title: 'Pick a TikZ preset (flowchart, axes-plot, comm-diagram, tree) and insert it, wrapped in a figure with caption outside figures, loading tikz / pgfplots',
    synonyms: ['TikZ Template', 'Insert TikZ', 'Flowchart', 'Insert Diagram', 'PGFPlots Plot', 'Commutative Diagram', 'TikZ Tree'],
    when: hasFiles,
    run: (app, _args, at) => runInsertTikzTemplate(app, at),
  },
  {
    id: 'toggle-tikz-scale-option',
    name: 'Toggle Scale Option on Enclosing tikzpicture',
    title: 'Cycle the scale option of the tikzpicture around the caret: plain, scale=0.8, scale=1.2, scale=0.6, plain (other options kept)',
    synonyms: ['TikZ Scale', 'Scale TikZ Picture', 'Cycle TikZ Scale', 'Resize TikZ'],
    when: hasFiles,
    run: (app, _args, at) => runToggleTikzScale(app, at),
  },
  {
    id: 'audit-tikzpicture-blocks',
    name: 'Audit tikzpicture Blocks',
    title: 'List every tikzpicture and tikzcd block with its line, options and node/draw count, with Jump buttons',
    synonyms: ['TikZ Blocks', 'List TikZ Pictures', 'TikZ Audit', 'Find Diagrams'],
    when: hasFiles,
    run: (app, _args, at) => { const ctx = ctxOf(app, at); return openTikzBlocksAudit(app, ctx ? ctx.f : null); },
  },
  {
    id: 'insert-beamer-columns-layout',
    name: 'Insert Beamer Two-Column Layout',
    title: 'Insert a columns environment with two 0.48\\textwidth columns at the caret; selected text moves into the left column',
    synonyms: ['Two Columns', 'Beamer Columns', 'Insert Columns', 'Split Slide into Columns', 'Side by Side Columns'],
    when: hasFiles,
    run: (app, _args, at) => runInsertColumns(app, at),
  },
  {
    id: 'toggle-beamer-pause-items',
    name: 'Toggle [<+->] Incremental Reveal on Enclosing List',
    title: 'Add or remove [<+->] on the itemize, enumerate or description around the caret so items appear one by one in Beamer',
    synonyms: ['Pause Items', 'Incremental List', 'Reveal Items One by One', 'Overlay List', 'Beamer Pause List'],
    when: hasFiles,
    run: (app, _args, at) => runTogglePauseItems(app, at),
  },
  {
    id: 'insert-beamer-block-box',
    name: 'Insert Beamer Block Box',
    title: 'Pick block, alertblock or exampleblock and an optional title, then insert it or wrap the selection',
    synonyms: ['Beamer Block', 'Alert Block', 'Example Block', 'Insert Block', 'Wrap in Block'],
    when: hasFiles,
    run: (app, _args, at) => runInsertBeamerBlock(app, at),
  },
  {
    id: 'audit-repeated-words',
    name: 'Audit Repeated Words',
    title: 'Find accidental repeated words (the the, is is) in the prose, with Jump buttons and Fix All',
    synonyms: ['Repeated Words', 'Duplicate Words', 'Doubled Words', 'Double Word Check'],
    when: hasFiles,
    run: (app) => openRepeatedWordsAudit(app, (f) => fixAllRepeated(app, f)),
  },
  {
    id: 'audit-unmatched-delimiters',
    name: 'Audit Unmatched Delimiters',
    title: 'Check the document body for unmatched { }, \\left/\\right and \\begin/\\end, with line numbers and Jump buttons',
    synonyms: ['Unmatched Braces', 'Unbalanced Delimiters', 'Brace Check', 'Check Environments Balanced', 'Mismatched Brackets'],
    when: hasFiles,
    run: (app) => openUnmatchedDelimitersAudit(app),
  },
  {
    id: 'normalize-whitespace-and-blank-lines',
    name: 'Normalize Whitespace & Blank Lines (Strip Trailing Spaces, Collapse 3+ Blank Lines)',
    title: 'Strip trailing spaces and tabs from every line and collapse runs of 3 or more blank lines to one blank line, outside verbatim and lstlisting',
    synonyms: ['Clean Trailing Spaces', 'Collapse Extra Blank Lines', 'Whitespace Cleanup', 'Trim Line Ends'],
    when: hasFiles,
    run: (app, _args, at) => runNormalizeWhitespace(app, at),
  },
]);

export const methods = {};
