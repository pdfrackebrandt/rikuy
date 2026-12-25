// Power-user UI/UX wave 357 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. txfonts long multi mapped from symbol notation ergonomics (src/ui/txlongmmapfrom357.js)
// 2. txfonts long multi double mapped from symbol notation ergonomics (src/ui/txlongmmapfromdouble357.js)
// 3. txfonts long multi mapped to symbol notation ergonomics (src/ui/txlongmmapto357.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserttxlongmmapfrom357Edits, cycletxlongmmapfrom357Edits, opentxlongmmapfrom357Audit } from '../ui/txlongmmapfrom357.js';
import { inserttxlongmmapfromdouble357Edits, cycletxlongmmapfromdouble357Edits, opentxlongmmapfromdouble357Audit } from '../ui/txlongmmapfromdouble357.js';
import { insertTxlongmmapto357Edits, cycleTxlongmmapto357Edits, openTxlongmmapto357Audit } from '../ui/txlongmmapto357.js';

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
















// ---- 1. Txfonts Long Multi Mapped From Symbol --------------------

function runInserttxlongmmapfrom357(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxlongmmapfrom357Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-long-multi-mapped-from-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\longmmappedfrom' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxlongmmapfrom357(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxlongmmapfrom357Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts long multi mapped from symbol such as \\longmmappedfrom or \\longmmapsto.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-long-multi-mapped-from-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Long Multi Mapped From Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxlongmmapfrom357(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxlongmmapfrom357Audit(app, ctx.f);
}


// ---- 2. Txfonts Long Multi Double Mapped From Symbol --------------------

function runInserttxlongmmapfromdouble357(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxlongmmapfromdouble357Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-long-multi-double-mapped-from-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Longmmappedfrom' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxlongmmapfromdouble357(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxlongmmapfromdouble357Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts long multi double mapped from symbol such as \\Longmmappedfrom or \\Longmmapsto.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-long-multi-double-mapped-from-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Long Multi Double Mapped From Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxlongmmapfromdouble357(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxlongmmapfromdouble357Audit(app, ctx.f);
}


// ---- 3. Txfonts Long Multi Mapped To Symbol --------------------

function runInsertTxlongmmapto357(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTxlongmmapto357Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-long-multi-mapped-to-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\longmmapsto' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTxlongmmapto357(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTxlongmmapto357Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts long multi mapped to symbol such as \\longmmapsto or \\longmmappedfrom.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-long-multi-mapped-to-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Long Multi Mapped To Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTxlongmmapto357(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTxlongmmapto357Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-txfonts-long-multi-mapped-from-symbol', 'Insert Txfonts Long Multi Mapped From Symbol',
    'Insert \\longmmappedfrom at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['longmmappedfrom Insert', 'Txfonts Long Multi Mapped From Symbol Insert', 'longmmappedfrom Insert'], runInserttxlongmmapfrom357),
  cmd('cycle-txfonts-long-multi-mapped-from-symbol-at-caret', 'Cycle Txfonts Long Multi Mapped From Symbol at Caret',
    'Cycle the txfonts long multi mapped from symbol at the caret between \\longmmappedfrom and \\longmmapsto (adds \\usepackage{amssymb} when needed)',
    ['longmmappedfrom longmmapsto Cycle', 'Txfonts Long Multi Mapped From Symbol Cycle', 'longmmappedfrom Cycle'], runCycletxlongmmapfrom357),
  cmd('audit-txfonts-long-multi-mapped-from-symbol-notation', 'Audit Txfonts Long Multi Mapped From Symbol Notation',
    'Check math for pasted Unicode ⟻, and spelled-out "txfonts long multi mapped from symbol" / "txfonts long multi mapped from", with Jump buttons (read-only)',
    ['Unicode Txfonts Long Multi Mapped From Symbol Check', 'Spelled Txfonts Long Multi Mapped From Symbol Check', 'longmmappedfrom Check'], runAudittxlongmmapfrom357),
  cmd('insert-txfonts-long-multi-double-mapped-from-symbol', 'Insert Txfonts Long Multi Double Mapped From Symbol',
    'Insert \\Longmmappedfrom at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Longmmappedfrom Insert', 'Txfonts Long Multi Double Mapped From Symbol Insert', 'Longmmappedfrom Insert'], runInserttxlongmmapfromdouble357),
  cmd('cycle-txfonts-long-multi-double-mapped-from-symbol-at-caret', 'Cycle Txfonts Long Multi Double Mapped From Symbol at Caret',
    'Cycle the txfonts long multi double mapped from symbol at the caret between \\Longmmappedfrom and \\Longmmapsto (adds \\usepackage{amssymb} when needed)',
    ['Longmmappedfrom Longmmapsto Cycle', 'Txfonts Long Multi Double Mapped From Symbol Cycle', 'Longmmappedfrom Cycle'], runCycletxlongmmapfromdouble357),
  cmd('audit-txfonts-long-multi-double-mapped-from-symbol-notation', 'Audit Txfonts Long Multi Double Mapped From Symbol Notation',
    'Check math for pasted Unicode ⟽, and spelled-out "txfonts long multi double mapped from symbol" / "txfonts long multi double mapped from", with Jump buttons (read-only)',
    ['Unicode Txfonts Long Multi Double Mapped From Symbol Check', 'Spelled Txfonts Long Multi Double Mapped From Symbol Check', 'Longmmappedfrom Check'], runAudittxlongmmapfromdouble357),
  cmd('insert-txfonts-long-multi-mapped-to-symbol', 'Insert Txfonts Long Multi Mapped To Symbol',
    'Insert \\longmmapsto at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['longmmapsto Insert', 'Txfonts Long Multi Mapped To Symbol Insert', 'longmmapsto Insert'], runInsertTxlongmmapto357),
  cmd('cycle-txfonts-long-multi-mapped-to-symbol-at-caret', 'Cycle Txfonts Long Multi Mapped To Symbol at Caret',
    'Cycle the txfonts long multi mapped to symbol at the caret between \\longmmapsto and \\longmmappedfrom (adds \\usepackage{amssymb} when needed)',
    ['longmmapsto longmmappedfrom Cycle', 'Txfonts Long Multi Mapped To Symbol Cycle', 'longmmapsto Cycle'], runCycleTxlongmmapto357),
  cmd('audit-txfonts-long-multi-mapped-to-symbol-notation', 'Audit Txfonts Long Multi Mapped To Symbol Notation',
    'Check math for pasted Unicode ⟼, and spelled-out "txfonts long multi mapped to symbol" / "txfonts long multi mapped to", with Jump buttons (read-only)',
    ['Unicode Txfonts Long Multi Mapped To Symbol Check', 'Spelled Txfonts Long Multi Mapped To Symbol Check', 'longmmapsto Check'], runAuditTxlongmmapto357),
]);

export const methods = {};
