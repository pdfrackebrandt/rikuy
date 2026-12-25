// Power-user UI/UX wave 356 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. txfonts multi mapped to symbol notation ergonomics (src/ui/txmmapto356.js)
// 2. txfonts multi double mapped to symbol notation ergonomics (src/ui/txmmaptodouble356.js)
// 3. txfonts mapped to symbol notation ergonomics (src/ui/txmapsto356.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserttxmmapto356Edits, cycletxmmapto356Edits, opentxmmapto356Audit } from '../ui/txmmapto356.js';
import { inserttxmmaptodouble356Edits, cycletxmmaptodouble356Edits, opentxmmaptodouble356Audit } from '../ui/txmmaptodouble356.js';
import { insertTxmapsto356Edits, cycleTxmapsto356Edits, openTxmapsto356Audit } from '../ui/txmapsto356.js';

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
















// ---- 1. Txfonts Multi Mapped To Symbol --------------------

function runInserttxmmapto356(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxmmapto356Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-multi-mapped-to-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\mmapsto' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxmmapto356(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxmmapto356Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts multi mapped to symbol such as \\mmapsto or \\mmappedfrom.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-multi-mapped-to-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Multi Mapped To Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxmmapto356(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxmmapto356Audit(app, ctx.f);
}


// ---- 2. Txfonts Multi Double Mapped To Symbol --------------------

function runInserttxmmaptodouble356(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxmmaptodouble356Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-multi-double-mapped-to-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Mmapsto' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxmmaptodouble356(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxmmaptodouble356Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts multi double mapped to symbol such as \\Mmapsto or \\Mmappedfrom.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-multi-double-mapped-to-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Multi Double Mapped To Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxmmaptodouble356(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxmmaptodouble356Audit(app, ctx.f);
}


// ---- 3. Txfonts Mapped To Symbol --------------------

function runInsertTxmapsto356(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTxmapsto356Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-mapped-to-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Mapsto' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTxmapsto356(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTxmapsto356Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts mapped to symbol such as \\Mapsto or \\mapsto.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-mapped-to-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Mapped To Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTxmapsto356(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTxmapsto356Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-txfonts-multi-mapped-to-symbol', 'Insert Txfonts Multi Mapped To Symbol',
    'Insert \\mmapsto at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['mmapsto Insert', 'Txfonts Multi Mapped To Symbol Insert', 'mmapsto Insert'], runInserttxmmapto356),
  cmd('cycle-txfonts-multi-mapped-to-symbol-at-caret', 'Cycle Txfonts Multi Mapped To Symbol at Caret',
    'Cycle the txfonts multi mapped to symbol at the caret between \\mmapsto and \\mmappedfrom (adds \\usepackage{amssymb} when needed)',
    ['mmapsto mmappedfrom Cycle', 'Txfonts Multi Mapped To Symbol Cycle', 'mmapsto Cycle'], runCycletxmmapto356),
  cmd('audit-txfonts-multi-mapped-to-symbol-notation', 'Audit Txfonts Multi Mapped To Symbol Notation',
    'Check math for pasted Unicode ↦, and spelled-out "txfonts multi mapped to symbol" / "txfonts multi mapped to", with Jump buttons (read-only)',
    ['Unicode Txfonts Multi Mapped To Symbol Check', 'Spelled Txfonts Multi Mapped To Symbol Check', 'mmapsto Check'], runAudittxmmapto356),
  cmd('insert-txfonts-multi-double-mapped-to-symbol', 'Insert Txfonts Multi Double Mapped To Symbol',
    'Insert \\Mmapsto at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Mmapsto Insert', 'Txfonts Multi Double Mapped To Symbol Insert', 'Mmapsto Insert'], runInserttxmmaptodouble356),
  cmd('cycle-txfonts-multi-double-mapped-to-symbol-at-caret', 'Cycle Txfonts Multi Double Mapped To Symbol at Caret',
    'Cycle the txfonts multi double mapped to symbol at the caret between \\Mmapsto and \\Mmappedfrom (adds \\usepackage{amssymb} when needed)',
    ['Mmapsto Mmappedfrom Cycle', 'Txfonts Multi Double Mapped To Symbol Cycle', 'Mmapsto Cycle'], runCycletxmmaptodouble356),
  cmd('audit-txfonts-multi-double-mapped-to-symbol-notation', 'Audit Txfonts Multi Double Mapped To Symbol Notation',
    'Check math for pasted Unicode ⤇, and spelled-out "txfonts multi double mapped to symbol" / "txfonts multi double mapped to", with Jump buttons (read-only)',
    ['Unicode Txfonts Multi Double Mapped To Symbol Check', 'Spelled Txfonts Multi Double Mapped To Symbol Check', 'Mmapsto Check'], runAudittxmmaptodouble356),
  cmd('insert-txfonts-mapped-to-symbol', 'Insert Txfonts Mapped To Symbol',
    'Insert \\Mapsto at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Mapsto Insert', 'Txfonts Mapped To Symbol Insert', 'Mapsto Insert'], runInsertTxmapsto356),
  cmd('cycle-txfonts-mapped-to-symbol-at-caret', 'Cycle Txfonts Mapped To Symbol at Caret',
    'Cycle the txfonts mapped to symbol at the caret between \\Mapsto and \\mapsto (adds \\usepackage{amssymb} when needed)',
    ['Mapsto mapsto Cycle', 'Txfonts Mapped To Symbol Cycle', 'Mapsto Cycle'], runCycleTxmapsto356),
  cmd('audit-txfonts-mapped-to-symbol-notation', 'Audit Txfonts Mapped To Symbol Notation',
    'Check math for pasted Unicode ⤇, and spelled-out "txfonts mapped to symbol" / "txfonts mapped to", with Jump buttons (read-only)',
    ['Unicode Txfonts Mapped To Symbol Check', 'Spelled Txfonts Mapped To Symbol Check', 'Mapsto Check'], runAuditTxmapsto356),
]);

export const methods = {};
