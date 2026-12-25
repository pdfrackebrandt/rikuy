// Power-user UI/UX wave 382 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. txfonts upright eta symbol notation ergonomics (src/ui/txetaup382.js)
// 2. txfonts upright theta symbol notation ergonomics (src/ui/txthetaup382.js)
// 3. txfonts upright iota symbol notation ergonomics (src/ui/txiotaup382.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserttxetaup382Edits, cycletxetaup382Edits, opentxetaup382Audit } from '../ui/txetaup382.js';
import { inserttxthetaup382Edits, cycletxthetaup382Edits, opentxthetaup382Audit } from '../ui/txthetaup382.js';
import { insertTxiotaup382Edits, cycleTxiotaup382Edits, openTxiotaup382Audit } from '../ui/txiotaup382.js';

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
















// ---- 1. Txfonts Upright Eta Symbol --------------------

function runInserttxetaup382(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxetaup382Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-upright-eta-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\etaup' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxetaup382(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxetaup382Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts upright eta symbol such as \\etaup or \\eta.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-upright-eta-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Upright Eta Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxetaup382(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxetaup382Audit(app, ctx.f);
}


// ---- 2. Txfonts Upright Theta Symbol --------------------

function runInserttxthetaup382(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxthetaup382Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-upright-theta-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\thetaup' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxthetaup382(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxthetaup382Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts upright theta symbol such as \\thetaup or \\theta.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-upright-theta-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Upright Theta Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxthetaup382(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxthetaup382Audit(app, ctx.f);
}


// ---- 3. Txfonts Upright Iota Symbol --------------------

function runInsertTxiotaup382(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTxiotaup382Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-upright-iota-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\iotaup' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTxiotaup382(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTxiotaup382Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts upright iota symbol such as \\iotaup or \\iota.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-upright-iota-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Upright Iota Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTxiotaup382(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTxiotaup382Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-txfonts-upright-eta-symbol', 'Insert Txfonts Upright Eta Symbol',
    'Insert \\etaup at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['etaup Insert', 'Txfonts Upright Eta Symbol Insert', 'etaup Insert'], runInserttxetaup382),
  cmd('cycle-txfonts-upright-eta-symbol-at-caret', 'Cycle Txfonts Upright Eta Symbol at Caret',
    'Cycle the txfonts upright eta symbol at the caret between \\etaup and \\eta (adds \\usepackage{amssymb} when needed)',
    ['etaup eta Cycle', 'Txfonts Upright Eta Symbol Cycle', 'etaup Cycle'], runCycletxetaup382),
  cmd('audit-txfonts-upright-eta-symbol-notation', 'Audit Txfonts Upright Eta Symbol Notation',
    'Check math for pasted Unicode η, and spelled-out "txfonts upright eta symbol" / "txfonts upright eta", with Jump buttons (read-only)',
    ['Unicode Txfonts Upright Eta Symbol Check', 'Spelled Txfonts Upright Eta Symbol Check', 'etaup Check'], runAudittxetaup382),
  cmd('insert-txfonts-upright-theta-symbol', 'Insert Txfonts Upright Theta Symbol',
    'Insert \\thetaup at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['thetaup Insert', 'Txfonts Upright Theta Symbol Insert', 'thetaup Insert'], runInserttxthetaup382),
  cmd('cycle-txfonts-upright-theta-symbol-at-caret', 'Cycle Txfonts Upright Theta Symbol at Caret',
    'Cycle the txfonts upright theta symbol at the caret between \\thetaup and \\theta (adds \\usepackage{amssymb} when needed)',
    ['thetaup theta Cycle', 'Txfonts Upright Theta Symbol Cycle', 'thetaup Cycle'], runCycletxthetaup382),
  cmd('audit-txfonts-upright-theta-symbol-notation', 'Audit Txfonts Upright Theta Symbol Notation',
    'Check math for pasted Unicode θ, and spelled-out "txfonts upright theta symbol" / "txfonts upright theta", with Jump buttons (read-only)',
    ['Unicode Txfonts Upright Theta Symbol Check', 'Spelled Txfonts Upright Theta Symbol Check', 'thetaup Check'], runAudittxthetaup382),
  cmd('insert-txfonts-upright-iota-symbol', 'Insert Txfonts Upright Iota Symbol',
    'Insert \\iotaup at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['iotaup Insert', 'Txfonts Upright Iota Symbol Insert', 'iotaup Insert'], runInsertTxiotaup382),
  cmd('cycle-txfonts-upright-iota-symbol-at-caret', 'Cycle Txfonts Upright Iota Symbol at Caret',
    'Cycle the txfonts upright iota symbol at the caret between \\iotaup and \\iota (adds \\usepackage{amssymb} when needed)',
    ['iotaup iota Cycle', 'Txfonts Upright Iota Symbol Cycle', 'iotaup Cycle'], runCycleTxiotaup382),
  cmd('audit-txfonts-upright-iota-symbol-notation', 'Audit Txfonts Upright Iota Symbol Notation',
    'Check math for pasted Unicode ι, and spelled-out "txfonts upright iota symbol" / "txfonts upright iota", with Jump buttons (read-only)',
    ['Unicode Txfonts Upright Iota Symbol Check', 'Spelled Txfonts Upright Iota Symbol Check', 'iotaup Check'], runAuditTxiotaup382),
]);

export const methods = {};
