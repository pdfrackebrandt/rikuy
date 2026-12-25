// Power-user UI/UX wave 311 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. stmaryrd curly wedge down arrow symbol notation ergonomics (src/ui/stmarycurlywedgedownarrow311.js)
// 2. esint dots int symbol notation ergonomics (src/ui/esintdotsint311.js)
// 3. esint fint symbol notation ergonomics (src/ui/esintfint311.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertstmarycurlywedgedownarrow311Edits, cyclestmarycurlywedgedownarrow311Edits, openstmarycurlywedgedownarrow311Audit } from '../ui/stmarycurlywedgedownarrow311.js';
import { insertesintdotsint311Edits, cycleesintdotsint311Edits, openesintdotsint311Audit } from '../ui/esintdotsint311.js';
import { insertEsintfint311Edits, cycleEsintfint311Edits, openEsintfint311Audit } from '../ui/esintfint311.js';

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
















// ---- 1. Stmaryrd Curly Wedge Down Arrow Symbol --------------------

function runInsertstmarycurlywedgedownarrow311(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertstmarycurlywedgedownarrow311Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-curly-wedge-down-arrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\curlywedgedownarrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclestmarycurlywedgedownarrow311(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclestmarycurlywedgedownarrow311Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd curly wedge down arrow symbol such as \\curlywedgedownarrow or \\curlywedgeuparrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-curly-wedge-down-arrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Curly Wedge Down Arrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditstmarycurlywedgedownarrow311(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openstmarycurlywedgedownarrow311Audit(app, ctx.f);
}


// ---- 2. Esint Dots Int Symbol --------------------

function runInsertesintdotsint311(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertesintdotsint311Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-esint-dots-int-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\dotsint' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleesintdotsint311(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleesintdotsint311Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a esint dots int symbol such as \\dotsint or \\int.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-esint-dots-int-symbol-at-caret', res.pos)) return false;
  toast(app, 'Esint Dots Int Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditesintdotsint311(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openesintdotsint311Audit(app, ctx.f);
}


// ---- 3. Esint Fint Symbol --------------------

function runInsertEsintfint311(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertEsintfint311Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-esint-fint-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\fint' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleEsintfint311(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleEsintfint311Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a esint fint symbol such as \\fint or \\int.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-esint-fint-symbol-at-caret', res.pos)) return false;
  toast(app, 'Esint Fint Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditEsintfint311(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openEsintfint311Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-stmaryrd-curly-wedge-down-arrow-symbol', 'Insert Stmaryrd Curly Wedge Down Arrow Symbol',
    'Insert \\curlywedgedownarrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['curlywedgedownarrow Insert', 'Stmaryrd Curly Wedge Down Arrow Symbol Insert', 'curlywedgedownarrow Insert'], runInsertstmarycurlywedgedownarrow311),
  cmd('cycle-stmaryrd-curly-wedge-down-arrow-symbol-at-caret', 'Cycle Stmaryrd Curly Wedge Down Arrow Symbol at Caret',
    'Cycle the stmaryrd curly wedge down arrow symbol at the caret between \\curlywedgedownarrow and \\curlywedgeuparrow (adds \\usepackage{amssymb} when needed)',
    ['curlywedgedownarrow curlywedgeuparrow Cycle', 'Stmaryrd Curly Wedge Down Arrow Symbol Cycle', 'curlywedgedownarrow Cycle'], runCyclestmarycurlywedgedownarrow311),
  cmd('audit-stmaryrd-curly-wedge-down-arrow-symbol-notation', 'Audit Stmaryrd Curly Wedge Down Arrow Symbol Notation',
    'Check math for pasted Unicode ↓, and spelled-out "stmaryrd curly wedge down arrow symbol" / "stmaryrd curly wedge down arrow", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Curly Wedge Down Arrow Symbol Check', 'Spelled Stmaryrd Curly Wedge Down Arrow Symbol Check', 'curlywedgedownarrow Check'], runAuditstmarycurlywedgedownarrow311),
  cmd('insert-esint-dots-int-symbol', 'Insert Esint Dots Int Symbol',
    'Insert \\dotsint at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['dotsint Insert', 'Esint Dots Int Symbol Insert', 'dotsint Insert'], runInsertesintdotsint311),
  cmd('cycle-esint-dots-int-symbol-at-caret', 'Cycle Esint Dots Int Symbol at Caret',
    'Cycle the esint dots int symbol at the caret between \\dotsint and \\int (adds \\usepackage{amssymb} when needed)',
    ['dotsint int Cycle', 'Esint Dots Int Symbol Cycle', 'dotsint Cycle'], runCycleesintdotsint311),
  cmd('audit-esint-dots-int-symbol-notation', 'Audit Esint Dots Int Symbol Notation',
    'Check math for pasted Unicode ∫, and spelled-out "esint dots int symbol" / "esint dots int", with Jump buttons (read-only)',
    ['Unicode Esint Dots Int Symbol Check', 'Spelled Esint Dots Int Symbol Check', 'dotsint Check'], runAuditesintdotsint311),
  cmd('insert-esint-fint-symbol', 'Insert Esint Fint Symbol',
    'Insert \\fint at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['fint Insert', 'Esint Fint Symbol Insert', 'fint Insert'], runInsertEsintfint311),
  cmd('cycle-esint-fint-symbol-at-caret', 'Cycle Esint Fint Symbol at Caret',
    'Cycle the esint fint symbol at the caret between \\fint and \\int (adds \\usepackage{amssymb} when needed)',
    ['fint int Cycle', 'Esint Fint Symbol Cycle', 'fint Cycle'], runCycleEsintfint311),
  cmd('audit-esint-fint-symbol-notation', 'Audit Esint Fint Symbol Notation',
    'Check math for pasted Unicode ⨏, and spelled-out "esint fint symbol" / "esint fint", with Jump buttons (read-only)',
    ['Unicode Esint Fint Symbol Check', 'Spelled Esint Fint Symbol Check', 'fint Check'], runAuditEsintfint311),
]);

export const methods = {};
