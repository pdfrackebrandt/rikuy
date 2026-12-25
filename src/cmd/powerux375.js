// Power-user UI/UX wave 375 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. txfonts colon sim symbol notation ergonomics (src/ui/txcolonsim375.js)
// 2. txfonts northeast double arrow symbol notation ergonomics (src/ui/txNearrow375.js)
// 3. txfonts northwest double arrow symbol notation ergonomics (src/ui/txNwarrow375.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserttxcolonsim375Edits, cycletxcolonsim375Edits, opentxcolonsim375Audit } from '../ui/txcolonsim375.js';
import { inserttxNearrow375Edits, cycletxNearrow375Edits, opentxNearrow375Audit } from '../ui/txNearrow375.js';
import { insertTxNwarrow375Edits, cycleTxNwarrow375Edits, openTxNwarrow375Audit } from '../ui/txNwarrow375.js';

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
















// ---- 1. Txfonts Colon Sim Symbol --------------------

function runInserttxcolonsim375(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxcolonsim375Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-colon-sim-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\colonsim' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxcolonsim375(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxcolonsim375Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts colon sim symbol such as \\colonsim or \\sim.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-colon-sim-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Colon Sim Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxcolonsim375(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxcolonsim375Audit(app, ctx.f);
}


// ---- 2. Txfonts Northeast Double Arrow Symbol --------------------

function runInserttxNearrow375(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxNearrow375Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-northeast-double-arrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Nearrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxNearrow375(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxNearrow375Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts northeast double arrow symbol such as \\Nearrow or \\nearrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-northeast-double-arrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Northeast Double Arrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxNearrow375(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxNearrow375Audit(app, ctx.f);
}


// ---- 3. Txfonts Northwest Double Arrow Symbol --------------------

function runInsertTxNwarrow375(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTxNwarrow375Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-northwest-double-arrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Nwarrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTxNwarrow375(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTxNwarrow375Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts northwest double arrow symbol such as \\Nwarrow or \\nwarrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-northwest-double-arrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Northwest Double Arrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTxNwarrow375(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTxNwarrow375Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-txfonts-colon-sim-symbol', 'Insert Txfonts Colon Sim Symbol',
    'Insert \\colonsim at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['colonsim Insert', 'Txfonts Colon Sim Symbol Insert', 'colonsim Insert'], runInserttxcolonsim375),
  cmd('cycle-txfonts-colon-sim-symbol-at-caret', 'Cycle Txfonts Colon Sim Symbol at Caret',
    'Cycle the txfonts colon sim symbol at the caret between \\colonsim and \\sim (adds \\usepackage{amssymb} when needed)',
    ['colonsim sim Cycle', 'Txfonts Colon Sim Symbol Cycle', 'colonsim Cycle'], runCycletxcolonsim375),
  cmd('audit-txfonts-colon-sim-symbol-notation', 'Audit Txfonts Colon Sim Symbol Notation',
    'Check math for pasted Unicode ∼, and spelled-out "txfonts colon sim symbol" / "txfonts colon sim", with Jump buttons (read-only)',
    ['Unicode Txfonts Colon Sim Symbol Check', 'Spelled Txfonts Colon Sim Symbol Check', 'colonsim Check'], runAudittxcolonsim375),
  cmd('insert-txfonts-northeast-double-arrow-symbol', 'Insert Txfonts Northeast Double Arrow Symbol',
    'Insert \\Nearrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Nearrow Insert', 'Txfonts Northeast Double Arrow Symbol Insert', 'Nearrow Insert'], runInserttxNearrow375),
  cmd('cycle-txfonts-northeast-double-arrow-symbol-at-caret', 'Cycle Txfonts Northeast Double Arrow Symbol at Caret',
    'Cycle the txfonts northeast double arrow symbol at the caret between \\Nearrow and \\nearrow (adds \\usepackage{amssymb} when needed)',
    ['Nearrow nearrow Cycle', 'Txfonts Northeast Double Arrow Symbol Cycle', 'Nearrow Cycle'], runCycletxNearrow375),
  cmd('audit-txfonts-northeast-double-arrow-symbol-notation', 'Audit Txfonts Northeast Double Arrow Symbol Notation',
    'Check math for pasted Unicode ⇗, and spelled-out "txfonts northeast double arrow symbol" / "txfonts northeast double arrow", with Jump buttons (read-only)',
    ['Unicode Txfonts Northeast Double Arrow Symbol Check', 'Spelled Txfonts Northeast Double Arrow Symbol Check', 'Nearrow Check'], runAudittxNearrow375),
  cmd('insert-txfonts-northwest-double-arrow-symbol', 'Insert Txfonts Northwest Double Arrow Symbol',
    'Insert \\Nwarrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Nwarrow Insert', 'Txfonts Northwest Double Arrow Symbol Insert', 'Nwarrow Insert'], runInsertTxNwarrow375),
  cmd('cycle-txfonts-northwest-double-arrow-symbol-at-caret', 'Cycle Txfonts Northwest Double Arrow Symbol at Caret',
    'Cycle the txfonts northwest double arrow symbol at the caret between \\Nwarrow and \\nwarrow (adds \\usepackage{amssymb} when needed)',
    ['Nwarrow nwarrow Cycle', 'Txfonts Northwest Double Arrow Symbol Cycle', 'Nwarrow Cycle'], runCycleTxNwarrow375),
  cmd('audit-txfonts-northwest-double-arrow-symbol-notation', 'Audit Txfonts Northwest Double Arrow Symbol Notation',
    'Check math for pasted Unicode ⇖, and spelled-out "txfonts northwest double arrow symbol" / "txfonts northwest double arrow", with Jump buttons (read-only)',
    ['Unicode Txfonts Northwest Double Arrow Symbol Check', 'Spelled Txfonts Northwest Double Arrow Symbol Check', 'Nwarrow Check'], runAuditTxNwarrow375),
]);

export const methods = {};
