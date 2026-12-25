// Power-user UI/UX wave 295 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. stmaryrd short left arrow symbol notation ergonomics (src/ui/stmaryshortleftarrow295.js)
// 2. stmaryrd short right arrow symbol notation ergonomics (src/ui/stmaryshortrightarrow295.js)
// 3. stmaryrd short up arrow symbol notation ergonomics (src/ui/stmaryshortuparrow295.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertstmaryshortleftarrow295Edits, cyclestmaryshortleftarrow295Edits, openstmaryshortleftarrow295Audit } from '../ui/stmaryshortleftarrow295.js';
import { insertstmaryshortrightarrow295Edits, cyclestmaryshortrightarrow295Edits, openstmaryshortrightarrow295Audit } from '../ui/stmaryshortrightarrow295.js';
import { insertStmaryshortuparrow295Edits, cycleStmaryshortuparrow295Edits, openStmaryshortuparrow295Audit } from '../ui/stmaryshortuparrow295.js';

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
















// ---- 1. Stmaryrd Short Left Arrow Symbol --------------------

function runInsertstmaryshortleftarrow295(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertstmaryshortleftarrow295Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-short-left-arrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\shortleftarrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclestmaryshortleftarrow295(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclestmaryshortleftarrow295Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd short left arrow symbol such as \\shortleftarrow or \\shortrightarrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-short-left-arrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Short Left Arrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditstmaryshortleftarrow295(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openstmaryshortleftarrow295Audit(app, ctx.f);
}


// ---- 2. Stmaryrd Short Right Arrow Symbol --------------------

function runInsertstmaryshortrightarrow295(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertstmaryshortrightarrow295Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-short-right-arrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\shortrightarrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclestmaryshortrightarrow295(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclestmaryshortrightarrow295Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd short right arrow symbol such as \\shortrightarrow or \\shortleftarrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-short-right-arrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Short Right Arrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditstmaryshortrightarrow295(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openstmaryshortrightarrow295Audit(app, ctx.f);
}


// ---- 3. Stmaryrd Short Up Arrow Symbol --------------------

function runInsertStmaryshortuparrow295(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertStmaryshortuparrow295Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-short-up-arrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\shortuparrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleStmaryshortuparrow295(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleStmaryshortuparrow295Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd short up arrow symbol such as \\shortuparrow or \\shortdownarrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-short-up-arrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Short Up Arrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditStmaryshortuparrow295(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openStmaryshortuparrow295Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-stmaryrd-short-left-arrow-symbol', 'Insert Stmaryrd Short Left Arrow Symbol',
    'Insert \\shortleftarrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['shortleftarrow Insert', 'Stmaryrd Short Left Arrow Symbol Insert', 'shortleftarrow Insert'], runInsertstmaryshortleftarrow295),
  cmd('cycle-stmaryrd-short-left-arrow-symbol-at-caret', 'Cycle Stmaryrd Short Left Arrow Symbol at Caret',
    'Cycle the stmaryrd short left arrow symbol at the caret between \\shortleftarrow and \\shortrightarrow (adds \\usepackage{amssymb} when needed)',
    ['shortleftarrow shortrightarrow Cycle', 'Stmaryrd Short Left Arrow Symbol Cycle', 'shortleftarrow Cycle'], runCyclestmaryshortleftarrow295),
  cmd('audit-stmaryrd-short-left-arrow-symbol-notation', 'Audit Stmaryrd Short Left Arrow Symbol Notation',
    'Check math for pasted Unicode ←, and spelled-out "stmaryrd short left arrow symbol" / "stmaryrd short left arrow", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Short Left Arrow Symbol Check', 'Spelled Stmaryrd Short Left Arrow Symbol Check', 'shortleftarrow Check'], runAuditstmaryshortleftarrow295),
  cmd('insert-stmaryrd-short-right-arrow-symbol', 'Insert Stmaryrd Short Right Arrow Symbol',
    'Insert \\shortrightarrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['shortrightarrow Insert', 'Stmaryrd Short Right Arrow Symbol Insert', 'shortrightarrow Insert'], runInsertstmaryshortrightarrow295),
  cmd('cycle-stmaryrd-short-right-arrow-symbol-at-caret', 'Cycle Stmaryrd Short Right Arrow Symbol at Caret',
    'Cycle the stmaryrd short right arrow symbol at the caret between \\shortrightarrow and \\shortleftarrow (adds \\usepackage{amssymb} when needed)',
    ['shortrightarrow shortleftarrow Cycle', 'Stmaryrd Short Right Arrow Symbol Cycle', 'shortrightarrow Cycle'], runCyclestmaryshortrightarrow295),
  cmd('audit-stmaryrd-short-right-arrow-symbol-notation', 'Audit Stmaryrd Short Right Arrow Symbol Notation',
    'Check math for pasted Unicode →, and spelled-out "stmaryrd short right arrow symbol" / "stmaryrd short right arrow", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Short Right Arrow Symbol Check', 'Spelled Stmaryrd Short Right Arrow Symbol Check', 'shortrightarrow Check'], runAuditstmaryshortrightarrow295),
  cmd('insert-stmaryrd-short-up-arrow-symbol', 'Insert Stmaryrd Short Up Arrow Symbol',
    'Insert \\shortuparrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['shortuparrow Insert', 'Stmaryrd Short Up Arrow Symbol Insert', 'shortuparrow Insert'], runInsertStmaryshortuparrow295),
  cmd('cycle-stmaryrd-short-up-arrow-symbol-at-caret', 'Cycle Stmaryrd Short Up Arrow Symbol at Caret',
    'Cycle the stmaryrd short up arrow symbol at the caret between \\shortuparrow and \\shortdownarrow (adds \\usepackage{amssymb} when needed)',
    ['shortuparrow shortdownarrow Cycle', 'Stmaryrd Short Up Arrow Symbol Cycle', 'shortuparrow Cycle'], runCycleStmaryshortuparrow295),
  cmd('audit-stmaryrd-short-up-arrow-symbol-notation', 'Audit Stmaryrd Short Up Arrow Symbol Notation',
    'Check math for pasted Unicode ↑, and spelled-out "stmaryrd short up arrow symbol" / "stmaryrd short up arrow", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Short Up Arrow Symbol Check', 'Spelled Stmaryrd Short Up Arrow Symbol Check', 'shortuparrow Check'], runAuditStmaryshortuparrow295),
]);

export const methods = {};
