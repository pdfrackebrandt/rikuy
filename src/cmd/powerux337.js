// Power-user UI/UX wave 337 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. halloweenmath underscript right arrow symbol notation ergonomics (src/ui/hwmunderscriptrightarrow337.js)
// 2. halloweenmath underscript left right arrow symbol notation ergonomics (src/ui/hwmunderscriptleftrightarrow337.js)
// 3. halloweenmath overscript left broom symbol notation ergonomics (src/ui/hwmoverscriptleftbroom337.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserthwmunderscriptrightarrow337Edits, cyclehwmunderscriptrightarrow337Edits, openhwmunderscriptrightarrow337Audit } from '../ui/hwmunderscriptrightarrow337.js';
import { inserthwmunderscriptleftrightarrow337Edits, cyclehwmunderscriptleftrightarrow337Edits, openhwmunderscriptleftrightarrow337Audit } from '../ui/hwmunderscriptleftrightarrow337.js';
import { insertHwmoverscriptleftbroom337Edits, cycleHwmoverscriptleftbroom337Edits, openHwmoverscriptleftbroom337Audit } from '../ui/hwmoverscriptleftbroom337.js';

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
















// ---- 1. Halloweenmath Underscript Right Arrow Symbol --------------------

function runInserthwmunderscriptrightarrow337(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserthwmunderscriptrightarrow337Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-underscript-right-arrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\underscriptrightarrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclehwmunderscriptrightarrow337(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclehwmunderscriptrightarrow337Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath underscript right arrow symbol such as \\underscriptrightarrow or \\underscriptleftarrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-underscript-right-arrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Underscript Right Arrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudithwmunderscriptrightarrow337(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openhwmunderscriptrightarrow337Audit(app, ctx.f);
}


// ---- 2. Halloweenmath Underscript Left Right Arrow Symbol --------------------

function runInserthwmunderscriptleftrightarrow337(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserthwmunderscriptleftrightarrow337Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-underscript-left-right-arrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\underscriptleftrightarrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclehwmunderscriptleftrightarrow337(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclehwmunderscriptleftrightarrow337Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath underscript left right arrow symbol such as \\underscriptleftrightarrow or \\underscriptleftarrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-underscript-left-right-arrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Underscript Left Right Arrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudithwmunderscriptleftrightarrow337(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openhwmunderscriptleftrightarrow337Audit(app, ctx.f);
}


// ---- 3. Halloweenmath Overscript Left Broom Symbol --------------------

function runInsertHwmoverscriptleftbroom337(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertHwmoverscriptleftbroom337Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-overscript-left-broom-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\overscriptleftbroom' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleHwmoverscriptleftbroom337(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleHwmoverscriptleftbroom337Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath overscript left broom symbol such as \\overscriptleftbroom or \\overscriptrightbroom.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-overscript-left-broom-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Overscript Left Broom Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditHwmoverscriptleftbroom337(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openHwmoverscriptleftbroom337Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-halloweenmath-underscript-right-arrow-symbol', 'Insert Halloweenmath Underscript Right Arrow Symbol',
    'Insert \\underscriptrightarrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['underscriptrightarrow Insert', 'Halloweenmath Underscript Right Arrow Symbol Insert', 'underscriptrightarrow Insert'], runInserthwmunderscriptrightarrow337),
  cmd('cycle-halloweenmath-underscript-right-arrow-symbol-at-caret', 'Cycle Halloweenmath Underscript Right Arrow Symbol at Caret',
    'Cycle the halloweenmath underscript right arrow symbol at the caret between \\underscriptrightarrow and \\underscriptleftarrow (adds \\usepackage{amssymb} when needed)',
    ['underscriptrightarrow underscriptleftarrow Cycle', 'Halloweenmath Underscript Right Arrow Symbol Cycle', 'underscriptrightarrow Cycle'], runCyclehwmunderscriptrightarrow337),
  cmd('audit-halloweenmath-underscript-right-arrow-symbol-notation', 'Audit Halloweenmath Underscript Right Arrow Symbol Notation',
    'Check math for pasted Unicode →, and spelled-out "halloweenmath underscript right arrow symbol" / "halloweenmath underscript right arrow", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Underscript Right Arrow Symbol Check', 'Spelled Halloweenmath Underscript Right Arrow Symbol Check', 'underscriptrightarrow Check'], runAudithwmunderscriptrightarrow337),
  cmd('insert-halloweenmath-underscript-left-right-arrow-symbol', 'Insert Halloweenmath Underscript Left Right Arrow Symbol',
    'Insert \\underscriptleftrightarrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['underscriptleftrightarrow Insert', 'Halloweenmath Underscript Left Right Arrow Symbol Insert', 'underscriptleftrightarrow Insert'], runInserthwmunderscriptleftrightarrow337),
  cmd('cycle-halloweenmath-underscript-left-right-arrow-symbol-at-caret', 'Cycle Halloweenmath Underscript Left Right Arrow Symbol at Caret',
    'Cycle the halloweenmath underscript left right arrow symbol at the caret between \\underscriptleftrightarrow and \\underscriptleftarrow (adds \\usepackage{amssymb} when needed)',
    ['underscriptleftrightarrow underscriptleftarrow Cycle', 'Halloweenmath Underscript Left Right Arrow Symbol Cycle', 'underscriptleftrightarrow Cycle'], runCyclehwmunderscriptleftrightarrow337),
  cmd('audit-halloweenmath-underscript-left-right-arrow-symbol-notation', 'Audit Halloweenmath Underscript Left Right Arrow Symbol Notation',
    'Check math for pasted Unicode ↔, and spelled-out "halloweenmath underscript left right arrow symbol" / "halloweenmath underscript left right arrow", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Underscript Left Right Arrow Symbol Check', 'Spelled Halloweenmath Underscript Left Right Arrow Symbol Check', 'underscriptleftrightarrow Check'], runAudithwmunderscriptleftrightarrow337),
  cmd('insert-halloweenmath-overscript-left-broom-symbol', 'Insert Halloweenmath Overscript Left Broom Symbol',
    'Insert \\overscriptleftbroom at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['overscriptleftbroom Insert', 'Halloweenmath Overscript Left Broom Symbol Insert', 'overscriptleftbroom Insert'], runInsertHwmoverscriptleftbroom337),
  cmd('cycle-halloweenmath-overscript-left-broom-symbol-at-caret', 'Cycle Halloweenmath Overscript Left Broom Symbol at Caret',
    'Cycle the halloweenmath overscript left broom symbol at the caret between \\overscriptleftbroom and \\overscriptrightbroom (adds \\usepackage{amssymb} when needed)',
    ['overscriptleftbroom overscriptrightbroom Cycle', 'Halloweenmath Overscript Left Broom Symbol Cycle', 'overscriptleftbroom Cycle'], runCycleHwmoverscriptleftbroom337),
  cmd('audit-halloweenmath-overscript-left-broom-symbol-notation', 'Audit Halloweenmath Overscript Left Broom Symbol Notation',
    'Check math for pasted Unicode 🧹, and spelled-out "halloweenmath overscript left broom symbol" / "halloweenmath overscript left broom", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Overscript Left Broom Symbol Check', 'Spelled Halloweenmath Overscript Left Broom Symbol Check', 'overscriptleftbroom Check'], runAuditHwmoverscriptleftbroom337),
]);

export const methods = {};
