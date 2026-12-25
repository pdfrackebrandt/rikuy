// Power-user UI/UX wave 376 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. txfonts southeast double arrow symbol notation ergonomics (src/ui/txSearrow376.js)
// 2. txfonts southwest double arrow symbol notation ergonomics (src/ui/txSwarrow376.js)
// 3. txfonts negated two head right arrow symbol notation ergonomics (src/ui/txntwoheadrightarrow376.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserttxSearrow376Edits, cycletxSearrow376Edits, opentxSearrow376Audit } from '../ui/txSearrow376.js';
import { inserttxSwarrow376Edits, cycletxSwarrow376Edits, opentxSwarrow376Audit } from '../ui/txSwarrow376.js';
import { insertTxntwoheadrightarrow376Edits, cycleTxntwoheadrightarrow376Edits, openTxntwoheadrightarrow376Audit } from '../ui/txntwoheadrightarrow376.js';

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
















// ---- 1. Txfonts Southeast Double Arrow Symbol --------------------

function runInserttxSearrow376(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxSearrow376Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-southeast-double-arrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Searrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxSearrow376(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxSearrow376Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts southeast double arrow symbol such as \\Searrow or \\searrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-southeast-double-arrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Southeast Double Arrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxSearrow376(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxSearrow376Audit(app, ctx.f);
}


// ---- 2. Txfonts Southwest Double Arrow Symbol --------------------

function runInserttxSwarrow376(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxSwarrow376Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-southwest-double-arrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Swarrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxSwarrow376(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxSwarrow376Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts southwest double arrow symbol such as \\Swarrow or \\swarrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-southwest-double-arrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Southwest Double Arrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxSwarrow376(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxSwarrow376Audit(app, ctx.f);
}


// ---- 3. Txfonts Negated Two Head Right Arrow Symbol --------------------

function runInsertTxntwoheadrightarrow376(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTxntwoheadrightarrow376Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-negated-two-head-right-arrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\ntwoheadrightarrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTxntwoheadrightarrow376(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTxntwoheadrightarrow376Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts negated two head right arrow symbol such as \\ntwoheadrightarrow or \\twoheadrightarrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-negated-two-head-right-arrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Negated Two Head Right Arrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTxntwoheadrightarrow376(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTxntwoheadrightarrow376Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-txfonts-southeast-double-arrow-symbol', 'Insert Txfonts Southeast Double Arrow Symbol',
    'Insert \\Searrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Searrow Insert', 'Txfonts Southeast Double Arrow Symbol Insert', 'Searrow Insert'], runInserttxSearrow376),
  cmd('cycle-txfonts-southeast-double-arrow-symbol-at-caret', 'Cycle Txfonts Southeast Double Arrow Symbol at Caret',
    'Cycle the txfonts southeast double arrow symbol at the caret between \\Searrow and \\searrow (adds \\usepackage{amssymb} when needed)',
    ['Searrow searrow Cycle', 'Txfonts Southeast Double Arrow Symbol Cycle', 'Searrow Cycle'], runCycletxSearrow376),
  cmd('audit-txfonts-southeast-double-arrow-symbol-notation', 'Audit Txfonts Southeast Double Arrow Symbol Notation',
    'Check math for pasted Unicode ⇘, and spelled-out "txfonts southeast double arrow symbol" / "txfonts southeast double arrow", with Jump buttons (read-only)',
    ['Unicode Txfonts Southeast Double Arrow Symbol Check', 'Spelled Txfonts Southeast Double Arrow Symbol Check', 'Searrow Check'], runAudittxSearrow376),
  cmd('insert-txfonts-southwest-double-arrow-symbol', 'Insert Txfonts Southwest Double Arrow Symbol',
    'Insert \\Swarrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Swarrow Insert', 'Txfonts Southwest Double Arrow Symbol Insert', 'Swarrow Insert'], runInserttxSwarrow376),
  cmd('cycle-txfonts-southwest-double-arrow-symbol-at-caret', 'Cycle Txfonts Southwest Double Arrow Symbol at Caret',
    'Cycle the txfonts southwest double arrow symbol at the caret between \\Swarrow and \\swarrow (adds \\usepackage{amssymb} when needed)',
    ['Swarrow swarrow Cycle', 'Txfonts Southwest Double Arrow Symbol Cycle', 'Swarrow Cycle'], runCycletxSwarrow376),
  cmd('audit-txfonts-southwest-double-arrow-symbol-notation', 'Audit Txfonts Southwest Double Arrow Symbol Notation',
    'Check math for pasted Unicode ⇙, and spelled-out "txfonts southwest double arrow symbol" / "txfonts southwest double arrow", with Jump buttons (read-only)',
    ['Unicode Txfonts Southwest Double Arrow Symbol Check', 'Spelled Txfonts Southwest Double Arrow Symbol Check', 'Swarrow Check'], runAudittxSwarrow376),
  cmd('insert-txfonts-negated-two-head-right-arrow-symbol', 'Insert Txfonts Negated Two Head Right Arrow Symbol',
    'Insert \\ntwoheadrightarrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['ntwoheadrightarrow Insert', 'Txfonts Negated Two Head Right Arrow Symbol Insert', 'ntwoheadrightarrow Insert'], runInsertTxntwoheadrightarrow376),
  cmd('cycle-txfonts-negated-two-head-right-arrow-symbol-at-caret', 'Cycle Txfonts Negated Two Head Right Arrow Symbol at Caret',
    'Cycle the txfonts negated two head right arrow symbol at the caret between \\ntwoheadrightarrow and \\twoheadrightarrow (adds \\usepackage{amssymb} when needed)',
    ['ntwoheadrightarrow twoheadrightarrow Cycle', 'Txfonts Negated Two Head Right Arrow Symbol Cycle', 'ntwoheadrightarrow Cycle'], runCycleTxntwoheadrightarrow376),
  cmd('audit-txfonts-negated-two-head-right-arrow-symbol-notation', 'Audit Txfonts Negated Two Head Right Arrow Symbol Notation',
    'Check math for pasted Unicode ↠, and spelled-out "txfonts negated two head right arrow symbol" / "txfonts negated two head right arrow", with Jump buttons (read-only)',
    ['Unicode Txfonts Negated Two Head Right Arrow Symbol Check', 'Spelled Txfonts Negated Two Head Right Arrow Symbol Check', 'ntwoheadrightarrow Check'], runAuditTxntwoheadrightarrow376),
]);

export const methods = {};
