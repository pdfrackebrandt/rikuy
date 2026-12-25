// Power-user UI/UX wave 358 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. txfonts long multi double mapped to symbol notation ergonomics (src/ui/txlongmmaptodouble358.js)
// 2. txfonts circled bar symbol notation ergonomics (src/ui/txcircledbar358.js)
// 3. txfonts circled dot left symbol notation ergonomics (src/ui/txcircleddotleft358.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserttxlongmmaptodouble358Edits, cycletxlongmmaptodouble358Edits, opentxlongmmaptodouble358Audit } from '../ui/txlongmmaptodouble358.js';
import { inserttxcircledbar358Edits, cycletxcircledbar358Edits, opentxcircledbar358Audit } from '../ui/txcircledbar358.js';
import { insertTxcircleddotleft358Edits, cycleTxcircleddotleft358Edits, openTxcircleddotleft358Audit } from '../ui/txcircleddotleft358.js';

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
















// ---- 1. Txfonts Long Multi Double Mapped To Symbol --------------------

function runInserttxlongmmaptodouble358(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxlongmmaptodouble358Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-long-multi-double-mapped-to-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Longmmapsto' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxlongmmaptodouble358(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxlongmmaptodouble358Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts long multi double mapped to symbol such as \\Longmmapsto or \\Longmmappedfrom.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-long-multi-double-mapped-to-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Long Multi Double Mapped To Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxlongmmaptodouble358(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxlongmmaptodouble358Audit(app, ctx.f);
}


// ---- 2. Txfonts Circled Bar Symbol --------------------

function runInserttxcircledbar358(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxcircledbar358Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-circled-bar-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\circledbar' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxcircledbar358(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxcircledbar358Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts circled bar symbol such as \\circledbar or \\odot.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-circled-bar-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Circled Bar Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxcircledbar358(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxcircledbar358Audit(app, ctx.f);
}


// ---- 3. Txfonts Circled Dot Left Symbol --------------------

function runInsertTxcircleddotleft358(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTxcircleddotleft358Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-circled-dot-left-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\circleddotleft' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTxcircleddotleft358(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTxcircleddotleft358Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts circled dot left symbol such as \\circleddotleft or \\circleddotright.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-circled-dot-left-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Circled Dot Left Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTxcircleddotleft358(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTxcircleddotleft358Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-txfonts-long-multi-double-mapped-to-symbol', 'Insert Txfonts Long Multi Double Mapped To Symbol',
    'Insert \\Longmmapsto at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Longmmapsto Insert', 'Txfonts Long Multi Double Mapped To Symbol Insert', 'Longmmapsto Insert'], runInserttxlongmmaptodouble358),
  cmd('cycle-txfonts-long-multi-double-mapped-to-symbol-at-caret', 'Cycle Txfonts Long Multi Double Mapped To Symbol at Caret',
    'Cycle the txfonts long multi double mapped to symbol at the caret between \\Longmmapsto and \\Longmmappedfrom (adds \\usepackage{amssymb} when needed)',
    ['Longmmapsto Longmmappedfrom Cycle', 'Txfonts Long Multi Double Mapped To Symbol Cycle', 'Longmmapsto Cycle'], runCycletxlongmmaptodouble358),
  cmd('audit-txfonts-long-multi-double-mapped-to-symbol-notation', 'Audit Txfonts Long Multi Double Mapped To Symbol Notation',
    'Check math for pasted Unicode ⟾, and spelled-out "txfonts long multi double mapped to symbol" / "txfonts long multi double mapped to", with Jump buttons (read-only)',
    ['Unicode Txfonts Long Multi Double Mapped To Symbol Check', 'Spelled Txfonts Long Multi Double Mapped To Symbol Check', 'Longmmapsto Check'], runAudittxlongmmaptodouble358),
  cmd('insert-txfonts-circled-bar-symbol', 'Insert Txfonts Circled Bar Symbol',
    'Insert \\circledbar at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['circledbar Insert', 'Txfonts Circled Bar Symbol Insert', 'circledbar Insert'], runInserttxcircledbar358),
  cmd('cycle-txfonts-circled-bar-symbol-at-caret', 'Cycle Txfonts Circled Bar Symbol at Caret',
    'Cycle the txfonts circled bar symbol at the caret between \\circledbar and \\odot (adds \\usepackage{amssymb} when needed)',
    ['circledbar odot Cycle', 'Txfonts Circled Bar Symbol Cycle', 'circledbar Cycle'], runCycletxcircledbar358),
  cmd('audit-txfonts-circled-bar-symbol-notation', 'Audit Txfonts Circled Bar Symbol Notation',
    'Check math for pasted Unicode ⦶, and spelled-out "txfonts circled bar symbol" / "txfonts circled bar", with Jump buttons (read-only)',
    ['Unicode Txfonts Circled Bar Symbol Check', 'Spelled Txfonts Circled Bar Symbol Check', 'circledbar Check'], runAudittxcircledbar358),
  cmd('insert-txfonts-circled-dot-left-symbol', 'Insert Txfonts Circled Dot Left Symbol',
    'Insert \\circleddotleft at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['circleddotleft Insert', 'Txfonts Circled Dot Left Symbol Insert', 'circleddotleft Insert'], runInsertTxcircleddotleft358),
  cmd('cycle-txfonts-circled-dot-left-symbol-at-caret', 'Cycle Txfonts Circled Dot Left Symbol at Caret',
    'Cycle the txfonts circled dot left symbol at the caret between \\circleddotleft and \\circleddotright (adds \\usepackage{amssymb} when needed)',
    ['circleddotleft circleddotright Cycle', 'Txfonts Circled Dot Left Symbol Cycle', 'circleddotleft Cycle'], runCycleTxcircleddotleft358),
  cmd('audit-txfonts-circled-dot-left-symbol-notation', 'Audit Txfonts Circled Dot Left Symbol Notation',
    'Check math for pasted Unicode ⬰, and spelled-out "txfonts circled dot left symbol" / "txfonts circled dot left", with Jump buttons (read-only)',
    ['Unicode Txfonts Circled Dot Left Symbol Check', 'Spelled Txfonts Circled Dot Left Symbol Check', 'circleddotleft Check'], runAuditTxcircleddotleft358),
]);

export const methods = {};
