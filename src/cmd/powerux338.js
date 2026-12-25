// Power-user UI/UX wave 338 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. halloweenmath overscript right broom symbol notation ergonomics (src/ui/hwmoverscriptrightbroom338.js)
// 2. halloweenmath underscript left broom symbol notation ergonomics (src/ui/hwmunderscriptleftbroom338.js)
// 3. halloweenmath underscript right broom symbol notation ergonomics (src/ui/hwmunderscriptrightbroom338.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserthwmoverscriptrightbroom338Edits, cyclehwmoverscriptrightbroom338Edits, openhwmoverscriptrightbroom338Audit } from '../ui/hwmoverscriptrightbroom338.js';
import { inserthwmunderscriptleftbroom338Edits, cyclehwmunderscriptleftbroom338Edits, openhwmunderscriptleftbroom338Audit } from '../ui/hwmunderscriptleftbroom338.js';
import { insertHwmunderscriptrightbroom338Edits, cycleHwmunderscriptrightbroom338Edits, openHwmunderscriptrightbroom338Audit } from '../ui/hwmunderscriptrightbroom338.js';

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
















// ---- 1. Halloweenmath Overscript Right Broom Symbol --------------------

function runInserthwmoverscriptrightbroom338(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserthwmoverscriptrightbroom338Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-overscript-right-broom-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\overscriptrightbroom' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclehwmoverscriptrightbroom338(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclehwmoverscriptrightbroom338Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath overscript right broom symbol such as \\overscriptrightbroom or \\overscriptleftbroom.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-overscript-right-broom-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Overscript Right Broom Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudithwmoverscriptrightbroom338(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openhwmoverscriptrightbroom338Audit(app, ctx.f);
}


// ---- 2. Halloweenmath Underscript Left Broom Symbol --------------------

function runInserthwmunderscriptleftbroom338(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserthwmunderscriptleftbroom338Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-underscript-left-broom-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\underscriptleftbroom' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclehwmunderscriptleftbroom338(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclehwmunderscriptleftbroom338Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath underscript left broom symbol such as \\underscriptleftbroom or \\underscriptrightbroom.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-underscript-left-broom-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Underscript Left Broom Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudithwmunderscriptleftbroom338(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openhwmunderscriptleftbroom338Audit(app, ctx.f);
}


// ---- 3. Halloweenmath Underscript Right Broom Symbol --------------------

function runInsertHwmunderscriptrightbroom338(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertHwmunderscriptrightbroom338Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-underscript-right-broom-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\underscriptrightbroom' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleHwmunderscriptrightbroom338(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleHwmunderscriptrightbroom338Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath underscript right broom symbol such as \\underscriptrightbroom or \\underscriptleftbroom.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-underscript-right-broom-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Underscript Right Broom Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditHwmunderscriptrightbroom338(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openHwmunderscriptrightbroom338Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-halloweenmath-overscript-right-broom-symbol', 'Insert Halloweenmath Overscript Right Broom Symbol',
    'Insert \\overscriptrightbroom at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['overscriptrightbroom Insert', 'Halloweenmath Overscript Right Broom Symbol Insert', 'overscriptrightbroom Insert'], runInserthwmoverscriptrightbroom338),
  cmd('cycle-halloweenmath-overscript-right-broom-symbol-at-caret', 'Cycle Halloweenmath Overscript Right Broom Symbol at Caret',
    'Cycle the halloweenmath overscript right broom symbol at the caret between \\overscriptrightbroom and \\overscriptleftbroom (adds \\usepackage{amssymb} when needed)',
    ['overscriptrightbroom overscriptleftbroom Cycle', 'Halloweenmath Overscript Right Broom Symbol Cycle', 'overscriptrightbroom Cycle'], runCyclehwmoverscriptrightbroom338),
  cmd('audit-halloweenmath-overscript-right-broom-symbol-notation', 'Audit Halloweenmath Overscript Right Broom Symbol Notation',
    'Check math for pasted Unicode 🧹, and spelled-out "halloweenmath overscript right broom symbol" / "halloweenmath overscript right broom", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Overscript Right Broom Symbol Check', 'Spelled Halloweenmath Overscript Right Broom Symbol Check', 'overscriptrightbroom Check'], runAudithwmoverscriptrightbroom338),
  cmd('insert-halloweenmath-underscript-left-broom-symbol', 'Insert Halloweenmath Underscript Left Broom Symbol',
    'Insert \\underscriptleftbroom at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['underscriptleftbroom Insert', 'Halloweenmath Underscript Left Broom Symbol Insert', 'underscriptleftbroom Insert'], runInserthwmunderscriptleftbroom338),
  cmd('cycle-halloweenmath-underscript-left-broom-symbol-at-caret', 'Cycle Halloweenmath Underscript Left Broom Symbol at Caret',
    'Cycle the halloweenmath underscript left broom symbol at the caret between \\underscriptleftbroom and \\underscriptrightbroom (adds \\usepackage{amssymb} when needed)',
    ['underscriptleftbroom underscriptrightbroom Cycle', 'Halloweenmath Underscript Left Broom Symbol Cycle', 'underscriptleftbroom Cycle'], runCyclehwmunderscriptleftbroom338),
  cmd('audit-halloweenmath-underscript-left-broom-symbol-notation', 'Audit Halloweenmath Underscript Left Broom Symbol Notation',
    'Check math for pasted Unicode 🧹, and spelled-out "halloweenmath underscript left broom symbol" / "halloweenmath underscript left broom", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Underscript Left Broom Symbol Check', 'Spelled Halloweenmath Underscript Left Broom Symbol Check', 'underscriptleftbroom Check'], runAudithwmunderscriptleftbroom338),
  cmd('insert-halloweenmath-underscript-right-broom-symbol', 'Insert Halloweenmath Underscript Right Broom Symbol',
    'Insert \\underscriptrightbroom at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['underscriptrightbroom Insert', 'Halloweenmath Underscript Right Broom Symbol Insert', 'underscriptrightbroom Insert'], runInsertHwmunderscriptrightbroom338),
  cmd('cycle-halloweenmath-underscript-right-broom-symbol-at-caret', 'Cycle Halloweenmath Underscript Right Broom Symbol at Caret',
    'Cycle the halloweenmath underscript right broom symbol at the caret between \\underscriptrightbroom and \\underscriptleftbroom (adds \\usepackage{amssymb} when needed)',
    ['underscriptrightbroom underscriptleftbroom Cycle', 'Halloweenmath Underscript Right Broom Symbol Cycle', 'underscriptrightbroom Cycle'], runCycleHwmunderscriptrightbroom338),
  cmd('audit-halloweenmath-underscript-right-broom-symbol-notation', 'Audit Halloweenmath Underscript Right Broom Symbol Notation',
    'Check math for pasted Unicode 🧹, and spelled-out "halloweenmath underscript right broom symbol" / "halloweenmath underscript right broom", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Underscript Right Broom Symbol Check', 'Spelled Halloweenmath Underscript Right Broom Symbol Check', 'underscriptrightbroom Check'], runAuditHwmunderscriptrightbroom338),
]);

export const methods = {};
