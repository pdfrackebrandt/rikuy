// Power-user UI/UX wave 61 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Quotes, Dashes & Typography Punctuation Hygiene (src/ui/punct61.js)
// 2. Floats, Placement Specifiers & Caption/Label Order Ergonomics (src/ui/floats61.js)
// 3. Revision, Diff-Markup & Referee-Response Ergonomics (src/ui/revise61.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { convertStraightQuotesEdits, normalizeDashesEdits, openQuotesDashesAudit } from '../ui/punct61.js';
import { cycleFloatPlacementSpecEdits, fixFloatLabelAfterCaptionEdits, openFloatPlacementsAudit } from '../ui/floats61.js';
import { insertRefereeBlockEdits, revisionHighlightEdits, openRevisionMarkersAudit } from '../ui/revise61.js';

const hasFiles = (app) => !!(app && app.files && app.files.size);
const OPEN_FIRST = 'Open a document first.';
function toast(app, msg) { if (app && app.toast) app.toast(msg); }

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


// ---- 1. Quotes, Dashes & Typography Punctuation Hygiene ----------------------------------------

const scopeWord = (res) => (res.scope === 'selection' ? 'the selection' : 'the paragraph');

function runConvertQuotes(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = convertStraightQuotesEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!res.count) {
    toast(app, 'No straight quote pairs found in ' + scopeWord(res) + (res.unmatched ? ' (' + res.unmatched + ' unmatched quote' + (res.unmatched === 1 ? '' : 's') + ' left as is).' : '.'));
    return true;
  }
  commitEdits(app, ctx.cur, res.edits, 'convert-straight-quotes-to-latex-quotes');
  toast(app, 'Converted ' + res.count + ' straight quote pair' + (res.count === 1 ? '' : 's') + ' to LaTeX quotes in ' + scopeWord(res) + '.');
  return true;
}

function runNormalizeDashes(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = normalizeDashesEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!res.count) { toast(app, 'No hyphens to normalize in ' + scopeWord(res) + '.'); return true; }
  commitEdits(app, ctx.cur, res.edits, 'normalize-hyphens-to-en-and-em-dashes');
  toast(app, 'Normalized ' + res.en + ' numeric range' + (res.en === 1 ? '' : 's') + ' to en-dashes (--) and ' + res.em + ' spaced hyphen' + (res.em === 1 ? '' : 's') + ' to em-dashes (---).');
  return true;
}

function runAuditQuotesDashes(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx && !hasFiles(app)) { toast(app, OPEN_FIRST); return false; }
  return openQuotesDashesAudit(app, ctx ? ctx.f : null);
}

// ---- 2. Floats, Placement Specifiers & Caption/Label Order ------------------------------------

const NO_FLOAT = 'Place the caret inside a figure, figure*, table, or table* float.';

function runCycleFloatSpec(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleFloatPlacementSpecEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, NO_FLOAT); return false; }
  commitEdits(app, ctx.cur, res.edits, 'cycle-enclosing-float-placement-spec');
  toast(app, res.from == null ? 'Added ' + res.name + ' placement [htbp].' : res.name + ' placement [' + res.from + '] -> [' + res.next + '].');
  return true;
}

function runFixLabelAfterCaption(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = fixFloatLabelAfterCaptionEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error === 'nofloat') { toast(app, NO_FLOAT); return false; }
  if (res.error === 'nocaption') { toast(app, 'The enclosing ' + res.name + ' has no \\caption.'); return false; }
  if (res.error === 'nolabel') { toast(app, 'The enclosing ' + res.name + ' has no \\label.'); return false; }
  if (res.clean) { toast(app, 'Already clean: \\label follows \\caption in this ' + res.name + '.'); return true; }
  commitEdits(app, ctx.cur, res.edits, 'fix-enclosing-float-label-after-caption', res.caret);
  toast(app, 'Moved \\label{' + res.label + '} to after \\caption.');
  return true;
}

function runAuditFloats(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx && !hasFiles(app)) { toast(app, OPEN_FIRST); return false; }
  return openFloatPlacementsAudit(app, ctx ? ctx.f : null);
}

// ---- 3. Revision, Diff-Markup & Referee-Response Ergonomics ------------------------------------

function runInsertRefereeBlock(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertRefereeBlockEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  commitEdits(app, ctx.cur, res.edits, 'insert-referee-comment-and-response-block', null, res.sel || null);
  toast(app, 'Inserted Referee Comment ' + res.n + ' and Response block.');
  return true;
}

function runRevisionHighlight(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = revisionHighlightEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Select the prose to highlight, or place the caret inside a \\textcolor{blue}{...} highlight.'); return false; }
  commitEdits(app, ctx.cur, res.edits, 'wrap-selection-in-revision-highlight', res.sel ? null : res.caret, res.sel || null);
  toast(app, res.action === 'unwrap' ? 'Removed revision highlight.' : 'Wrapped selection in \\textcolor{blue}{...}.');
  return true;
}

function runAuditRevisionMarkers(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx && !hasFiles(app)) { toast(app, OPEN_FIRST); return false; }
  return openRevisionMarkersAudit(app, ctx ? ctx.f : null);
}

// ---- Command Registry (Tell Me only; zero keyboard chords, zero default chrome) -----------------

register([
  {
    id: 'convert-straight-quotes-to-latex-quotes',
    name: 'Convert Straight Quotes to LaTeX Quotes',
    title: "Convert straight \"...\" and '...' quotes in the selection (or enclosing paragraph) to LaTeX quotes, skipping math, \\verb, comments and escaped quotes",
    synonyms: ['Curly quotes', 'Fix straight quotes', 'Smart quotes to LaTeX'],
    when: hasFiles,
    run: (app, _args, at) => runConvertQuotes(app, at),
  },
  {
    id: 'normalize-hyphens-to-en-and-em-dashes',
    name: 'Normalize Hyphens to En- and Em-Dashes',
    title: 'Turn numeric ranges (2020-2026, pp. 12-18) into en-dashes (--) and spaced hyphens ( - ) into em-dashes (---) in the selection or enclosing paragraph',
    synonyms: ['En dash ranges', 'Em dash spaced hyphen', 'Fix dashes'],
    when: hasFiles,
    run: (app, _args, at) => runNormalizeDashes(app, at),
  },
  {
    id: 'audit-quotes-dashes-and-spacing',
    name: 'Audit Quotes, Dashes & Spacing',
    title: 'Read-only audit of straight quotes in prose, bare hyphens in numeric ranges, literal ... and missing ~ before \\ref/\\eqref/\\cite, with Jump buttons',
    synonyms: ['Check straight quotes', 'Typography punctuation audit', 'Missing tie before ref'],
    when: hasFiles,
    run: (app, _args, at) => runAuditQuotesDashes(app, at),
  },
  {
    id: 'cycle-enclosing-float-placement-spec',
    name: 'Cycle Enclosing Float Placement Spec ([htbp] / [tbp] / [H] / [!htbp])',
    title: 'Cycle the placement specifier of the enclosing figure or table through [htbp], [tbp], [H] and [!htbp], adding [htbp] if omitted',
    synonyms: ['Float placement spec cycle', 'Next placement specifier', 'htbp tbp H'],
    when: hasFiles,
    run: (app, _args, at) => runCycleFloatSpec(app, at),
  },
  {
    id: 'fix-enclosing-float-label-after-caption',
    name: 'Fix Enclosing Float Label After Caption',
    title: 'Move a \\label that appears before \\caption inside the enclosing figure or table to immediately after \\caption',
    synonyms: ['Label after caption', 'Fix float label order', 'Move label below caption'],
    when: hasFiles,
    run: (app, _args, at) => runFixLabelAfterCaption(app, at),
  },
  {
    id: 'audit-float-placements-and-label-order',
    name: 'Audit Float Placements & Label Order',
    title: 'Read-only audit of figure/table floats for \\label before \\caption, [h]-only placement, missing \\centering, missing \\caption and missing \\label, with Jump buttons',
    synonyms: ['Check float placement', 'Label before caption audit', 'Float hygiene'],
    when: hasFiles,
    run: (app, _args, at) => runAuditFloats(app, at),
  },
  {
    id: 'insert-referee-comment-and-response-block',
    name: 'Insert Referee Comment & Response Block',
    title: 'Insert \\paragraph{Referee Comment N:} and \\paragraph{Response:} at the caret, auto-numbering N after existing Referee Comment blocks',
    synonyms: ['Referee comment block', 'Response to reviewer block', 'Rebuttal comment block'],
    when: hasFiles,
    run: (app, _args, at) => runInsertRefereeBlock(app, at),
  },
  {
    id: 'wrap-selection-in-revision-highlight',
    name: 'Wrap Selection in Revision Highlight',
    title: 'Wrap the selected prose in \\textcolor{blue}{...}, or unwrap it when the caret is inside a \\textcolor{blue}{...} highlight',
    synonyms: ['Blue revision highlight', 'Highlight revised text', 'Unwrap blue highlight'],
    when: hasFiles,
    run: (app, _args, at) => runRevisionHighlight(app, at),
  },
  {
    id: 'audit-revision-markers-and-todo-notes',
    name: 'Audit Revision Markers & Todo Notes',
    title: 'Read-only audit listing revision highlights (\\textcolor, \\hl, \\sout, \\added/\\deleted/\\replaced), \\todo notes and % TODO / % FIXME / % NOTE comments, with Jump buttons',
    synonyms: ['List revision markup', 'Find todo notes', 'Revision marker overview'],
    when: hasFiles,
    run: (app, _args, at) => runAuditRevisionMarkers(app, at),
  },
]);
