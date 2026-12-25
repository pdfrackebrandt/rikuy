// Power-user UI/UX wave 377 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. txfonts negated two head left arrow symbol notation ergonomics (src/ui/txntwoheadleftarrow377.js)
// 2. txfonts double colon approx symbol notation ergonomics (src/ui/txColonapprox377.js)
// 3. txfonts double colon sim symbol notation ergonomics (src/ui/txColonsim377.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserttxntwoheadleftarrow377Edits, cycletxntwoheadleftarrow377Edits, opentxntwoheadleftarrow377Audit } from '../ui/txntwoheadleftarrow377.js';
import { inserttxColonapprox377Edits, cycletxColonapprox377Edits, opentxColonapprox377Audit } from '../ui/txColonapprox377.js';
import { insertTxColonsim377Edits, cycleTxColonsim377Edits, openTxColonsim377Audit } from '../ui/txColonsim377.js';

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
















// ---- 1. Txfonts Negated Two Head Left Arrow Symbol --------------------

function runInserttxntwoheadleftarrow377(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxntwoheadleftarrow377Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-negated-two-head-left-arrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\ntwoheadleftarrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxntwoheadleftarrow377(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxntwoheadleftarrow377Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts negated two head left arrow symbol such as \\ntwoheadleftarrow or \\twoheadleftarrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-negated-two-head-left-arrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Negated Two Head Left Arrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxntwoheadleftarrow377(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxntwoheadleftarrow377Audit(app, ctx.f);
}


// ---- 2. Txfonts Double Colon Approx Symbol --------------------

function runInserttxColonapprox377(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxColonapprox377Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-double-colon-approx-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Colonapprox' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxColonapprox377(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxColonapprox377Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts double colon approx symbol such as \\Colonapprox or \\colonapprox.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-double-colon-approx-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Double Colon Approx Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxColonapprox377(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxColonapprox377Audit(app, ctx.f);
}


// ---- 3. Txfonts Double Colon Sim Symbol --------------------

function runInsertTxColonsim377(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTxColonsim377Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-double-colon-sim-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Colonsim' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTxColonsim377(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTxColonsim377Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts double colon sim symbol such as \\Colonsim or \\colonsim.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-double-colon-sim-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Double Colon Sim Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTxColonsim377(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTxColonsim377Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-txfonts-negated-two-head-left-arrow-symbol', 'Insert Txfonts Negated Two Head Left Arrow Symbol',
    'Insert \\ntwoheadleftarrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['ntwoheadleftarrow Insert', 'Txfonts Negated Two Head Left Arrow Symbol Insert', 'ntwoheadleftarrow Insert'], runInserttxntwoheadleftarrow377),
  cmd('cycle-txfonts-negated-two-head-left-arrow-symbol-at-caret', 'Cycle Txfonts Negated Two Head Left Arrow Symbol at Caret',
    'Cycle the txfonts negated two head left arrow symbol at the caret between \\ntwoheadleftarrow and \\twoheadleftarrow (adds \\usepackage{amssymb} when needed)',
    ['ntwoheadleftarrow twoheadleftarrow Cycle', 'Txfonts Negated Two Head Left Arrow Symbol Cycle', 'ntwoheadleftarrow Cycle'], runCycletxntwoheadleftarrow377),
  cmd('audit-txfonts-negated-two-head-left-arrow-symbol-notation', 'Audit Txfonts Negated Two Head Left Arrow Symbol Notation',
    'Check math for pasted Unicode ↞, and spelled-out "txfonts negated two head left arrow symbol" / "txfonts negated two head left arrow", with Jump buttons (read-only)',
    ['Unicode Txfonts Negated Two Head Left Arrow Symbol Check', 'Spelled Txfonts Negated Two Head Left Arrow Symbol Check', 'ntwoheadleftarrow Check'], runAudittxntwoheadleftarrow377),
  cmd('insert-txfonts-double-colon-approx-symbol', 'Insert Txfonts Double Colon Approx Symbol',
    'Insert \\Colonapprox at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Colonapprox Insert', 'Txfonts Double Colon Approx Symbol Insert', 'Colonapprox Insert'], runInserttxColonapprox377),
  cmd('cycle-txfonts-double-colon-approx-symbol-at-caret', 'Cycle Txfonts Double Colon Approx Symbol at Caret',
    'Cycle the txfonts double colon approx symbol at the caret between \\Colonapprox and \\colonapprox (adds \\usepackage{amssymb} when needed)',
    ['Colonapprox colonapprox Cycle', 'Txfonts Double Colon Approx Symbol Cycle', 'Colonapprox Cycle'], runCycletxColonapprox377),
  cmd('audit-txfonts-double-colon-approx-symbol-notation', 'Audit Txfonts Double Colon Approx Symbol Notation',
    'Check math for pasted Unicode ∷≈, and spelled-out "txfonts double colon approx symbol" / "txfonts double colon approx", with Jump buttons (read-only)',
    ['Unicode Txfonts Double Colon Approx Symbol Check', 'Spelled Txfonts Double Colon Approx Symbol Check', 'Colonapprox Check'], runAudittxColonapprox377),
  cmd('insert-txfonts-double-colon-sim-symbol', 'Insert Txfonts Double Colon Sim Symbol',
    'Insert \\Colonsim at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Colonsim Insert', 'Txfonts Double Colon Sim Symbol Insert', 'Colonsim Insert'], runInsertTxColonsim377),
  cmd('cycle-txfonts-double-colon-sim-symbol-at-caret', 'Cycle Txfonts Double Colon Sim Symbol at Caret',
    'Cycle the txfonts double colon sim symbol at the caret between \\Colonsim and \\colonsim (adds \\usepackage{amssymb} when needed)',
    ['Colonsim colonsim Cycle', 'Txfonts Double Colon Sim Symbol Cycle', 'Colonsim Cycle'], runCycleTxColonsim377),
  cmd('audit-txfonts-double-colon-sim-symbol-notation', 'Audit Txfonts Double Colon Sim Symbol Notation',
    'Check math for pasted Unicode ∷∼, and spelled-out "txfonts double colon sim symbol" / "txfonts double colon sim", with Jump buttons (read-only)',
    ['Unicode Txfonts Double Colon Sim Symbol Check', 'Spelled Txfonts Double Colon Sim Symbol Check', 'Colonsim Check'], runAuditTxColonsim377),
]);

export const methods = {};
