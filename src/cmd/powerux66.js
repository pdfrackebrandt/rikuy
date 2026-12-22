// Power-user UI/UX wave 66 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Multi-panel tables, \cmidrule & column-spec ergonomics (src/ui/cmid66.js)
// 2. Vector, norm & inner-product notation ergonomics (src/ui/vecnot66.js)
// 3. Document structure, TOC & environment-balance ergonomics (src/ui/docstr66.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertCmidruleSpanEdits, cycleColumnAlignmentEdits, openTabularSpansAudit } from '../ui/cmid66.js';
import { cycleVectorStyleEdits, insertOrCycleNormEdits, openVectorNotationAudit } from '../ui/vecnot66.js';
import { insertTocBlockEdits, cycleSecnumdepthEdits, openDocumentStructureAudit } from '../ui/docstr66.js';

const hasFiles = (app) => !!(app && app.files && app.files.size);
const OPEN_FIRST = 'Open a document first.';
function toast(app, msg) { if (app && app.toast) app.toast(msg); }

function commitEdits(app, cur, edits, kind, explicit, sel) {
  const f = cur ? cur.f : (app.cur || app.main);
  const list = edits
    .filter((e) => e && !(e.s === e.e && !e.t))
    .map((e) => ({ f: e.main ? app.main : (e.f || f), s: e.s, e: e.e, t: e.t }));
  if (!list.length) return false;
  list.sort((x, y) => (x.f === y.f ? x.s - y.s : String(x.f).localeCompare(String(y.f))));
  let next = null;
  if (cur && !cur.fromSource) {
    if (sel) next = { f, selA: sel.a, selB: sel.b };
    else if (explicit != null) next = { f, p: explicit, bias: -1 };
  }
  app.closeGroup();
  app.commit(list, next, kind);
  app.closeGroup();
  if (cur && cur.fromSource && app.cm) {
    const doc = app.cm.getDoc();
    const n = doc.getValue().length;
    if (sel) doc.setSelection(doc.posFromIndex(Math.min(sel.a, n)), doc.posFromIndex(Math.min(sel.b, n)));
    else if (explicit != null) doc.setCursor(doc.posFromIndex(Math.min(explicit, n)));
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

function range(ctx) { return [Math.min(ctx.cur.a, ctx.cur.b), Math.max(ctx.cur.a, ctx.cur.b)]; }


// ---- 1. Multi-panel tables, \cmidrule & column specs --------------------------------------------

function runCmidrule(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const [a, b] = range(ctx);
  const res = insertCmidruleSpanEdits(ctx.src, a, b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-booktabs-cmidrule-span', res.pos)) return false;
  toast(app, 'Inserted \\cmidrule(lr){' + res.range + '}.');
  return true;
}

function runCycleAlign(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleColumnAlignmentEdits(ctx.src, Math.min(ctx.cur.a, ctx.cur.b));
  if (res.error === 'notabular') { toast(app, 'Place the caret inside a tabular environment.'); return false; }
  if (res.error) { toast(app, 'No column specification found for this tabular.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-tabular-column-alignment-spec', null)) return false;
  toast(app, 'Column ' + res.column + ' alignment: ' + res.from + ' → ' + res.to + '.');
  return true;
}

function runAuditSpans(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const mainSrc = app.src(app.main);
  return openTabularSpansAudit(app, ctx.f, typeof mainSrc === 'string' ? mainSrc : ctx.src, ctx.src);
}

// ---- 2. Vector, norm & inner-product notation ---------------------------------------------------

function runVectorStyle(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const [a, b] = range(ctx);
  const res = cycleVectorStyleEdits(ctx.src, a, b);
  if (res.error === 'nomath') { toast(app, 'Place the caret on a math variable inside math mode.'); return false; }
  if (res.error) { toast(app, 'No math variable at the caret or in the selection.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-vector-font-style-at-caret', res.pos, res.sel)) return false;
  toast(app, 'Vector style: ' + (res.style === 'plain' ? 'plain' : '\\' + res.style) + '.');
  return true;
}

function runNorm(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const [a, b] = range(ctx);
  const res = insertOrCycleNormEdits(ctx.src, a, b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-or-cycle-norm-inner-product', res.pos, res.sel)) return false;
  toast(app, res.mode === 'norm' ? 'Norm \\|...\\|_2.' : (res.mode === 'inner' ? 'Inner product \\langle..., ...\\rangle.' : 'Absolute value |...|.'));
  return true;
}

function runAuditVectors(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const mainSrc = app.src(app.main);
  return openVectorNotationAudit(app, ctx.f, typeof mainSrc === 'string' ? mainSrc : ctx.src, ctx.src);
}

// ---- 3. Document structure, TOC & environment balance -------------------------------------------

function runToc(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const sameFile = ctx.f === app.main;
  const mainSrc = app.src(app.main);
  const target = sameFile || typeof mainSrc !== 'string' ? ctx : { f: app.main, cur: null, src: mainSrc };
  const res = insertTocBlockEdits(target.src, sameFile ? Math.min(ctx.cur.a, ctx.cur.b) : target.src.length);
  if (res.error === 'exists') { toast(app, '\\tableofcontents already exists in this document.'); return false; }
  const edits = res.edits.map((e) => ({ ...e, f: target.f }));
  if (!commitEdits(app, target.cur, edits, 'insert-table-of-contents-block', res.pos)) return false;
  toast(app, 'Inserted \\tableofcontents' + (res.where === 'abstract' ? ' after the abstract.' : (res.where === 'maketitle' ? ' after \\maketitle.' : ' at the caret.')));
  return true;
}

function runSecnum(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const mainSrc = app.src(app.main);
  const useMain = typeof mainSrc === 'string' && /\\begin\s*\{document\}/.test(mainSrc);
  const f = useMain ? app.main : ctx.f;
  const res = cycleSecnumdepthEdits(useMain ? mainSrc : ctx.src);
  const edits = res.edits.map((e) => ({ ...e, f }));
  if (!commitEdits(app, null, edits, 'cycle-section-numbering-depth', null)) return false;
  toast(app, (res.inserted ? 'Set' : 'Cycled') + ' secnumdepth to ' + res.depth + '.');
  return true;
}

function runAuditStructure(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openDocumentStructureAudit(app, ctx.f, ctx.src);
}

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  {
    id: 'insert-booktabs-cmidrule-span',
    name: 'Insert Booktabs \\cmidrule Spanning Rule',
    title: 'Inside the enclosing tabular, insert a trimmed \\cmidrule(lr){2-N} spanning rule at the caret (N from the column spec; 2-3 outside or when N < 3); a selected range like 2-4 is used as given',
    synonyms: ['Spanning Header Rule', 'Add cmidrule Span', 'Partial Rule Over Columns'],
    when: hasFiles,
    run: (app, _args, at) => runCmidrule(app, at),
  },
  {
    id: 'cycle-tabular-column-alignment-spec',
    name: 'Cycle Column Alignment Spec at Caret',
    title: 'Inside a tabular, cycle the alignment letter of the column at the caret (from the unescaped & count on the row) through l → c → r → l in the column specification',
    synonyms: ['Cycle Column Spec Letter', 'Left Center Right Column Cycle', 'Change Column Alignment in Spec'],
    when: hasFiles,
    run: (app, _args, at) => runCycleAlign(app, at),
  },
  {
    id: 'audit-tabular-spans-and-cmidrules',
    name: 'Audit Spans & \\cmidrule Rules',
    title: 'Check tabular environments for \\multicolumn spans exceeding the column count, \\cmidrule ranges out of bounds or missing the (lr) trim, and \\cline used alongside booktabs, with Jump buttons (read-only)',
    synonyms: ['Multicolumn Span Audit', 'cmidrule Trim Check', 'Spanning Rule Audit'],
    when: hasFiles,
    run: (app, _args, at) => runAuditSpans(app, at),
  },
  {
    id: 'cycle-vector-font-style-at-caret',
    name: 'Cycle Vector Font Style at Caret',
    title: 'Cycle the selected math variable, or the identifier at the caret in math, through plain x → \\mathbf{x} → \\boldsymbol{x} → \\vec{x} → plain x',
    synonyms: ['Bold Vector Style Cycle', 'mathbf boldsymbol vec Cycle', 'Vector Notation Style'],
    when: hasFiles,
    run: (app, _args, at) => runVectorStyle(app, at),
  },
  {
    id: 'insert-or-cycle-norm-inner-product',
    name: 'Insert or Cycle Norm / Inner Product',
    title: 'Insert \\left\\| x \\right\\|_2 at the caret (wrapping the selection; in $...$ outside math), or cycle an enclosing norm, inner product \\langle..., ...\\rangle or absolute value |...|',
    synonyms: ['Norm Bars', 'Inner Product Brackets', 'Magnitude Notation Cycle'],
    when: hasFiles,
    run: (app, _args, at) => runNorm(app, at),
  },
  {
    id: 'audit-vector-and-blackboard-notation',
    name: 'Audit Vector & Blackboard Notation',
    title: 'Check math for obsolete font switches (\\bf, \\rm, \\it, \\tt), \\mathbb without amssymb/amsfonts, and \\boldsymbol without amsmath/bm, with Jump buttons (read-only)',
    synonyms: ['Obsolete Math Font Switch Audit', 'Blackboard Bold Package Check', 'boldsymbol Package Audit'],
    when: hasFiles,
    run: (app, _args, at) => runAuditVectors(app, at),
  },
  {
    id: 'insert-table-of-contents-block',
    name: 'Insert Contents Block after Abstract',
    title: 'Insert \\tableofcontents followed by \\clearpage after \\end{abstract}, else after \\maketitle, else at the caret; reports when \\tableofcontents already exists',
    synonyms: ['Contents Page Block', 'Add TOC with Page Break', 'Contents after Abstract'],
    when: hasFiles,
    run: (app, _args, at) => runToc(app, at),
  },
  {
    id: 'cycle-section-numbering-depth',
    name: 'Cycle Section Numbering Depth',
    title: 'Insert or cycle \\setcounter{secnumdepth}{N} in the preamble before \\begin{document}: 2 → 3 → 1 → 0 → 2',
    synonyms: ['secnumdepth Cycle', 'Numbering Depth of Headings', 'Heading Numbering Depth'],
    when: hasFiles,
    run: (app, _args, at) => runSecnum(app, at),
  },
  {
    id: 'audit-document-structure-and-environments',
    name: 'Audit Document Structure & Environments',
    title: 'Check for mismatched or unclosed \\begin/\\end environment pairs, missing \\begin{document} or \\end{document}, content after \\end{document}, and duplicate \\documentclass, with Jump buttons (read-only)',
    synonyms: ['Environment Balance Audit', 'Unclosed Environment Check', 'Document Skeleton Audit'],
    when: hasFiles,
    run: (app, _args, at) => runAuditStructure(app, at),
  },
]);

export const methods = {};
