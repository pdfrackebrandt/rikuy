// Power-user UI/UX wave 336 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. halloweenmath overscript right arrow symbol notation ergonomics (src/ui/hwmoverscriptrightarrow336.js)
// 2. halloweenmath overscript left right arrow symbol notation ergonomics (src/ui/hwmoverscriptleftrightarrow336.js)
// 3. halloweenmath underscript left arrow symbol notation ergonomics (src/ui/hwmunderscriptleftarrow336.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserthwmoverscriptrightarrow336Edits, cyclehwmoverscriptrightarrow336Edits, openhwmoverscriptrightarrow336Audit } from '../ui/hwmoverscriptrightarrow336.js';
import { inserthwmoverscriptleftrightarrow336Edits, cyclehwmoverscriptleftrightarrow336Edits, openhwmoverscriptleftrightarrow336Audit } from '../ui/hwmoverscriptleftrightarrow336.js';
import { insertHwmunderscriptleftarrow336Edits, cycleHwmunderscriptleftarrow336Edits, openHwmunderscriptleftarrow336Audit } from '../ui/hwmunderscriptleftarrow336.js';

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
















// ---- 1. Halloweenmath Overscript Right Arrow Symbol --------------------

function runInserthwmoverscriptrightarrow336(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserthwmoverscriptrightarrow336Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-overscript-right-arrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\overscriptrightarrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclehwmoverscriptrightarrow336(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclehwmoverscriptrightarrow336Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath overscript right arrow symbol such as \\overscriptrightarrow or \\overscriptleftarrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-overscript-right-arrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Overscript Right Arrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudithwmoverscriptrightarrow336(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openhwmoverscriptrightarrow336Audit(app, ctx.f);
}


// ---- 2. Halloweenmath Overscript Left Right Arrow Symbol --------------------

function runInserthwmoverscriptleftrightarrow336(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserthwmoverscriptleftrightarrow336Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-overscript-left-right-arrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\overscriptleftrightarrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclehwmoverscriptleftrightarrow336(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclehwmoverscriptleftrightarrow336Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath overscript left right arrow symbol such as \\overscriptleftrightarrow or \\overscriptleftarrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-overscript-left-right-arrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Overscript Left Right Arrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudithwmoverscriptleftrightarrow336(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openhwmoverscriptleftrightarrow336Audit(app, ctx.f);
}


// ---- 3. Halloweenmath Underscript Left Arrow Symbol --------------------

function runInsertHwmunderscriptleftarrow336(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertHwmunderscriptleftarrow336Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-underscript-left-arrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\underscriptleftarrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleHwmunderscriptleftarrow336(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleHwmunderscriptleftarrow336Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath underscript left arrow symbol such as \\underscriptleftarrow or \\underscriptrightarrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-underscript-left-arrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Underscript Left Arrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditHwmunderscriptleftarrow336(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openHwmunderscriptleftarrow336Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-halloweenmath-overscript-right-arrow-symbol', 'Insert Halloweenmath Overscript Right Arrow Symbol',
    'Insert \\overscriptrightarrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['overscriptrightarrow Insert', 'Halloweenmath Overscript Right Arrow Symbol Insert', 'overscriptrightarrow Insert'], runInserthwmoverscriptrightarrow336),
  cmd('cycle-halloweenmath-overscript-right-arrow-symbol-at-caret', 'Cycle Halloweenmath Overscript Right Arrow Symbol at Caret',
    'Cycle the halloweenmath overscript right arrow symbol at the caret between \\overscriptrightarrow and \\overscriptleftarrow (adds \\usepackage{amssymb} when needed)',
    ['overscriptrightarrow overscriptleftarrow Cycle', 'Halloweenmath Overscript Right Arrow Symbol Cycle', 'overscriptrightarrow Cycle'], runCyclehwmoverscriptrightarrow336),
  cmd('audit-halloweenmath-overscript-right-arrow-symbol-notation', 'Audit Halloweenmath Overscript Right Arrow Symbol Notation',
    'Check math for pasted Unicode →, and spelled-out "halloweenmath overscript right arrow symbol" / "halloweenmath overscript right arrow", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Overscript Right Arrow Symbol Check', 'Spelled Halloweenmath Overscript Right Arrow Symbol Check', 'overscriptrightarrow Check'], runAudithwmoverscriptrightarrow336),
  cmd('insert-halloweenmath-overscript-left-right-arrow-symbol', 'Insert Halloweenmath Overscript Left Right Arrow Symbol',
    'Insert \\overscriptleftrightarrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['overscriptleftrightarrow Insert', 'Halloweenmath Overscript Left Right Arrow Symbol Insert', 'overscriptleftrightarrow Insert'], runInserthwmoverscriptleftrightarrow336),
  cmd('cycle-halloweenmath-overscript-left-right-arrow-symbol-at-caret', 'Cycle Halloweenmath Overscript Left Right Arrow Symbol at Caret',
    'Cycle the halloweenmath overscript left right arrow symbol at the caret between \\overscriptleftrightarrow and \\overscriptleftarrow (adds \\usepackage{amssymb} when needed)',
    ['overscriptleftrightarrow overscriptleftarrow Cycle', 'Halloweenmath Overscript Left Right Arrow Symbol Cycle', 'overscriptleftrightarrow Cycle'], runCyclehwmoverscriptleftrightarrow336),
  cmd('audit-halloweenmath-overscript-left-right-arrow-symbol-notation', 'Audit Halloweenmath Overscript Left Right Arrow Symbol Notation',
    'Check math for pasted Unicode ↔, and spelled-out "halloweenmath overscript left right arrow symbol" / "halloweenmath overscript left right arrow", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Overscript Left Right Arrow Symbol Check', 'Spelled Halloweenmath Overscript Left Right Arrow Symbol Check', 'overscriptleftrightarrow Check'], runAudithwmoverscriptleftrightarrow336),
  cmd('insert-halloweenmath-underscript-left-arrow-symbol', 'Insert Halloweenmath Underscript Left Arrow Symbol',
    'Insert \\underscriptleftarrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['underscriptleftarrow Insert', 'Halloweenmath Underscript Left Arrow Symbol Insert', 'underscriptleftarrow Insert'], runInsertHwmunderscriptleftarrow336),
  cmd('cycle-halloweenmath-underscript-left-arrow-symbol-at-caret', 'Cycle Halloweenmath Underscript Left Arrow Symbol at Caret',
    'Cycle the halloweenmath underscript left arrow symbol at the caret between \\underscriptleftarrow and \\underscriptrightarrow (adds \\usepackage{amssymb} when needed)',
    ['underscriptleftarrow underscriptrightarrow Cycle', 'Halloweenmath Underscript Left Arrow Symbol Cycle', 'underscriptleftarrow Cycle'], runCycleHwmunderscriptleftarrow336),
  cmd('audit-halloweenmath-underscript-left-arrow-symbol-notation', 'Audit Halloweenmath Underscript Left Arrow Symbol Notation',
    'Check math for pasted Unicode ←, and spelled-out "halloweenmath underscript left arrow symbol" / "halloweenmath underscript left arrow", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Underscript Left Arrow Symbol Check', 'Spelled Halloweenmath Underscript Left Arrow Symbol Check', 'underscriptleftarrow Check'], runAuditHwmunderscriptleftarrow336),
]);

export const methods = {};
