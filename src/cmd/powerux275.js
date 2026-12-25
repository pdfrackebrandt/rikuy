// Power-user UI/UX wave 275 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. wasy right arrow symbol notation ergonomics (src/ui/wasyrightarrow275.js)
// 2. wasy approx less or equal symbol notation ergonomics (src/ui/wasyapprle275.js)
// 3. wasy approx greater or equal symbol notation ergonomics (src/ui/wasyapprge275.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertWasyrightarrow275Edits, cycleWasyrightarrow275Edits, openWasyrightarrow275Audit } from '../ui/wasyrightarrow275.js';
import { insertWasyapprle275Edits, cycleWasyapprle275Edits, openWasyapprle275Audit } from '../ui/wasyapprle275.js';
import { insertWasyapprge275Edits, cycleWasyapprge275Edits, openWasyapprge275Audit } from '../ui/wasyapprge275.js';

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
















// ---- 1. Wasy Right Arrow Symbol --------------------

function runInsertWasyrightarrow275(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertWasyrightarrow275Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-wasy-right-arrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\RIGHTarrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleWasyrightarrow275(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleWasyrightarrow275Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a wasy right arrow symbol such as \\RIGHTarrow or \\LEFTarrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-wasy-right-arrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Wasy Right Arrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditWasyrightarrow275(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openWasyrightarrow275Audit(app, ctx.f);
}


// ---- 2. Wasy Approx Less or Equal Symbol --------------------

function runInsertWasyapprle275(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertWasyapprle275Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-wasy-approx-less-or-equal-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\apprle' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleWasyapprle275(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleWasyapprle275Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a wasy approx less or equal symbol such as \\apprle or \\apprge.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-wasy-approx-less-or-equal-symbol-at-caret', res.pos)) return false;
  toast(app, 'Wasy Approx Less or Equal Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditWasyapprle275(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openWasyapprle275Audit(app, ctx.f);
}


// ---- 3. Wasy Approx Greater or Equal Symbol --------------------

function runInsertWasyapprge275(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertWasyapprge275Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-wasy-approx-greater-or-equal-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\apprge' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleWasyapprge275(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleWasyapprge275Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a wasy approx greater or equal symbol such as \\apprge or \\apprle.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-wasy-approx-greater-or-equal-symbol-at-caret', res.pos)) return false;
  toast(app, 'Wasy Approx Greater or Equal Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditWasyapprge275(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openWasyapprge275Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-wasy-right-arrow-symbol', 'Insert Wasy Right Arrow Symbol',
    'Insert \\RIGHTarrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['RIGHTarrow Insert', 'Wasy Right Arrow Symbol Insert', 'RIGHTarrow Insert'], runInsertWasyrightarrow275),
  cmd('cycle-wasy-right-arrow-symbol-at-caret', 'Cycle Wasy Right Arrow Symbol at Caret',
    'Cycle the wasy right arrow symbol at the caret between \\RIGHTarrow and \\LEFTarrow (adds \\usepackage{amssymb} when needed)',
    ['RIGHTarrow LEFTarrow Cycle', 'Wasy Right Arrow Symbol Cycle', 'RIGHTarrow Cycle'], runCycleWasyrightarrow275),
  cmd('audit-wasy-right-arrow-symbol-notation', 'Audit Wasy Right Arrow Symbol Notation',
    'Check math for pasted Unicode →, and spelled-out "wasy right arrow symbol" / "wasy right arrow", with Jump buttons (read-only)',
    ['Unicode Wasy Right Arrow Symbol Check', 'Spelled Wasy Right Arrow Symbol Check', 'RIGHTarrow Check'], runAuditWasyrightarrow275),
  cmd('insert-wasy-approx-less-or-equal-symbol', 'Insert Wasy Approx Less or Equal Symbol',
    'Insert \\apprle at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['apprle Insert', 'Wasy Approx Less or Equal Symbol Insert', 'apprle Insert'], runInsertWasyapprle275),
  cmd('cycle-wasy-approx-less-or-equal-symbol-at-caret', 'Cycle Wasy Approx Less or Equal Symbol at Caret',
    'Cycle the wasy approx less or equal symbol at the caret between \\apprle and \\apprge (adds \\usepackage{amssymb} when needed)',
    ['apprle apprge Cycle', 'Wasy Approx Less or Equal Symbol Cycle', 'apprle Cycle'], runCycleWasyapprle275),
  cmd('audit-wasy-approx-less-or-equal-symbol-notation', 'Audit Wasy Approx Less or Equal Symbol Notation',
    'Check math for pasted Unicode ≲, and spelled-out "wasy approx less or equal symbol" / "wasy approx less or equal", with Jump buttons (read-only)',
    ['Unicode Wasy Approx Less or Equal Symbol Check', 'Spelled Wasy Approx Less or Equal Symbol Check', 'apprle Check'], runAuditWasyapprle275),
  cmd('insert-wasy-approx-greater-or-equal-symbol', 'Insert Wasy Approx Greater or Equal Symbol',
    'Insert \\apprge at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['apprge Insert', 'Wasy Approx Greater or Equal Symbol Insert', 'apprge Insert'], runInsertWasyapprge275),
  cmd('cycle-wasy-approx-greater-or-equal-symbol-at-caret', 'Cycle Wasy Approx Greater or Equal Symbol at Caret',
    'Cycle the wasy approx greater or equal symbol at the caret between \\apprge and \\apprle (adds \\usepackage{amssymb} when needed)',
    ['apprge apprle Cycle', 'Wasy Approx Greater or Equal Symbol Cycle', 'apprge Cycle'], runCycleWasyapprge275),
  cmd('audit-wasy-approx-greater-or-equal-symbol-notation', 'Audit Wasy Approx Greater or Equal Symbol Notation',
    'Check math for pasted Unicode ≳, and spelled-out "wasy approx greater or equal symbol" / "wasy approx greater or equal", with Jump buttons (read-only)',
    ['Unicode Wasy Approx Greater or Equal Symbol Check', 'Spelled Wasy Approx Greater or Equal Symbol Check', 'apprge Check'], runAuditWasyapprge275),
]);

export const methods = {};
