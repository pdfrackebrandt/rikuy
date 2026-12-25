// Power-user UI/UX wave 380 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. txfonts upright alpha symbol notation ergonomics (src/ui/txalphaup380.js)
// 2. txfonts upright beta symbol notation ergonomics (src/ui/txbetaup380.js)
// 3. txfonts upright gamma symbol notation ergonomics (src/ui/txgammaup380.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserttxalphaup380Edits, cycletxalphaup380Edits, opentxalphaup380Audit } from '../ui/txalphaup380.js';
import { inserttxbetaup380Edits, cycletxbetaup380Edits, opentxbetaup380Audit } from '../ui/txbetaup380.js';
import { insertTxgammaup380Edits, cycleTxgammaup380Edits, openTxgammaup380Audit } from '../ui/txgammaup380.js';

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
















// ---- 1. Txfonts Upright Alpha Symbol --------------------

function runInserttxalphaup380(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxalphaup380Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-upright-alpha-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\alphaup' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxalphaup380(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxalphaup380Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts upright alpha symbol such as \\alphaup or \\alpha.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-upright-alpha-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Upright Alpha Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxalphaup380(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxalphaup380Audit(app, ctx.f);
}


// ---- 2. Txfonts Upright Beta Symbol --------------------

function runInserttxbetaup380(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxbetaup380Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-upright-beta-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\betaup' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxbetaup380(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxbetaup380Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts upright beta symbol such as \\betaup or \\beta.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-upright-beta-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Upright Beta Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxbetaup380(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxbetaup380Audit(app, ctx.f);
}


// ---- 3. Txfonts Upright Gamma Symbol --------------------

function runInsertTxgammaup380(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTxgammaup380Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-upright-gamma-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\gammaup' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTxgammaup380(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTxgammaup380Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts upright gamma symbol such as \\gammaup or \\gamma.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-upright-gamma-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Upright Gamma Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTxgammaup380(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTxgammaup380Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-txfonts-upright-alpha-symbol', 'Insert Txfonts Upright Alpha Symbol',
    'Insert \\alphaup at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['alphaup Insert', 'Txfonts Upright Alpha Symbol Insert', 'alphaup Insert'], runInserttxalphaup380),
  cmd('cycle-txfonts-upright-alpha-symbol-at-caret', 'Cycle Txfonts Upright Alpha Symbol at Caret',
    'Cycle the txfonts upright alpha symbol at the caret between \\alphaup and \\alpha (adds \\usepackage{amssymb} when needed)',
    ['alphaup alpha Cycle', 'Txfonts Upright Alpha Symbol Cycle', 'alphaup Cycle'], runCycletxalphaup380),
  cmd('audit-txfonts-upright-alpha-symbol-notation', 'Audit Txfonts Upright Alpha Symbol Notation',
    'Check math for pasted Unicode α, and spelled-out "txfonts upright alpha symbol" / "txfonts upright alpha", with Jump buttons (read-only)',
    ['Unicode Txfonts Upright Alpha Symbol Check', 'Spelled Txfonts Upright Alpha Symbol Check', 'alphaup Check'], runAudittxalphaup380),
  cmd('insert-txfonts-upright-beta-symbol', 'Insert Txfonts Upright Beta Symbol',
    'Insert \\betaup at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['betaup Insert', 'Txfonts Upright Beta Symbol Insert', 'betaup Insert'], runInserttxbetaup380),
  cmd('cycle-txfonts-upright-beta-symbol-at-caret', 'Cycle Txfonts Upright Beta Symbol at Caret',
    'Cycle the txfonts upright beta symbol at the caret between \\betaup and \\beta (adds \\usepackage{amssymb} when needed)',
    ['betaup beta Cycle', 'Txfonts Upright Beta Symbol Cycle', 'betaup Cycle'], runCycletxbetaup380),
  cmd('audit-txfonts-upright-beta-symbol-notation', 'Audit Txfonts Upright Beta Symbol Notation',
    'Check math for pasted Unicode β, and spelled-out "txfonts upright beta symbol" / "txfonts upright beta", with Jump buttons (read-only)',
    ['Unicode Txfonts Upright Beta Symbol Check', 'Spelled Txfonts Upright Beta Symbol Check', 'betaup Check'], runAudittxbetaup380),
  cmd('insert-txfonts-upright-gamma-symbol', 'Insert Txfonts Upright Gamma Symbol',
    'Insert \\gammaup at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['gammaup Insert', 'Txfonts Upright Gamma Symbol Insert', 'gammaup Insert'], runInsertTxgammaup380),
  cmd('cycle-txfonts-upright-gamma-symbol-at-caret', 'Cycle Txfonts Upright Gamma Symbol at Caret',
    'Cycle the txfonts upright gamma symbol at the caret between \\gammaup and \\gamma (adds \\usepackage{amssymb} when needed)',
    ['gammaup gamma Cycle', 'Txfonts Upright Gamma Symbol Cycle', 'gammaup Cycle'], runCycleTxgammaup380),
  cmd('audit-txfonts-upright-gamma-symbol-notation', 'Audit Txfonts Upright Gamma Symbol Notation',
    'Check math for pasted Unicode γ, and spelled-out "txfonts upright gamma symbol" / "txfonts upright gamma", with Jump buttons (read-only)',
    ['Unicode Txfonts Upright Gamma Symbol Check', 'Spelled Txfonts Upright Gamma Symbol Check', 'gammaup Check'], runAuditTxgammaup380),
]);

export const methods = {};
