// Power-user UI/UX wave 359 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. txfonts circled dot right symbol notation ergonomics (src/ui/txcircleddotright359.js)
// 2. txfonts circle left symbol notation ergonomics (src/ui/txcircleleft359.js)
// 3. txfonts circle right symbol notation ergonomics (src/ui/txcircleright359.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserttxcircleddotright359Edits, cycletxcircleddotright359Edits, opentxcircleddotright359Audit } from '../ui/txcircleddotright359.js';
import { inserttxcircleleft359Edits, cycletxcircleleft359Edits, opentxcircleleft359Audit } from '../ui/txcircleleft359.js';
import { insertTxcircleright359Edits, cycleTxcircleright359Edits, openTxcircleright359Audit } from '../ui/txcircleright359.js';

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
















// ---- 1. Txfonts Circled Dot Right Symbol --------------------

function runInserttxcircleddotright359(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxcircleddotright359Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-circled-dot-right-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\circleddotright' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxcircleddotright359(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxcircleddotright359Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts circled dot right symbol such as \\circleddotright or \\circleddotleft.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-circled-dot-right-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Circled Dot Right Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxcircleddotright359(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxcircleddotright359Audit(app, ctx.f);
}


// ---- 2. Txfonts Circle Left Symbol --------------------

function runInserttxcircleleft359(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxcircleleft359Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-circle-left-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\circleleft' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxcircleleft359(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxcircleleft359Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts circle left symbol such as \\circleleft or \\circleright.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-circle-left-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Circle Left Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxcircleleft359(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxcircleleft359Audit(app, ctx.f);
}


// ---- 3. Txfonts Circle Right Symbol --------------------

function runInsertTxcircleright359(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTxcircleright359Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-circle-right-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\circleright' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTxcircleright359(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTxcircleright359Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts circle right symbol such as \\circleright or \\circleleft.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-circle-right-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Circle Right Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTxcircleright359(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTxcircleright359Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-txfonts-circled-dot-right-symbol', 'Insert Txfonts Circled Dot Right Symbol',
    'Insert \\circleddotright at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['circleddotright Insert', 'Txfonts Circled Dot Right Symbol Insert', 'circleddotright Insert'], runInserttxcircleddotright359),
  cmd('cycle-txfonts-circled-dot-right-symbol-at-caret', 'Cycle Txfonts Circled Dot Right Symbol at Caret',
    'Cycle the txfonts circled dot right symbol at the caret between \\circleddotright and \\circleddotleft (adds \\usepackage{amssymb} when needed)',
    ['circleddotright circleddotleft Cycle', 'Txfonts Circled Dot Right Symbol Cycle', 'circleddotright Cycle'], runCycletxcircleddotright359),
  cmd('audit-txfonts-circled-dot-right-symbol-notation', 'Audit Txfonts Circled Dot Right Symbol Notation',
    'Check math for pasted Unicode ⇴, and spelled-out "txfonts circled dot right symbol" / "txfonts circled dot right", with Jump buttons (read-only)',
    ['Unicode Txfonts Circled Dot Right Symbol Check', 'Spelled Txfonts Circled Dot Right Symbol Check', 'circleddotright Check'], runAudittxcircleddotright359),
  cmd('insert-txfonts-circle-left-symbol', 'Insert Txfonts Circle Left Symbol',
    'Insert \\circleleft at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['circleleft Insert', 'Txfonts Circle Left Symbol Insert', 'circleleft Insert'], runInserttxcircleleft359),
  cmd('cycle-txfonts-circle-left-symbol-at-caret', 'Cycle Txfonts Circle Left Symbol at Caret',
    'Cycle the txfonts circle left symbol at the caret between \\circleleft and \\circleright (adds \\usepackage{amssymb} when needed)',
    ['circleleft circleright Cycle', 'Txfonts Circle Left Symbol Cycle', 'circleleft Cycle'], runCycletxcircleleft359),
  cmd('audit-txfonts-circle-left-symbol-notation', 'Audit Txfonts Circle Left Symbol Notation',
    'Check math for pasted Unicode ⮈, and spelled-out "txfonts circle left symbol" / "txfonts circle left", with Jump buttons (read-only)',
    ['Unicode Txfonts Circle Left Symbol Check', 'Spelled Txfonts Circle Left Symbol Check', 'circleleft Check'], runAudittxcircleleft359),
  cmd('insert-txfonts-circle-right-symbol', 'Insert Txfonts Circle Right Symbol',
    'Insert \\circleright at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['circleright Insert', 'Txfonts Circle Right Symbol Insert', 'circleright Insert'], runInsertTxcircleright359),
  cmd('cycle-txfonts-circle-right-symbol-at-caret', 'Cycle Txfonts Circle Right Symbol at Caret',
    'Cycle the txfonts circle right symbol at the caret between \\circleright and \\circleleft (adds \\usepackage{amssymb} when needed)',
    ['circleright circleleft Cycle', 'Txfonts Circle Right Symbol Cycle', 'circleright Cycle'], runCycleTxcircleright359),
  cmd('audit-txfonts-circle-right-symbol-notation', 'Audit Txfonts Circle Right Symbol Notation',
    'Check math for pasted Unicode ⮊, and spelled-out "txfonts circle right symbol" / "txfonts circle right", with Jump buttons (read-only)',
    ['Unicode Txfonts Circle Right Symbol Check', 'Spelled Txfonts Circle Right Symbol Check', 'circleright Check'], runAuditTxcircleright359),
]);

export const methods = {};
