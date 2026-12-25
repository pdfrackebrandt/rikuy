// Power-user UI/UX wave 304 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. stmaryrd rrparenthesis symbol notation ergonomics (src/ui/stmaryrrparenthesis304.js)
// 2. stmaryrd merge symbol notation ergonomics (src/ui/stmarymerge304.js)
// 3. stmaryrd nnearrow symbol notation ergonomics (src/ui/stmarynnearrow304.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertstmaryrrparenthesis304Edits, cyclestmaryrrparenthesis304Edits, openstmaryrrparenthesis304Audit } from '../ui/stmaryrrparenthesis304.js';
import { insertstmarymerge304Edits, cyclestmarymerge304Edits, openstmarymerge304Audit } from '../ui/stmarymerge304.js';
import { insertStmarynnearrow304Edits, cycleStmarynnearrow304Edits, openStmarynnearrow304Audit } from '../ui/stmarynnearrow304.js';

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
















// ---- 1. Stmaryrd Rrparenthesis Symbol --------------------

function runInsertstmaryrrparenthesis304(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertstmaryrrparenthesis304Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-rrparenthesis-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\rrparenthesis' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclestmaryrrparenthesis304(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclestmaryrrparenthesis304Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd rrparenthesis symbol such as \\rrparenthesis or \\llparenthesis.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-rrparenthesis-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Rrparenthesis Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditstmaryrrparenthesis304(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openstmaryrrparenthesis304Audit(app, ctx.f);
}


// ---- 2. Stmaryrd Merge Symbol --------------------

function runInsertstmarymerge304(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertstmarymerge304Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-merge-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\merge' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclestmarymerge304(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclestmarymerge304Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd merge symbol such as \\merge or \\rrparenthesis.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-merge-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Merge Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditstmarymerge304(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openstmarymerge304Audit(app, ctx.f);
}


// ---- 3. Stmaryrd Nnearrow Symbol --------------------

function runInsertStmarynnearrow304(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertStmarynnearrow304Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-nnearrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\nnearrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleStmarynnearrow304(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleStmarynnearrow304Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd nnearrow symbol such as \\nnearrow or \\nnwarrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-nnearrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Nnearrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditStmarynnearrow304(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openStmarynnearrow304Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-stmaryrd-rrparenthesis-symbol', 'Insert Stmaryrd Rrparenthesis Symbol',
    'Insert \\rrparenthesis at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['rrparenthesis Insert', 'Stmaryrd Rrparenthesis Symbol Insert', 'rrparenthesis Insert'], runInsertstmaryrrparenthesis304),
  cmd('cycle-stmaryrd-rrparenthesis-symbol-at-caret', 'Cycle Stmaryrd Rrparenthesis Symbol at Caret',
    'Cycle the stmaryrd rrparenthesis symbol at the caret between \\rrparenthesis and \\llparenthesis (adds \\usepackage{amssymb} when needed)',
    ['rrparenthesis llparenthesis Cycle', 'Stmaryrd Rrparenthesis Symbol Cycle', 'rrparenthesis Cycle'], runCyclestmaryrrparenthesis304),
  cmd('audit-stmaryrd-rrparenthesis-symbol-notation', 'Audit Stmaryrd Rrparenthesis Symbol Notation',
    'Check math for pasted Unicode ⦆, and spelled-out "stmaryrd rrparenthesis symbol" / "stmaryrd rrparenthesis", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Rrparenthesis Symbol Check', 'Spelled Stmaryrd Rrparenthesis Symbol Check', 'rrparenthesis Check'], runAuditstmaryrrparenthesis304),
  cmd('insert-stmaryrd-merge-symbol', 'Insert Stmaryrd Merge Symbol',
    'Insert \\merge at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['merge Insert', 'Stmaryrd Merge Symbol Insert', 'merge Insert'], runInsertstmarymerge304),
  cmd('cycle-stmaryrd-merge-symbol-at-caret', 'Cycle Stmaryrd Merge Symbol at Caret',
    'Cycle the stmaryrd merge symbol at the caret between \\merge and \\rrparenthesis (adds \\usepackage{amssymb} when needed)',
    ['merge rrparenthesis Cycle', 'Stmaryrd Merge Symbol Cycle', 'merge Cycle'], runCyclestmarymerge304),
  cmd('audit-stmaryrd-merge-symbol-notation', 'Audit Stmaryrd Merge Symbol Notation',
    'Check math for pasted Unicode ⨇, and spelled-out "stmaryrd merge symbol" / "stmaryrd merge", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Merge Symbol Check', 'Spelled Stmaryrd Merge Symbol Check', 'merge Check'], runAuditstmarymerge304),
  cmd('insert-stmaryrd-nnearrow-symbol', 'Insert Stmaryrd Nnearrow Symbol',
    'Insert \\nnearrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['nnearrow Insert', 'Stmaryrd Nnearrow Symbol Insert', 'nnearrow Insert'], runInsertStmarynnearrow304),
  cmd('cycle-stmaryrd-nnearrow-symbol-at-caret', 'Cycle Stmaryrd Nnearrow Symbol at Caret',
    'Cycle the stmaryrd nnearrow symbol at the caret between \\nnearrow and \\nnwarrow (adds \\usepackage{amssymb} when needed)',
    ['nnearrow nnwarrow Cycle', 'Stmaryrd Nnearrow Symbol Cycle', 'nnearrow Cycle'], runCycleStmarynnearrow304),
  cmd('audit-stmaryrd-nnearrow-symbol-notation', 'Audit Stmaryrd Nnearrow Symbol Notation',
    'Check math for pasted Unicode ↗, and spelled-out "stmaryrd nnearrow symbol" / "stmaryrd nnearrow", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Nnearrow Symbol Check', 'Spelled Stmaryrd Nnearrow Symbol Check', 'nnearrow Check'], runAuditStmarynnearrow304),
]);

export const methods = {};
