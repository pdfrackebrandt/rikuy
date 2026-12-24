// Power-user UI/UX wave 161 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. venus symbol notation ergonomics (src/ui/venus161.js)
// 2. mars symbol notation ergonomics (src/ui/mars161.js)
// 3. estimated sign symbol notation ergonomics (src/ui/estimatedsign161.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertVenus161Edits, cycleVenus161Edits, openVenus161Audit } from '../ui/venus161.js';
import { insertMars161Edits, cycleMars161Edits, openMars161Audit } from '../ui/mars161.js';
import { insertEstimatedsign161Edits, cycleEstimatedsign161Edits, openEstimatedsign161Audit } from '../ui/estimatedsign161.js';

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
















// ---- 1. Venus Symbol --------------------

function runInsertVenus161(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertVenus161Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-venus-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Venus' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleVenus161(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleVenus161Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on an venus symbol such as \\Venus or \\venus.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-venus-symbol-at-caret', res.pos)) return false;
  toast(app, 'Venus Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditVenus161(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openVenus161Audit(app, ctx.f);
}


// ---- 2. Mars Symbol --------------------

function runInsertMars161(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertMars161Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-mars-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Mars' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleMars161(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleMars161Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a mars symbol such as \\Mars or \\mars.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-mars-symbol-at-caret', res.pos)) return false;
  toast(app, 'Mars Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditMars161(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openMars161Audit(app, ctx.f);
}


// ---- 3. Estimated Sign Symbol --------------------

function runInsertEstimatedsign161(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertEstimatedsign161Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-estimated-sign-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\EstimatedSign' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleEstimatedsign161(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleEstimatedsign161Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a estimated sign symbol such as \\EstimatedSign or \\Ecommerce.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-estimated-sign-symbol-at-caret', res.pos)) return false;
  toast(app, 'Estimated Sign Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditEstimatedsign161(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openEstimatedsign161Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-venus-symbol', 'Insert Venus Symbol',
    'Insert \\Venus at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Venus Insert', 'Venus Symbol Insert', 'Venus Insert'], runInsertVenus161),
  cmd('cycle-venus-symbol-at-caret', 'Cycle Venus Symbol at Caret',
    'Cycle the venus symbol at the caret between \\Venus and \\venus (adds \\usepackage{amssymb} when needed)',
    ['Venus venus Cycle', 'Venus Symbol Cycle', 'Venus Cycle'], runCycleVenus161),
  cmd('audit-venus-symbol-notation', 'Audit Venus Symbol Notation',
    'Check math for pasted Unicode ♀, and spelled-out "venus symbol" / "venus", with Jump buttons (read-only)',
    ['Unicode Venus Symbol Check', 'Spelled Venus Symbol Check', 'Venus Check'], runAuditVenus161),
  cmd('insert-mars-symbol', 'Insert Mars Symbol',
    'Insert \\Mars at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Mars Insert', 'Mars Symbol Insert', 'Mars Insert'], runInsertMars161),
  cmd('cycle-mars-symbol-at-caret', 'Cycle Mars Symbol at Caret',
    'Cycle the mars symbol at the caret between \\Mars and \\mars (adds \\usepackage{amssymb} when needed)',
    ['Mars mars Cycle', 'Mars Symbol Cycle', 'Mars Cycle'], runCycleMars161),
  cmd('audit-mars-symbol-notation', 'Audit Mars Symbol Notation',
    'Check math for pasted Unicode ♂, and spelled-out "mars symbol" / "mars", with Jump buttons (read-only)',
    ['Unicode Mars Symbol Check', 'Spelled Mars Symbol Check', 'Mars Check'], runAuditMars161),
  cmd('insert-estimated-sign-symbol', 'Insert Estimated Sign Symbol',
    'Insert \\EstimatedSign at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['EstimatedSign Insert', 'Estimated Sign Symbol Insert', 'EstimatedSign Insert'], runInsertEstimatedsign161),
  cmd('cycle-estimated-sign-symbol-at-caret', 'Cycle Estimated Sign Symbol at Caret',
    'Cycle the estimated sign symbol at the caret between \\EstimatedSign and \\Ecommerce (adds \\usepackage{amssymb} when needed)',
    ['EstimatedSign Ecommerce Cycle', 'Estimated Sign Symbol Cycle', 'EstimatedSign Cycle'], runCycleEstimatedsign161),
  cmd('audit-estimated-sign-symbol-notation', 'Audit Estimated Sign Symbol Notation',
    'Check math for pasted Unicode ℮, and spelled-out "estimated sign symbol" / "estimated sign", with Jump buttons (read-only)',
    ['Unicode Estimated Sign Symbol Check', 'Spelled Estimated Sign Symbol Check', 'EstimatedSign Check'], runAuditEstimatedsign161),
]);

export const methods = {};
