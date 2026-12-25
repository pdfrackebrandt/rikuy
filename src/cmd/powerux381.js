// Power-user UI/UX wave 381 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. txfonts upright delta symbol notation ergonomics (src/ui/txdeltaup381.js)
// 2. txfonts upright epsilon symbol notation ergonomics (src/ui/txepsilonup381.js)
// 3. txfonts upright zeta symbol notation ergonomics (src/ui/txzetaup381.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserttxdeltaup381Edits, cycletxdeltaup381Edits, opentxdeltaup381Audit } from '../ui/txdeltaup381.js';
import { inserttxepsilonup381Edits, cycletxepsilonup381Edits, opentxepsilonup381Audit } from '../ui/txepsilonup381.js';
import { insertTxzetaup381Edits, cycleTxzetaup381Edits, openTxzetaup381Audit } from '../ui/txzetaup381.js';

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
















// ---- 1. Txfonts Upright Delta Symbol --------------------

function runInserttxdeltaup381(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxdeltaup381Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-upright-delta-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\deltaup' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxdeltaup381(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxdeltaup381Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts upright delta symbol such as \\deltaup or \\delta.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-upright-delta-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Upright Delta Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxdeltaup381(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxdeltaup381Audit(app, ctx.f);
}


// ---- 2. Txfonts Upright Epsilon Symbol --------------------

function runInserttxepsilonup381(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxepsilonup381Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-upright-epsilon-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\epsilonup' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxepsilonup381(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxepsilonup381Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts upright epsilon symbol such as \\epsilonup or \\epsilon.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-upright-epsilon-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Upright Epsilon Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxepsilonup381(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxepsilonup381Audit(app, ctx.f);
}


// ---- 3. Txfonts Upright Zeta Symbol --------------------

function runInsertTxzetaup381(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTxzetaup381Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-upright-zeta-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\zetaup' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTxzetaup381(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTxzetaup381Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts upright zeta symbol such as \\zetaup or \\zeta.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-upright-zeta-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Upright Zeta Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTxzetaup381(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTxzetaup381Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-txfonts-upright-delta-symbol', 'Insert Txfonts Upright Delta Symbol',
    'Insert \\deltaup at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['deltaup Insert', 'Txfonts Upright Delta Symbol Insert', 'deltaup Insert'], runInserttxdeltaup381),
  cmd('cycle-txfonts-upright-delta-symbol-at-caret', 'Cycle Txfonts Upright Delta Symbol at Caret',
    'Cycle the txfonts upright delta symbol at the caret between \\deltaup and \\delta (adds \\usepackage{amssymb} when needed)',
    ['deltaup delta Cycle', 'Txfonts Upright Delta Symbol Cycle', 'deltaup Cycle'], runCycletxdeltaup381),
  cmd('audit-txfonts-upright-delta-symbol-notation', 'Audit Txfonts Upright Delta Symbol Notation',
    'Check math for pasted Unicode δ, and spelled-out "txfonts upright delta symbol" / "txfonts upright delta", with Jump buttons (read-only)',
    ['Unicode Txfonts Upright Delta Symbol Check', 'Spelled Txfonts Upright Delta Symbol Check', 'deltaup Check'], runAudittxdeltaup381),
  cmd('insert-txfonts-upright-epsilon-symbol', 'Insert Txfonts Upright Epsilon Symbol',
    'Insert \\epsilonup at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['epsilonup Insert', 'Txfonts Upright Epsilon Symbol Insert', 'epsilonup Insert'], runInserttxepsilonup381),
  cmd('cycle-txfonts-upright-epsilon-symbol-at-caret', 'Cycle Txfonts Upright Epsilon Symbol at Caret',
    'Cycle the txfonts upright epsilon symbol at the caret between \\epsilonup and \\epsilon (adds \\usepackage{amssymb} when needed)',
    ['epsilonup epsilon Cycle', 'Txfonts Upright Epsilon Symbol Cycle', 'epsilonup Cycle'], runCycletxepsilonup381),
  cmd('audit-txfonts-upright-epsilon-symbol-notation', 'Audit Txfonts Upright Epsilon Symbol Notation',
    'Check math for pasted Unicode ϵ, and spelled-out "txfonts upright epsilon symbol" / "txfonts upright epsilon", with Jump buttons (read-only)',
    ['Unicode Txfonts Upright Epsilon Symbol Check', 'Spelled Txfonts Upright Epsilon Symbol Check', 'epsilonup Check'], runAudittxepsilonup381),
  cmd('insert-txfonts-upright-zeta-symbol', 'Insert Txfonts Upright Zeta Symbol',
    'Insert \\zetaup at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['zetaup Insert', 'Txfonts Upright Zeta Symbol Insert', 'zetaup Insert'], runInsertTxzetaup381),
  cmd('cycle-txfonts-upright-zeta-symbol-at-caret', 'Cycle Txfonts Upright Zeta Symbol at Caret',
    'Cycle the txfonts upright zeta symbol at the caret between \\zetaup and \\zeta (adds \\usepackage{amssymb} when needed)',
    ['zetaup zeta Cycle', 'Txfonts Upright Zeta Symbol Cycle', 'zetaup Cycle'], runCycleTxzetaup381),
  cmd('audit-txfonts-upright-zeta-symbol-notation', 'Audit Txfonts Upright Zeta Symbol Notation',
    'Check math for pasted Unicode ζ, and spelled-out "txfonts upright zeta symbol" / "txfonts upright zeta", with Jump buttons (read-only)',
    ['Unicode Txfonts Upright Zeta Symbol Check', 'Spelled Txfonts Upright Zeta Symbol Check', 'zetaup Check'], runAuditTxzetaup381),
]);

export const methods = {};
