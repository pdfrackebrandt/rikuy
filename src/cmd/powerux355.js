// Power-user UI/UX wave 355 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. txfonts long double mapped from symbol notation ergonomics (src/ui/txlongmappedfromdouble355.js)
// 2. txfonts multi mapped from symbol notation ergonomics (src/ui/txmmapfrom355.js)
// 3. txfonts multi double mapped from symbol notation ergonomics (src/ui/txmmapfromdouble355.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserttxlongmappedfromdouble355Edits, cycletxlongmappedfromdouble355Edits, opentxlongmappedfromdouble355Audit } from '../ui/txlongmappedfromdouble355.js';
import { inserttxmmapfrom355Edits, cycletxmmapfrom355Edits, opentxmmapfrom355Audit } from '../ui/txmmapfrom355.js';
import { insertTxmmapfromdouble355Edits, cycleTxmmapfromdouble355Edits, openTxmmapfromdouble355Audit } from '../ui/txmmapfromdouble355.js';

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
















// ---- 1. Txfonts Long Double Mapped From Symbol --------------------

function runInserttxlongmappedfromdouble355(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxlongmappedfromdouble355Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-long-double-mapped-from-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Longmappedfrom' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxlongmappedfromdouble355(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxlongmappedfromdouble355Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts long double mapped from symbol such as \\Longmappedfrom or \\Mappedfrom.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-long-double-mapped-from-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Long Double Mapped From Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxlongmappedfromdouble355(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxlongmappedfromdouble355Audit(app, ctx.f);
}


// ---- 2. Txfonts Multi Mapped From Symbol --------------------

function runInserttxmmapfrom355(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxmmapfrom355Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-multi-mapped-from-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\mmappedfrom' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxmmapfrom355(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxmmapfrom355Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts multi mapped from symbol such as \\mmappedfrom or \\mmapsto.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-multi-mapped-from-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Multi Mapped From Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxmmapfrom355(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxmmapfrom355Audit(app, ctx.f);
}


// ---- 3. Txfonts Multi Double Mapped From Symbol --------------------

function runInsertTxmmapfromdouble355(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTxmmapfromdouble355Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-multi-double-mapped-from-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Mmappedfrom' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTxmmapfromdouble355(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTxmmapfromdouble355Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts multi double mapped from symbol such as \\Mmappedfrom or \\Mmapsto.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-multi-double-mapped-from-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Multi Double Mapped From Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTxmmapfromdouble355(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTxmmapfromdouble355Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-txfonts-long-double-mapped-from-symbol', 'Insert Txfonts Long Double Mapped From Symbol',
    'Insert \\Longmappedfrom at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Longmappedfrom Insert', 'Txfonts Long Double Mapped From Symbol Insert', 'Longmappedfrom Insert'], runInserttxlongmappedfromdouble355),
  cmd('cycle-txfonts-long-double-mapped-from-symbol-at-caret', 'Cycle Txfonts Long Double Mapped From Symbol at Caret',
    'Cycle the txfonts long double mapped from symbol at the caret between \\Longmappedfrom and \\Mappedfrom (adds \\usepackage{amssymb} when needed)',
    ['Longmappedfrom Mappedfrom Cycle', 'Txfonts Long Double Mapped From Symbol Cycle', 'Longmappedfrom Cycle'], runCycletxlongmappedfromdouble355),
  cmd('audit-txfonts-long-double-mapped-from-symbol-notation', 'Audit Txfonts Long Double Mapped From Symbol Notation',
    'Check math for pasted Unicode ⟽, and spelled-out "txfonts long double mapped from symbol" / "txfonts long double mapped from", with Jump buttons (read-only)',
    ['Unicode Txfonts Long Double Mapped From Symbol Check', 'Spelled Txfonts Long Double Mapped From Symbol Check', 'Longmappedfrom Check'], runAudittxlongmappedfromdouble355),
  cmd('insert-txfonts-multi-mapped-from-symbol', 'Insert Txfonts Multi Mapped From Symbol',
    'Insert \\mmappedfrom at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['mmappedfrom Insert', 'Txfonts Multi Mapped From Symbol Insert', 'mmappedfrom Insert'], runInserttxmmapfrom355),
  cmd('cycle-txfonts-multi-mapped-from-symbol-at-caret', 'Cycle Txfonts Multi Mapped From Symbol at Caret',
    'Cycle the txfonts multi mapped from symbol at the caret between \\mmappedfrom and \\mmapsto (adds \\usepackage{amssymb} when needed)',
    ['mmappedfrom mmapsto Cycle', 'Txfonts Multi Mapped From Symbol Cycle', 'mmappedfrom Cycle'], runCycletxmmapfrom355),
  cmd('audit-txfonts-multi-mapped-from-symbol-notation', 'Audit Txfonts Multi Mapped From Symbol Notation',
    'Check math for pasted Unicode ↤, and spelled-out "txfonts multi mapped from symbol" / "txfonts multi mapped from", with Jump buttons (read-only)',
    ['Unicode Txfonts Multi Mapped From Symbol Check', 'Spelled Txfonts Multi Mapped From Symbol Check', 'mmappedfrom Check'], runAudittxmmapfrom355),
  cmd('insert-txfonts-multi-double-mapped-from-symbol', 'Insert Txfonts Multi Double Mapped From Symbol',
    'Insert \\Mmappedfrom at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Mmappedfrom Insert', 'Txfonts Multi Double Mapped From Symbol Insert', 'Mmappedfrom Insert'], runInsertTxmmapfromdouble355),
  cmd('cycle-txfonts-multi-double-mapped-from-symbol-at-caret', 'Cycle Txfonts Multi Double Mapped From Symbol at Caret',
    'Cycle the txfonts multi double mapped from symbol at the caret between \\Mmappedfrom and \\Mmapsto (adds \\usepackage{amssymb} when needed)',
    ['Mmappedfrom Mmapsto Cycle', 'Txfonts Multi Double Mapped From Symbol Cycle', 'Mmappedfrom Cycle'], runCycleTxmmapfromdouble355),
  cmd('audit-txfonts-multi-double-mapped-from-symbol-notation', 'Audit Txfonts Multi Double Mapped From Symbol Notation',
    'Check math for pasted Unicode ⤆, and spelled-out "txfonts multi double mapped from symbol" / "txfonts multi double mapped from", with Jump buttons (read-only)',
    ['Unicode Txfonts Multi Double Mapped From Symbol Check', 'Spelled Txfonts Multi Double Mapped From Symbol Check', 'Mmappedfrom Check'], runAuditTxmmapfromdouble355),
]);

export const methods = {};
