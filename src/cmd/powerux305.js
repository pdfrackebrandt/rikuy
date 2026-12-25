// Power-user UI/UX wave 305 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. stmaryrd nnwarrow symbol notation ergonomics (src/ui/stmarynnwarrow305.js)
// 2. stmaryrd ssearrow symbol notation ergonomics (src/ui/stmaryssearrow305.js)
// 3. stmaryrd sswarrow symbol notation ergonomics (src/ui/stmarysswarrow305.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertstmarynnwarrow305Edits, cyclestmarynnwarrow305Edits, openstmarynnwarrow305Audit } from '../ui/stmarynnwarrow305.js';
import { insertstmaryssearrow305Edits, cyclestmaryssearrow305Edits, openstmaryssearrow305Audit } from '../ui/stmaryssearrow305.js';
import { insertStmarysswarrow305Edits, cycleStmarysswarrow305Edits, openStmarysswarrow305Audit } from '../ui/stmarysswarrow305.js';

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
















// ---- 1. Stmaryrd Nnwarrow Symbol --------------------

function runInsertstmarynnwarrow305(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertstmarynnwarrow305Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-nnwarrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\nnwarrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclestmarynnwarrow305(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclestmarynnwarrow305Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd nnwarrow symbol such as \\nnwarrow or \\nnearrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-nnwarrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Nnwarrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditstmarynnwarrow305(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openstmarynnwarrow305Audit(app, ctx.f);
}


// ---- 2. Stmaryrd Ssearrow Symbol --------------------

function runInsertstmaryssearrow305(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertstmaryssearrow305Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-ssearrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\ssearrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclestmaryssearrow305(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclestmaryssearrow305Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd ssearrow symbol such as \\ssearrow or \\sswarrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-ssearrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Ssearrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditstmaryssearrow305(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openstmaryssearrow305Audit(app, ctx.f);
}


// ---- 3. Stmaryrd Sswarrow Symbol --------------------

function runInsertStmarysswarrow305(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertStmarysswarrow305Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-sswarrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\sswarrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleStmarysswarrow305(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleStmarysswarrow305Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd sswarrow symbol such as \\sswarrow or \\ssearrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-sswarrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Sswarrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditStmarysswarrow305(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openStmarysswarrow305Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-stmaryrd-nnwarrow-symbol', 'Insert Stmaryrd Nnwarrow Symbol',
    'Insert \\nnwarrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['nnwarrow Insert', 'Stmaryrd Nnwarrow Symbol Insert', 'nnwarrow Insert'], runInsertstmarynnwarrow305),
  cmd('cycle-stmaryrd-nnwarrow-symbol-at-caret', 'Cycle Stmaryrd Nnwarrow Symbol at Caret',
    'Cycle the stmaryrd nnwarrow symbol at the caret between \\nnwarrow and \\nnearrow (adds \\usepackage{amssymb} when needed)',
    ['nnwarrow nnearrow Cycle', 'Stmaryrd Nnwarrow Symbol Cycle', 'nnwarrow Cycle'], runCyclestmarynnwarrow305),
  cmd('audit-stmaryrd-nnwarrow-symbol-notation', 'Audit Stmaryrd Nnwarrow Symbol Notation',
    'Check math for pasted Unicode ↖, and spelled-out "stmaryrd nnwarrow symbol" / "stmaryrd nnwarrow", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Nnwarrow Symbol Check', 'Spelled Stmaryrd Nnwarrow Symbol Check', 'nnwarrow Check'], runAuditstmarynnwarrow305),
  cmd('insert-stmaryrd-ssearrow-symbol', 'Insert Stmaryrd Ssearrow Symbol',
    'Insert \\ssearrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['ssearrow Insert', 'Stmaryrd Ssearrow Symbol Insert', 'ssearrow Insert'], runInsertstmaryssearrow305),
  cmd('cycle-stmaryrd-ssearrow-symbol-at-caret', 'Cycle Stmaryrd Ssearrow Symbol at Caret',
    'Cycle the stmaryrd ssearrow symbol at the caret between \\ssearrow and \\sswarrow (adds \\usepackage{amssymb} when needed)',
    ['ssearrow sswarrow Cycle', 'Stmaryrd Ssearrow Symbol Cycle', 'ssearrow Cycle'], runCyclestmaryssearrow305),
  cmd('audit-stmaryrd-ssearrow-symbol-notation', 'Audit Stmaryrd Ssearrow Symbol Notation',
    'Check math for pasted Unicode ↘, and spelled-out "stmaryrd ssearrow symbol" / "stmaryrd ssearrow", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Ssearrow Symbol Check', 'Spelled Stmaryrd Ssearrow Symbol Check', 'ssearrow Check'], runAuditstmaryssearrow305),
  cmd('insert-stmaryrd-sswarrow-symbol', 'Insert Stmaryrd Sswarrow Symbol',
    'Insert \\sswarrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['sswarrow Insert', 'Stmaryrd Sswarrow Symbol Insert', 'sswarrow Insert'], runInsertStmarysswarrow305),
  cmd('cycle-stmaryrd-sswarrow-symbol-at-caret', 'Cycle Stmaryrd Sswarrow Symbol at Caret',
    'Cycle the stmaryrd sswarrow symbol at the caret between \\sswarrow and \\ssearrow (adds \\usepackage{amssymb} when needed)',
    ['sswarrow ssearrow Cycle', 'Stmaryrd Sswarrow Symbol Cycle', 'sswarrow Cycle'], runCycleStmarysswarrow305),
  cmd('audit-stmaryrd-sswarrow-symbol-notation', 'Audit Stmaryrd Sswarrow Symbol Notation',
    'Check math for pasted Unicode ↙, and spelled-out "stmaryrd sswarrow symbol" / "stmaryrd sswarrow", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Sswarrow Symbol Check', 'Spelled Stmaryrd Sswarrow Symbol Check', 'sswarrow Check'], runAuditStmarysswarrow305),
]);

export const methods = {};
