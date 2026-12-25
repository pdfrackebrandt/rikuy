// Power-user UI/UX wave 384 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. txfonts upright nu symbol notation ergonomics (src/ui/txnuup384.js)
// 2. txfonts upright xi symbol notation ergonomics (src/ui/txxiup384.js)
// 3. txfonts upright pi symbol notation ergonomics (src/ui/txpiup384.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserttxnuup384Edits, cycletxnuup384Edits, opentxnuup384Audit } from '../ui/txnuup384.js';
import { inserttxxiup384Edits, cycletxxiup384Edits, opentxxiup384Audit } from '../ui/txxiup384.js';
import { insertTxpiup384Edits, cycleTxpiup384Edits, openTxpiup384Audit } from '../ui/txpiup384.js';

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
















// ---- 1. Txfonts Upright Nu Symbol --------------------

function runInserttxnuup384(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxnuup384Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-upright-nu-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\nuup' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxnuup384(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxnuup384Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts upright nu symbol such as \\nuup or \\nu.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-upright-nu-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Upright Nu Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxnuup384(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxnuup384Audit(app, ctx.f);
}


// ---- 2. Txfonts Upright Xi Symbol --------------------

function runInserttxxiup384(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxxiup384Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-upright-xi-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\xiup' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxxiup384(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxxiup384Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts upright xi symbol such as \\xiup or \\xi.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-upright-xi-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Upright Xi Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxxiup384(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxxiup384Audit(app, ctx.f);
}


// ---- 3. Txfonts Upright Pi Symbol --------------------

function runInsertTxpiup384(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTxpiup384Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-upright-pi-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\piup' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTxpiup384(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTxpiup384Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts upright pi symbol such as \\piup or \\pi.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-upright-pi-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Upright Pi Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTxpiup384(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTxpiup384Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-txfonts-upright-nu-symbol', 'Insert Txfonts Upright Nu Symbol',
    'Insert \\nuup at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['nuup Insert', 'Txfonts Upright Nu Symbol Insert', 'nuup Insert'], runInserttxnuup384),
  cmd('cycle-txfonts-upright-nu-symbol-at-caret', 'Cycle Txfonts Upright Nu Symbol at Caret',
    'Cycle the txfonts upright nu symbol at the caret between \\nuup and \\nu (adds \\usepackage{amssymb} when needed)',
    ['nuup nu Cycle', 'Txfonts Upright Nu Symbol Cycle', 'nuup Cycle'], runCycletxnuup384),
  cmd('audit-txfonts-upright-nu-symbol-notation', 'Audit Txfonts Upright Nu Symbol Notation',
    'Check math for pasted Unicode ν, and spelled-out "txfonts upright nu symbol" / "txfonts upright nu", with Jump buttons (read-only)',
    ['Unicode Txfonts Upright Nu Symbol Check', 'Spelled Txfonts Upright Nu Symbol Check', 'nuup Check'], runAudittxnuup384),
  cmd('insert-txfonts-upright-xi-symbol', 'Insert Txfonts Upright Xi Symbol',
    'Insert \\xiup at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['xiup Insert', 'Txfonts Upright Xi Symbol Insert', 'xiup Insert'], runInserttxxiup384),
  cmd('cycle-txfonts-upright-xi-symbol-at-caret', 'Cycle Txfonts Upright Xi Symbol at Caret',
    'Cycle the txfonts upright xi symbol at the caret between \\xiup and \\xi (adds \\usepackage{amssymb} when needed)',
    ['xiup xi Cycle', 'Txfonts Upright Xi Symbol Cycle', 'xiup Cycle'], runCycletxxiup384),
  cmd('audit-txfonts-upright-xi-symbol-notation', 'Audit Txfonts Upright Xi Symbol Notation',
    'Check math for pasted Unicode ξ, and spelled-out "txfonts upright xi symbol" / "txfonts upright xi", with Jump buttons (read-only)',
    ['Unicode Txfonts Upright Xi Symbol Check', 'Spelled Txfonts Upright Xi Symbol Check', 'xiup Check'], runAudittxxiup384),
  cmd('insert-txfonts-upright-pi-symbol', 'Insert Txfonts Upright Pi Symbol',
    'Insert \\piup at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['piup Insert', 'Txfonts Upright Pi Symbol Insert', 'piup Insert'], runInsertTxpiup384),
  cmd('cycle-txfonts-upright-pi-symbol-at-caret', 'Cycle Txfonts Upright Pi Symbol at Caret',
    'Cycle the txfonts upright pi symbol at the caret between \\piup and \\pi (adds \\usepackage{amssymb} when needed)',
    ['piup pi Cycle', 'Txfonts Upright Pi Symbol Cycle', 'piup Cycle'], runCycleTxpiup384),
  cmd('audit-txfonts-upright-pi-symbol-notation', 'Audit Txfonts Upright Pi Symbol Notation',
    'Check math for pasted Unicode π, and spelled-out "txfonts upright pi symbol" / "txfonts upright pi", with Jump buttons (read-only)',
    ['Unicode Txfonts Upright Pi Symbol Check', 'Spelled Txfonts Upright Pi Symbol Check', 'piup Check'], runAuditTxpiup384),
]);

export const methods = {};
