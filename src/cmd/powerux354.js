// Power-user UI/UX wave 354 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. txfonts mapped from symbol notation ergonomics (src/ui/txmappedfrom354.js)
// 2. txfonts double mapped from symbol notation ergonomics (src/ui/txmappedfromdouble354.js)
// 3. txfonts long mapped from symbol notation ergonomics (src/ui/txlongmappedfrom354.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserttxmappedfrom354Edits, cycletxmappedfrom354Edits, opentxmappedfrom354Audit } from '../ui/txmappedfrom354.js';
import { inserttxmappedfromdouble354Edits, cycletxmappedfromdouble354Edits, opentxmappedfromdouble354Audit } from '../ui/txmappedfromdouble354.js';
import { insertTxlongmappedfrom354Edits, cycleTxlongmappedfrom354Edits, openTxlongmappedfrom354Audit } from '../ui/txlongmappedfrom354.js';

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
















// ---- 1. Txfonts Mapped From Symbol --------------------

function runInserttxmappedfrom354(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxmappedfrom354Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-mapped-from-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\mappedfrom' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxmappedfrom354(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxmappedfrom354Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts mapped from symbol such as \\mappedfrom or \\mmapsto.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-mapped-from-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Mapped From Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxmappedfrom354(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxmappedfrom354Audit(app, ctx.f);
}


// ---- 2. Txfonts Double Mapped From Symbol --------------------

function runInserttxmappedfromdouble354(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxmappedfromdouble354Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-double-mapped-from-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Mappedfrom' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxmappedfromdouble354(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxmappedfromdouble354Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts double mapped from symbol such as \\Mappedfrom or \\Mmapsto.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-double-mapped-from-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Double Mapped From Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxmappedfromdouble354(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxmappedfromdouble354Audit(app, ctx.f);
}


// ---- 3. Txfonts Long Mapped From Symbol --------------------

function runInsertTxlongmappedfrom354(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTxlongmappedfrom354Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-long-mapped-from-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\longmappedfrom' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTxlongmappedfrom354(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTxlongmappedfrom354Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts long mapped from symbol such as \\longmappedfrom or \\mappedfrom.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-long-mapped-from-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Long Mapped From Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTxlongmappedfrom354(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTxlongmappedfrom354Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-txfonts-mapped-from-symbol', 'Insert Txfonts Mapped From Symbol',
    'Insert \\mappedfrom at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['mappedfrom Insert', 'Txfonts Mapped From Symbol Insert', 'mappedfrom Insert'], runInserttxmappedfrom354),
  cmd('cycle-txfonts-mapped-from-symbol-at-caret', 'Cycle Txfonts Mapped From Symbol at Caret',
    'Cycle the txfonts mapped from symbol at the caret between \\mappedfrom and \\mmapsto (adds \\usepackage{amssymb} when needed)',
    ['mappedfrom mmapsto Cycle', 'Txfonts Mapped From Symbol Cycle', 'mappedfrom Cycle'], runCycletxmappedfrom354),
  cmd('audit-txfonts-mapped-from-symbol-notation', 'Audit Txfonts Mapped From Symbol Notation',
    'Check math for pasted Unicode ↤, and spelled-out "txfonts mapped from symbol" / "txfonts mapped from", with Jump buttons (read-only)',
    ['Unicode Txfonts Mapped From Symbol Check', 'Spelled Txfonts Mapped From Symbol Check', 'mappedfrom Check'], runAudittxmappedfrom354),
  cmd('insert-txfonts-double-mapped-from-symbol', 'Insert Txfonts Double Mapped From Symbol',
    'Insert \\Mappedfrom at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Mappedfrom Insert', 'Txfonts Double Mapped From Symbol Insert', 'Mappedfrom Insert'], runInserttxmappedfromdouble354),
  cmd('cycle-txfonts-double-mapped-from-symbol-at-caret', 'Cycle Txfonts Double Mapped From Symbol at Caret',
    'Cycle the txfonts double mapped from symbol at the caret between \\Mappedfrom and \\Mmapsto (adds \\usepackage{amssymb} when needed)',
    ['Mappedfrom Mmapsto Cycle', 'Txfonts Double Mapped From Symbol Cycle', 'Mappedfrom Cycle'], runCycletxmappedfromdouble354),
  cmd('audit-txfonts-double-mapped-from-symbol-notation', 'Audit Txfonts Double Mapped From Symbol Notation',
    'Check math for pasted Unicode ⤆, and spelled-out "txfonts double mapped from symbol" / "txfonts double mapped from", with Jump buttons (read-only)',
    ['Unicode Txfonts Double Mapped From Symbol Check', 'Spelled Txfonts Double Mapped From Symbol Check', 'Mappedfrom Check'], runAudittxmappedfromdouble354),
  cmd('insert-txfonts-long-mapped-from-symbol', 'Insert Txfonts Long Mapped From Symbol',
    'Insert \\longmappedfrom at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['longmappedfrom Insert', 'Txfonts Long Mapped From Symbol Insert', 'longmappedfrom Insert'], runInsertTxlongmappedfrom354),
  cmd('cycle-txfonts-long-mapped-from-symbol-at-caret', 'Cycle Txfonts Long Mapped From Symbol at Caret',
    'Cycle the txfonts long mapped from symbol at the caret between \\longmappedfrom and \\mappedfrom (adds \\usepackage{amssymb} when needed)',
    ['longmappedfrom mappedfrom Cycle', 'Txfonts Long Mapped From Symbol Cycle', 'longmappedfrom Cycle'], runCycleTxlongmappedfrom354),
  cmd('audit-txfonts-long-mapped-from-symbol-notation', 'Audit Txfonts Long Mapped From Symbol Notation',
    'Check math for pasted Unicode ⟻, and spelled-out "txfonts long mapped from symbol" / "txfonts long mapped from", with Jump buttons (read-only)',
    ['Unicode Txfonts Long Mapped From Symbol Check', 'Spelled Txfonts Long Mapped From Symbol Check', 'longmappedfrom Check'], runAuditTxlongmappedfrom354),
]);

export const methods = {};
