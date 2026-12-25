// Power-user UI/UX wave 371 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. txfonts strict if symbol notation ergonomics (src/ui/txstrictif371.js)
// 2. txfonts strict fi symbol notation ergonomics (src/ui/txstrictfi371.js)
// 3. txfonts strict iff symbol notation ergonomics (src/ui/txstrictiff371.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserttxstrictif371Edits, cycletxstrictif371Edits, opentxstrictif371Audit } from '../ui/txstrictif371.js';
import { inserttxstrictfi371Edits, cycletxstrictfi371Edits, opentxstrictfi371Audit } from '../ui/txstrictfi371.js';
import { insertTxstrictiff371Edits, cycleTxstrictiff371Edits, openTxstrictiff371Audit } from '../ui/txstrictiff371.js';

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
















// ---- 1. Txfonts Strict If Symbol --------------------

function runInserttxstrictif371(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxstrictif371Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-strict-if-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\strictif' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxstrictif371(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxstrictif371Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts strict if symbol such as \\strictif or \\strictfi.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-strict-if-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Strict If Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxstrictif371(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxstrictif371Audit(app, ctx.f);
}


// ---- 2. Txfonts Strict Fi Symbol --------------------

function runInserttxstrictfi371(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxstrictfi371Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-strict-fi-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\strictfi' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxstrictfi371(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxstrictfi371Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts strict fi symbol such as \\strictfi or \\strictif.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-strict-fi-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Strict Fi Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxstrictfi371(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxstrictfi371Audit(app, ctx.f);
}


// ---- 3. Txfonts Strict Iff Symbol --------------------

function runInsertTxstrictiff371(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTxstrictiff371Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-strict-iff-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\strictiff' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTxstrictiff371(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTxstrictiff371Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts strict iff symbol such as \\strictiff or \\strictif.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-strict-iff-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Strict Iff Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTxstrictiff371(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTxstrictiff371Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-txfonts-strict-if-symbol', 'Insert Txfonts Strict If Symbol',
    'Insert \\strictif at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['strictif Insert', 'Txfonts Strict If Symbol Insert', 'strictif Insert'], runInserttxstrictif371),
  cmd('cycle-txfonts-strict-if-symbol-at-caret', 'Cycle Txfonts Strict If Symbol at Caret',
    'Cycle the txfonts strict if symbol at the caret between \\strictif and \\strictfi (adds \\usepackage{amssymb} when needed)',
    ['strictif strictfi Cycle', 'Txfonts Strict If Symbol Cycle', 'strictif Cycle'], runCycletxstrictif371),
  cmd('audit-txfonts-strict-if-symbol-notation', 'Audit Txfonts Strict If Symbol Notation',
    'Check math for pasted Unicode ⥽, and spelled-out "txfonts strict if symbol" / "txfonts strict if", with Jump buttons (read-only)',
    ['Unicode Txfonts Strict If Symbol Check', 'Spelled Txfonts Strict If Symbol Check', 'strictif Check'], runAudittxstrictif371),
  cmd('insert-txfonts-strict-fi-symbol', 'Insert Txfonts Strict Fi Symbol',
    'Insert \\strictfi at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['strictfi Insert', 'Txfonts Strict Fi Symbol Insert', 'strictfi Insert'], runInserttxstrictfi371),
  cmd('cycle-txfonts-strict-fi-symbol-at-caret', 'Cycle Txfonts Strict Fi Symbol at Caret',
    'Cycle the txfonts strict fi symbol at the caret between \\strictfi and \\strictif (adds \\usepackage{amssymb} when needed)',
    ['strictfi strictif Cycle', 'Txfonts Strict Fi Symbol Cycle', 'strictfi Cycle'], runCycletxstrictfi371),
  cmd('audit-txfonts-strict-fi-symbol-notation', 'Audit Txfonts Strict Fi Symbol Notation',
    'Check math for pasted Unicode ⥼, and spelled-out "txfonts strict fi symbol" / "txfonts strict fi", with Jump buttons (read-only)',
    ['Unicode Txfonts Strict Fi Symbol Check', 'Spelled Txfonts Strict Fi Symbol Check', 'strictfi Check'], runAudittxstrictfi371),
  cmd('insert-txfonts-strict-iff-symbol', 'Insert Txfonts Strict Iff Symbol',
    'Insert \\strictiff at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['strictiff Insert', 'Txfonts Strict Iff Symbol Insert', 'strictiff Insert'], runInsertTxstrictiff371),
  cmd('cycle-txfonts-strict-iff-symbol-at-caret', 'Cycle Txfonts Strict Iff Symbol at Caret',
    'Cycle the txfonts strict iff symbol at the caret between \\strictiff and \\strictif (adds \\usepackage{amssymb} when needed)',
    ['strictiff strictif Cycle', 'Txfonts Strict Iff Symbol Cycle', 'strictiff Cycle'], runCycleTxstrictiff371),
  cmd('audit-txfonts-strict-iff-symbol-notation', 'Audit Txfonts Strict Iff Symbol Notation',
    'Check math for pasted Unicode ⥼⥽, and spelled-out "txfonts strict iff symbol" / "txfonts strict iff", with Jump buttons (read-only)',
    ['Unicode Txfonts Strict Iff Symbol Check', 'Spelled Txfonts Strict Iff Symbol Check', 'strictiff Check'], runAuditTxstrictiff371),
]);

export const methods = {};
