// Power-user UI/UX wave 383 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. txfonts upright kappa symbol notation ergonomics (src/ui/txkappaup383.js)
// 2. txfonts upright lambda symbol notation ergonomics (src/ui/txlambdaup383.js)
// 3. txfonts upright mu symbol notation ergonomics (src/ui/txmuup383.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserttxkappaup383Edits, cycletxkappaup383Edits, opentxkappaup383Audit } from '../ui/txkappaup383.js';
import { inserttxlambdaup383Edits, cycletxlambdaup383Edits, opentxlambdaup383Audit } from '../ui/txlambdaup383.js';
import { insertTxmuup383Edits, cycleTxmuup383Edits, openTxmuup383Audit } from '../ui/txmuup383.js';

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
















// ---- 1. Txfonts Upright Kappa Symbol --------------------

function runInserttxkappaup383(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxkappaup383Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-upright-kappa-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\kappaup' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxkappaup383(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxkappaup383Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts upright kappa symbol such as \\kappaup or \\kappa.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-upright-kappa-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Upright Kappa Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxkappaup383(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxkappaup383Audit(app, ctx.f);
}


// ---- 2. Txfonts Upright Lambda Symbol --------------------

function runInserttxlambdaup383(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxlambdaup383Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-upright-lambda-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\lambdaup' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxlambdaup383(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxlambdaup383Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts upright lambda symbol such as \\lambdaup or \\lambda.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-upright-lambda-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Upright Lambda Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxlambdaup383(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxlambdaup383Audit(app, ctx.f);
}


// ---- 3. Txfonts Upright Mu Symbol --------------------

function runInsertTxmuup383(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTxmuup383Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-upright-mu-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\muup' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTxmuup383(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTxmuup383Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts upright mu symbol such as \\muup or \\mu.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-upright-mu-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Upright Mu Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTxmuup383(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTxmuup383Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-txfonts-upright-kappa-symbol', 'Insert Txfonts Upright Kappa Symbol',
    'Insert \\kappaup at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['kappaup Insert', 'Txfonts Upright Kappa Symbol Insert', 'kappaup Insert'], runInserttxkappaup383),
  cmd('cycle-txfonts-upright-kappa-symbol-at-caret', 'Cycle Txfonts Upright Kappa Symbol at Caret',
    'Cycle the txfonts upright kappa symbol at the caret between \\kappaup and \\kappa (adds \\usepackage{amssymb} when needed)',
    ['kappaup kappa Cycle', 'Txfonts Upright Kappa Symbol Cycle', 'kappaup Cycle'], runCycletxkappaup383),
  cmd('audit-txfonts-upright-kappa-symbol-notation', 'Audit Txfonts Upright Kappa Symbol Notation',
    'Check math for pasted Unicode κ, and spelled-out "txfonts upright kappa symbol" / "txfonts upright kappa", with Jump buttons (read-only)',
    ['Unicode Txfonts Upright Kappa Symbol Check', 'Spelled Txfonts Upright Kappa Symbol Check', 'kappaup Check'], runAudittxkappaup383),
  cmd('insert-txfonts-upright-lambda-symbol', 'Insert Txfonts Upright Lambda Symbol',
    'Insert \\lambdaup at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['lambdaup Insert', 'Txfonts Upright Lambda Symbol Insert', 'lambdaup Insert'], runInserttxlambdaup383),
  cmd('cycle-txfonts-upright-lambda-symbol-at-caret', 'Cycle Txfonts Upright Lambda Symbol at Caret',
    'Cycle the txfonts upright lambda symbol at the caret between \\lambdaup and \\lambda (adds \\usepackage{amssymb} when needed)',
    ['lambdaup lambda Cycle', 'Txfonts Upright Lambda Symbol Cycle', 'lambdaup Cycle'], runCycletxlambdaup383),
  cmd('audit-txfonts-upright-lambda-symbol-notation', 'Audit Txfonts Upright Lambda Symbol Notation',
    'Check math for pasted Unicode λ, and spelled-out "txfonts upright lambda symbol" / "txfonts upright lambda", with Jump buttons (read-only)',
    ['Unicode Txfonts Upright Lambda Symbol Check', 'Spelled Txfonts Upright Lambda Symbol Check', 'lambdaup Check'], runAudittxlambdaup383),
  cmd('insert-txfonts-upright-mu-symbol', 'Insert Txfonts Upright Mu Symbol',
    'Insert \\muup at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['muup Insert', 'Txfonts Upright Mu Symbol Insert', 'muup Insert'], runInsertTxmuup383),
  cmd('cycle-txfonts-upright-mu-symbol-at-caret', 'Cycle Txfonts Upright Mu Symbol at Caret',
    'Cycle the txfonts upright mu symbol at the caret between \\muup and \\mu (adds \\usepackage{amssymb} when needed)',
    ['muup mu Cycle', 'Txfonts Upright Mu Symbol Cycle', 'muup Cycle'], runCycleTxmuup383),
  cmd('audit-txfonts-upright-mu-symbol-notation', 'Audit Txfonts Upright Mu Symbol Notation',
    'Check math for pasted Unicode μ, and spelled-out "txfonts upright mu symbol" / "txfonts upright mu", with Jump buttons (read-only)',
    ['Unicode Txfonts Upright Mu Symbol Check', 'Spelled Txfonts Upright Mu Symbol Check', 'muup Check'], runAuditTxmuup383),
]);

export const methods = {};
