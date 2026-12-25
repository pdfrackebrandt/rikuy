// Power-user UI/UX wave 374 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. txfonts medium circle symbol notation ergonomics (src/ui/txmedcirc374.js)
// 2. txfonts left right times symbol notation ergonomics (src/ui/txlrtimes374.js)
// 3. txfonts colon approx symbol notation ergonomics (src/ui/txcolonapprox374.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserttxmedcirc374Edits, cycletxmedcirc374Edits, opentxmedcirc374Audit } from '../ui/txmedcirc374.js';
import { inserttxlrtimes374Edits, cycletxlrtimes374Edits, opentxlrtimes374Audit } from '../ui/txlrtimes374.js';
import { insertTxcolonapprox374Edits, cycleTxcolonapprox374Edits, openTxcolonapprox374Audit } from '../ui/txcolonapprox374.js';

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
















// ---- 1. Txfonts Medium Circle Symbol --------------------

function runInserttxmedcirc374(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxmedcirc374Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-medium-circle-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\medcirc' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxmedcirc374(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxmedcirc374Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts medium circle symbol such as \\medcirc or \\circ.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-medium-circle-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Medium Circle Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxmedcirc374(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxmedcirc374Audit(app, ctx.f);
}


// ---- 2. Txfonts Left Right Times Symbol --------------------

function runInserttxlrtimes374(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxlrtimes374Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-left-right-times-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\lrtimes' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxlrtimes374(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxlrtimes374Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts left right times symbol such as \\lrtimes or \\bowtie.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-left-right-times-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Left Right Times Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxlrtimes374(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxlrtimes374Audit(app, ctx.f);
}


// ---- 3. Txfonts Colon Approx Symbol --------------------

function runInsertTxcolonapprox374(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTxcolonapprox374Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-colon-approx-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\colonapprox' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTxcolonapprox374(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTxcolonapprox374Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts colon approx symbol such as \\colonapprox or \\approx.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-colon-approx-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Colon Approx Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTxcolonapprox374(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTxcolonapprox374Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-txfonts-medium-circle-symbol', 'Insert Txfonts Medium Circle Symbol',
    'Insert \\medcirc at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['medcirc Insert', 'Txfonts Medium Circle Symbol Insert', 'medcirc Insert'], runInserttxmedcirc374),
  cmd('cycle-txfonts-medium-circle-symbol-at-caret', 'Cycle Txfonts Medium Circle Symbol at Caret',
    'Cycle the txfonts medium circle symbol at the caret between \\medcirc and \\circ (adds \\usepackage{amssymb} when needed)',
    ['medcirc circ Cycle', 'Txfonts Medium Circle Symbol Cycle', 'medcirc Cycle'], runCycletxmedcirc374),
  cmd('audit-txfonts-medium-circle-symbol-notation', 'Audit Txfonts Medium Circle Symbol Notation',
    'Check math for pasted Unicode ⚬, and spelled-out "txfonts medium circle symbol" / "txfonts medium circle", with Jump buttons (read-only)',
    ['Unicode Txfonts Medium Circle Symbol Check', 'Spelled Txfonts Medium Circle Symbol Check', 'medcirc Check'], runAudittxmedcirc374),
  cmd('insert-txfonts-left-right-times-symbol', 'Insert Txfonts Left Right Times Symbol',
    'Insert \\lrtimes at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['lrtimes Insert', 'Txfonts Left Right Times Symbol Insert', 'lrtimes Insert'], runInserttxlrtimes374),
  cmd('cycle-txfonts-left-right-times-symbol-at-caret', 'Cycle Txfonts Left Right Times Symbol at Caret',
    'Cycle the txfonts left right times symbol at the caret between \\lrtimes and \\bowtie (adds \\usepackage{amssymb} when needed)',
    ['lrtimes bowtie Cycle', 'Txfonts Left Right Times Symbol Cycle', 'lrtimes Cycle'], runCycletxlrtimes374),
  cmd('audit-txfonts-left-right-times-symbol-notation', 'Audit Txfonts Left Right Times Symbol Notation',
    'Check math for pasted Unicode ⧓, and spelled-out "txfonts left right times symbol" / "txfonts left right times", with Jump buttons (read-only)',
    ['Unicode Txfonts Left Right Times Symbol Check', 'Spelled Txfonts Left Right Times Symbol Check', 'lrtimes Check'], runAudittxlrtimes374),
  cmd('insert-txfonts-colon-approx-symbol', 'Insert Txfonts Colon Approx Symbol',
    'Insert \\colonapprox at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['colonapprox Insert', 'Txfonts Colon Approx Symbol Insert', 'colonapprox Insert'], runInsertTxcolonapprox374),
  cmd('cycle-txfonts-colon-approx-symbol-at-caret', 'Cycle Txfonts Colon Approx Symbol at Caret',
    'Cycle the txfonts colon approx symbol at the caret between \\colonapprox and \\approx (adds \\usepackage{amssymb} when needed)',
    ['colonapprox approx Cycle', 'Txfonts Colon Approx Symbol Cycle', 'colonapprox Cycle'], runCycleTxcolonapprox374),
  cmd('audit-txfonts-colon-approx-symbol-notation', 'Audit Txfonts Colon Approx Symbol Notation',
    'Check math for pasted Unicode ≈, and spelled-out "txfonts colon approx symbol" / "txfonts colon approx", with Jump buttons (read-only)',
    ['Unicode Txfonts Colon Approx Symbol Check', 'Spelled Txfonts Colon Approx Symbol Check', 'colonapprox Check'], runAuditTxcolonapprox374),
]);

export const methods = {};
