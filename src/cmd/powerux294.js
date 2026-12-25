// Power-user UI/UX wave 294 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. stmaryrd right slice symbol notation ergonomics (src/ui/stmaryrightslice294.js)
// 2. stmaryrd fat backslash symbol notation ergonomics (src/ui/stmaryfatbslash294.js)
// 3. stmaryrd fat semi symbol notation ergonomics (src/ui/stmaryfatsemi294.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertstmaryrightslice294Edits, cyclestmaryrightslice294Edits, openstmaryrightslice294Audit } from '../ui/stmaryrightslice294.js';
import { insertstmaryfatbslash294Edits, cyclestmaryfatbslash294Edits, openstmaryfatbslash294Audit } from '../ui/stmaryfatbslash294.js';
import { insertStmaryfatsemi294Edits, cycleStmaryfatsemi294Edits, openStmaryfatsemi294Audit } from '../ui/stmaryfatsemi294.js';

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
















// ---- 1. Stmaryrd Right Slice Symbol --------------------

function runInsertstmaryrightslice294(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertstmaryrightslice294Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-right-slice-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\rightslice' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclestmaryrightslice294(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclestmaryrightslice294Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd right slice symbol such as \\rightslice or \\leftslice.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-right-slice-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Right Slice Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditstmaryrightslice294(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openstmaryrightslice294Audit(app, ctx.f);
}


// ---- 2. Stmaryrd Fat Backslash Symbol --------------------

function runInsertstmaryfatbslash294(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertstmaryfatbslash294Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-fat-backslash-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\fatbslash' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclestmaryfatbslash294(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclestmaryfatbslash294Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd fat backslash symbol such as \\fatbslash or \\fatslash.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-fat-backslash-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Fat Backslash Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditstmaryfatbslash294(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openstmaryfatbslash294Audit(app, ctx.f);
}


// ---- 3. Stmaryrd Fat Semi Symbol --------------------

function runInsertStmaryfatsemi294(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertStmaryfatsemi294Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-fat-semi-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\fatsemi' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleStmaryfatsemi294(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleStmaryfatsemi294Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd fat semi symbol such as \\fatsemi or \\fatslash.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-fat-semi-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Fat Semi Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditStmaryfatsemi294(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openStmaryfatsemi294Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-stmaryrd-right-slice-symbol', 'Insert Stmaryrd Right Slice Symbol',
    'Insert \\rightslice at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['rightslice Insert', 'Stmaryrd Right Slice Symbol Insert', 'rightslice Insert'], runInsertstmaryrightslice294),
  cmd('cycle-stmaryrd-right-slice-symbol-at-caret', 'Cycle Stmaryrd Right Slice Symbol at Caret',
    'Cycle the stmaryrd right slice symbol at the caret between \\rightslice and \\leftslice (adds \\usepackage{amssymb} when needed)',
    ['rightslice leftslice Cycle', 'Stmaryrd Right Slice Symbol Cycle', 'rightslice Cycle'], runCyclestmaryrightslice294),
  cmd('audit-stmaryrd-right-slice-symbol-notation', 'Audit Stmaryrd Right Slice Symbol Notation',
    'Check math for pasted Unicode ⪧, and spelled-out "stmaryrd right slice symbol" / "stmaryrd right slice", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Right Slice Symbol Check', 'Spelled Stmaryrd Right Slice Symbol Check', 'rightslice Check'], runAuditstmaryrightslice294),
  cmd('insert-stmaryrd-fat-backslash-symbol', 'Insert Stmaryrd Fat Backslash Symbol',
    'Insert \\fatbslash at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['fatbslash Insert', 'Stmaryrd Fat Backslash Symbol Insert', 'fatbslash Insert'], runInsertstmaryfatbslash294),
  cmd('cycle-stmaryrd-fat-backslash-symbol-at-caret', 'Cycle Stmaryrd Fat Backslash Symbol at Caret',
    'Cycle the stmaryrd fat backslash symbol at the caret between \\fatbslash and \\fatslash (adds \\usepackage{amssymb} when needed)',
    ['fatbslash fatslash Cycle', 'Stmaryrd Fat Backslash Symbol Cycle', 'fatbslash Cycle'], runCyclestmaryfatbslash294),
  cmd('audit-stmaryrd-fat-backslash-symbol-notation', 'Audit Stmaryrd Fat Backslash Symbol Notation',
    'Check math for pasted Unicode ∖, and spelled-out "stmaryrd fat backslash symbol" / "stmaryrd fat backslash", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Fat Backslash Symbol Check', 'Spelled Stmaryrd Fat Backslash Symbol Check', 'fatbslash Check'], runAuditstmaryfatbslash294),
  cmd('insert-stmaryrd-fat-semi-symbol', 'Insert Stmaryrd Fat Semi Symbol',
    'Insert \\fatsemi at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['fatsemi Insert', 'Stmaryrd Fat Semi Symbol Insert', 'fatsemi Insert'], runInsertStmaryfatsemi294),
  cmd('cycle-stmaryrd-fat-semi-symbol-at-caret', 'Cycle Stmaryrd Fat Semi Symbol at Caret',
    'Cycle the stmaryrd fat semi symbol at the caret between \\fatsemi and \\fatslash (adds \\usepackage{amssymb} when needed)',
    ['fatsemi fatslash Cycle', 'Stmaryrd Fat Semi Symbol Cycle', 'fatsemi Cycle'], runCycleStmaryfatsemi294),
  cmd('audit-stmaryrd-fat-semi-symbol-notation', 'Audit Stmaryrd Fat Semi Symbol Notation',
    'Check math for pasted Unicode ⨟, and spelled-out "stmaryrd fat semi symbol" / "stmaryrd fat semi", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Fat Semi Symbol Check', 'Spelled Stmaryrd Fat Semi Symbol Check', 'fatsemi Check'], runAuditStmaryfatsemi294),
]);

export const methods = {};
