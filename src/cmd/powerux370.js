// Power-user UI/UX wave 370 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. txfonts variant product symbol notation ergonomics (src/ui/txvarprod370.js)
// 2. txfonts variant parallel symbol notation ergonomics (src/ui/txvarparallel370.js)
// 3. txfonts variant parallel inverse symbol notation ergonomics (src/ui/txvarparallelinv370.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserttxvarprod370Edits, cycletxvarprod370Edits, opentxvarprod370Audit } from '../ui/txvarprod370.js';
import { inserttxvarparallel370Edits, cycletxvarparallel370Edits, opentxvarparallel370Audit } from '../ui/txvarparallel370.js';
import { insertTxvarparallelinv370Edits, cycleTxvarparallelinv370Edits, openTxvarparallelinv370Audit } from '../ui/txvarparallelinv370.js';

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
















// ---- 1. Txfonts Variant Product Symbol --------------------

function runInserttxvarprod370(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxvarprod370Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-variant-product-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\varprod' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxvarprod370(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxvarprod370Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts variant product symbol such as \\varprod or \\prod.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-variant-product-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Variant Product Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxvarprod370(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxvarprod370Audit(app, ctx.f);
}


// ---- 2. Txfonts Variant Parallel Symbol --------------------

function runInserttxvarparallel370(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxvarparallel370Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-variant-parallel-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\varparallel' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxvarparallel370(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxvarparallel370Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts variant parallel symbol such as \\varparallel or \\varparallelinv.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-variant-parallel-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Variant Parallel Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxvarparallel370(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxvarparallel370Audit(app, ctx.f);
}


// ---- 3. Txfonts Variant Parallel Inverse Symbol --------------------

function runInsertTxvarparallelinv370(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTxvarparallelinv370Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-variant-parallel-inverse-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\varparallelinv' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTxvarparallelinv370(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTxvarparallelinv370Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts variant parallel inverse symbol such as \\varparallelinv or \\varparallel.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-variant-parallel-inverse-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Variant Parallel Inverse Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTxvarparallelinv370(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTxvarparallelinv370Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-txfonts-variant-product-symbol', 'Insert Txfonts Variant Product Symbol',
    'Insert \\varprod at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['varprod Insert', 'Txfonts Variant Product Symbol Insert', 'varprod Insert'], runInserttxvarprod370),
  cmd('cycle-txfonts-variant-product-symbol-at-caret', 'Cycle Txfonts Variant Product Symbol at Caret',
    'Cycle the txfonts variant product symbol at the caret between \\varprod and \\prod (adds \\usepackage{amssymb} when needed)',
    ['varprod prod Cycle', 'Txfonts Variant Product Symbol Cycle', 'varprod Cycle'], runCycletxvarprod370),
  cmd('audit-txfonts-variant-product-symbol-notation', 'Audit Txfonts Variant Product Symbol Notation',
    'Check math for pasted Unicode ⨯, and spelled-out "txfonts variant product symbol" / "txfonts variant product", with Jump buttons (read-only)',
    ['Unicode Txfonts Variant Product Symbol Check', 'Spelled Txfonts Variant Product Symbol Check', 'varprod Check'], runAudittxvarprod370),
  cmd('insert-txfonts-variant-parallel-symbol', 'Insert Txfonts Variant Parallel Symbol',
    'Insert \\varparallel at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['varparallel Insert', 'Txfonts Variant Parallel Symbol Insert', 'varparallel Insert'], runInserttxvarparallel370),
  cmd('cycle-txfonts-variant-parallel-symbol-at-caret', 'Cycle Txfonts Variant Parallel Symbol at Caret',
    'Cycle the txfonts variant parallel symbol at the caret between \\varparallel and \\varparallelinv (adds \\usepackage{amssymb} when needed)',
    ['varparallel varparallelinv Cycle', 'Txfonts Variant Parallel Symbol Cycle', 'varparallel Cycle'], runCycletxvarparallel370),
  cmd('audit-txfonts-variant-parallel-symbol-notation', 'Audit Txfonts Variant Parallel Symbol Notation',
    'Check math for pasted Unicode ∥, and spelled-out "txfonts variant parallel symbol" / "txfonts variant parallel", with Jump buttons (read-only)',
    ['Unicode Txfonts Variant Parallel Symbol Check', 'Spelled Txfonts Variant Parallel Symbol Check', 'varparallel Check'], runAudittxvarparallel370),
  cmd('insert-txfonts-variant-parallel-inverse-symbol', 'Insert Txfonts Variant Parallel Inverse Symbol',
    'Insert \\varparallelinv at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['varparallelinv Insert', 'Txfonts Variant Parallel Inverse Symbol Insert', 'varparallelinv Insert'], runInsertTxvarparallelinv370),
  cmd('cycle-txfonts-variant-parallel-inverse-symbol-at-caret', 'Cycle Txfonts Variant Parallel Inverse Symbol at Caret',
    'Cycle the txfonts variant parallel inverse symbol at the caret between \\varparallelinv and \\varparallel (adds \\usepackage{amssymb} when needed)',
    ['varparallelinv varparallel Cycle', 'Txfonts Variant Parallel Inverse Symbol Cycle', 'varparallelinv Cycle'], runCycleTxvarparallelinv370),
  cmd('audit-txfonts-variant-parallel-inverse-symbol-notation', 'Audit Txfonts Variant Parallel Inverse Symbol Notation',
    'Check math for pasted Unicode ╲, and spelled-out "txfonts variant parallel inverse symbol" / "txfonts variant parallel inverse", with Jump buttons (read-only)',
    ['Unicode Txfonts Variant Parallel Inverse Symbol Check', 'Spelled Txfonts Variant Parallel Inverse Symbol Check', 'varparallelinv Check'], runAuditTxvarparallelinv370),
]);

export const methods = {};
