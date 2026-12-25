// Power-user UI/UX wave 298 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. stmaryrd lbag symbol notation ergonomics (src/ui/stmarylbag298.js)
// 2. stmaryrd rbag symbol notation ergonomics (src/ui/stmaryrbag298.js)
// 3. stmaryrd subset plus symbol notation ergonomics (src/ui/stmarysubsetplus298.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertstmarylbag298Edits, cyclestmarylbag298Edits, openstmarylbag298Audit } from '../ui/stmarylbag298.js';
import { insertstmaryrbag298Edits, cyclestmaryrbag298Edits, openstmaryrbag298Audit } from '../ui/stmaryrbag298.js';
import { insertStmarysubsetplus298Edits, cycleStmarysubsetplus298Edits, openStmarysubsetplus298Audit } from '../ui/stmarysubsetplus298.js';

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
















// ---- 1. Stmaryrd Lbag Symbol --------------------

function runInsertstmarylbag298(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertstmarylbag298Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-lbag-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\lbag' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclestmarylbag298(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclestmarylbag298Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd lbag symbol such as \\lbag or \\rbag.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-lbag-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Lbag Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditstmarylbag298(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openstmarylbag298Audit(app, ctx.f);
}


// ---- 2. Stmaryrd Rbag Symbol --------------------

function runInsertstmaryrbag298(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertstmaryrbag298Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-rbag-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\rbag' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclestmaryrbag298(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclestmaryrbag298Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd rbag symbol such as \\rbag or \\lbag.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-rbag-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Rbag Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditstmaryrbag298(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openstmaryrbag298Audit(app, ctx.f);
}


// ---- 3. Stmaryrd Subset Plus Symbol --------------------

function runInsertStmarysubsetplus298(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertStmarysubsetplus298Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-subset-plus-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\subsetplus' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleStmarysubsetplus298(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleStmarysubsetplus298Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd subset plus symbol such as \\subsetplus or \\supsetplus.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-subset-plus-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Subset Plus Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditStmarysubsetplus298(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openStmarysubsetplus298Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-stmaryrd-lbag-symbol', 'Insert Stmaryrd Lbag Symbol',
    'Insert \\lbag at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['lbag Insert', 'Stmaryrd Lbag Symbol Insert', 'lbag Insert'], runInsertstmarylbag298),
  cmd('cycle-stmaryrd-lbag-symbol-at-caret', 'Cycle Stmaryrd Lbag Symbol at Caret',
    'Cycle the stmaryrd lbag symbol at the caret between \\lbag and \\rbag (adds \\usepackage{amssymb} when needed)',
    ['lbag rbag Cycle', 'Stmaryrd Lbag Symbol Cycle', 'lbag Cycle'], runCyclestmarylbag298),
  cmd('audit-stmaryrd-lbag-symbol-notation', 'Audit Stmaryrd Lbag Symbol Notation',
    'Check math for pasted Unicode ⟅, and spelled-out "stmaryrd lbag symbol" / "stmaryrd lbag", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Lbag Symbol Check', 'Spelled Stmaryrd Lbag Symbol Check', 'lbag Check'], runAuditstmarylbag298),
  cmd('insert-stmaryrd-rbag-symbol', 'Insert Stmaryrd Rbag Symbol',
    'Insert \\rbag at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['rbag Insert', 'Stmaryrd Rbag Symbol Insert', 'rbag Insert'], runInsertstmaryrbag298),
  cmd('cycle-stmaryrd-rbag-symbol-at-caret', 'Cycle Stmaryrd Rbag Symbol at Caret',
    'Cycle the stmaryrd rbag symbol at the caret between \\rbag and \\lbag (adds \\usepackage{amssymb} when needed)',
    ['rbag lbag Cycle', 'Stmaryrd Rbag Symbol Cycle', 'rbag Cycle'], runCyclestmaryrbag298),
  cmd('audit-stmaryrd-rbag-symbol-notation', 'Audit Stmaryrd Rbag Symbol Notation',
    'Check math for pasted Unicode ⟆, and spelled-out "stmaryrd rbag symbol" / "stmaryrd rbag", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Rbag Symbol Check', 'Spelled Stmaryrd Rbag Symbol Check', 'rbag Check'], runAuditstmaryrbag298),
  cmd('insert-stmaryrd-subset-plus-symbol', 'Insert Stmaryrd Subset Plus Symbol',
    'Insert \\subsetplus at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['subsetplus Insert', 'Stmaryrd Subset Plus Symbol Insert', 'subsetplus Insert'], runInsertStmarysubsetplus298),
  cmd('cycle-stmaryrd-subset-plus-symbol-at-caret', 'Cycle Stmaryrd Subset Plus Symbol at Caret',
    'Cycle the stmaryrd subset plus symbol at the caret between \\subsetplus and \\supsetplus (adds \\usepackage{amssymb} when needed)',
    ['subsetplus supsetplus Cycle', 'Stmaryrd Subset Plus Symbol Cycle', 'subsetplus Cycle'], runCycleStmarysubsetplus298),
  cmd('audit-stmaryrd-subset-plus-symbol-notation', 'Audit Stmaryrd Subset Plus Symbol Notation',
    'Check math for pasted Unicode ⪿, and spelled-out "stmaryrd subset plus symbol" / "stmaryrd subset plus", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Subset Plus Symbol Check', 'Spelled Stmaryrd Subset Plus Symbol Check', 'subsetplus Check'], runAuditStmarysubsetplus298),
]);

export const methods = {};
