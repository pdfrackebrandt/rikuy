// Power-user UI/UX wave 349 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. eurosym generic euro wide symbol notation ergonomics (src/ui/eursgeneurowide349.js)
// 2. trsym horizontal transform symbol notation ergonomics (src/ui/trsymtransformhoriz349.js)
// 3. trsym inverse horizontal transform symbol notation ergonomics (src/ui/trsyminverstransformhoriz349.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserteursgeneurowide349Edits, cycleeursgeneurowide349Edits, openeursgeneurowide349Audit } from '../ui/eursgeneurowide349.js';
import { inserttrsymtransformhoriz349Edits, cycletrsymtransformhoriz349Edits, opentrsymtransformhoriz349Audit } from '../ui/trsymtransformhoriz349.js';
import { insertTrsyminverstransformhoriz349Edits, cycleTrsyminverstransformhoriz349Edits, openTrsyminverstransformhoriz349Audit } from '../ui/trsyminverstransformhoriz349.js';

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
















// ---- 1. Eurosym Generic Euro Wide Symbol --------------------

function runInserteursgeneurowide349(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserteursgeneurowide349Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-eurosym-generic-euro-wide-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\geneurowide' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleeursgeneurowide349(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleeursgeneurowide349Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a eurosym generic euro wide symbol such as \\geneurowide or \\geneuronarrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-eurosym-generic-euro-wide-symbol-at-caret', res.pos)) return false;
  toast(app, 'Eurosym Generic Euro Wide Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditeursgeneurowide349(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openeursgeneurowide349Audit(app, ctx.f);
}


// ---- 2. Trsym Horizontal Transform Symbol --------------------

function runInserttrsymtransformhoriz349(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttrsymtransformhoriz349Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-trsym-horizontal-transform-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\TransformHoriz' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletrsymtransformhoriz349(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletrsymtransformhoriz349Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a trsym horizontal transform symbol such as \\TransformHoriz or \\InversTransformHoriz.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-trsym-horizontal-transform-symbol-at-caret', res.pos)) return false;
  toast(app, 'Trsym Horizontal Transform Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittrsymtransformhoriz349(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentrsymtransformhoriz349Audit(app, ctx.f);
}


// ---- 3. Trsym Inverse Horizontal Transform Symbol --------------------

function runInsertTrsyminverstransformhoriz349(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTrsyminverstransformhoriz349Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-trsym-inverse-horizontal-transform-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\InversTransformHoriz' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTrsyminverstransformhoriz349(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTrsyminverstransformhoriz349Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a trsym inverse horizontal transform symbol such as \\InversTransformHoriz or \\TransformHoriz.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-trsym-inverse-horizontal-transform-symbol-at-caret', res.pos)) return false;
  toast(app, 'Trsym Inverse Horizontal Transform Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTrsyminverstransformhoriz349(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTrsyminverstransformhoriz349Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-eurosym-generic-euro-wide-symbol', 'Insert Eurosym Generic Euro Wide Symbol',
    'Insert \\geneurowide at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['geneurowide Insert', 'Eurosym Generic Euro Wide Symbol Insert', 'geneurowide Insert'], runInserteursgeneurowide349),
  cmd('cycle-eurosym-generic-euro-wide-symbol-at-caret', 'Cycle Eurosym Generic Euro Wide Symbol at Caret',
    'Cycle the eurosym generic euro wide symbol at the caret between \\geneurowide and \\geneuronarrow (adds \\usepackage{amssymb} when needed)',
    ['geneurowide geneuronarrow Cycle', 'Eurosym Generic Euro Wide Symbol Cycle', 'geneurowide Cycle'], runCycleeursgeneurowide349),
  cmd('audit-eurosym-generic-euro-wide-symbol-notation', 'Audit Eurosym Generic Euro Wide Symbol Notation',
    'Check math for pasted Unicode €, and spelled-out "eurosym generic euro wide symbol" / "eurosym generic euro wide", with Jump buttons (read-only)',
    ['Unicode Eurosym Generic Euro Wide Symbol Check', 'Spelled Eurosym Generic Euro Wide Symbol Check', 'geneurowide Check'], runAuditeursgeneurowide349),
  cmd('insert-trsym-horizontal-transform-symbol', 'Insert Trsym Horizontal Transform Symbol',
    'Insert \\TransformHoriz at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['TransformHoriz Insert', 'Trsym Horizontal Transform Symbol Insert', 'TransformHoriz Insert'], runInserttrsymtransformhoriz349),
  cmd('cycle-trsym-horizontal-transform-symbol-at-caret', 'Cycle Trsym Horizontal Transform Symbol at Caret',
    'Cycle the trsym horizontal transform symbol at the caret between \\TransformHoriz and \\InversTransformHoriz (adds \\usepackage{amssymb} when needed)',
    ['TransformHoriz InversTransformHoriz Cycle', 'Trsym Horizontal Transform Symbol Cycle', 'TransformHoriz Cycle'], runCycletrsymtransformhoriz349),
  cmd('audit-trsym-horizontal-transform-symbol-notation', 'Audit Trsym Horizontal Transform Symbol Notation',
    'Check math for pasted Unicode →, and spelled-out "trsym horizontal transform symbol" / "trsym horizontal transform", with Jump buttons (read-only)',
    ['Unicode Trsym Horizontal Transform Symbol Check', 'Spelled Trsym Horizontal Transform Symbol Check', 'TransformHoriz Check'], runAudittrsymtransformhoriz349),
  cmd('insert-trsym-inverse-horizontal-transform-symbol', 'Insert Trsym Inverse Horizontal Transform Symbol',
    'Insert \\InversTransformHoriz at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['InversTransformHoriz Insert', 'Trsym Inverse Horizontal Transform Symbol Insert', 'InversTransformHoriz Insert'], runInsertTrsyminverstransformhoriz349),
  cmd('cycle-trsym-inverse-horizontal-transform-symbol-at-caret', 'Cycle Trsym Inverse Horizontal Transform Symbol at Caret',
    'Cycle the trsym inverse horizontal transform symbol at the caret between \\InversTransformHoriz and \\TransformHoriz (adds \\usepackage{amssymb} when needed)',
    ['InversTransformHoriz TransformHoriz Cycle', 'Trsym Inverse Horizontal Transform Symbol Cycle', 'InversTransformHoriz Cycle'], runCycleTrsyminverstransformhoriz349),
  cmd('audit-trsym-inverse-horizontal-transform-symbol-notation', 'Audit Trsym Inverse Horizontal Transform Symbol Notation',
    'Check math for pasted Unicode ←, and spelled-out "trsym inverse horizontal transform symbol" / "trsym inverse horizontal transform", with Jump buttons (read-only)',
    ['Unicode Trsym Inverse Horizontal Transform Symbol Check', 'Spelled Trsym Inverse Horizontal Transform Symbol Check', 'InversTransformHoriz Check'], runAuditTrsyminverstransformhoriz349),
]);

export const methods = {};
